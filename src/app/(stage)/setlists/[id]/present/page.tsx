import { Suspense } from "react";
import { notFound } from "next/navigation";
import { PresentView } from "@/components/present-view";
import { getSetlist } from "@/lib/queries";

export const metadata = { title: "리허설" };

export default function PresentPage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <Suspense fallback={<p className="bg-sheet p-6 text-sm text-muted">콘티를 불러오는 중</p>}>
      <PresentContent params={params} />
    </Suspense>
  );
}

async function PresentContent({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const setlist = await getSetlist(id);
  if (!setlist) notFound();
  return <PresentView setlist={setlist} />;
}
