import { useEffect, useRef, useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Camera, Upload, X } from "lucide-react";
import { predict } from "@/lib/classifier";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";

interface ImageCaptureProps {
  onImageCapture: (imageData: string, source: 'upload' | 'camera') => void;
}

// Dynamically load OpenCV.js when needed
async function loadOpenCV(): Promise<void> {
  if (typeof (window as any).cv !== 'undefined') return;
  await new Promise<void>((resolve, reject) => {
    const script = document.createElement('script');
    script.src = 'https://docs.opencv.org/4.x/opencv.js';
    script.async = true;
    script.onload = () => {
      (window as any).cv['onRuntimeInitialized'] = () => resolve();
    };
    script.onerror = () => reject(new Error('Failed to load OpenCV.js'));
    document.body.appendChild(script);
  });
}

export function ImageCapture({ onImageCapture }: ImageCaptureProps) {
  const [capturedImage, setCapturedImage] = useState<string | null>(null);
  const [isUsingCamera, setIsUsingCamera] = useState(false);
  const [cameraOpen, setCameraOpen] = useState(false);
  const [detectedBox, setDetectedBox] = useState<{ x: number; y: number; w: number; h: number } | null>(null);
  const [predictedLabel, setPredictedLabel] = useState<string | null>(null);
  const [cvReady, setCvReady] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const processCanvasRef = useRef<HTMLCanvasElement>(null); // hidden for processing
  const overlayCanvasRef = useRef<HTMLCanvasElement>(null); // visible overlay
  const rafRef = useRef<number | null>(null);
  const lastPredTimeRef = useRef<number>(0);

  useEffect(() => {
    return () => {
      stopCamera();
    };
  }, []);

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
    try {
      await loadOpenCV();
      setCvReady(true);
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" }, audio: false });
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
        setIsUsingCamera(true);
        startProcessingLoop();
      }
    } catch (error) {
      console.error('Error accessing camera or OpenCV:', error);
    }
  };

  const startProcessingLoop = () => {
    const loop = async () => {
      if (!videoRef.current || !processCanvasRef.current || !overlayCanvasRef.current || !(window as any).cv) {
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
        const cv: any = (window as any).cv;
        // Read frame into OpenCV Mat
        const src = cv.imread(pCanvas);
        const gray = new cv.Mat();
        const blurred = new cv.Mat();
        const edges = new cv.Mat();

        cv.cvtColor(src, gray, cv.COLOR_RGBA2GRAY);
        cv.GaussianBlur(gray, blurred, new cv.Size(5, 5), 0, 0, cv.BORDER_DEFAULT);
        cv.Canny(blurred, edges, 50, 150);

        const contours = new cv.MatVector();
        const hierarchy = new cv.Mat();
        cv.findContours(edges, contours, hierarchy, cv.RETR_EXTERNAL, cv.CHAIN_APPROX_SIMPLE);

        let bestRect: { x: number; y: number; w: number; h: number } | null = null;
        let bestArea = 0;
        for (let i = 0; i < contours.size(); i++) {
          const cnt = contours.get(i);
          const rect = cv.boundingRect(cnt);
          const area = rect.width * rect.height;
          // Filter out tiny regions
          if (area > bestArea && area > (pCanvas.width * pCanvas.height) * 0.02) {
            bestArea = area;
            bestRect = { x: rect.x, y: rect.y, w: rect.width, h: rect.height };
          }
          cnt.delete();
        }

        // Draw and classify
        if (bestRect) {
          setDetectedBox(bestRect);
          // Draw box
          oCtx.strokeStyle = '#22c55e';
          oCtx.lineWidth = 2;
          oCtx.strokeRect(bestRect.x, bestRect.y, bestRect.w, bestRect.h);

          // Throttled prediction
          const now = Date.now();
          if (now - lastPredTimeRef.current > 1200) {
            lastPredTimeRef.current = now;
            const roiCanvas = document.createElement('canvas');
            roiCanvas.width = bestRect.w;
            roiCanvas.height = bestRect.h;
            const roiCtx = roiCanvas.getContext('2d');
            if (roiCtx) {
              roiCtx.drawImage(pCanvas, bestRect.x, bestRect.y, bestRect.w, bestRect.h, 0, 0, bestRect.w, bestRect.h);
              const result = await predict(roiCanvas);
              setPredictedLabel(`${result.category} ${(result.confidence * 100).toFixed(0)}%`);
            }
          }

          // Draw label
          if (predictedLabel) {
            const pad = 4;
            oCtx.font = '14px sans-serif';
            const textWidth = oCtx.measureText(predictedLabel).width;
            const labelX = bestRect.x;
            const labelY = Math.max(0, bestRect.y - 20);
            oCtx.fillStyle = 'rgba(34,197,94,0.9)';
            oCtx.fillRect(labelX, labelY, textWidth + pad * 2, 18);
            oCtx.fillStyle = '#fff';
            oCtx.fillText(predictedLabel, labelX + pad, labelY + 13);
          }
        } else {
          setDetectedBox(null);
        }

        // Cleanup mats
        src.delete();
        gray.delete();
        blurred.delete();
        edges.delete();
        contours.delete();
        hierarchy.delete();
      } catch (e) {
        // If OpenCV not ready or an error occurs, skip this frame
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

    if (detectedBox) {
      // Prefer ROI if a detection exists
      const roiCanvas = document.createElement('canvas');
      roiCanvas.width = detectedBox.w;
      roiCanvas.height = detectedBox.h;
      const roiCtx = roiCanvas.getContext('2d');
      const pCanvas = processCanvasRef.current;
      const pCtx = pCanvas.getContext('2d');
      if (roiCtx && pCtx) {
        // Ensure processing canvas has current frame
        pCtx.drawImage(video, 0, 0, pCanvas.width, pCanvas.height);
        roiCtx.drawImage(pCanvas, detectedBox.x, detectedBox.y, detectedBox.w, detectedBox.h, 0, 0, detectedBox.w, detectedBox.h);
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
      stopCamera();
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
    setDetectedBox(null);
    setPredictedLabel(null);
  };

  const resetCapture = () => {
    setCapturedImage(null);
    stopCamera();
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
                onClick={() => { setCameraOpen(true); startCamera(); }}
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
      </CardContent>

      <Dialog open={cameraOpen} onOpenChange={(open) => { setCameraOpen(open); if (!open) stopCamera(); }}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Live Camera</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="relative w-full" style={{ aspectRatio: '4 / 3' }}>
              <video
                ref={videoRef}
                className="absolute inset-0 w-full h-full object-cover rounded-lg bg-muted"
                autoPlay
                muted
              />
              <canvas
                ref={overlayCanvasRef}
                className="absolute inset-0 w-full h-full pointer-events-none"
              />
              {/* hidden processing canvas */}
              <canvas ref={processCanvasRef} className="hidden" />
            </div>
            <div className="flex gap-2">
              <Button onClick={async () => { await capturePhoto(); setCameraOpen(false); }} className="flex-1" disabled={!cvReady}>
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
