import { useState, useEffect } from "react";
import { Button } from "./ui/button";
import { Card } from "./ui/card";
import { extractTextItems } from "../lib/pdfLoader";
import { comparePdfs } from "../core/pipeline";
import { useCompareStore } from "../store/useCompareStore";

function polyfillCheck() {
  const proto = ReadableStream.prototype as unknown as Record<
    string | symbol,
    unknown
  >;
  return typeof proto[Symbol.asyncIterator] === "function";
}

interface Props {
  onReady?: (base: ArrayBuffer, cmp: ArrayBuffer) => void;
}

export function UploadPanel({ onReady }: Props) {
  const setResult = useCompareStore((s) => s.setResult);
  const [baseBuf, setBaseBuf] = useState<ArrayBuffer | null>(null);
  const [cmpBuf, setCmpBuf] = useState<ArrayBuffer | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [detail, setDetail] = useState<string | null>(null);

  useEffect(() => {
    const ok = polyfillCheck();
    console.info(
      `[UploadPanel] RS.asyncIterator polyfill: ${ok ? "READY" : "MISSING"}`,
      "app version: inline-polyfill"
    );
  }, []);

  async function readFile(f: File, set: (b: ArrayBuffer) => void) {
    set(await f.arrayBuffer());
  }

  async function run() {
    if (!baseBuf || !cmpBuf) return;
    setBusy(true);
    setError(null);
    setDetail(null);
    try {
      const b = await extractTextItems(baseBuf.slice(0), "base");
      const c = await extractTextItems(cmpBuf.slice(0), "compare");
      if (b.length === 0 || c.length === 0) {
        const baseLen = b.length;
        const cmpLen = c.length;
        console.warn(
          `[UploadPanel] zero items: base=${baseLen}, cmp=${cmpLen}`
        );
        setError(
          `该 PDF 无可提取文本（可能是扫描件）。基准 ${baseLen} 项，对比 ${cmpLen} 项。` +
            (baseLen === 0 && cmpLen === 0
              ? "\n\n提示：开发者工具 Console 面板查看具体错误日志。"
              : "")
        );
        return;
      }
      console.info("[compare] running diff…");
      setResult(comparePdfs(b, c));
      console.info("[compare] done");
      onReady?.(baseBuf, cmpBuf);
    } catch (e) {
      const err = e as Error;
      const full = `${err.name ?? "Error"}: ${err.message}\n${err.stack ?? "(no stack)"}`;
      console.error("[UploadPanel] compare failed\n", full);
      setError("无法解析 PDF：" + err.message);
      setDetail(full);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card className="p-6 flex flex-col gap-4 max-w-xl mx-auto mt-10">
      <h1 className="text-xl font-semibold">
        PDF 内容对比
        <span className={`ml-2 text-xs font-normal px-1.5 py-0.5 rounded ${polyfillCheck() ? "bg-green-100 text-green-700" : "bg-red-100 text-red-700"}`}>
          {polyfillCheck() ? "polyfill OK" : "polyfill MISSING"}
        </span>
      </h1>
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
      {error && (
        <div className="flex flex-col gap-2">
          <p className="text-sm text-red-600">{error}</p>
          {detail && (
            <pre className="text-xs bg-red-50 text-red-800 border border-red-200 rounded p-2 overflow-auto max-h-48 whitespace-pre-wrap">
              {detail}
            </pre>
          )}
          <p className="text-xs text-muted-foreground">
            完整日志已输出到控制台（菜单 开发 → Web 检查器 / 右键 检查元素 →
            Console）。
          </p>
        </div>
      )}
      <Button disabled={!baseBuf || !cmpBuf || busy} onClick={run}>
        {busy ? "对比中…" : "开始对比"}
      </Button>
    </Card>
  );
}
