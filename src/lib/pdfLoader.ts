import * as pdfjsLib from "pdfjs-dist";
import pdfWorker from "pdfjs-dist/build/pdf.worker.min.mjs?url";
import { extractFromDocument, type PdfLike } from "../core/extractor";
import type { TextItem } from "../core/types";

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorker;

export async function loadPdf(data: ArrayBuffer) {
  return pdfjsLib.getDocument({
    data,
    cMapUrl: "/pdfjs/cmaps/",
    cMapPacked: true,
    standardFontDataUrl: "/pdfjs/standard_fonts/",
  }).promise;
}

export async function extractTextItems(data: ArrayBuffer): Promise<TextItem[]> {
  const doc = await loadPdf(data);
  return extractFromDocument(doc as unknown as PdfLike);
}
