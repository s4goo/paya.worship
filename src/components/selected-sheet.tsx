import { ScoreView } from "@/components/score-view";
import { sheetKind, sheetOptionLabel } from "@/lib/sheet-selection";
import type { Sheet } from "@/lib/types";

export function SelectedSheet({ sheet, performanceKey }: { sheet?: Sheet; performanceKey: string }) {
  if (!sheet) return <p className="text-sm text-muted">표시할 악보를 선택해 주세요.</p>;
  if (sheetKind(sheet.mime) === "interactive") {
    return <ScoreView sheetId={sheet.id} songId={sheet.songId} fromKey={sheet.sheetKey} toKey={performanceKey} />;
  }
  return (
    <div className="space-y-2">
      <p className="text-sm text-muted">
        이미지 원본 · {sheet.sheetKey || "키 미지정"}
        {sheet.sheetKey !== performanceKey && ` · 연주 키 ${performanceKey}와 다릅니다.`}
      </p>
      {/* Uploaded images have no predefined dimensions. */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={`/api/sheets/${sheet.id}`} alt={sheetOptionLabel(sheet)} className="h-auto w-full border border-line object-contain" />
    </div>
  );
}
