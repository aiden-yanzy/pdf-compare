import { useState } from "react";
import { Button } from "./ui/button";
import { Card } from "./ui/card";
import { extractTextItems } from "../lib/pdfLoader";
import { comparePdfs } from "../core/pipeline";
import { useCompareStore } from "../store/useCompareStore";

interface Props {
  onReady?: (base: ArrayBuffer, cmp: ArrayBuffer) => void;
}

export function UploadPanel({ onReady }: Props) {
  const setResult = useCompareStore((s) => s.setResult);
  const [baseBuf, setBaseBuf] = useState<ArrayBuffer | null>(null);
  const [cmpBuf, setCmpBuf] = useState<ArrayBuffer | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function readFile(f: File, set: (b: ArrayBuffer) => void) {
    set(await f.arrayBuffer());
  }

  async function run() {
    if (!baseBuf || !cmpBuf) return;
    setBusy(true);
    setError(null);
    try {
      const [b, c] = await Promise.all([
        extractTextItems(baseBuf.slice(0)),
        extractTextItems(cmpBuf.slice(0)),
      ]);
      if (b.length === 0 || c.length === 0) {
        setError(
          "该 PDF 无可提取文本（可能是扫描件），本工具不支持图片文字对比。"
        );
        return;
      }
      setResult(comparePdfs(b, c));
      onReady?.(baseBuf, cmpBuf);
    } catch (e) {
      setError("无法解析 PDF：" + (e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card className="p-6 flex flex-col gap-4 max-w-xl mx-auto mt-10">
      <h1 className="text-xl font-semibold">PDF 内容对比</h1>
      <label className="flex flex-col gap-1">
        <span className="text-sm text-muted-foreground">基准 PDF</span>
        <input
          type="file"
          accept="application/pdf"
          onChange={(e) =>
            e.target.files?.[0] && readFile(e.target.files[0], setBaseBuf)
          }
        />
      </label>
      <label className="flex flex-col gap-1">
        <span className="text-sm text-muted-foreground">对比 PDF</span>
        <input
          type="file"
          accept="application/pdf"
          onChange={(e) =>
            e.target.files?.[0] && readFile(e.target.files[0], setCmpBuf)
          }
        />
      </label>
      {error && <p className="text-sm text-red-600">{error}</p>}
      <Button disabled={!baseBuf || !cmpBuf || busy} onClick={run}>
        {busy ? "对比中…" : "开始对比"}
      </Button>
    </Card>
  );
}
