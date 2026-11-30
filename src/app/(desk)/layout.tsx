import { Suspense, type ReactNode } from "react";
import { AppHeader } from "@/components/app-header";

export default function DeskLayout({ children }: { children: ReactNode }) {
  return (
    <div className="mx-auto min-h-full w-full max-w-[720px] tablet:max-w-[960px] desktop:grid desktop:max-w-[1280px] desktop:grid-cols-[13rem_minmax(0,1fr)]">
      <Suspense
        fallback={
          <div className="h-14 border-b border-line bg-sheet tablet:h-28 desktop:h-screen desktop:border-r desktop:border-b-0 desktop:bg-menu" />
        }
      >
        <AppHeader />
      </Suspense>
      <main className="min-w-0 bg-sheet px-4 py-5 tablet:px-8 tablet:py-8 desktop:min-h-screen desktop:bg-stage desktop:px-8 desktop:py-8">{children}</main>
    </div>
  );
}
