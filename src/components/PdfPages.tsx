import { useEffect, useState } from "react";
import { PdfCanvas } from "./PdfCanvas";
import type { Highlight } from "../core/types";

interface Props {
  doc: any;
  side: "base" | "compare";
  highlights: Highlight[];
  scale?: number;
  mode?: "subtle" | "bold";
}

export function PdfPages({ doc, side, highlights, scale = 1.2, mode = "subtle" }: Props) {
  const [pages, setPages] = useState<any[]>([]);
  useEffect(() => {
    if (!doc) return;
    let cancelled = false;
    (async () => {
      const arr: any[] = [];
      for (let p = 1; p <= doc.numPages; p++) arr.push(await doc.getPage(p));
      if (!cancelled) setPages(arr);
    })();
    return () => {
      cancelled = true;
    };
  }, [doc]);

  return (
    <div className="flex flex-col items-center gap-4">
      {pages.map((page, idx) => (
          <PdfCanvas
            key={idx}
            page={page}
            scale={scale}
            highlights={highlights.filter(
              (h) => h.side === side && h.page === idx + 1
            )}
            mode={mode}
          />
      ))}
    </div>
  );
}
