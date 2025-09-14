export type ModelType = "tfjs_layers_url" | "tfjs_pkg" | "onnx_classification";

export interface ModelInfo {
  id: string;
  name: string;
  type: ModelType;
  src: string; // URL for layers/onnx; npm package name for tfjs_pkg
}

// Registry of available classification models
export const models: Record<string, ModelInfo> = {
  tfjs_layers_default: { id: "tfjs_layers_default", name: "TFJS Layers (Default)", type: "tfjs_layers_url", src: "/model/model.json" },
  mobilenet_v2: { id: "mobilenet_v2", name: "MobileNetV2 (tfjs-models)", type: "tfjs_pkg", src: "@tensorflow-models/mobilenet" },
  efficientnet_lite0: { id: "efficientnet_lite0", name: "EfficientNet Lite0 (tfjs-models)", type: "tfjs_pkg", src: "@tensorflow-models/efficientnet" },
  resnet50_taco: { id: "resnet50_taco", name: "ResNet50 - TACO (ONNX)", type: "onnx_classification", src: "/model/taco_resnet50.onnx" },
  mobilenet_trashnet: { id: "mobilenet_trashnet", name: "TrashNet MobileNetV2 (TFJS)", type: "tfjs_layers_url", src: "/model/trashnet_mobilenet/model.json" },
};

const STORAGE_KEY = "segsense.model_id";
const EVENT_KEY = "segsense:model-changed";

export function getModelsList(): ModelInfo[] {
  return Object.values(models);
}

export function getSelectedModelId(): string {
  try {
    return localStorage.getItem(STORAGE_KEY) || "tfjs_layers_default";
  } catch {
    return "tfjs_layers_default";
  }
}

export function setSelectedModelId(id: string) {
  try {
    localStorage.setItem(STORAGE_KEY, id);
    window.dispatchEvent(new CustomEvent(EVENT_KEY, { detail: { id } }));
  } catch {}
}

export function subscribeSelectedModel(cb: (id: string) => void) {
  const handler = (e: any) => cb(e?.detail?.id || getSelectedModelId());
  window.addEventListener(EVENT_KEY, handler as any);
  return () => window.removeEventListener(EVENT_KEY, handler as any);
}
