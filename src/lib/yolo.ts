// Minimal YOLOv8/v5 ONNX runtime (web) integration for browser
// Detect objects and return bounding boxes in source canvas coordinates.

export interface YoloDetection {
  x: number; // top-left x
  y: number; // top-left y
  w: number; // width
  h: number; // height
  score: number; // confidence
  classId: number; // raw detection class from YOLO (not used for waste category)
}

let ort: any | null = null;
let session: any | null = null;

const DEFAULT_INPUT_SIZE = 640; // YOLOv8 default

async function ensureOrt(): Promise<any> {
  if (ort) return ort;
  // Lazy import onnxruntime-web
  ort = await import('onnxruntime-web');
  // Use CDN-hosted WASM assets to avoid bundler asset plumbing
  try {
    ort.env.wasm.wasmPaths = "https://cdn.jsdelivr.net/npm/onnxruntime-web@latest/dist/";
    // prefer WebGPU if available for speed
    // eslint-disable-next-line @typescript-eslint/no-unused-expressions
    (ort as any).env.wasm.numThreads = 1;
  } catch {}
  return ort;
}

async function resolveModelUrl(): Promise<string> {
  // Prefer a local model placed at /model/yolov8n.onnx
  try {
    const head = await fetch('/model/yolov8n.onnx', { method: 'HEAD' });
    if (head.ok) return '/model/yolov8n.onnx';
  } catch {}
  // Fallback to a public CDN (model must allow CORS)
  return 'https://huggingface.co/onnx-community/models/resolve/main/vision/object_detection/yolov8/yolov8n.onnx?download=true';
}

export async function initYolo(modelUrl?: string): Promise<void> {
  if (session) return;
  const _ort = await ensureOrt();
  const url = modelUrl || (await resolveModelUrl());
  session = await _ort.InferenceSession.create(url, {
    executionProviders: ['wasm'],
  });
}

export async function detectYolo(
  sourceCanvas: HTMLCanvasElement,
  opts: { scoreThreshold?: number; iouThreshold?: number; maxDetections?: number } = {},
): Promise<YoloDetection[]> {
  if (!session) throw new Error('YOLO session not initialized');
  const scoreThreshold = opts.scoreThreshold ?? 0.25;
  const iouThreshold = opts.iouThreshold ?? 0.45;
  const maxDetections = opts.maxDetections ?? 5;

  const { inputTensor, scale, padX, padY } = toYoloInput(sourceCanvas, DEFAULT_INPUT_SIZE);
  const feeds: Record<string, any> = {};
  const inputName = session.inputNames[0];
  feeds[inputName] = inputTensor;

  const results = await session.run(feeds);
  const outputName = session.outputNames[0];
  const output = results[outputName];

  // Handle different possible shapes: [1,84,8400] or [1,8400,84] or [8400,84]
  let data: Float32Array;
  let numDet = 0;
  let numCols = 0;
  if (output.data instanceof Float32Array) {
    data = output.data as Float32Array;
    const dims: number[] = output.dims || output.size ? output.dims : [];
    if (dims.length === 3) {
      const [n0, n1, n2] = dims; // e.g., 1 x 84 x 8400 or 1 x 8400 x 84
      if (n1 > n2) {
        // 1 x 84 x 8400 -> transpose to 8400 x 84
        numDet = n2;
        numCols = n1;
        // transpose by reading column-major
        const transposed = new Float32Array(numDet * numCols);
        for (let i = 0; i < numCols; i++) {
          for (let j = 0; j < numDet; j++) {
            transposed[j * numCols + i] = data[i * numDet + j];
          }
        }
        data = transposed;
      } else {
        // 1 x 8400 x 84
        numDet = n1;
        numCols = n2;
      }
    } else if (dims.length === 2) {
      // 8400 x 84
      numDet = dims[0];
      numCols = dims[1];
    } else {
      // fallback guess assuming 8400x84
      numCols = 84;
      numDet = Math.floor(data.length / numCols);
    }
  } else {
    throw new Error('Unexpected YOLO output type');
  }

  const candidates: { x1: number; y1: number; x2: number; y2: number; score: number; classId: number }[] = [];
  for (let i = 0; i < numDet; i++) {
    const base = i * numCols;
    const cx = data[base + 0];
    const cy = data[base + 1];
    const w = data[base + 2];
    const h = data[base + 3];
    let obj = 1.0;
    let clsStart = 4;
    if (numCols >= 85) {
      obj = data[base + 4];
      clsStart = 5;
    }
    let bestCls = 0;
    let bestScore = -Infinity;
    for (let c = clsStart; c < numCols; c++) {
      const s = data[base + c];
      if (s > bestScore) {
        bestScore = s;
        bestCls = c - clsStart;
      }
    }
    const conf = obj * sigmoid(bestScore);
    if (conf < scoreThreshold) continue;
    const x1 = cx - w / 2;
    const y1 = cy - h / 2;
    const x2 = cx + w / 2;
    const y2 = cy + h / 2;
    candidates.push({ x1, y1, x2, y2, score: conf, classId: bestCls });
  }

  // Map back to original coordinates (undo letterbox)
  const mapped = candidates.map((b) => {
    const x1 = (b.x1 - padX) / scale;
    const y1 = (b.y1 - padY) / scale;
    const x2 = (b.x2 - padX) / scale;
    const y2 = (b.y2 - padY) / scale;
    return { ...b, x1, y1, x2, y2 };
  });

  // NMS
  const keep = nonMaxSuppression(mapped, iouThreshold, maxDetections);

  // Convert to {x,y,w,h}
  return keep.map((b) => ({
    x: Math.max(0, b.x1),
    y: Math.max(0, b.y1),
    w: Math.max(1, b.x2 - b.x1),
    h: Math.max(1, b.y2 - b.y1),
    score: b.score,
    classId: b.classId,
  }));
}

function toYoloInput(sourceCanvas: HTMLCanvasElement, size: number) {
  const srcW = sourceCanvas.width;
  const srcH = sourceCanvas.height;
  const scale = Math.min(size / srcW, size / srcH);
  const newW = Math.round(srcW * scale);
  const newH = Math.round(srcH * scale);
  const padX = Math.floor((size - newW) / 2);
  const padY = Math.floor((size - newH) / 2);

  const tmp = document.createElement('canvas');
  tmp.width = size;
  tmp.height = size;
  const tctx = tmp.getContext('2d')!;
  tctx.fillStyle = 'black';
  tctx.fillRect(0, 0, size, size);
  tctx.drawImage(sourceCanvas, 0, 0, srcW, srcH, padX, padY, newW, newH);

  const img = tctx.getImageData(0, 0, size, size);
  const data = img.data; // RGBA
  // NHWC -> NCHW float32 normalized 0..1
  const input = new Float32Array(1 * 3 * size * size);
  let dst = 0;
  // R plane
  for (let i = 0; i < size * size; i++) {
    input[dst++] = data[i * 4 + 0] / 255;
  }
  // G
  for (let i = 0; i < size * size; i++) {
    input[dst++] = data[i * 4 + 1] / 255;
  }
  // B
  for (let i = 0; i < size * size; i++) {
    input[dst++] = data[i * 4 + 2] / 255;
  }

  const tensor = new (ort as any).Tensor('float32', input, [1, 3, size, size]);
  return { inputTensor: tensor, scale, padX, padY };
}

function sigmoid(x: number): number {
  return 1 / (1 + Math.exp(-x));
}

function iou(a: { x1: number; y1: number; x2: number; y2: number }, b: { x1: number; y1: number; x2: number; y2: number }) {
  const x1 = Math.max(a.x1, b.x1);
  const y1 = Math.max(a.y1, b.y1);
  const x2 = Math.min(a.x2, b.x2);
  const y2 = Math.min(a.y2, b.y2);
  const inter = Math.max(0, x2 - x1) * Math.max(0, y2 - y1);
  const areaA = Math.max(0, a.x2 - a.x1) * Math.max(0, a.y2 - a.y1);
  const areaB = Math.max(0, b.x2 - b.x1) * Math.max(0, b.y2 - b.y1);
  const union = areaA + areaB - inter;
  return union <= 0 ? 0 : inter / union;
}

function nonMaxSuppression(
  boxes: { x1: number; y1: number; x2: number; y2: number; score: number; classId: number }[],
  iouThreshold: number,
  maxDetections: number,
) {
  // Sort by score desc
  const sorted = [...boxes].sort((a, b) => b.score - a.score);
  const keep: typeof sorted = [];
  for (const b of sorted) {
    let shouldKeep = true;
    for (const k of keep) {
      if (iou(b, k) > iouThreshold) {
        shouldKeep = false;
        break;
      }
    }
    if (shouldKeep) keep.push(b);
    if (keep.length >= maxDetections) break;
  }
  return keep;
}
