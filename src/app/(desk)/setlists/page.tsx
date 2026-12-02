import { Suspense } from "react";
import { ButtonLink } from "@/components/button";
import { PageFallback } from "@/components/page-fallback";
import { PageHeader } from "@/components/page-header";
import { SetlistCard } from "@/components/setlist-card";
import { formatMonth } from "@/lib/format";
import { listSetlists } from "@/lib/queries";

export const metadata = { title: "콘티" };

export default function SetlistsPage() {
  return (
    <Suspense fallback={<PageFallback label="콘티를 불러오는 중" />}>
      <SetlistsContent />
    </Suspense>
  );
}

async function SetlistsContent() {
  const setlists = await listSetlists();
  const groups = new Map<string, typeof setlists>();
  for (const setlist of setlists) {
    const month = formatMonth(setlist.serviceDate);
    const group = groups.get(month) ?? [];
    group.push(setlist);
    groups.set(month, group);
  }

  return (
    <div className="space-y-8">
      <PageHeader
        divider={false}
        eyebrow="예배"
        title="콘티"
        description="날짜별로 예배 순서를 보관합니다."
        actions={<ButtonLink href="/setlists/new">새 콘티</ButtonLink>}
      />
      {setlists.length === 0 ? <p className="text-sm text-muted">아직 콘티가 없습니다.</p> : null}
      {[...groups.entries()].map(([month, items]) => (
        <section key={month} className="space-y-3">
          <h2 className="text-sm font-semibold text-muted">{month}</h2>
          {items.map((setlist) => (
            <SetlistCard key={setlist.id} setlist={setlist} />
          ))}
        </section>
      ))}
    </div>
  );
}
