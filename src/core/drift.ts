import type { DiffOp, NormalizedDoc } from "./types";

export function markDrift(
  ops: DiffOp[],
  baseDoc: NormalizedDoc,
  compareDoc: NormalizedDoc
): DiffOp[] {
  return ops.map((op) => {
    if (op.type !== "equal") return op;
    const bw = op.baseWords[0];
    const cw = op.compareWords[0];
    if (!bw || !cw) return { ...op, drifted: false };
    const basePage = baseDoc.charMap[bw.charStart]?.page;
    const comparePage = compareDoc.charMap[cw.charStart]?.page;
    return {
      ...op,
      basePage,
      comparePage,
      drifted:
        basePage !== undefined &&
        comparePage !== undefined &&
        basePage !== comparePage,
    };
  });
}
