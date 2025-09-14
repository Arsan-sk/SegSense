import { useEffect, useRef, useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Camera, Upload, X } from "lucide-react";
import { predict } from "@/lib/classifier";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { initYolo, detectYolo, type YoloDetection } from "@/lib/yolo";

interface ImageCaptureProps {
  onImageCapture: (imageData: string, source: 'upload' | 'camera') => void;
}

export function ImageCapture({ onImageCapture }: ImageCaptureProps) {
  const [capturedImage, setCapturedImage] = useState<string | null>(null);
  const [isUsingCamera, setIsUsingCamera] = useState(false);
  const [cameraOpen, setCameraOpen] = useState(false);
  const [detections, setDetections] = useState<YoloDetection[]>([]);
  const [labelsMap, setLabelsMap] = useState<Record<string, string>>({});
  const [yoloReady, setYoloReady] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const processCanvasRef = useRef<HTMLCanvasElement>(null); // hidden for processing
  const overlayCanvasRef = useRef<HTMLCanvasElement>(null); // visible overlay
  const rafRef = useRef<number | null>(null);
  const lastPredTimeRef = useRef<Record<string, number>>({});

  useEffect(() => {
    return () => {
      stopCamera();
    };
  }, []);

  // Start/stop camera when the dialog opens/closes to ensure refs are mounted
  useEffect(() => {
    if (cameraOpen) {
      startCamera();
    } else {
      stopCamera();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cameraOpen]);

  const handleFileUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = async (e) => {
        const result = e.target?.result as string;
        setCapturedImage(result);
        onImageCapture(result, 'upload');
      };
      reader.readAsDataURL(file);
    }
  };

  const startCamera = async () => {
    setCameraError(null);
    // Try to init YOLO, but don't fail the camera if YOLO fails (show video anyway)
    try {
      await initYolo();
      setYoloReady(true);
    } catch (e) {
      console.warn('YOLO init failed; continuing with camera only', e);
      setYoloReady(false);
    }

    try {
      let stream: MediaStream | null = null;
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: "environment" } }, audio: false });
      } catch {
        // Fallback for desktops or when env camera not available
        stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
      }
      // Wait until video element is mounted
      let attempts = 0;
      while (!videoRef.current && attempts < 20) {
        await new Promise((r) => setTimeout(r, 50));
        attempts++;
      }
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        // Some browsers require playsInline & muted to auto-play
        videoRef.current.setAttribute('playsinline', 'true');
        videoRef.current.setAttribute('autoplay', 'true');
        videoRef.current.muted = true;
        // Wait metadata before play
        await new Promise<void>((resolve) => {
          const v = videoRef.current!;
          if (v.readyState >= 1) return resolve();
          const handler = () => { v.removeEventListener('loadedmetadata', handler); resolve(); };
          v.addEventListener('loadedmetadata', handler);
        });
        await videoRef.current.play();
        setIsUsingCamera(true);
        startProcessingLoop();
      }
    } catch (error: any) {
      console.error('Error accessing camera stream:', error);
      setCameraError(error?.message || 'Failed to access camera. Please allow camera permissions.');
    }
  };

  const startProcessingLoop = () => {
    const loop = async () => {
      if (!videoRef.current || !processCanvasRef.current || !overlayCanvasRef.current) {
        rafRef.current = requestAnimationFrame(loop);
        return;
      }

      const video = videoRef.current;
      const pCanvas = processCanvasRef.current;
      const oCanvas = overlayCanvasRef.current;
      const pCtx = pCanvas.getContext('2d');
      const oCtx = oCanvas.getContext('2d');
      if (!pCtx || !oCtx) {
        rafRef.current = requestAnimationFrame(loop);
        return;
      }

      // Ensure canvas sizes match video
      if (pCanvas.width !== video.videoWidth || pCanvas.height !== video.videoHeight) {
        pCanvas.width = video.videoWidth;
        pCanvas.height = video.videoHeight;
        oCanvas.width = video.videoWidth;
        oCanvas.height = video.videoHeight;
      }

      // Draw current frame to processing canvas
      pCtx.drawImage(video, 0, 0, pCanvas.width, pCanvas.height);

      // Clear overlay
      oCtx.clearRect(0, 0, oCanvas.width, oCanvas.height);

      try {
        // Run YOLO detection at ~8 FPS max only when dialog is open and YOLO is ready
        if (!cameraOpen || !yoloReady) {
          rafRef.current = requestAnimationFrame(loop);
          return;
        }
        const detections = await detectYolo(pCanvas, { scoreThreshold: 0.25, maxDetections: 3 });
        setDetections(detections);

        // Draw and classify top detections
        for (const det of detections) {
          const { x, y, w, h, score } = det;
          // Draw thicker boxes (~30% thicker than previous 2px -> ~2.6). Use 3px for clarity.
          oCtx.strokeStyle = '#22c55e';
          oCtx.lineWidth = 2.6; // ~30% thicker than previous 2px
          oCtx.strokeRect(x, y, w, h);

          const key = `${Math.round(x)}-${Math.round(y)}-${Math.round(w)}-${Math.round(h)}`;
          const now = Date.now();
          const last = lastPredTimeRef.current[key] || 0;
          if (now - last > 1000) {
            lastPredTimeRef.current[key] = now;
            // Crop ROI and classify with our waste classifier
            const roiCanvas = document.createElement('canvas');
            roiCanvas.width = Math.max(1, Math.round(w));
            roiCanvas.height = Math.max(1, Math.round(h));
            const roiCtx = roiCanvas.getContext('2d');
            if (roiCtx) {
              roiCtx.drawImage(pCanvas, Math.max(0, Math.round(x)), Math.max(0, Math.round(y)), Math.round(w), Math.round(h), 0, 0, Math.round(w), Math.round(h));
              try {
                const result = await predict(roiCanvas);
                setLabelsMap((prev) => ({ ...prev, [key]: `${result.category} ${(result.confidence * 100).toFixed(0)}%` }));
              } catch {
                // ignore classification errors
              }
            }
          }

          // Draw label at top-left of each box
          const labelText = labelsMap[key] || `obj ${(score * 100).toFixed(0)}%`;
          const pad = 4;
          oCtx.font = '14px sans-serif';
          const textWidth = oCtx.measureText(labelText).width;
          const labelX = x;
          const labelY = Math.max(0, y - 20);
          oCtx.fillStyle = 'rgba(34,197,94,0.9)';
          oCtx.fillRect(labelX, labelY, textWidth + pad * 2, 18);
          oCtx.fillStyle = '#fff';
          oCtx.fillText(labelText, labelX + pad, labelY + 13);
        }
      } catch (e) {
        // If detection fails, keep trying next frame
      }

      rafRef.current = requestAnimationFrame(loop);
    };

    rafRef.current = requestAnimationFrame(loop);
  };

  const capturePhoto = async () => {
    if (!videoRef.current || !processCanvasRef.current) return;
    const video = videoRef.current;
    // Default to full-frame capture
    let imageData: string | null = null;

    const top = detections[0];
    if (top) {
      const roiCanvas = document.createElement('canvas');
      roiCanvas.width = Math.max(1, Math.round(top.w));
      roiCanvas.height = Math.max(1, Math.round(top.h));
      const roiCtx = roiCanvas.getContext('2d');
      const pCanvas = processCanvasRef.current;
      const pCtx = pCanvas.getContext('2d');
      if (roiCtx && pCtx) {
        // Ensure processing canvas has current frame
        pCtx.drawImage(video, 0, 0, pCanvas.width, pCanvas.height);
        roiCtx.drawImage(pCanvas, Math.max(0, Math.round(top.x)), Math.max(0, Math.round(top.y)), Math.round(top.w), Math.round(top.h), 0, 0, Math.round(top.w), Math.round(top.h));
        imageData = roiCanvas.toDataURL('image/jpeg');
      }
    }

    if (!imageData) {
      const canvas = document.createElement('canvas');
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.drawImage(video, 0, 0);
        imageData = canvas.toDataURL('image/jpeg');
      }
    }

    if (imageData) {
      setCapturedImage(imageData);
      onImageCapture(imageData, 'camera');
      // do not immediately stop camera so user can see overlay; keep dialog open behavior controlled by parent
    }
  };

  const stopCamera = () => {
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (videoRef.current?.srcObject) {
      const stream = videoRef.current.srcObject as MediaStream;
      stream.getTracks().forEach((track) => track.stop());
      videoRef.current.srcObject = null;
    }
    setIsUsingCamera(false);
    setDetections([]);
    setLabelsMap({});
  };

  const resetCapture = () => {
    setCapturedImage(null);
    // keep camera state unchanged; if dialog is open, continue live feed
    if (!cameraOpen) {
      stopCamera();
    }
  };

  return (
    <Card className="w-full max-w-md mx-auto">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Camera className="w-5 h-5" />
          Capture Waste Item
        </CardTitle>
        <CardDescription>
          Upload an image or use your camera to classify waste. Live detection draws a box and shows predictions.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {capturedImage ? (
          <div className="space-y-4">
            <div className="relative">
              <img
                src={capturedImage}
                alt="Captured waste item"
                className="w-full h-48 object-cover rounded-lg"
              />
              <Button
                variant="outline"
                size="icon"
                className="absolute top-2 right-2"
                onClick={resetCapture}
              >
                <X className="w-4 h-4" />
              </Button>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <Button
                variant="outline"
                onClick={() => fileInputRef.current?.click()}
                className="h-24 flex-col"
              >
                <Upload className="w-6 h-6 mb-2" />
                Upload Image
              </Button>
              <Button
                variant="outline"
                onClick={() => { setCameraOpen(true); }}
                className="h-24 flex-col"
              >
                <Camera className="w-6 h-6 mb-2" />
                Use Camera
              </Button>
            </div>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              onChange={handleFileUpload}
              className="hidden"
            />
          </div>
        )}

        {/* Always show Live Camera action even after capture */}
        {capturedImage && (
          <div className="flex justify-end">
            <Button variant="outline" onClick={() => { setCameraOpen(true); }}>
              <Camera className="w-4 h-4 mr-2" /> Open Live Camera
            </Button>
          </div>
        )}
      </CardContent>

      <Dialog open={cameraOpen} onOpenChange={(open) => { setCameraOpen(open); if (!open) stopCamera(); }}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Live Camera</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="relative w-full" style={{ aspectRatio: '4 / 3' }}>
              {cameraError && (
                <div className="absolute inset-0 z-10 flex items-center justify-center bg-destructive/10 text-destructive p-4 rounded-lg">
                  {cameraError}
                </div>
              )}
              <video
                ref={videoRef}
                className="absolute inset-0 w-full h-full object-cover rounded-lg bg-muted"
                autoPlay
                muted
                playsInline
              />
              <canvas
                ref={overlayCanvasRef}
                className="absolute inset-0 w-full h-full pointer-events-none"
              />
              {/* hidden processing canvas */}
              <canvas ref={processCanvasRef} className="hidden" />
            </div>
            <div className="flex gap-2">
              <Button onClick={async () => { await capturePhoto(); setCameraOpen(false); }} className="flex-1 transition-transform duration-150 hover:scale-[1.02] hover:shadow-[0_0_12px_rgba(34,197,94,0.45)]" disabled={!yoloReady}>
                <Camera className="w-4 h-4 mr-2" />
                Capture & Classify
              </Button>
              <Button variant="outline" onClick={() => setCameraOpen(false)}>
                Close
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </Card>
  );
}
