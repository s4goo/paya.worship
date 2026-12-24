import { Suspense } from "react";
import { notFound } from "next/navigation";
import { PageFallback } from "@/components/page-fallback";
import { SongEditor } from "@/components/song-editor";
import { getSong } from "@/lib/queries";
import { listNames } from "@/lib/directory";

export const metadata = { title: "곡 편집" };

export default function SongPage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <Suspense fallback={<PageFallback label="곡을 불러오는 중" />}>
      <SongContent params={params} />
    </Suspense>
  );
}

async function SongContent({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const song = await getSong(id);
  if (!song) notFound();
  return <SongEditor song={song} artists={listNames("artist").map((entry) => entry.name)} />;
}
