import type { TextItem, NormalizedDoc, CharPosition } from "./types";

export function normalize(items: TextItem[]): NormalizedDoc {
  let text = "";
  const charMap: CharPosition[] = [];
  for (const it of items) {
    const chars = [...it.str];
    if (chars.length === 0) continue;
    const w = isFinite(it.width) && it.width > 0 ? it.width : 1;
    const charWidth = w / chars.length;
    for (let c = 0; c < chars.length; c++) {
      text += chars[c];
      charMap.push({
        page: it.page,
        x: isFinite(it.x) ? it.x + charWidth * c : 0,
        y: isFinite(it.y) ? it.y : 0,
        width: charWidth,
        height: isFinite(it.height) ? it.height : 0,
      });
    }
  }
  return { text, charMap };
}
