import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";

const base =
  "inline-flex items-center justify-center gap-2 rounded-sm px-3 py-2 text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink disabled:pointer-events-none disabled:opacity-40";

const tones = {
  primary: "bg-ink text-white hover:bg-black",
  ghost: "border border-line bg-sheet text-ink hover:bg-wash",
  danger: "border border-line bg-sheet text-danger hover:border-danger",
};

export function Button({
  tone = "primary",
  className = "",
  type = "button",
  ...props
}: ComponentProps<"button"> & { tone?: keyof typeof tones }) {
  return <button type={type} className={`${base} ${tones[tone]} ${className}`} {...props} />;
}

export function ButtonLink({
  href,
  tone = "primary",
  className = "",
  children,
}: {
  href: string;
  tone?: keyof typeof tones;
  className?: string;
  children: ReactNode;
}) {
  return (
    <Link href={href} className={`${base} ${tones[tone]} ${className}`}>
      {children}
    </Link>
  );
}
