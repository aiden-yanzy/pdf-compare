import type { TextItem } from "./types";

export interface PdfTextItem {
  str: string;
  transform: number[];
  width: number;
  height: number;
}
export interface PdfPageLike {
  getViewport: (opts?: { scale?: number }) => { height: number };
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
      const content = await page.getTextContent();
      const items = content?.items ?? [];
      for (const it of items) {
        if (!it || typeof it.str !== "string" || !it.str) continue;
        if (!Array.isArray(it.transform)) continue;
        const x = it.transform[4];
        const yBottom = it.transform[5];
        const y = viewport.height - yBottom - it.height;
        out.push({
          str: it.str,
          page: p,
          x,
          y,
          width: it.width,
          height: it.height,
        });
      }
    } catch (e) {
      console.error(`[extractFromDocument] page ${p} failed, skipping`, e);
    }
  }
  return out;
}
