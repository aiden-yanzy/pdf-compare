import { useCompareStore } from "../store/useCompareStore";
import { Badge } from "./ui/badge";
import { ScrollArea } from "./ui/scroll-area";

const LABEL: Record<string, string> = {
  insert: "新增",
  delete: "删除",
  replace: "修改",
  drift: "漂移",
};
const CLS: Record<string, string> = {
  insert: "bg-green-100 text-green-700",
  delete: "bg-red-100 text-red-700",
  replace: "bg-yellow-100 text-yellow-700",
  drift: "bg-amber-100 text-amber-700",
};

export function DiffSidebar() {
  const result = useCompareStore((s) => s.result);
  const setActiveDiff = useCompareStore((s) => s.setActiveDiff);
  const activeDiffId = useCompareStore((s) => s.activeDiffId);
  if (!result) return null;
  const { stats, ops } = result;

  const items = ops.filter((o) => o.type !== "equal" || o.drifted);

  return (
    <div className="w-64 border-l flex flex-col h-full">
      <div className="p-3 flex gap-2 flex-wrap border-b">
        <Badge className="bg-green-100 text-green-700">+{stats.insert}</Badge>
        <Badge className="bg-red-100 text-red-700">-{stats.delete}</Badge>
        <Badge className="bg-yellow-100 text-yellow-700">~{stats.replace}</Badge>
        <Badge className="bg-amber-100 text-amber-700">⇄{stats.drift}</Badge>
      </div>
      <ScrollArea className="flex-1">
        {items.map((op) => {
          const kind = op.type === "equal" ? "drift" : op.type;
          const preview = (
            op.baseWords.map((w) => w.text).join("") ||
            op.compareWords.map((w) => w.text).join("")
          ).slice(0, 30);
          return (
            <button
              key={op.diffId}
              className={`block w-full text-left px-3 py-2 text-xs border-b hover:bg-muted ${
                activeDiffId === op.diffId ? "bg-muted" : ""
              }`}
              onClick={() => setActiveDiff(op.diffId)}
            >
              <span className={`inline-block px-1 rounded mr-2 ${CLS[kind]}`}>
                {LABEL[kind]}
              </span>
              {preview}
            </button>
          );
        })}
      </ScrollArea>
    </div>
  );
}
