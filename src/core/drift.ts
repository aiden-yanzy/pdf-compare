import type { DiffOp, NormalizedDoc } from "./types";

function pageOf(words: { charStart: number }[], doc: NormalizedDoc): number | undefined {
  if (words.length === 0) return undefined;
  return doc.charMap[words[0].charStart]?.page;
}

export function markDrift(
  ops: DiffOp[],
  baseDoc: NormalizedDoc,
  compareDoc: NormalizedDoc
): DiffOp[] {
  return ops.map((op) => {
    const bp = pageOf(op.baseWords, baseDoc);
    const cp = pageOf(op.compareWords, compareDoc);
    if (op.type === "equal") {
      return {
        ...op,
        basePage: bp,
        comparePage: cp,
        drifted: bp !== undefined && cp !== undefined && bp !== cp,
      };
    }
    return { ...op, basePage: bp, comparePage: cp };
  });
}
