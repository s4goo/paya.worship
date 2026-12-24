import { Suspense } from "react";
import Link from "next/link";
import { connection } from "next/server";
import { MaintenanceForm } from "@/components/maintenance-form";
import { isMaintenanceEnabled } from "@/lib/db";
import { isAdmin } from "@/lib/admin";

export const metadata = { title: "서비스 점검" };

async function MaintenancePanel() {
  await connection();
  const enabled = isMaintenanceEnabled();

  return (
    <section className="w-full max-w-md space-y-6 border border-line bg-sheet p-6 sm:p-8">
      <header className="space-y-2">
        <p className="text-sm font-bold">PAYA WORSHIP</p>
        <h1 className="text-2xl font-semibold">{enabled ? "서비스 점검 중입니다." : "점검 설정"}</h1>
        <p className="text-sm text-muted">
          {enabled ? "점검이 끝날 때까지 앱을 이용할 수 없습니다." : "액세스 코드를 입력하면 앱을 점검 모드로 전환할 수 있습니다."}
        </p>
        <p className="text-sm text-muted">문의는 건우에게 해주세요.</p>
      </header>
      <MaintenanceForm enabled={enabled} admin={await isAdmin()} />
      {!enabled && <Link href="/" className="inline-block text-sm text-muted underline underline-offset-2">앱으로 돌아가기</Link>}
    </section>
  );
}

export default function MaintenancePage() {
  return (
    <main className="grid min-h-dvh place-items-center px-4 py-8">
      <Suspense fallback={<p className="text-sm text-muted">점검 상태를 확인하는 중입니다.</p>}>
        <MaintenancePanel />
      </Suspense>
    </main>
  );
}
