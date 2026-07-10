import { describe, it, expect } from "vitest";
import { markDrift } from "../../src/core/drift";
import type { DiffOp, NormalizedDoc } from "../../src/core/types";

function docWithPages(pages: number[]): NormalizedDoc {
  return {
    text: "x".repeat(pages.length),
    charMap: pages.map((p) => ({ page: p, x: 0, y: 0, width: 5, height: 10 })),
  };
}

describe("markDrift", () => {
  it("marks equal block as drifted when pages differ", () => {
    const baseDoc = docWithPages([1]);
    const cmpDoc = docWithPages([2]);
    const ops: DiffOp[] = [
      {
        type: "equal",
        baseWords: [{ text: "x", charStart: 0, charEnd: 1 }],
        compareWords: [{ text: "x", charStart: 0, charEnd: 1 }],
        diffId: "d0",
      },
    ];
    const out = markDrift(ops, baseDoc, cmpDoc);
    expect(out[0].drifted).toBe(true);
    expect(out[0].basePage).toBe(1);
    expect(out[0].comparePage).toBe(2);
  });

  it("does not mark drift when pages match", () => {
    const doc = docWithPages([1]);
    const ops: DiffOp[] = [
      {
        type: "equal",
        baseWords: [{ text: "x", charStart: 0, charEnd: 1 }],
        compareWords: [{ text: "x", charStart: 0, charEnd: 1 }],
        diffId: "d0",
      },
    ];
    const out = markDrift(ops, doc, doc);
    expect(out[0].drifted).toBe(false);
  });

  it("ignores non-equal ops", () => {
    const doc = docWithPages([1]);
    const ops: DiffOp[] = [
      { type: "insert", baseWords: [], compareWords: [], diffId: "d0" },
    ];
    const out = markDrift(ops, doc, doc);
    expect(out[0].drifted).toBeUndefined();
  });
});
