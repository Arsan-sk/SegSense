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

// Base categories used throughout the app. Keep order stable for model indices.
export const WASTE_CATEGORIES: WasteCategory[] = [
  "Biodegradable",
  "Plastic",
  "Metal",
  "Paper",
  "Glass",
  "Hazardous",
];

// Optional extended label synonyms coming from general models. These map to the above set.
export const LABEL_SYNONYMS: Record<string, WasteCategory> = {
  // plastics
  plastic: "Plastic",
  bottle: "Plastic",
  packet: "Plastic",
  pet: "Plastic",
  poly: "Plastic",
  // glass
  glass: "Glass",
  jar: "Glass",
  cup: "Glass",
  wine: "Glass",
  // metal
  can: "Metal",
  aluminium: "Metal",
  aluminum: "Metal",
  steel: "Metal",
  tin: "Metal",
  // paper/card
  paper: "Paper",
  cardboard: "Paper",
  carton: "Paper",
  newspaper: "Paper",
  book: "Paper",
  paperboard: "Paper",
  // organics
  organic: "Biodegradable",
  food: "Biodegradable",
  banana: "Biodegradable",
  apple: "Biodegradable",
  vegetable: "Biodegradable",
  fruit: "Biodegradable",
  compost: "Biodegradable",
  // hazardous / e-waste
  battery: "Hazardous",
  electronics: "Hazardous",
  phone: "Hazardous",
  laptop: "Hazardous",
  circuit: "Hazardous",
  pcb: "Hazardous",
  // textile -> map to Plastic bucket by default
  textile: "Plastic",
  fabric: "Plastic",
  cloth: "Plastic",
  clothes: "Plastic",
  denim: "Plastic",
  jeans: "Plastic",
};

export type BinStatus = "low" | "warning" | "full" | "ok";

export const STORAGE_KEY = "segsense.state.v1";
export const STORAGE_EVENT = "segsense:storage-updated";
