import { Suspense, type ReactNode } from "react";
import { AppHeader } from "@/components/app-header";

export default function DeskLayout({ children }: { children: ReactNode }) {
  return (
    <div className="mx-auto min-h-full w-full max-w-[1180px] md:grid md:grid-cols-[11.5rem_minmax(0,1fr)]">
      <Suspense fallback={<div className="h-24 bg-table" />}>
        <AppHeader />
      </Suspense>
      <main className="min-h-screen bg-sheet px-5 py-8 sm:px-8">{children}</main>
    </div>
  );
}
