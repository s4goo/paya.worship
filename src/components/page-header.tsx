import type { ReactNode } from "react";

export function PageHeader({
  eyebrow,
  title,
  description,
  actions,
  divider = true,
}: {
  eyebrow?: string;
  title: string;
  description?: string;
  actions?: ReactNode;
  divider?: boolean;
}) {
  return (
    <div className={`flex flex-col gap-4 wide:flex-row wide:flex-wrap wide:items-end wide:justify-between ${divider ? "border-b border-line pb-5" : ""}`}>
      <div className="min-w-0 max-w-2xl">
        {eyebrow ? <p className="text-sm text-muted">{eyebrow}</p> : null}
        <h1 className="text-2xl font-semibold wide:text-3xl">{title}</h1>
        {description ? <p className="mt-2 text-sm leading-6 text-muted">{description}</p> : null}
      </div>
      {actions ? <div className="grid grid-cols-2 gap-2 wide:flex wide:flex-wrap [&>a]:w-full [&>button]:w-full wide:[&>a]:w-auto wide:[&>button]:w-auto">{actions}</div> : null}
    </div>
  );
}
