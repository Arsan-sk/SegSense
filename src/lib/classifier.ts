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
    // Example TF.js pipeline (adjust preprocessing as per your trained model)
    const imgTensor = await toTensor(input, tf);
    const logits = model.predict(imgTensor) as any;
    const data = (await logits.data()) as Float32Array;
    const argMaxIndex = data.indexOf(Math.max(...Array.from(data)));
    const category = WASTE_CATEGORIES[argMaxIndex] ?? WASTE_CATEGORIES[0];
    const maxProb = Math.max(...Array.from(data));
    tf.dispose([imgTensor, logits]);
    return { category, confidence: maxProb };
  }
  // Mock mode (fallback)
  const category = WASTE_CATEGORIES[Math.floor(Math.random() * WASTE_CATEGORIES.length)];
  const confidence = 0.7 + Math.random() * 0.3;
  return { category, confidence };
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

