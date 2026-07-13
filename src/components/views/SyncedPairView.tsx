import { useEffect, useState, useMemo } from "react";
import { PdfCanvas } from "../PdfCanvas";
import { ScrollArea } from "../ui/scroll-area";
import { usePdfDocument } from "../../lib/usePdfDocument";
import { useCompareStore } from "../../store/useCompareStore";
import type { Highlight } from "../../core/types";

interface Props {
  baseBuf: ArrayBuffer;
  compareBuf: ArrayBuffer;
  scale?: number;
}

function usePages(doc: any, scale: number) {
  const [pages, setPages] = useState<any[]>([]);
  useEffect(() => {
    if (!doc) return;
    let cancelled = false;
    (async () => {
      const arr: any[] = [];
      for (let p = 1; p <= doc.numPages; p++) {
        arr.push(await doc.getPage(p));
      }
      if (!cancelled) setPages(arr);
    })();
    return () => {
      cancelled = true;
    };
  }, [doc]);
  const heights = useMemo(
    () => pages.map((p) => p.getViewport({ scale }).height || 0),
    [pages, scale]
  );
  return { pages, heights };
}

export function SyncedPairView({
  baseBuf,
  compareBuf,
  scale = 1.2,
}: Props) {
  const baseDoc = usePdfDocument(baseBuf);
  const cmpDoc = usePdfDocument(compareBuf);
  const highlights = useCompareStore((s) => s.result?.highlights ?? []);
  const base = usePages(baseDoc, scale);
  const cmp = usePages(cmpDoc, scale);
  const maxPages = Math.max(base.pages.length, cmp.pages.length);

  return (
    <ScrollArea className="h-full border rounded">
      <div className="p-2">
        <div className="grid grid-cols-2 gap-3 mb-2 sticky top-0 bg-background z-10 pb-1 border-b">
          <div className="text-xs text-muted-foreground text-center font-medium">
            基准
          </div>
          <div className="text-xs text-muted-foreground text-center font-medium">
            对比
          </div>
        </div>
        <div className="flex flex-col gap-2">
          {Array.from({ length: maxPages }, (_, i) => {
            const baseH = base.heights[i] || 0;
            const cmpH = cmp.heights[i] || 0;
            const rowH = Math.max(baseH, cmpH) || 200;
            return (
              <div
                key={i}
                className="grid grid-cols-2 gap-3"
                style={{ minHeight: rowH }}
              >
                {/* base */}
                <div className="flex items-start justify-center border rounded bg-muted/10">
                  {base.pages[i] ? (
                    <PdfCanvas
                      page={base.pages[i]}
                      scale={scale}
                      highlights={highlights.filter(
                        (h: Highlight) =>
                          h.side === "base" && h.page === i + 1
                      )}
                      mode="subtle"
                    />
                  ) : (
                    <div
                      className="flex items-center justify-center text-muted-foreground text-sm"
                      style={{ minHeight: rowH }}
                    >
                      第 {i + 1} 页（无）
                    </div>
                  )}
                </div>
                {/* compare */}
                <div className="flex items-start justify-center border rounded bg-muted/10">
                  {cmp.pages[i] ? (
                    <PdfCanvas
                      page={cmp.pages[i]}
                      scale={scale}
                      highlights={highlights.filter(
                        (h: Highlight) =>
                          h.side === "compare" && h.page === i + 1
                      )}
                      mode="subtle"
                    />
                  ) : (
                    <div
                      className="flex items-center justify-center text-muted-foreground text-sm"
                      style={{ minHeight: rowH }}
                    >
                      第 {i + 1} 页（无）
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </ScrollArea>
  );
}
