"use client";

import { useId } from "react";
import { KeyField } from "@/components/key-field";
import { formatKeyShift, stepKey } from "@/lib/transpose";

const stepButton =
  "flex h-12 w-12 shrink-0 items-center justify-center border border-ink bg-sheet text-2xl leading-none enabled:hover:bg-wash disabled:cursor-not-allowed disabled:border-line disabled:bg-stage disabled:text-muted/60";

export function KeyStepper({
  value,
  onChange,
  referenceKey,
  disabledReason,
}: {
  value: string;
  onChange: (key: string) => void;
  referenceKey?: string;
  disabledReason?: string;
}) {
  const shift = referenceKey ? formatKeyShift(referenceKey, value) : null;
  const reasonId = useId();
  const disabled = Boolean(disabledReason);

  return (
    <div className="max-w-full min-w-0">
      <div role="group" aria-label="키 변경" aria-describedby={disabled ? reasonId : undefined} className="flex flex-wrap items-stretch gap-2">
        <div className="flex items-stretch">
          <button type="button" className={stepButton} disabled={disabled} onClick={() => onChange(stepKey(value, -1))} aria-label="키를 반음 내리기">
            −
          </button>
          <div className={`flex min-w-16 flex-col items-center justify-center border-y-2 px-2 ${disabled ? "border-line" : "border-ink"}`}>
            <div className={`text-3xl font-bold leading-none ${disabled ? "text-muted" : "text-chord"}`}>{value}</div>
            {shift ? <div className="mt-1 text-xs text-muted">{shift}</div> : null}
          </div>
          <button type="button" className={stepButton} disabled={disabled} onClick={() => onChange(stepKey(value, 1))} aria-label="키를 반음 올리기">
            +
          </button>
        </div>
        <KeyField label="키 직접 선택" hideLabel className="min-w-28 flex-1 text-sm [&>button]:h-12 wide:flex-none" value={value} onChange={onChange} disabled={disabled} />
      </div>
      {disabledReason && <p id={reasonId} className="mt-2 text-sm text-muted">{disabledReason}</p>}
    </div>
  );
}
