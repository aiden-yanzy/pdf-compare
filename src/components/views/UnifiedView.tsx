import { useMemo } from "react";
import { useCompareStore } from "../../store/useCompareStore";
import { ScrollArea } from "../ui/scroll-area";
import type { DiffOp } from "../../core/types";

function opPage(op: DiffOp): number {
  return op.basePage ?? op.comparePage ?? 0;
}

function baseText(op: DiffOp): string {
  return op.baseWords.map((w) => w.text).join("");
}

function cmpText(op: DiffOp): string {
  return op.compareWords.map((w) => w.text).join("");
}

export function UnifiedView() {
  const ops = useCompareStore((s) => s.result?.ops ?? []);
  const setActiveDiff = useCompareStore((s) => s.setActiveDiff);

  const pages = useMemo(() => {
    const groups: { page: number; ops: DiffOp[] }[] = [];
    for (const op of ops) {
      const p = opPage(op);
      if (p === 0) continue;
      const last = groups[groups.length - 1];
      if (last && last.page === p) {
        last.ops.push(op);
      } else {
        groups.push({ page: p, ops: [op] });
      }
    }
    return groups;
  }, [ops]);

  return (
    <ScrollArea className="h-full">
      <div className="max-w-3xl mx-auto p-4 space-y-4">
        {pages.map(({ page, ops }) => (
          <div key={page} className="border rounded-lg overflow-hidden shadow-sm">
            <div className="bg-muted/50 px-4 py-2 border-b text-sm font-medium text-muted-foreground">
              第 {page} 页
            </div>
            <div className="p-4 text-sm leading-7 whitespace-pre-wrap break-all font-sans">
              {ops.map((op) => {
                const b = baseText(op);
                const c = cmpText(op);

                if (op.type === "equal") {
                  if (op.drifted) {
                    return (
                      <span
                        key={op.diffId}
                        className="rounded cursor-pointer"
                        style={{ background: "rgba(59,130,246,0.12)" }}
                        title={`位置漂移 → 对比第${op.comparePage}页`}
                        onClick={() => setActiveDiff(op.diffId)}
                      >
                        {b}
                      </span>
                    );
                  }
                  return <span key={op.diffId}>{b}</span>;
                }

                if (op.type === "delete") {
                  return (
                    <span
                      key={op.diffId}
                      className="rounded cursor-pointer"
                      style={{ background: "rgba(239,68,68,0.12)" }}
                      onClick={() => setActiveDiff(op.diffId)}
                    >
                      <span className="line-through opacity-70">{b}</span>
                    </span>
                  );
                }

                if (op.type === "insert") {
                  return (
                    <span
                      key={op.diffId}
                      className="rounded cursor-pointer"
                      style={{ background: "rgba(34,197,94,0.12)" }}
                      onClick={() => setActiveDiff(op.diffId)}
                    >
                      {c}
                    </span>
                  );
                }

                return (
                  <span
                    key={op.diffId}
                    className="rounded cursor-pointer"
                    style={{ background: "rgba(249,115,22,0.10)" }}
                    onClick={() => setActiveDiff(op.diffId)}
                  >
                    <span className="line-through opacity-70">{b}</span>
                    <span className="mx-0.5 text-muted-foreground">→</span>
                    <span>{c}</span>
                  </span>
                );
              })}
            </div>
          </div>
        ))}
      </div>
    </ScrollArea>
  );
}
