"use client";

import { useState } from "react";
import { Dropdown } from "@/components/dropdown";

type Props = {
  label: string;
  names: string[];
  name?: string;
  value?: string;
  disabled?: boolean;
  onChange?: (value: string) => void;
  onCommit?: (value: string) => void;
};

export function DirectoryField({ label, names, name, value, disabled, onChange, onCommit }: Props) {
  const [local, setLocal] = useState("");
  const [typing, setTyping] = useState(false);
  const current = value ?? local;
  const listed = current && !names.includes(current) ? [current, ...names] : names;
  function update(next: string) {
    if (value === undefined) setLocal(next);
    onChange?.(next);
  }
  return (
    <div className="min-w-0 space-y-2">
      <Dropdown label={label} disabled={disabled} value={typing ? "custom" : current ? "name:" + current : ""}
        options={[
          { value: "", label: "미지정" },
          ...listed.map((entry) => ({ value: "name:" + entry, label: entry })),
          { value: "custom", label: "직접 입력" },
        ]}
        onChange={(choice) => {
          setTyping(choice === "custom");
          if (choice === "custom") return;
          const next = choice.slice(5);
          update(next);
          onCommit?.(next);
        }}
      />
      {typing && <input aria-label={label + " 직접 입력"} placeholder={label + " 이름"} className="field" maxLength={120}
        disabled={disabled} value={current} onChange={(event) => update(event.target.value)} onBlur={() => onCommit?.(current)} />}
      {name && <input type="hidden" name={name} value={current} />}
    </div>
  );
}
