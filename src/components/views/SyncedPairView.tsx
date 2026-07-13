import { useEffect, useState, useMemo } from "react";
import { PdfCanvas } from "../PdfCanvas";
import { ScrollArea } from "../ui/scroll-area";
import { usePdfDocument } from "../../lib/usePdfDocument";
import { useCompareStore } from "../../store/useCompareStore";
import type { Highlight } from "../../core/types";
import type { PageMapping } from "../../core/align";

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

function pageHeight(heights: number[], pageNum: number): number {
  if (pageNum < 1 || pageNum > heights.length) return 200;
  return heights[pageNum - 1] || 200;
}

export function SyncedPairView({
  baseBuf,
  compareBuf,
  scale = 1.2,
}: Props) {
  const baseDoc = usePdfDocument(baseBuf);
  const cmpDoc = usePdfDocument(compareBuf);
  const highlights = useCompareStore((s) => s.result?.highlights ?? []);
  const pageMapping = useCompareStore((s) => s.result?.pageMapping);
  const base = usePages(baseDoc, scale);
  const cmp = usePages(cmpDoc, scale);

  const rows = useMemo(() => {
    if (pageMapping && pageMapping.length > 0) return pageMapping;

    const n = base.pages.length;
    const m = cmp.pages.length;
    const max = Math.max(n, m);
    const fallback: PageMapping[] = [];
    for (let i = 1; i <= max; i++) {
      fallback.push({
        basePage: i <= n ? i : 0,
        comparePage: i <= m ? i : 0,
        similarity: 0,
        label: i <= n && i <= m ? "match" : i <= n ? "removed" : "added",
      });
    }
    return fallback;
  }, [pageMapping, base.pages.length, cmp.pages.length]);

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
          {rows.map((row, idx) => {
            const baseH = pageHeight(base.heights, row.basePage);
            const cmpH = pageHeight(cmp.heights, row.comparePage);
            const rowH = Math.max(baseH, cmpH);

            return (
              <div
                key={idx}
                className="grid grid-cols-2 gap-3"
                style={{ minHeight: rowH }}
              >
                {/* base */}
                <div className="flex items-start justify-center border rounded bg-muted/10 relative">
                  {row.basePage > 0 && base.pages[row.basePage - 1] ? (
                    <PdfCanvas
                      page={base.pages[row.basePage - 1]}
                      scale={scale}
                      highlights={highlights.filter(
                        (h: Highlight) =>
                          h.side === "base" && h.page === row.basePage
                      )}
                      mode="subtle"
                    />
                  ) : row.basePage > 0 ? (
                    <div
                      className="flex items-center justify-center text-muted-foreground text-sm"
                      style={{ minHeight: rowH }}
                    >
                      加载中…
                    </div>
                  ) : (
                    <div
                      className="flex items-center justify-center text-muted-foreground text-sm"
                      style={{ minHeight: rowH }}
                    >
                      （无）
                    </div>
                  )}
                  {row.label !== "match" && (
                    <span className="absolute top-1 left-1 text-[10px] px-1 rounded bg-muted text-muted-foreground">
                      {row.label === "added" ? "新增" : row.label === "removed" ? "移除" : row.label}
                    </span>
                  )}
                </div>
                {/* compare */}
                <div className="flex items-start justify-center border rounded bg-muted/10 relative">
                  {row.comparePage > 0 && cmp.pages[row.comparePage - 1] ? (
                    <PdfCanvas
                      page={cmp.pages[row.comparePage - 1]}
                      scale={scale}
                      highlights={highlights.filter(
                        (h: Highlight) =>
                          h.side === "compare" && h.page === row.comparePage
                      )}
                      mode="subtle"
                    />
                  ) : row.comparePage > 0 ? (
                    <div
                      className="flex items-center justify-center text-muted-foreground text-sm"
                      style={{ minHeight: rowH }}
                    >
                      加载中…
                    </div>
                  ) : (
                    <div
                      className="flex items-center justify-center text-muted-foreground text-sm"
                      style={{ minHeight: rowH }}
                    >
                      （无）
                    </div>
                  )}
                  {row.label !== "match" && (
                    <span className="absolute top-1 left-1 text-[10px] px-1 rounded bg-muted text-muted-foreground">
                      {row.label === "added" ? "新增" : row.label === "removed" ? "移除" : row.label}
                    </span>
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
