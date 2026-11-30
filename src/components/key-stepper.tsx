"use client";

import { formatKeyShift, MAJOR_KEYS, MINOR_KEYS, stepKey } from "@/lib/transpose";

const stepButton =
  "flex h-12 w-12 shrink-0 items-center justify-center border border-ink bg-sheet text-2xl leading-none hover:bg-wash";

export function KeyStepper({
  value,
  onChange,
  referenceKey,
}: {
  value: string;
  onChange: (key: string) => void;
  referenceKey?: string;
}) {
  const known = new Set<string>([...MAJOR_KEYS, ...MINOR_KEYS]);
  const shift = referenceKey ? formatKeyShift(referenceKey, value) : null;

  return (
    <div className="flex max-w-full flex-wrap items-stretch gap-2">
      <div className="flex items-stretch">
        <button type="button" className={stepButton} onClick={() => onChange(stepKey(value, -1))} aria-label="키를 반음 내리기">
          −
        </button>
        <div className="flex min-w-16 flex-col items-center justify-center border-y-2 border-ink px-2">
          <div className="text-3xl font-bold leading-none text-chord">{value}</div>
          {shift ? <div className="mt-1 text-xs text-muted">{shift}</div> : null}
        </div>
        <button type="button" className={stepButton} onClick={() => onChange(stepKey(value, 1))} aria-label="키를 반음 올리기">
          +
        </button>
      </div>
      <select
        aria-label="키 직접 선택"
        className="h-12 min-w-28 flex-1 border border-line bg-sheet px-2 text-sm wide:flex-none"
        value={known.has(value) ? value : ""}
        onChange={(event) => onChange(event.target.value)}
      >
        {!known.has(value) ? <option value={value}>{value}</option> : null}
        <optgroup label="Major">
          {MAJOR_KEYS.map((key) => (
            <option key={key} value={key}>
              {key}
            </option>
          ))}
        </optgroup>
        <optgroup label="Minor">
          {MINOR_KEYS.map((key) => (
            <option key={key} value={key}>
              {key}
            </option>
          ))}
        </optgroup>
      </select>
    </div>
  );
}
