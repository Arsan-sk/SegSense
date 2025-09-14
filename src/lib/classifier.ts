import { WasteCategory, WASTE_CATEGORIES, LABEL_SYNONYMS } from "./constants";
import { getSelectedModelId, models } from "./modelManager";

// Optional TF.js integration (lazy). We keep it optional to avoid bloating the bundle if unused.
let tf: any | null = null;
let model: any | null = null; // tfjs layers model
let tfjsMobilenet: any | null = null;
let tfjsEfficientNet: any | null = null;
let ort: any | null = null;
let onnxSession: any | null = null;
let currentModelId: string | null = null;

export interface ClassifierOptions {
  mode?: "mock" | "tfjs";
  modelUrl?: string; // e.g., "/model/model.json"
}

function mapGenericLabelToWaste(label: string): WasteCategory {
  const l = (label || '').toLowerCase();
  // Direct synonyms map
  const tokens = l.split(/[^a-z]+/g).filter(Boolean);
  for (const t of tokens) {
    const mapped = (LABEL_SYNONYMS as any)[t];
    if (mapped) return mapped;
  }
  // Heuristic buckets
  if (l.includes('plastic') || l.includes('bottle') || l.includes('packet') || l.includes('poly') || l.includes('pet')) return 'Plastic';
  if (l.includes('glass') || l.includes('jar') || l.includes('wine') || l.includes('cup')) return 'Glass';
  if (l.includes('metal') || l.includes('can') || l.includes('aluminium') || l.includes('aluminum') || l.includes('steel') || l.includes('tin')) return 'Metal';
  if (l.includes('paper') || l.includes('cardboard') || l.includes('carton') || l.includes('newspaper') || l.includes('book') || l.includes('paperboard')) return 'Paper';
  if (l.includes('organic') || l.includes('food') || l.includes('banana') || l.includes('apple') || l.includes('vegetable') || l.includes('fruit') || l.includes('compost')) return 'Biodegradable';
  if (l.includes('battery') || l.includes('electronics') || l.includes('phone') || l.includes('laptop') || l.includes('circuit') || l.includes('pcb')) return 'Hazardous';
  if (l.includes('textile') || l.includes('fabric') || l.includes('cloth') || l.includes('clothes') || l.includes('denim') || l.includes('jeans')) return 'Plastic';
  return 'Biodegradable';
}

export interface ClassifierResult {
  category: WasteCategory;
  confidence: number; // 0..1
}

export interface ClassifierTopKItem {
  category: WasteCategory;
  confidence: number;
}

export async function initClassifier(opts: ClassifierOptions = {}): Promise<void> {
  // Maintain backward compatibility for explicit tfjs layers initialization
  if (opts.mode === "tfjs" && opts.modelUrl) {
    if (!tf) tf = await import("@tensorflow/tfjs");
    model = await tf.loadLayersModel(opts.modelUrl);
    currentModelId = "tfjs_layers_default";
    return;
  }
  // Otherwise, initialize based on selected model
  await selectAndLoadModel(getSelectedModelId());
}

async function selectAndLoadModel(id: string) {
  if (currentModelId === id && (model || tfjsMobilenet || tfjsEfficientNet || onnxSession)) return;
  currentModelId = id;
  const info = models[id];
  if (!info) return;

  try {
    if (info.type === "tfjs_layers_url") {
      // verify availability
      try {
        const head = await fetch(info.src, { method: 'HEAD' });
        if (!head.ok) throw new Error('Model not found');
      } catch {
        throw new Error('TFJS layers model URL not reachable');
      }
      if (!tf) tf = await import("@tensorflow/tfjs");
      model = await tf.loadLayersModel(info.src);
      tfjsMobilenet = null;
      tfjsEfficientNet = null;
      onnxSession = null;
      return;
    }

    if (info.type === "tfjs_pkg") {
      if (info.src.includes("mobilenet")) {
        const mobilenet = await import("@tensorflow-models/mobilenet");
        tfjsMobilenet = await mobilenet.load({ version: 2, alpha: 1.0 });
        tfjsEfficientNet = null;
        model = null;
        onnxSession = null;
        return;
      }
      if (info.src.includes("efficientnet")) {
        // Attempt efficientnet, fallback to mobilenet if unavailable
        try {
          const effPkg: string = '@tensorflow-models/efficientnet';
          const efficientnet: any = await import(/* @vite-ignore */ effPkg);
          tfjsEfficientNet = await efficientnet.load({ modelSize: 'lite0' } as any);
          tfjsMobilenet = null;
          model = null;
          onnxSession = null;
          return;
        } catch (e) {
          const mobilenet = await import("@tensorflow-models/mobilenet");
          tfjsMobilenet = await mobilenet.load({ version: 2, alpha: 1.0 });
          tfjsEfficientNet = null;
          model = null;
          onnxSession = null;
          console.warn('EfficientNet package not available, falling back to MobileNetV2');
          return;
        }
      }
    }

    if (info.type === "onnx_classification") {
      // verify availability
      try {
        const head = await fetch(info.src, { method: 'HEAD' });
        if (!head.ok) throw new Error('ONNX model not found');
      } catch {
        throw new Error('ONNX model URL not reachable');
      }
      if (!ort) ort = await import("onnxruntime-web");
      onnxSession = await ort.InferenceSession.create(info.src, { executionProviders: ['wasm'] });
      tfjsMobilenet = null;
      tfjsEfficientNet = null;
      model = null;
      return;
    }
  } catch (e) {
    console.warn('Model load failed, falling back to default TFJS layers if available', e);
    // Fallback: try default TFJS layers model if present, else mobilenet
    try {
      const head = await fetch('/model/model.json', { method: 'HEAD' });
      if (head.ok) {
        if (!tf) tf = await import("@tensorflow/tfjs");
        model = await tf.loadLayersModel('/model/model.json');
        tfjsMobilenet = null;
        tfjsEfficientNet = null;
        onnxSession = null;
        currentModelId = 'tfjs_layers_default';
        return;
      }
    } catch {}
    try {
      const mobilenet = await import("@tensorflow-models/mobilenet");
      tfjsMobilenet = await mobilenet.load({ version: 2, alpha: 1.0 });
      tfjsEfficientNet = null;
      model = null;
      onnxSession = null;
      currentModelId = 'mobilenet_v2';
      return;
    } catch {}
  }
}

// Predict from a base64 image (data URL) or HTMLCanvasElement (ROI)
export async function predict(
  input: string | HTMLCanvasElement,
  opts: ClassifierOptions = {},
): Promise<ClassifierResult> {
  // If a model is selected via modelManager, use it
  if (currentModelId) {
    const info = models[currentModelId];
    if (info?.type === "tfjs_layers_url" && model && tf) {
      const imgTensor = await toTensor(input, tf);
      const logits = model.predict(imgTensor) as any;
      const data = (await logits.data()) as Float32Array;
      const { top1 } = getTopKFromArray(data, 1);
      const category = top1[0].category;
      const maxProb = top1[0].confidence;
      tf.dispose([imgTensor, logits]);
      return { category, confidence: maxProb };
    }
    if (info?.type === "tfjs_pkg" && (tfjsMobilenet || tfjsEfficientNet)) {
      const img = await toImageElement(input);
      if (tfjsMobilenet) {
        const res = await tfjsMobilenet.classify(img, 5);
        // mobilenet labels not aligned with waste categories; map heuristically
        const mapped = mapGenericLabelToWaste(res[0]?.className || '');
        return { category: mapped, confidence: res[0]?.probability ?? 0.5 };
      }
      if (tfjsEfficientNet) {
        const res = await tfjsEfficientNet.classify(img, 5);
        const mapped = mapGenericLabelToWaste(res[0]?.className || '');
        return { category: mapped, confidence: res[0]?.probability ?? 0.5 };
      }
    }
    if (info?.type === "onnx_classification" && onnxSession) {
      const { tensor } = await toOnnxTensor(input, 224);
      const feeds: any = {};
      feeds[onnxSession.inputNames[0]] = tensor;
      const output = await onnxSession.run(feeds);
      const outName = onnxSession.outputNames[0];
      const arr = output[outName].data as Float32Array;
      const { top1 } = getTopKFromArray(arr, 1);
      return { category: top1[0].category, confidence: top1[0].confidence };
    }
  }

  // Back-compat explicit tfjs init path
  if (opts.mode === "tfjs" && model && tf) {
    const imgTensor = await toTensor(input, tf);
    const logits = model.predict(imgTensor) as any;
    const data = (await logits.data()) as Float32Array;
    const { top1 } = getTopKFromArray(data, 1);
    const category = top1[0].category;
    const maxProb = top1[0].confidence;
    tf.dispose([imgTensor, logits]);
    return { category, confidence: maxProb };
  }

  // Mock mode (fallback)
  const category = WASTE_CATEGORIES[Math.floor(Math.random() * WASTE_CATEGORIES.length)];
  const confidence = 0.7 + Math.random() * 0.3;
  return { category, confidence };
}

export async function predictTopK(
  input: string | HTMLCanvasElement,
  k = 3,
  opts: ClassifierOptions = {},
): Promise<ClassifierTopKItem[]> {
  // Honor selected model if present
  if (currentModelId) {
    const info = models[currentModelId];
    if (info?.type === "tfjs_layers_url" && model && tf) {
      const imgTensor = await toTensor(input, tf);
      const logits = model.predict(imgTensor) as any;
      const data = (await logits.data()) as Float32Array;
      const { topK } = getTopKFromArray(data, k);
      tf.dispose([imgTensor, logits]);
      return topK;
    }
    if (info?.type === "tfjs_pkg" && (tfjsMobilenet || tfjsEfficientNet)) {
      const img = await toImageElement(input);
      const results = tfjsMobilenet
        ? await tfjsMobilenet.classify(img, Math.max(k, 5))
        : await tfjsEfficientNet.classify(img, Math.max(k, 5));
      const mapped = results.map((r: any) => ({ category: mapGenericLabelToWaste(r.className), confidence: r.probability }));
      return mapped.slice(0, k);
    }
    if (info?.type === "onnx_classification" && onnxSession) {
      const { tensor } = await toOnnxTensor(input, 224);
      const feeds: any = {};
      feeds[onnxSession.inputNames[0]] = tensor;
      const output = await onnxSession.run(feeds);
      const outName = onnxSession.outputNames[0];
      const arr = output[outName].data as Float32Array;
      const { topK } = getTopKFromArray(arr, k);
      return topK;
    }
  }

  if (opts.mode === "tfjs" && model && tf) {
    const imgTensor = await toTensor(input, tf);
    const logits = model.predict(imgTensor) as any;
    const data = (await logits.data()) as Float32Array;
    const { topK } = getTopKFromArray(data, k);
    tf.dispose([imgTensor, logits]);
    return topK;
  }

  // Mock: generate random distribution
  const scores = WASTE_CATEGORIES.map((c) => ({ category: c, confidence: Math.random() }));
  const sum = scores.reduce((a, b) => a + b.confidence, 0) || 1;
  scores.forEach((s) => (s.confidence = s.confidence / sum));
  scores.sort((a, b) => b.confidence - a.confidence);
  return scores.slice(0, k);
}

function getTopKFromArray(data: Float32Array, k: number) {
  // If data is logits, assume already softmaxed in the model; otherwise softmax here.
  // We attempt softmax defensively to keep probabilities normalized.
  const max = Math.max(...Array.from(data));
  const exps = Array.from(data).map((v) => Math.exp(v - max));
  const sum = exps.reduce((a, b) => a + b, 0) || 1;
  const probs = exps.map((e) => e / sum);
  const items = probs.map((p, idx) => ({ category: WASTE_CATEGORIES[idx] ?? WASTE_CATEGORIES[0], confidence: p }));
  items.sort((a, b) => b.confidence - a.confidence);
  const topK = items.slice(0, k);
  const top1 = items.slice(0, 1);
  return { topK, top1 };
}

async function toTensor(input: string | HTMLCanvasElement, tf: any) {
  let image: HTMLImageElement | HTMLCanvasElement;
  if (typeof input === "string") {
    image = await dataUrlToImage(input);
  } else {
    image = input;
  }
  const tensor = tf.tidy(() =>
    tf.image
      .resizeBilinear(tf.browser.fromPixels(image), [224, 224])
      .expandDims(0)
      .toFloat()
      .div(255),
  );
  return tensor;
}

async function toImageElement(input: string | HTMLCanvasElement) {
  if (typeof input === 'string') {
    return await dataUrlToImage(input);
  }
  const canvas = input as HTMLCanvasElement;
  const dataUrl = canvas.toDataURL('image/png');
  return await dataUrlToImage(dataUrl);
}

async function toOnnxTensor(input: string | HTMLCanvasElement, size: number) {
  if (!ort) ort = await import('onnxruntime-web');
  let imgEl: HTMLImageElement;
  if (typeof input === 'string') imgEl = await dataUrlToImage(input);
  else {
    const dataUrl = (input as HTMLCanvasElement).toDataURL('image/png');
    imgEl = await dataUrlToImage(dataUrl);
  }
  const tmp = document.createElement('canvas');
  tmp.width = size;
  tmp.height = size;
  const ctx = tmp.getContext('2d')!;
  ctx.drawImage(imgEl, 0, 0, size, size);
  const { data } = ctx.getImageData(0, 0, size, size);
  const inputData = new Float32Array(1 * 3 * size * size);
  let o = 0;
  for (let i = 0; i < size * size; i++) inputData[o++] = data[i * 4 + 0] / 255;
  for (let i = 0; i < size * size; i++) inputData[o++] = data[i * 4 + 1] / 255;
  for (let i = 0; i < size * size; i++) inputData[o++] = data[i * 4 + 2] / 255;
  const tensor = new (ort as any).Tensor('float32', inputData, [1, 3, size, size]);
  return { tensor };
}

function dataUrlToImage(dataUrl: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = (e) => reject(e);
    img.src = dataUrl;
  });
}

