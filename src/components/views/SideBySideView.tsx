import { PdfPages } from "../PdfPages";
import { ScrollArea } from "../ui/scroll-area";
import { usePdfDocument } from "../../lib/usePdfDocument";
import { useCompareStore } from "../../store/useCompareStore";

interface Props {
  baseBuf: ArrayBuffer;
  compareBuf: ArrayBuffer;
}

export function SideBySideView({ baseBuf, compareBuf }: Props) {
  const baseDoc = usePdfDocument(baseBuf);
  const cmpDoc = usePdfDocument(compareBuf);
  const highlights = useCompareStore((s) => s.result?.highlights ?? []);

  return (
    <div className="grid grid-cols-2 gap-2 h-full">
      <ScrollArea className="border rounded h-full">
        <div className="p-2 text-xs text-muted-foreground sticky top-0 bg-background z-10">
          基准
        </div>
        {baseDoc && (
          <PdfPages doc={baseDoc} side="base" highlights={highlights} />
        )}
      </ScrollArea>
      <ScrollArea className="border rounded h-full">
        <div className="p-2 text-xs text-muted-foreground sticky top-0 bg-background z-10">
          对比
        </div>
        {cmpDoc && (
          <PdfPages doc={cmpDoc} side="compare" highlights={highlights} />
        )}
      </ScrollArea>
    </div>
  );
}
