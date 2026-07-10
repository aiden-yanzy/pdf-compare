import { create } from "zustand";
import type { CompareResult } from "../core/pipeline";

export type ViewMode = "side" | "unified" | "overlay";

interface CompareState {
  result: CompareResult | null;
  activeDiffId: string | null;
  view: ViewMode;
  setResult: (r: CompareResult) => void;
  setActiveDiff: (id: string | null) => void;
  setView: (v: ViewMode) => void;
}

export const useCompareStore = create<CompareState>((set) => ({
  result: null,
  activeDiffId: null,
  view: "side",
  setResult: (result) => set({ result }),
  setActiveDiff: (activeDiffId) => set({ activeDiffId }),
  setView: (view) => set({ view }),
}));
