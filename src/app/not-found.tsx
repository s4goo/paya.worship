import Link from "next/link";

export default function NotFound() {
  return (
    <main className="mx-auto flex min-h-screen max-w-lg flex-col justify-center bg-sheet px-6 py-16">
      <p className="text-sm text-muted">Paya</p>
      <h1 className="mt-2 text-3xl font-semibold">페이지를 찾지 못했습니다.</h1>
      <Link href="/" className="mt-6 font-semibold">
        오늘로 돌아가기
      </Link>
    </main>
  );
}
