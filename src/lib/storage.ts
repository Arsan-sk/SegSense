import { BIN_CAPACITY, BinStatus, DEFAULT_AREAS, DEFAULT_BINS_PER_AREA, FULL_THRESHOLD, LOW_THRESHOLD, STORAGE_EVENT, STORAGE_KEY, WARNING_THRESHOLD, WasteCategory, WASTE_CATEGORIES } from "./constants";

export type ClassificationSource = "upload" | "camera";

export interface ClassificationRecord {
  id: string; // unique id
  timestamp: string; // ISO
  category: WasteCategory;
  confidence: number; // 0..1
  isCorrect: boolean;
  source: ClassificationSource;
  imageDataUrl?: string; // optional thumbnail for recent activity
}

export interface BinState {
  id: string; // e.g., "Household 1"
  area: string; // e.g., "Area A"
  capacity: number; // default BIN_CAPACITY
  count: number; // images classified in this cycle
  status: BinStatus; // derived from count/capacity
  lastUpdated: string; // ISO
  lastPickup?: string; // ISO
  history: ClassificationRecord[]; // append-only history
}

export interface AreaState {
  name: string;
  bins: BinState[];
}

export interface GlobalState {
  areas: AreaState[];
  categories: WasteCategory[];
  version: number;
}

function computeStatus(count: number, capacity: number): BinStatus {
  const ratio = capacity <= 0 ? 0 : count / capacity;
  if (ratio > FULL_THRESHOLD) return "full";
  if (ratio > WARNING_THRESHOLD) return "warning";
  if (ratio < LOW_THRESHOLD) return "low";
  return "ok";
}

function nowISO() {
  return new Date().toISOString();
}

function defaultState(): GlobalState {
  const areas: AreaState[] = DEFAULT_AREAS.map((name) => ({
    name,
    bins: Array.from({ length: DEFAULT_BINS_PER_AREA }, (_, i) => {
      const id = `Household ${i + 1}`;
      return {
        id,
        area: name,
        capacity: BIN_CAPACITY,
        count: 0,
        status: computeStatus(0, BIN_CAPACITY),
        lastUpdated: nowISO(),
        history: [],
      } as BinState;
    }),
  }));
  return {
    areas,
    categories: WASTE_CATEGORIES,
    version: 1,
  };
}

export function loadState(): GlobalState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return defaultState();
    const parsed = JSON.parse(raw) as GlobalState;
    // basic validation
    if (!parsed || !parsed.areas) return defaultState();
    return parsed;
  } catch {
    return defaultState();
  }
}

export function saveState(state: GlobalState) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  window.dispatchEvent(new CustomEvent(STORAGE_EVENT));
}

export function subscribeToStorage(cb: () => void) {
  const handler = () => cb();
  window.addEventListener(STORAGE_EVENT, handler);
  return () => window.removeEventListener(STORAGE_EVENT, handler);
}

export function upsertBin(areaName: string, binId: string, updater: (bin: BinState) => void) {
  const state = loadState();
  const area = state.areas.find((a) => a.name === areaName);
  if (!area) return;
  const bin = area.bins.find((b) => b.id === binId);
  if (!bin) return;
  updater(bin);
  bin.status = computeStatus(bin.count, bin.capacity);
  bin.lastUpdated = nowISO();
  saveState(state);
}

export function addClassification(
  areaName: string,
  binId: string,
  record: Omit<ClassificationRecord, "id" | "timestamp">,
) {
  upsertBin(areaName, binId, (bin) => {
    const newRecord: ClassificationRecord = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2)}`,
      timestamp: nowISO(),
      ...record,
    };
    bin.history.unshift(newRecord);
    bin.count = Math.min(bin.capacity, bin.count + 1);
  });
}

export function resetBin(areaName: string, binId: string) {
  upsertBin(areaName, binId, (bin) => {
    bin.count = 0;
    bin.lastPickup = nowISO();
  });
}

export function getAreas(state?: GlobalState): string[] {
  const s = state ?? loadState();
  return s.areas.map((a) => a.name);
}

export function getBins(areaName: string, state?: GlobalState): BinState[] {
  const s = state ?? loadState();
  return s.areas.find((a) => a.name === areaName)?.bins ?? [];
}

export interface StatusCounts {
  low: number;
  warning: number;
  full: number;
}

export function getStatusCountsAcrossAll(state?: GlobalState): StatusCounts {
  const s = state ?? loadState();
  const counts: StatusCounts = { low: 0, warning: 0, full: 0 };
  s.areas.forEach((a) =>
    a.bins.forEach((b) => {
      if (b.status === "low") counts.low++;
      else if (b.status === "warning") counts.warning++;
      else if (b.status === "full") counts.full++;
    }),
  );
  return counts;
}

export function getStatusCountsByArea(areaName: string, state?: GlobalState): StatusCounts {
  const bins = getBins(areaName, state);
  const counts: StatusCounts = { low: 0, warning: 0, full: 0 };
  bins.forEach((b) => {
    if (b.status === "low") counts.low++;
    else if (b.status === "warning") counts.warning++;
    else if (b.status === "full") counts.full++;
  });
  return counts;
}

export interface CompositionCounts {
  [category: string]: number;
}

export function getCompositionByArea(areaName: string, state?: GlobalState): CompositionCounts {
  const bins = getBins(areaName, state);
  const comp: CompositionCounts = {};
  WASTE_CATEGORIES.forEach((c) => (comp[c] = 0));
  bins.forEach((b) => {
    b.history.forEach((h) => {
      comp[h.category] = (comp[h.category] ?? 0) + 1;
    });
  });
  return comp;
}

export function getComplianceRateByArea(areaName: string, state?: GlobalState): number {
  const bins = getBins(areaName, state);
  let total = 0;
  let correct = 0;
  bins.forEach((b) => {
    b.history.forEach((h) => {
      total++;
      if (h.isCorrect) correct++;
    });
  });
  return total === 0 ? 0 : (correct / total) * 100;
}

export function getGlobalCompliance(state?: GlobalState): number {
  const s = state ?? loadState();
  let total = 0;
  let correct = 0;
  s.areas.forEach((a) =>
    a.bins.forEach((b) =>
      b.history.forEach((h) => {
        total++;
        if (h.isCorrect) correct++;
      }),
    ),
  );
  return total === 0 ? 0 : (correct / total) * 100;
}

