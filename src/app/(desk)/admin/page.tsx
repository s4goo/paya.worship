import { Suspense } from "react";
import { redirect } from "next/navigation";
import { DirectoryPanel, MaintenanceControl } from "@/components/admin-controls";
import { PageFallback } from "@/components/page-fallback";
import { PageHeader } from "@/components/page-header";
import { isAdmin } from "@/lib/admin";
import { listNames } from "@/lib/directory";

export const metadata = { title: "관리자 화면" };

async function AdminContent() {
  if (!(await isAdmin())) redirect("/");
  return (
    <div className="max-w-4xl space-y-8">
      <PageHeader title="관리자 화면" />
      <MaintenanceControl />
      <div className="grid gap-8 wide:grid-cols-2">
        <DirectoryPanel kind="leader" entries={listNames("leader")} />
        <DirectoryPanel kind="member" entries={listNames("member")} />
        <DirectoryPanel kind="artist" entries={listNames("artist")} />
      </div>
    </div>
  );
}

export default function AdminPage() {
  return <Suspense fallback={<PageFallback label="관리자 화면을 불러오는 중" />}><AdminContent /></Suspense>;
}
