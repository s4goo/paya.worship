"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const links = [
  { href: "/", label: "오늘" },
  { href: "/setlists", label: "콘티" },
  { href: "/songs", label: "곡" },
];

export function AppHeader() {
  const pathname = usePathname();

  return (
    <header className="bg-table px-5 py-4 md:sticky md:top-0 md:min-h-screen md:px-4 md:py-8">
      <Link href="/" className="block">
        <span className="block text-lg font-bold">Paya</span>
        <span className="block text-sm text-muted">찬양 콘티</span>
      </Link>
      <nav className="mt-4 flex gap-5 md:mt-8 md:flex-col md:gap-1" aria-label="주요">
        {links.map((link) => {
          const active = link.href === "/" ? pathname === "/" : pathname.startsWith(link.href);
          return (
            <Link
              key={link.href}
              href={link.href}
              aria-current={active ? "page" : undefined}
              className={`border-b-2 py-1 text-sm font-medium md:border-b-0 md:border-l-2 md:py-1.5 md:pl-3 ${
                active ? "border-ink text-ink" : "border-transparent text-muted hover:text-ink"
              }`}
            >
              {link.label}
            </Link>
          );
        })}
      </nav>
    </header>
  );
}
