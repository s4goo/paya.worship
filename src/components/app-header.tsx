"use client";

import Link from "next/link";
import { useLayoutEffect, useRef, useState, type CSSProperties } from "react";
import { usePathname } from "next/navigation";
import { MaintenanceLoginButton } from "@/components/maintenance-login-button";

const menuItemClass = "min-h-11 items-center px-3 text-sm font-medium";
const inactiveMenuItemClass = "text-muted hover:text-ink";

const links = [
  { href: "/", label: "오늘" },
  { href: "/setlists", label: "콘티" },
  { href: "/songs", label: "곡" },
];

export function AppHeader({ version, account }: { version: string; account: string | null }) {
  const pathname = usePathname();
  const roadmapActive = pathname === "/roadmap";
  const adminActive = pathname === "/admin";
  const navRef = useRef<HTMLElement>(null);
  const [bar, setBar] = useState<CSSProperties>();

  useLayoutEffect(() => {
    if (roadmapActive || adminActive) return;
    const nav = navRef.current;
    const current = nav?.querySelector<HTMLElement>("[aria-current='page']");
    const label = current?.querySelector("span");
    if (!nav || !current || !label) return;
    const positionBar = () => {
      const navRect = nav.getBoundingClientRect();
      const textRect = label.getBoundingClientRect();
      setBar({
        "--tab-top": `${current.offsetTop}px`,
        "--tab-height": `${current.offsetHeight}px`,
        "--underline-top": `${textRect.bottom - navRect.top + 2}px`,
        "--underline-left": `${textRect.left - navRect.left}px`,
        "--underline-width": `${textRect.width}px`,
      } as CSSProperties);
    };
    positionBar();
    const observer = new ResizeObserver(positionBar);
    observer.observe(nav);
    observer.observe(label);
    return () => observer.disconnect();
  }, [pathname, roadmapActive, adminActive]);

  return (
    <header className="app-menu sticky top-0 z-30 border-line bg-sheet phone:border-b desktop:z-auto desktop:overflow-hidden desktop:bg-menu">
      <div className="app-menu-content px-4 pt-[max(0.75rem,env(safe-area-inset-top))] pb-3 tablet:px-8 tablet:pt-6 tablet:pb-5 desktop:border-r desktop:border-line desktop:px-4 desktop:py-6">
        <Link href="/" className="desk-brand flex min-w-0 items-baseline gap-2 desktop:block">
          <span className="text-lg font-bold tablet:text-2xl">PAYA </span>
          <span className="text-sm text-muted">Praise God</span>
        </Link>
        <div id="desk-nav" className="desk-nav">
          <div>
            <nav ref={navRef} className="relative flex gap-1 pt-2 tablet:pt-0 desktop:flex-col desktop:gap-0 desktop:pt-8" aria-label="주요">
              <span aria-hidden="true" className="desk-tab-bar" style={bar} hidden={!bar || roadmapActive || adminActive} />
              {links.map((link) => {
                const active = link.href === "/" ? pathname === "/" : pathname.startsWith(link.href);
                return (
                  <Link
                    key={link.href}
                    href={link.href}
                    aria-current={active ? "page" : undefined}
                    className={`inline-flex ${menuItemClass} ${active ? "text-ink" : inactiveMenuItemClass}`}
                  >
                    <span>{link.label}</span>
                  </Link>
                );
              })}
            </nav>
          </div>
        </div>
        <div className="app-account flex flex-wrap desktop:flex-col desktop:items-start">
          {account && <Link
            href="/admin" aria-current={adminActive ? "page" : undefined}
            className={`inline-flex ${menuItemClass} ${adminActive ? "text-ink underline underline-offset-4" : inactiveMenuItemClass} whitespace-nowrap`}
          >관리자 화면</Link>}
          <Link
            href="/roadmap"
            aria-current={roadmapActive ? "page" : undefined}
            className={`inline-flex ${menuItemClass} ${roadmapActive ? "text-ink underline underline-offset-4" : inactiveMenuItemClass} whitespace-nowrap`}
          >
            업데이트 로드맵
          </Link>
          <MaintenanceLoginButton account={account} className={`inline-flex ${menuItemClass} ${inactiveMenuItemClass} whitespace-nowrap`} />
        </div>
        <p className="app-version">{version}</p>
      </div>
    </header>
  );
}
