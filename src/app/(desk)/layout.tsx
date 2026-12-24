import { Suspense, type ReactNode } from "react";
import { DeskShell } from "@/components/desk-shell";
import { appVersion } from "@/lib/version";
import { adminName, isAdmin } from "@/lib/admin";

async function AccountShell({ children }: { children: ReactNode }) {
  return <DeskShell version={appVersion()} account={await isAdmin() ? adminName : null}>{children}</DeskShell>;
}

export default function DeskLayout({ children }: { children: ReactNode }) {
  return (
    <Suspense fallback={<div className="h-14 border-b border-line bg-sheet" />}>
      <AccountShell>{children}</AccountShell>
    </Suspense>
  );
}
