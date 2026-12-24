import { Suspense } from "react";
import { notFound } from "next/navigation";
import { PageFallback } from "@/components/page-fallback";
import { SetlistEditor } from "@/components/setlist-editor";
import { getSetlist, listSongOptions } from "@/lib/queries";
import { listNames } from "@/lib/directory";

export const metadata = { title: "콘티 편집" };

export default function SetlistPage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <Suspense fallback={<PageFallback label="콘티를 불러오는 중" />}>
      <SetlistContent params={params} />
    </Suspense>
  );
}

async function SetlistContent({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [setlist, songs] = await Promise.all([getSetlist(id), listSongOptions()]);
  if (!setlist) notFound();
  return <SetlistEditor setlist={setlist} songs={songs} members={listNames("member").map((entry) => entry.name)} leaders={listNames("leader").map((entry) => entry.name)} />;
}
