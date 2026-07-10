import { useEffect, useRef } from "react";
import type { Highlight } from "../core/types";
import { useCompareStore } from "../store/useCompareStore";

const COLORS: Record<Highlight["diffType"], string> = {
  insert: "rgba(34,197,94,0.35)",
  delete: "rgba(239,68,68,0.35)",
  replace: "rgba(234,179,8,0.35)",
  drift: "rgba(234,179,8,0.25)",
};

interface Props {
  page: any;
  scale: number;
  highlights: Highlight[];
}

export function PdfCanvas({ page, scale, highlights }: Props) {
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
          ).map((r, i) => (
            <rect
              key={h.diffId + i}
              x={r.x * scale}
              y={r.y * scale}
              width={r.width * scale}
              height={r.height * scale}
              fill={COLORS[h.diffType]}
              stroke={activeDiffId === h.diffId ? "#000" : "transparent"}
              strokeWidth={1}
              className="pointer-events-auto cursor-pointer"
              onClick={() => setActiveDiff(h.diffId)}
            />
          ))
        )}
      </svg>
    </div>
  );
}
