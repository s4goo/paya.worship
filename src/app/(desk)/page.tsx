import { Suspense } from "react";
import { ButtonLink } from "@/components/button";
import { PageFallback } from "@/components/page-fallback";
import { SetlistCard } from "@/components/setlist-card";
import { formatServiceDate } from "@/lib/format";
import { getHomeBoard } from "@/lib/queries";
import type { HomeBoard, SetlistSummary } from "@/lib/types";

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
    <>
      <div className="device-phone">
        <PhoneHome board={board} />
      </div>
      <div className="device-tablet">
        <TabletHome board={board} />
      </div>
      <div className="device-desktop">
        <DesktopDashboard board={board} />
      </div>
    </>
  );
}

function HomeActions() {
  return (
    <>
      <ButtonLink href="/songs/new" tone="ghost">
        곡 추가
      </ButtonLink>
      <ButtonLink href="/setlists/new">콘티 만들기</ButtonLink>
    </>
  );
}

function PhoneHome({ board }: { board: HomeBoard }) {
  return (
    <div className="space-y-8">
      <header className="border-b border-line pb-5">
        <p className="text-sm text-muted">{formatServiceDate(board.today)}</p>
        <h1 className="text-2xl font-semibold">예배 준비</h1>
        <p className="mt-2 text-sm leading-6 text-muted">
          곡 {board.songCount}개, 콘티 {board.setlistCount}개
        </p>
        <div className="mt-4 grid grid-cols-2 gap-2 [&>a]:w-full">
          <HomeActions />
        </div>
      </header>
      <SetlistGroup title="오늘" empty="오늘 날짜의 콘티는 없습니다." setlists={board.todaySetlists} />
      <SetlistGroup title="다음 예배" empty="다가오는 콘티가 없습니다." setlists={board.nextSetlists} />
      {board.recentSetlists.length > 0 ? <SetlistGroup title="지난 콘티" empty="" setlists={board.recentSetlists} /> : null}
    </div>
  );
}

function TabletHome({ board }: { board: HomeBoard }) {
  return (
    <div>
      <header className="flex items-end justify-between gap-4 border-b border-line pb-5">
        <div>
          <p className="text-sm text-muted">{formatServiceDate(board.today)}</p>
          <h1 className="text-3xl font-semibold">예배 준비</h1>
        </div>
        <div className="flex gap-2">
          <HomeActions />
        </div>
      </header>
      <div className="mt-6 grid grid-cols-2 gap-8">
        <SetlistGroup title="오늘" empty="오늘 날짜의 콘티는 없습니다." setlists={board.todaySetlists} />
        <SetlistGroup title="다음 예배" empty="다가오는 콘티가 없습니다." setlists={board.nextSetlists} />
      </div>
      {board.recentSetlists.length > 0 ? (
        <div className="mt-8">
          <SetlistGroup title="지난 콘티" empty="" setlists={board.recentSetlists} />
        </div>
      ) : null}
    </div>
  );
}

function DesktopDashboard({ board }: { board: HomeBoard }) {
  const stats = [
    { label: "곡", value: board.songCount },
    { label: "콘티", value: board.setlistCount },
    { label: "오늘 예배", value: board.todaySetlists.length },
  ];

  return (
    <div>
      <header className="flex items-end justify-between gap-6 border-b border-line pb-5">
        <div>
          <p className="text-sm text-muted">{formatServiceDate(board.today)}</p>
          <h1 className="text-3xl font-semibold">대시보드</h1>
        </div>
        <div className="flex gap-2">
          <HomeActions />
        </div>
      </header>
      <dl className="mt-6 grid grid-cols-3 border border-line">
        {stats.map((stat) => (
          <div key={stat.label} className="border-r border-line px-4 py-4 last:border-r-0">
            <dt className="text-sm text-muted">{stat.label}</dt>
            <dd className="mt-1 text-3xl font-semibold">{stat.value}</dd>
          </div>
        ))}
      </dl>
      <div className="mt-8 grid grid-cols-[minmax(0,1.7fr)_minmax(18rem,1fr)] gap-10">
        <SetlistGroup title="오늘" empty="오늘 날짜의 콘티는 없습니다." setlists={board.todaySetlists} />
        <div className="space-y-8">
          <SetlistGroup title="다음 예배" empty="다가오는 콘티가 없습니다." setlists={board.nextSetlists} />
          {board.recentSetlists.length > 0 ? <SetlistGroup title="지난 콘티" empty="" setlists={board.recentSetlists} /> : null}
        </div>
      </div>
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
