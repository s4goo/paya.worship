"use client";

import { useId, useState } from "react";
import { Dropdown } from "@/components/dropdown";
import { sheetKind } from "@/lib/sheet-selection";
import type { Sheet } from "@/lib/types";

export function SheetSelector({ sheets, value, onChange, disabled = false }: {
  sheets: Sheet[];
  value: string | null;
  onChange: (id: string) => void;
  disabled?: boolean;
}) {
  const helpId = useId();
  const [showHelp, setShowHelp] = useState(false);

  return (
    <div className="min-w-0">
      <Dropdown
        label="사용할 악보"
        labelAction={
          <button
            type="button"
            aria-label="악보 종류 도움말"
            aria-expanded={showHelp}
            aria-controls={helpId}
            className="inline-flex size-8 items-center justify-center rounded-sm text-muted hover:bg-wash hover:text-ink"
            onClick={() => setShowHelp((open) => !open)}
          >
            <span aria-hidden="true" className="grid size-4 place-items-center rounded-full border border-current text-[11px] font-semibold leading-none">?</span>
          </button>
        }
        value={value ?? ""}
        disabled={disabled}
        onChange={onChange}
        placeholder={value ? "선택한 악보가 없어졌습니다. 다시 선택해 주세요." : "악보를 선택해 주세요."}
        options={sheets.map((sheet) => {
          const interactive = sheetKind(sheet.mime) === "interactive";
          const key = sheet.sheetKey || "키 미지정";

          return {
            value: sheet.id,
            label: sheet.label,
            detail: [key, ...(interactive ? ["키 변경 가능"] : []), sheet.originalName].join(" · "),
            badge: interactive
              ? { label: "인터랙티브", tone: "accent" }
              : { label: "이미지", tone: "neutral" },
          };
        })}
      />
      <dl id={helpId} hidden={!showHelp} className="mt-2 space-y-2 rounded-sm border border-line bg-sheet p-3 text-sm">
        <div>
          <dt className="font-semibold text-chord">인터랙티브 악보</dt>
          <dd className="text-muted">연주 키를 바꾸면 음표와 코드도 새 키에 맞게 바뀝니다.</dd>
        </div>
        <div>
          <dt className="font-semibold">이미지 악보</dt>
          <dd className="text-muted">등록한 이미지를 그대로 보여 줍니다. 다른 키가 필요하면 그 키로 등록된 악보를 선택하세요.</dd>
        </div>
      </dl>
      {sheets.length === 0 && <p className="mt-1 text-sm text-muted">곡 화면에서 악보를 등록해 주세요.</p>}
    </div>
  );
}
