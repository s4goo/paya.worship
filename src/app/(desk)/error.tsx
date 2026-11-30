"use client";

import { Button } from "@/components/button";

export default function DeskError({ error, reset }: { error: Error; reset: () => void }) {
  return (
    <div className="border-t border-line pt-6">
      <h1 className="text-2xl font-semibold">화면을 불러오지 못했습니다.</h1>
      <p className="mt-2 text-sm leading-6 text-muted">{error.message}</p>
      <div className="mt-4">
        <Button onClick={reset}>다시 시도</Button>
      </div>
    </div>
  );
}
