import { useEffect, useRef } from "react";
import type { Highlight } from "../core/types";
import { useCompareStore } from "../store/useCompareStore";

const BOLD: Record<Highlight["diffType"], { fill: string; stroke: string; sw: number; dash: string }> = {
  insert: { fill: "rgba(34,197,94,0.15)", stroke: "#22c55e", sw: 3, dash: "none" },
  delete: { fill: "rgba(239,68,68,0.15)", stroke: "#ef4444", sw: 3, dash: "6,4" },
  replace: { fill: "rgba(249,115,22,0.15)", stroke: "#f97316", sw: 3, dash: "4,2" },
  drift: { fill: "rgba(59,130,246,0.10)", stroke: "#3b82f6", sw: 2, dash: "4,8" },
};

const SUBTLE: Record<Highlight["diffType"], { fill: string; stroke: string; sw: number; dash: string }> = {
  insert: { fill: "rgba(34,197,94,0.25)", stroke: "transparent", sw: 0, dash: "none" },
  delete: { fill: "rgba(239,68,68,0.25)", stroke: "transparent", sw: 0, dash: "none" },
  replace: { fill: "rgba(234,179,8,0.25)", stroke: "transparent", sw: 0, dash: "none" },
  drift: { fill: "rgba(234,179,8,0.15)", stroke: "transparent", sw: 0, dash: "none" },
};

interface Props {
  page: any;
  scale: number;
  highlights: Highlight[];
  mode?: "subtle" | "bold";
}

export function PdfCanvas({ page, scale, highlights, mode = "subtle" }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const setActiveDiff = useCompareStore((s) => s.setActiveDiff);
  const activeDiffId = useCompareStore((s) => s.activeDiffId);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const viewport = page.getViewport({ scale });
    canvas.width = viewport.width;
    canvas.height = viewport.height;
    const ctx = canvas.getContext("2d")!;
    const task = page.render({ canvasContext: ctx, viewport });
    return () => task.cancel?.();
  }, [page, scale]);

  const viewport = page.getViewport({ scale });
  const styleMap = mode === "bold" ? BOLD : SUBTLE;
  return (
    <div
      className="relative"
      style={{ width: viewport.width, height: viewport.height }}
    >
      <canvas ref={canvasRef} />
      <svg
        className="absolute inset-0 pointer-events-none"
        width={viewport.width}
        height={viewport.height}
      >
        {highlights.flatMap((h) =>
          h.rects.filter(
            (r) =>
              isFinite(r.x) && isFinite(r.y) && isFinite(r.width) && isFinite(r.height)
          ).map((r, i) => {
            const s = styleMap[h.diffType];
            return (
              <rect
                key={h.diffId + i}
                x={r.x * scale}
                y={r.y * scale}
                width={r.width * scale}
                height={r.height * scale}
                fill={s.fill}
                stroke={activeDiffId === h.diffId ? "#000" : s.stroke}
                strokeWidth={activeDiffId === h.diffId ? 2 : s.sw}
                strokeDasharray={s.dash}
                rx={mode === "bold" ? 3 : 0}
                className="pointer-events-auto cursor-pointer"
                onClick={() => setActiveDiff(h.diffId)}
              />
            );
          })
        )}
      </svg>
    </div>
  );
}
