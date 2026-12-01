import { Suspense, type ReactNode } from "react";
import { DeskShell } from "@/components/desk-shell";

export default function DeskLayout({ children }: { children: ReactNode }) {
  return (
    <Suspense fallback={<div className="h-14 border-b border-line bg-sheet" />}>
      <DeskShell>{children}</DeskShell>
    </Suspense>
  );
}
