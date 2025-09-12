// Global constants and thresholds for SegSenseAI
export const DEFAULT_AREAS = ["Area A", "Area B", "Area C"] as const;
export const DEFAULT_BINS_PER_AREA = 10;

// Bin capacity definitions
export const BIN_CAPACITY = 20; // images per bin

// Status thresholds (as ratios 0..1)
export const LOW_THRESHOLD = 0.25;       // below 25%
export const WARNING_THRESHOLD = 0.7;    // above 70%
export const FULL_THRESHOLD = 0.9;       // above 90%

export type WasteCategory =
  | "Biodegradable"
  | "Plastic"
  | "Metal"
  | "Paper"
  | "Glass"
  | "Hazardous";

export const WASTE_CATEGORIES: WasteCategory[] = [
  "Biodegradable",
  "Plastic",
  "Metal",
  "Paper",
  "Glass",
  "Hazardous",
];

export type BinStatus = "low" | "warning" | "full" | "ok";

export const STORAGE_KEY = "segsense.state.v1";
export const STORAGE_EVENT = "segsense:storage-updated";
