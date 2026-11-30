import { Suspense } from "react";
import { ButtonLink } from "@/components/button";
import { PageFallback } from "@/components/page-fallback";
import { PageHeader } from "@/components/page-header";
import { SetlistCard } from "@/components/setlist-card";
import { formatServiceDate } from "@/lib/format";
import { getHomeBoard } from "@/lib/queries";
import type { SetlistSummary } from "@/lib/types";

export default function HomePage() {
  return (
    <Suspense fallback={<PageFallback label="오늘 콘티를 불러오는 중" />}>
      <HomeContent />
    </Suspense>
  );
}

async function HomeContent() {
  const board = await getHomeBoard();

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow={formatServiceDate(board.today)}
        title="예배 준비"
        description={`곡 ${board.songCount}개, 콘티 ${board.setlistCount}개. 곡과 악보는 이 컴퓨터의 data 폴더에 있습니다.`}
        actions={
          <>
            <ButtonLink href="/songs/new" tone="ghost">
              곡 추가
            </ButtonLink>
            <ButtonLink href="/setlists/new">콘티 만들기</ButtonLink>
          </>
        }
      />

      <SetlistGroup title="오늘" empty="오늘 날짜의 콘티는 없습니다." setlists={board.todaySetlists} />
      <SetlistGroup title="다음 예배" empty="다가오는 콘티가 없습니다." setlists={board.nextSetlists} />
      {board.recentSetlists.length > 0 ? <SetlistGroup title="지난 콘티" empty="" setlists={board.recentSetlists} /> : null}
    </div>
  );
}

function SetlistGroup({ title, empty, setlists }: { title: string; empty: string; setlists: SetlistSummary[] }) {
  return (
    <section>
      <h2 className="text-sm font-semibold">{title}</h2>
      {setlists.length === 0 ? <p className="mt-2 text-sm text-muted">{empty}</p> : null}
      {setlists.map((setlist) => (
        <SetlistCard key={setlist.id} setlist={setlist} />
      ))}
    </section>
  );
}
