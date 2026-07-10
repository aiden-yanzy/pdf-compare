import { describe, it, expect } from "vitest";
import { mapHighlights } from "../../src/core/mapper";
import type { DiffOp, NormalizedDoc } from "../../src/core/types";

function doc(len: number, page = 1): NormalizedDoc {
  return {
    text: "x".repeat(len),
    charMap: Array.from({ length: len }, (_, i) => ({
      page,
      x: i * 5,
      y: 100,
      width: 5,
      height: 10,
    })),
  };
}

describe("mapHighlights", () => {
  it("creates compare-side highlight for insert", () => {
    const ops: DiffOp[] = [
      {
        type: "insert",
        baseWords: [],
        compareWords: [{ text: "x", charStart: 0, charEnd: 1 }],
        diffId: "d0",
      },
    ];
    const hs = mapHighlights(ops, doc(1), doc(1));
    expect(hs).toHaveLength(1);
    expect(hs[0].side).toBe("compare");
    expect(hs[0].diffType).toBe("insert");
    expect(hs[0].rects.length).toBeGreaterThan(0);
  });

  it("creates base-side highlight for delete", () => {
    const ops: DiffOp[] = [
      {
        type: "delete",
        baseWords: [{ text: "x", charStart: 0, charEnd: 1 }],
        compareWords: [],
        diffId: "d0",
      },
    ];
    const hs = mapHighlights(ops, doc(1), doc(1));
    expect(hs[0].side).toBe("base");
    expect(hs[0].diffType).toBe("delete");
  });

  it("creates both-side highlights for replace", () => {
    const ops: DiffOp[] = [
      {
        type: "replace",
        baseWords: [{ text: "x", charStart: 0, charEnd: 1 }],
        compareWords: [{ text: "x", charStart: 0, charEnd: 1 }],
        diffId: "d0",
      },
    ];
    const hs = mapHighlights(ops, doc(1), doc(1));
    expect(hs.map((h) => h.side).sort()).toEqual(["base", "compare"]);
  });

  it("creates drift highlight for drifted equal", () => {
    const ops: DiffOp[] = [
      {
        type: "equal",
        baseWords: [{ text: "x", charStart: 0, charEnd: 1 }],
        compareWords: [{ text: "x", charStart: 0, charEnd: 1 }],
        drifted: true,
        basePage: 1,
        comparePage: 2,
        diffId: "d0",
      },
    ];
    const hs = mapHighlights(ops, doc(1, 1), doc(1, 2));
    expect(hs.some((h) => h.diffType === "drift")).toBe(true);
  });

  it("ignores non-drifted equal", () => {
    const ops: DiffOp[] = [
      {
        type: "equal",
        baseWords: [{ text: "x", charStart: 0, charEnd: 1 }],
        compareWords: [{ text: "x", charStart: 0, charEnd: 1 }],
        drifted: false,
        diffId: "d0",
      },
    ];
    const hs = mapHighlights(ops, doc(1), doc(1));
    expect(hs).toHaveLength(0);
  });
});
