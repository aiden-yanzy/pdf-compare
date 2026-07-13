import type { TextItem, DiffOp, Highlight } from "./types";
import { normalize } from "./normalizer";
import { tokenize } from "./tokenizer";
import { diffWords } from "./diff";
import { markDrift } from "./drift";
import { mapHighlights } from "./mapper";
import { alignPages, type PageMapping } from "./align";

export interface CompareStats {
  insert: number;
  delete: number;
  replace: number;
  drift: number;
}
export interface CompareResult {
  ops: DiffOp[];
  highlights: Highlight[];
  stats: CompareStats;
  baseText: string;
  compareText: string;
  pageMapping: PageMapping[] | null;
}

export function comparePdfs(
  baseItems: TextItem[],
  compareItems: TextItem[]
): CompareResult {
  const baseDoc = normalize(baseItems);
  const compareDoc = normalize(compareItems);
  const baseWords = tokenize(baseDoc.text);
  const compareWords = tokenize(compareDoc.text);
  let ops = diffWords(baseWords, compareWords);
  ops = markDrift(ops, baseDoc, compareDoc);
  const highlights = mapHighlights(ops, baseDoc, compareDoc);
  const pageMapping = alignPages(baseItems, compareItems);
  const stats: CompareStats = { insert: 0, delete: 0, replace: 0, drift: 0 };
  for (const op of ops) {
    if (op.type === "insert") stats.insert++;
    else if (op.type === "delete") stats.delete++;
    else if (op.type === "replace") stats.replace++;
    else if (op.type === "equal" && op.drifted) stats.drift++;
  }
  return {
    ops,
    highlights,
    stats,
    baseText: baseDoc.text,
    compareText: compareDoc.text,
    pageMapping,
  };
}
