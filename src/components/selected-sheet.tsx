import { ScoreView } from "@/components/score-view";
import { sheetKind, sheetOptionLabel } from "@/lib/sheet-selection";
import type { Sheet } from "@/lib/types";

export function SelectedSheet({ sheet, performanceKey, fitToScreen = false }: {
  sheet?: Sheet;
  performanceKey: string;
  fitToScreen?: boolean;
}) {
  if (!sheet) return <p className={`text-sm text-muted ${fitToScreen ? "p-4" : ""}`}>표시할 악보를 선택해 주세요.</p>;
  if (sheetKind(sheet.mime) === "interactive") {
    return <ScoreView sheetId={sheet.id} songId={sheet.songId} fromKey={sheet.sheetKey} toKey={performanceKey} fitToScreen={fitToScreen} />;
  }
  return (
    <div className={fitToScreen ? "h-full" : "space-y-2"}>
      {!fitToScreen && (
        <p className="text-sm text-muted">
          이미지 원본 · {sheet.sheetKey || "키 미지정"}
          {sheet.sheetKey !== performanceKey && ` · 연주 키 ${performanceKey}와 다릅니다.`}
        </p>
      )}
      {/* Uploaded images have no predefined dimensions. */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={`/api/sheets/${sheet.id}`} alt={sheetOptionLabel(sheet)} draggable={fitToScreen ? false : undefined} className={fitToScreen ? "h-full w-full object-contain" : "h-auto w-full border border-line object-contain"} />
    </div>
  );
}
