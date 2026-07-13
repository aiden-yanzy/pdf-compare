import type { TextItem } from "./types";

export interface PdfTextItem {
  str: string;
  transform: number[];
  width: number;
  height: number;
}
export interface PdfPageLike {
  getViewport: (opts?: { scale?: number }) => { width: number; height: number };
  getTextContent: () => Promise<{ items: PdfTextItem[] }>;
}
export interface PdfLike {
  numPages: number;
  getPage: (n: number) => Promise<PdfPageLike>;
}

export async function extractFromDocument(doc: PdfLike): Promise<TextItem[]> {
  const out: TextItem[] = [];
  for (let p = 1; p <= doc.numPages; p++) {
    try {
      const page = await doc.getPage(p);
      const viewport = page.getViewport();
      const vpHeight = isFinite(viewport.height) ? viewport.height : 800;
      const content = await page.getTextContent();
      const items = content?.items ?? [];
      for (const it of items) {
        if (!it || typeof it.str !== "string" || !it.str) continue;
        if (!Array.isArray(it.transform)) continue;
        const x = it.transform[4];
        const yBottom = it.transform[5];
        const w = it.width ?? 0;
        const h = it.height ?? 0;
        if (!isFinite(x) || !isFinite(yBottom) || !isFinite(w) || !isFinite(h)) continue;
        const y = vpHeight - yBottom - h;
        if (!isFinite(y)) continue;
        out.push({
          str: it.str,
          page: p,
          x,
          y,
          width: w,
          height: h,
        });
      }
    } catch (e) {
      console.error(`[extractFromDocument] page ${p} failed, skipping`, e);
    }
  }
  return out;
}
