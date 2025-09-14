import { WasteCategory, WASTE_CATEGORIES } from "./constants";

// Optional TF.js integration (lazy). We keep it optional to avoid bloating the bundle if unused.
let tf: any | null = null;
let model: any | null = null;

export interface ClassifierOptions {
  mode?: "mock" | "tfjs";
  modelUrl?: string; // e.g., "/model/model.json"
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
  if (opts.mode === "tfjs" && opts.modelUrl) {
    if (!tf) {
      tf = await import("@tensorflow/tfjs");
    }
    model = await tf.loadLayersModel(opts.modelUrl);
  }
}

// Predict from a base64 image (data URL) or HTMLCanvasElement (ROI)
export async function predict(
  input: string | HTMLCanvasElement,
  opts: ClassifierOptions = {},
): Promise<ClassifierResult> {
  if (opts.mode === "tfjs" && model && tf) {
    // TF.js pipeline (adjust preprocessing as per your trained model)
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

function dataUrlToImage(dataUrl: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = (e) => reject(e);
    img.src = dataUrl;
  });
}

