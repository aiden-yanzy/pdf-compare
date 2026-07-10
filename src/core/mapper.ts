import type {
  DiffOp,
  NormalizedDoc,
  Highlight,
  Word,
  CharPosition,
  Rect,
} from "./types";

function wordsToRects(
  words: Word[],
  charMap: CharPosition[]
): Map<number, Rect[]> {
  const byPage = new Map<number, Rect[]>();
  for (const w of words) {
    const rows = new Map<string, CharPosition[]>();
    for (let i = w.charStart; i < w.charEnd; i++) {
      const cp = charMap[i];
      if (!cp) continue;
      const key = `${cp.page}:${Math.round(cp.y)}`;
      if (!rows.has(key)) rows.set(key, []);
      rows.get(key)!.push(cp);
    }
    for (const [, cps] of rows) {
      const finite = cps.filter(
        (c) => isFinite(c.x) && isFinite(c.y) && isFinite(c.width) && isFinite(c.height)
      );
      if (finite.length === 0) continue;
      const page = finite[0].page;
      const minX = Math.min(...finite.map((c) => c.x));
      const maxX = Math.max(...finite.map((c) => c.x + c.width));
      const y = finite[0].y;
      const h = Math.max(...finite.map((c) => c.height));
      if (!byPage.has(page)) byPage.set(page, []);
      byPage.get(page)!.push({ x: minX, y, width: maxX - minX, height: h });
    }
  }
  return byPage;
}

function push(
  out: Highlight[],
  side: "base" | "compare",
  type: Highlight["diffType"],
  id: string,
  byPage: Map<number, Rect[]>
) {
  for (const [page, rects] of byPage) {
    out.push({ side, page, rects, diffType: type, diffId: id });
  }
}

export function mapHighlights(
  ops: DiffOp[],
  baseDoc: NormalizedDoc,
  compareDoc: NormalizedDoc
): Highlight[] {
  const out: Highlight[] = [];
  for (const op of ops) {
    if (op.type === "equal") {
      if (op.drifted) {
        push(out, "base", "drift", op.diffId, wordsToRects(op.baseWords, baseDoc.charMap));
        push(out, "compare", "drift", op.diffId, wordsToRects(op.compareWords, compareDoc.charMap));
      }
      continue;
    }
    if (op.type === "insert") {
      push(out, "compare", "insert", op.diffId, wordsToRects(op.compareWords, compareDoc.charMap));
    } else if (op.type === "delete") {
      push(out, "base", "delete", op.diffId, wordsToRects(op.baseWords, baseDoc.charMap));
    } else if (op.type === "replace") {
      push(out, "base", "replace", op.diffId, wordsToRects(op.baseWords, baseDoc.charMap));
      push(out, "compare", "replace", op.diffId, wordsToRects(op.compareWords, compareDoc.charMap));
    }
  }
  return out;
}
