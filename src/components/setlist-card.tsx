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
        <div className="flex flex-wrap gap-2">
          <ButtonLink href={`/setlists/${setlist.id}`} tone="ghost">
            편집
          </ButtonLink>
          <ButtonLink href={`/setlists/${setlist.id}/present`}>크게 보기</ButtonLink>
        </div>
      </div>
      {setlist.notes ? <p className="mt-3 text-sm leading-6 text-muted">{setlist.notes}</p> : null}
      <ol className="mt-4">
        {setlist.items.length === 0 ? <li className="py-2 text-sm text-muted">아직 곡이 없습니다.</li> : null}
        {setlist.items.map((item, index) => (
          <li key={`${item.title}-${index}`} className="flex items-baseline justify-between gap-3 border-t border-line py-2">
            <span>
              <span className="mr-3 text-sm text-muted">{index + 1}</span>
              {item.title}
            </span>
            <span className="font-bold text-chord">{item.performanceKey}</span>
          </li>
        ))}
      </ol>
    </article>
  );
}
