"use client";

import { useState } from "react";
import { Dropdown } from "@/components/dropdown";
import { SERVICE_LABELS } from "@/lib/sections";

const customValue = "__custom__";
const options = [
  ...SERVICE_LABELS.map((label) => ({ value: label, label })),
  { value: customValue, label: "직접 입력" },
];

export function ServiceLabelField() {
  const [selection, setSelection] = useState("주일 1부");
  const [customLabel, setCustomLabel] = useState("");
  const custom = selection === customValue;

  return (
    <div className="space-y-2">
      <Dropdown label="예배" name={custom ? undefined : "serviceLabel"} value={selection} onChange={setSelection} options={options} />
      {custom && (
        <label className="block">
          <span className="mb-1 block text-sm text-muted">예배 이름</span>
          <input name="serviceLabel" value={customLabel} onChange={(event) => setCustomLabel(event.target.value)} required maxLength={40} className="field" />
        </label>
      )}
    </div>
  );
}
