import { PageHeader } from "@/components/page-header";
import { plannedUpdates, updateHistory } from "@/lib/roadmap";
import { appVersion } from "@/lib/version";

export const metadata = { title: "업데이트 로드맵" };

function displayDate(date: string) {
  const [year, month, day] = date.split("-");
  return `${year}년 ${Number(month)}월 ${Number(day)}일`;
}

export default function RoadmapPage() {
  return (
    <div className="max-w-4xl space-y-8">
      <PageHeader
        divider={false}
        title="업데이트 로드맵"
        description={`현재 버전 ${appVersion()}`}
      />

      <section aria-labelledby="planned-updates">
        <h2 id="planned-updates" className="mb-3 text-base font-semibold">앞으로의 업데이트</h2>
        <div className="border border-line bg-sheet px-4 py-4">
          {plannedUpdates.length === 0 ? (
            <p className="text-sm leading-6 text-muted">다음 업데이트 계획을 준비하고 있습니다. 확정된 내용은 이곳에 공개할 예정입니다.</p>
          ) : (
            <ul className="divide-y divide-line">
              {plannedUpdates.map(({ title, description }) => (
                <li key={title} className="py-3 first:pt-0 last:pb-0">
                  <h3 className="font-semibold">{title}</h3>
                  <p className="mt-1 text-sm leading-6 text-muted">{description}</p>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>

      <section aria-labelledby="update-history">
        <h2 id="update-history" className="mb-3 text-base font-semibold">업데이트 기록</h2>
        <ol className="divide-y divide-line border-y border-line">
          {updateHistory.map((release) => (
            <li key={release.title} className="grid gap-2 py-5 sm:grid-cols-[9rem_minmax(0,1fr)] sm:gap-6">
              <div className="space-y-1 text-sm text-muted">
                <time dateTime={release.date} className="block tabular-nums">{displayDate(release.date)}</time>
                {release.version && <p className="text-xs tabular-nums">v{release.version}</p>}
              </div>
              <div className="min-w-0">
                <h3 className="text-base font-semibold">{release.title}</h3>
                <ul className="mt-2 list-disc space-y-1.5 pl-4 text-sm leading-6 text-muted marker:text-ink">
                  {release.changes.map((change) => <li key={change}>{change}</li>)}
                </ul>
              </div>
            </li>
          ))}
        </ol>
      </section>
    </div>
  );
}
