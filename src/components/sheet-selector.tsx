import { sheetOptionLabel } from "@/lib/sheet-selection";
import type { Sheet } from "@/lib/types";

export function SheetSelector({ sheets, value, onChange, disabled = false }: {
  sheets: Sheet[];
  value: string | null;
  onChange: (id: string) => void;
  disabled?: boolean;
}) {
  const found = sheets.some((sheet) => sheet.id === value);
  return (
    <label className="block min-w-0">
      <span className="mb-1 block text-sm text-muted">사용할 악보</span>
      <select className="field" value={value ?? ""} disabled={disabled || sheets.length === 0} onChange={(event) => onChange(event.target.value)}>
        {!found && <option value={value ?? ""} disabled>{value ? "선택한 악보가 없어졌습니다. 다시 선택해 주세요." : "악보를 선택해 주세요."}</option>}
        {sheets.map((sheet) => <option key={sheet.id} value={sheet.id}>{sheetOptionLabel(sheet)} · {sheet.originalName}</option>)}
      </select>
      {sheets.length === 0 && <p className="mt-1 text-sm text-muted">곡 화면에서 악보를 등록해 주세요.</p>}
    </label>
  );
}
