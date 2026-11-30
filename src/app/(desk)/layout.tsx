import { Suspense, type ReactNode } from "react";
import { AppHeader } from "@/components/app-header";

export default function DeskLayout({ children }: { children: ReactNode }) {
  return (
    <div className="mx-auto min-h-full w-full max-w-[1180px] lg:grid lg:grid-cols-[11.5rem_minmax(0,1fr)]">
      <Suspense fallback={<div className="h-14 border-b border-line bg-sheet lg:h-screen lg:border-r lg:border-b-0 lg:bg-table" />}>
        <AppHeader />
      </Suspense>
      <main className="min-w-0 bg-sheet px-4 py-5 sm:px-6 sm:py-6 lg:min-h-screen lg:px-8 lg:py-8">{children}</main>
    </div>
  );
}
