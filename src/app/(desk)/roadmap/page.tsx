import type { ReactNode } from "react";
import { PageHeader } from "@/components/page-header";
import { plannedUpdates, roadmapIssuesUrl, updateHistory } from "@/lib/roadmap";
import { appVersion } from "@/lib/version";

export const metadata = { title: "업데이트 로드맵" };

function displayDate(date: string) {
  const [year, month, day] = date.split("-");
  return `${year}년 ${Number(month)}월 ${Number(day)}일`;
}

function TimelineItem({ status, children }: {
  status: "planned" | "current" | "past";
  children: ReactNode;
}) {
  return (
    <li
      aria-current={status === "current" ? "true" : undefined}
      className={`relative pb-6 pl-7 last:pb-0 before:absolute before:top-3 before:-bottom-3 before:left-[5.5px] before:border-l before:border-line last:before:hidden ${status === "planned" ? "before:border-dashed" : ""}`}
    >
      <span aria-hidden="true" className="absolute top-1.5 left-0 z-10 size-3">
        {status === "current" && (
          <span className="absolute inset-0 rounded-full bg-emerald-500 opacity-60 motion-safe:animate-ping" style={{ animationDuration: "2.4s" }} />
        )}
        <span className={`absolute inset-0 rounded-full ${
          status === "current" ? "bg-emerald-600 ring-2 ring-emerald-200"
            : status === "planned" ? "border-2 border-muted/50 bg-sheet"
              : "bg-muted/55"
        }`} />
      </span>
      {children}
    </li>
  );
}

export default function RoadmapPage() {
  const version = appVersion();
  const releaseVersion = version.slice(1).split("a")[0];

  return (
    <div className="max-w-6xl space-y-8">
      <PageHeader
        divider={false}
        title="업데이트 로드맵"
        description={`현재 버전 ${version}`}
      />

      <div className="grid items-start gap-10 min-[1120px]:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        <section aria-labelledby="planned-updates" className="min-w-0 min-[1120px]:col-start-2 min-[1120px]:row-start-1">
          <div className="mb-5 flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 border-b border-line pb-3">
            <h2 id="planned-updates" className="text-base font-semibold">앞으로의 업데이트</h2>
            <span className="text-xs text-muted">일정 미정</span>
          </div>
          <div className="px-1">
            {plannedUpdates.length === 0 ? (
              <p className="text-sm leading-6 text-muted">다음 업데이트 계획을 준비하고 있습니다. 확정된 내용은 이곳에 공개할 예정입니다.</p>
            ) : (
              <ul>
                {plannedUpdates.map(({ title, description, issueNumber }) => (
                  <TimelineItem key={title} status="planned">
                    <div className="flex flex-wrap items-baseline justify-between gap-x-2">
                      <h3 className="text-sm leading-6 font-semibold">{title}</h3>
                      {issueNumber && (
                        <a
                          href={`${roadmapIssuesUrl}/${issueNumber}`}
                          target="_blank"
                          rel="noreferrer"
                          aria-label={`${title} GitHub 이슈 #${issueNumber}`}
                          className="text-xs text-muted underline decoration-line underline-offset-4 hover:text-ink"
                        >
                          #{issueNumber}
                        </a>
                      )}
                    </div>
                    <p className="mt-1 text-sm leading-6 text-muted">{description}</p>
                  </TimelineItem>
                ))}
              </ul>
            )}
          </div>
        </section>

        <section aria-labelledby="update-history" className="min-w-0 min-[1120px]:col-start-1 min-[1120px]:row-start-1">
          <h2 id="update-history" className="mb-5 border-b border-line pb-3 text-base font-semibold">업데이트 기록</h2>
          <ol className="px-1">
            {updateHistory.map((release) => {
              const current = release.version?.split("–").at(-1) === releaseVersion;
              return (
                <TimelineItem key={release.title} status={current ? "current" : "past"}>
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs leading-6 text-muted">
                    <time dateTime={release.date} className="tabular-nums">{displayDate(release.date)}</time>
                    {release.version && <span className="tabular-nums">{current ? version : `v${release.version}`}</span>}
                    {current && <span className="rounded-sm bg-emerald-600/10 px-2 font-semibold text-emerald-800">현재 버전</span>}
                  </div>
                  <h3 className="mt-1 text-base font-semibold">{release.title}</h3>
                  <ul className="mt-2 list-disc space-y-1.5 pl-4 text-sm leading-6 text-muted marker:text-ink">
                    {release.changes.map((change) => <li key={change}>{change}</li>)}
                  </ul>
                </TimelineItem>
              );
            })}
          </ol>
        </section>
      </div>
    </div>
  );
}
