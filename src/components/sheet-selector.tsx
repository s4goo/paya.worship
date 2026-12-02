import { Dropdown } from "@/components/dropdown";
import { sheetKind } from "@/lib/sheet-selection";
import type { Sheet } from "@/lib/types";

export function SheetSelector({ sheets, value, onChange, disabled = false }: {
  sheets: Sheet[];
  value: string | null;
  onChange: (id: string) => void;
  disabled?: boolean;
}) {
  return (
    <div className="min-w-0">
      <Dropdown
        label="사용할 악보"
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
      {sheets.length === 0 && <p className="mt-1 text-sm text-muted">곡 화면에서 악보를 등록해 주세요.</p>}
    </div>
  );
}
