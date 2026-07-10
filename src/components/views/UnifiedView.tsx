import { useCompareStore } from "../../store/useCompareStore";
import { ScrollArea } from "../ui/scroll-area";

export function UnifiedView() {
  const ops = useCompareStore((s) => s.result?.ops ?? []);
  const setActiveDiff = useCompareStore((s) => s.setActiveDiff);

  return (
    <ScrollArea className="h-full border rounded p-4 font-mono text-sm leading-6">
      {ops.map((op) => {
        const baseText = op.baseWords.map((w) => w.text).join("");
        const cmpText = op.compareWords.map((w) => w.text).join("");
        if (op.type === "equal") {
          if (op.drifted) {
            return (
              <span
                key={op.diffId}
                className="bg-yellow-100 cursor-pointer"
                title={`位置漂移：第${op.basePage}页 → 第${op.comparePage}页`}
                onClick={() => setActiveDiff(op.diffId)}
              >
                {baseText}
              </span>
            );
          }
          return <span key={op.diffId}>{baseText}</span>;
        }
        return (
          <span
            key={op.diffId}
            className="cursor-pointer"
            onClick={() => setActiveDiff(op.diffId)}
          >
            {(op.type === "delete" || op.type === "replace") && (
              <span className="bg-red-100 line-through text-red-700">
                {baseText}
              </span>
            )}
            {(op.type === "insert" || op.type === "replace") && (
              <span className="bg-green-100 text-green-700">{cmpText}</span>
            )}
          </span>
        );
      })}
    </ScrollArea>
  );
}
