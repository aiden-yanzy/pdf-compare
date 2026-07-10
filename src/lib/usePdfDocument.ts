import { useEffect, useState } from "react";
import { loadPdf } from "./pdfLoader";

export function usePdfDocument(data: ArrayBuffer | null) {
  const [doc, setDoc] = useState<any>(null);
  useEffect(() => {
    if (!data) return;
    let cancelled = false;
    loadPdf(data.slice(0)).then((d) => !cancelled && setDoc(d));
    return () => {
      cancelled = true;
    };
  }, [data]);
  return doc;
}
