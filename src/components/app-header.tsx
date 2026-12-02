"use client";

import Link from "next/link";
import { useLayoutEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";

const links = [
  { href: "/", label: "오늘" },
  { href: "/setlists", label: "콘티" },
  { href: "/songs", label: "곡" },
];

export function AppHeader({ version }: { version: string }) {
  const pathname = usePathname();
  const isSetlistEditor = /^\/setlists\/(?!new\/?$)[^/]+\/?$/.test(pathname);
  const navRef = useRef<HTMLElement>(null);
  const [bar, setBar] = useState<{ top: number; height: number } | null>(null);
  const [barReady, setBarReady] = useState(false);

  useLayoutEffect(() => {
    const nav = navRef.current;
    const current = nav?.querySelector<HTMLElement>("[aria-current='page']");
    if (!nav || !current) return;
    setBar({ top: current.offsetTop, height: current.offsetHeight });
    setBarReady(true);
  }, [pathname]);

  return (
    <header className={`app-menu sticky top-0 z-30 border-line bg-sheet px-4 pt-[max(0.75rem,env(safe-area-inset-top))] pb-3 tablet:static tablet:px-8 tablet:pt-6 tablet:pb-5 desktop:sticky desktop:top-0 desktop:z-auto desktop:h-dvh desktop:overflow-hidden desktop:border-r desktop:border-b-0 desktop:bg-menu desktop:px-4 desktop:py-6 ${isSetlistEditor ? "" : "border-b"}`}>
      <Link href="/" className="desk-brand flex min-w-0 items-baseline gap-2 desktop:block">
        <span className="text-lg font-bold tablet:text-2xl">PAYA </span>
        <span className="text-sm text-muted">Praise God</span>
      </Link>
      <div id="desk-nav" className="desk-nav">
        <div>
          <nav ref={navRef} className="relative flex gap-1 pt-2 tablet:grid tablet:grid-cols-3 tablet:gap-2 tablet:pt-4 desktop:flex desktop:flex-col desktop:gap-0 desktop:pt-8" aria-label="주요">
            <span className={`desk-tab-bar ${barReady ? "is-ready" : ""}`} style={bar ? { top: bar.top, height: bar.height } : undefined} />
            {links.map((link) => {
              const active = link.href === "/" ? pathname === "/" : pathname.startsWith(link.href);
              return (
                <Link
                  key={link.href}
                  href={link.href}
                  aria-current={active ? "page" : undefined}
                  className={`inline-flex min-h-11 items-center px-3 text-sm font-medium ${active ? "text-ink" : "text-muted hover:text-ink"}`}
                >
                  {link.label}
                </Link>
              );
            })}
          </nav>
        </div>
      </div>
      <p className="app-version">{version}</p>
    </header>
  );
}
