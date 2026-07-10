import type { Word } from "./types";

export function tokenize(text: string, locale = "zh"): Word[] {
  const seg = new Intl.Segmenter(locale, { granularity: "word" });
  const words: Word[] = [];
  let index = 0;
  for (const { segment } of seg.segment(text)) {
    const start = index;
    index += segment.length;
    if (segment.trim().length === 0) continue;
    words.push({ text: segment, charStart: start, charEnd: index });
  }
  return words;
}
