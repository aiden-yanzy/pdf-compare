import { describe, it, expect, beforeEach } from "vitest";
import { useCompareStore } from "../../src/store/useCompareStore";
import type { CompareResult } from "../../src/core/pipeline";

const emptyResult: CompareResult = {
  ops: [],
  highlights: [],
  baseText: "",
  compareText: "",
  stats: { insert: 0, delete: 0, replace: 0, drift: 0 },
};

describe("useCompareStore", () => {
  beforeEach(() => {
    useCompareStore.setState({ result: null, activeDiffId: null, view: "side" });
  });

  it("stores compare result", () => {
    useCompareStore.getState().setResult(emptyResult);
    expect(useCompareStore.getState().result).toBe(emptyResult);
  });

  it("sets active diff id", () => {
    useCompareStore.getState().setActiveDiff("d5");
    expect(useCompareStore.getState().activeDiffId).toBe("d5");
  });

  it("switches view", () => {
    useCompareStore.getState().setView("unified");
    expect(useCompareStore.getState().view).toBe("unified");
  });
});
