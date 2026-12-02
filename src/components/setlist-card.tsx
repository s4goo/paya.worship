import { ButtonLink } from "@/components/button";
import { formatServiceDate } from "@/lib/format";
import type { SetlistSummary } from "@/lib/types";

export function SetlistCard({ setlist }: { setlist: SetlistSummary }) {
  return (
    <article className="border-t border-line py-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-sm text-muted">{formatServiceDate(setlist.serviceDate)}</p>
          <h2 className="mt-1 text-2xl font-semibold">{setlist.title}</h2>
          <p className="text-sm">{setlist.serviceLabel}</p>
        </div>
        <div className="grid w-full grid-cols-3 gap-2 wide:flex wide:w-auto">
          <ButtonLink href={`/setlists/${setlist.id}`} tone="ghost" className="min-h-11 w-full wide:w-auto">
            편집
          </ButtonLink>
          <ButtonLink href={`/setlists/${setlist.id}/practice`} tone="ghost" className="min-h-11 w-full wide:w-auto">
            연습 시작
          </ButtonLink>
          <ButtonLink href={`/setlists/${setlist.id}/present`} className="min-h-11 w-full wide:w-auto">
            합주 시작
          </ButtonLink>
        </div>
      </div>
      {setlist.notes ? <p className="mt-3 text-sm leading-6 text-muted">{setlist.notes}</p> : null}
      <ol className="mt-4">
        {setlist.items.length === 0 ? <li className="py-2 text-sm text-muted">아직 곡이 없습니다.</li> : null}
        {setlist.items.map((item, index) => (
          <li key={`${item.title}-${index}`} className="flex items-baseline justify-between gap-3 border-t border-line py-3">
            <span className="min-w-0">
              <span className="mr-3 text-sm text-muted">{index + 1}</span>
              {item.title}
            </span>
            <span className="shrink-0 font-bold text-chord">{item.performanceKey}</span>
          </li>
        ))}
      </ol>
    </article>
  );
}
