import { useState } from "react";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "./components/ui/tabs";
import { UploadPanel } from "./components/UploadPanel";
import { SyncedPairView } from "./components/views/SyncedPairView";
import { UnifiedView } from "./components/views/UnifiedView";
import { OverlayView } from "./components/views/OverlayView";
import { DiffSidebar } from "./components/DiffSidebar";
import { useCompareStore, type ViewMode } from "./store/useCompareStore";

export default function App() {
  const result = useCompareStore((s) => s.result);
  const view = useCompareStore((s) => s.view);
  const setView = useCompareStore((s) => s.setView);
  const [bufs, setBufs] = useState<{
    base: ArrayBuffer;
    cmp: ArrayBuffer;
  } | null>(null);

  if (!result || !bufs) {
    return <UploadPanel onReady={(base, cmp) => setBufs({ base, cmp })} />;
  }

  return (
    <div className="flex h-screen">
      <div className="flex-1 flex flex-col p-2 min-w-0">
        <Tabs
          value={view}
          onValueChange={(v) => setView(v as ViewMode)}
          className="flex-1 flex flex-col min-h-0"
        >
          <TabsList>
            <TabsTrigger value="side">并排</TabsTrigger>
            <TabsTrigger value="unified">统一</TabsTrigger>
            <TabsTrigger value="overlay">叠加</TabsTrigger>
          </TabsList>
          <TabsContent value="side" className="flex-1 min-h-0">
            <SyncedPairView baseBuf={bufs.base} compareBuf={bufs.cmp} />
          </TabsContent>
          <TabsContent value="unified" className="flex-1 min-h-0">
            <UnifiedView />
          </TabsContent>
          <TabsContent value="overlay" className="flex-1 min-h-0">
            <OverlayView compareBuf={bufs.cmp} />
          </TabsContent>
        </Tabs>
      </div>
      <DiffSidebar />
    </div>
  );
}
