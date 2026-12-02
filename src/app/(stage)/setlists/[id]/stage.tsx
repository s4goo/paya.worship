import { Suspense } from "react";
import { notFound } from "next/navigation";
import { PresentView, type StageMode } from "@/components/present-view";
import { getSetlist } from "@/lib/queries";

type StageProps = { params: Promise<{ id: string }>; mode: StageMode };

export function SetlistStage({ params, mode }: StageProps) {
  return (
    <Suspense fallback={<p className="bg-sheet p-6 text-sm text-muted">콘티를 불러오는 중</p>}>
      <StageContent params={params} mode={mode} />
    </Suspense>
  );
}

async function StageContent({ params, mode }: StageProps) {
  const { id } = await params;
  const setlist = await getSetlist(id);
  if (!setlist) notFound();
  return <PresentView setlist={setlist} mode={mode} />;
}
