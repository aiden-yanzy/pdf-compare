import type { TextItem, NormalizedDoc, CharPosition } from "./types";

export function normalize(items: TextItem[]): NormalizedDoc {
  let text = "";
  const charMap: CharPosition[] = [];
  for (const it of items) {
    const chars = [...it.str];
    if (chars.length === 0) continue;
    const charWidth = it.width / chars.length;
    for (let c = 0; c < chars.length; c++) {
      text += chars[c];
      charMap.push({
        page: it.page,
        x: it.x + charWidth * c,
        y: it.y,
        width: charWidth,
        height: it.height,
      });
    }
  }
  return { text, charMap };
}
