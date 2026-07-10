import "./streamPolyfill";
import * as pdfjsLib from "pdfjs-dist";
import PdfWorker from "pdfjs-dist/build/pdf.worker.min.mjs?worker";
import { extractFromDocument, type PdfLike } from "../core/extractor";
import type { TextItem } from "../core/types";

pdfjsLib.GlobalWorkerOptions.workerPort = new PdfWorker();
console.info("[pdfLoader] pdf.js version:", pdfjsLib.version, "worker: bundled ?worker port");

export async function loadPdf(data: ArrayBuffer) {
  return pdfjsLib.getDocument({
    data,
    cMapUrl: "/pdfjs/cmaps/",
    cMapPacked: true,
    standardFontDataUrl: "/pdfjs/standard_fonts/",
    disableFontFace: true,
    useSystemFonts: false,
  }).promise;
}

export async function extractTextItems(
  data: ArrayBuffer,
  label = "pdf"
): Promise<TextItem[]> {
  console.info(`[extract:${label}] start, bytes=${data.byteLength}`);
  let doc: Awaited<ReturnType<typeof loadPdf>>;
  try {
    doc = await loadPdf(data);
  } catch (e) {
    console.error(`[extract:${label}] getDocument failed`, e);
    throw new Error(`[${label}] 加载文档失败: ${(e as Error).message}`);
  }
  console.info(`[extract:${label}] loaded, numPages=${doc.numPages}`);
  try {
    const items = await extractFromDocument(doc as unknown as PdfLike);
    console.info(`[extract:${label}] done, textItems=${items.length}`);
    return items;
  } catch (e) {
    console.error(`[extract:${label}] extractFromDocument failed`, e);
    throw new Error(`[${label}] 提取文本失败: ${(e as Error).message}`);
  }
}
