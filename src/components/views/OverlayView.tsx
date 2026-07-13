import { PdfPages } from "../PdfPages";
import { ScrollArea } from "../ui/scroll-area";
import { usePdfDocument } from "../../lib/usePdfDocument";
import { useCompareStore } from "../../store/useCompareStore";

interface Props {
  compareBuf: ArrayBuffer;
}

export function OverlayView({ compareBuf }: Props) {
  const cmpDoc = usePdfDocument(compareBuf);
  const highlights = useCompareStore((s) => s.result?.highlights ?? []);
  return (
    <ScrollArea className="h-full border rounded">
      {cmpDoc && (
        <PdfPages doc={cmpDoc} side="compare" highlights={highlights} mode="subtle" />
      )}
    </ScrollArea>
  );
}
