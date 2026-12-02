import Link from "next/link";

export function SetlistUnavailable() {
  return (
    <div className="flex min-h-[50vh] flex-col items-center justify-center gap-3 px-4">
      <p>이 콘티가 삭제됐습니다.</p>
      <Link href="/setlists" className="inline-flex min-h-11 items-center font-semibold underline">콘티 목록으로</Link>
    </div>
  );
}
