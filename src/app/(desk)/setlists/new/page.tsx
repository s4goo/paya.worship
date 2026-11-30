import { Suspense } from "react";
import { createSetlist } from "@/actions/setlists";
import { Button } from "@/components/button";
import { PageFallback } from "@/components/page-fallback";
import { PageHeader } from "@/components/page-header";
import { SERVICE_LABELS } from "@/lib/sections";
import { todayISODate } from "@/lib/queries";

export const metadata = { title: "새 콘티" };

export default function NewSetlistPage() {
  return (
    <Suspense fallback={<PageFallback label="날짜를 준비하는 중" />}>
      <NewSetlistForm />
    </Suspense>
  );
}

async function NewSetlistForm() {
  const today = await todayISODate();
  return (
    <div className="space-y-6">
      <PageHeader eyebrow="예배" title="새 콘티" description="날짜와 예배를 정한 다음, 곡을 올리고 키를 맞춥니다." />
      <form action={createSetlist} className="max-w-xl space-y-4 border-t border-line pt-6">
        <label className="block">
          <span className="mb-1 block text-sm text-muted">날짜</span>
          <input name="serviceDate" type="date" required defaultValue={today} className="field" />
        </label>
        <label className="block">
          <span className="mb-1 block text-sm text-muted">예배</span>
          <input name="serviceLabel" list="service-labels" defaultValue="주일 1부" required className="field" />
          <datalist id="service-labels">
            {SERVICE_LABELS.map((label) => (
              <option key={label} value={label} />
            ))}
          </datalist>
        </label>
        <label className="block">
          <span className="mb-1 block text-sm text-muted">제목</span>
          <input name="title" className="field" placeholder="비우면 날짜와 예배 이름으로 만듭니다" />
        </label>
        <Button type="submit">콘티 만들기</Button>
      </form>
    </div>
  );
}
