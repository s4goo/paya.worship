import { Suspense } from "react";
import { ButtonLink } from "@/components/button";
import { PageFallback } from "@/components/page-fallback";
import { PageHeader } from "@/components/page-header";
import { SongList } from "@/components/song-list";
import { listSongs } from "@/lib/queries";

export const metadata = { title: "곡" };

export default function SongsPage() {
  return (
    <Suspense fallback={<PageFallback label="곡을 불러오는 중" />}>
      <SongsContent />
    </Suspense>
  );
}

async function SongsContent() {
  const songs = await listSongs();
  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="라이브러리"
        title="곡"
        description="곡에는 악보 파일만 올립니다. 절과 코러스는 순서를 정할 때 쓰고, 예배 키는 콘티에서 바꿉니다."
        actions={<ButtonLink href="/songs/new">새 곡</ButtonLink>}
      />
      <SongList songs={songs} />
    </div>
  );
}
