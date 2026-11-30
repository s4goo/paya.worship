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
        description="곡마다 섹션과 코드, 악보를 저장합니다. 예배에서 쓸 키는 콘티에서 바꿉니다."
        actions={<ButtonLink href="/songs/new">새 곡</ButtonLink>}
      />
      <SongList songs={songs} />
    </div>
  );
}
