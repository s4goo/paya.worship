import type { ChangeEvent } from "react";
import { MAJOR_KEYS, MINOR_KEYS } from "@/lib/transpose";

export function KeyField({
  name,
  id,
  value,
  defaultValue = "G",
  onChange,
}: {
  name?: string;
  id?: string;
  value?: string;
  defaultValue?: string;
  onChange?: (value: string) => void;
}) {
  const current = value ?? defaultValue;
  const known = new Set<string>([...MAJOR_KEYS, ...MINOR_KEYS]);
  const controlled = value !== undefined;

  return (
    <select
      id={id}
      name={name}
      className="field"
      {...(controlled
        ? { value, onChange: (event: ChangeEvent<HTMLSelectElement>) => onChange?.(event.target.value) }
        : { defaultValue })}
    >
      {!known.has(current) ? <option value={current}>{current}</option> : null}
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
  );
}
