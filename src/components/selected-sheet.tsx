import type { ReactNode } from "react";
import { ScoreView } from "@/components/score-view";
import { ImageInkToolbar, ImageSheetInk, SheetImage, useInkTools, type InkControls, type InkMode } from "@/components/image-sheet-ink";
import { usePreparedSheetImage } from "@/components/use-prepared-sheet-image";
import { useSheetInk } from "@/components/use-sheet-ink";
import { sheetKind, sheetOptionLabel } from "@/lib/sheet-selection";
import type { Sheet } from "@/lib/types";

export function SelectedSheet({ sheet, performanceKey, fitToScreen = false, markup, showImageInfo = true, beforeScore }: {
  sheet?: Sheet;
  performanceKey: string;
  fitToScreen?: boolean;
  showImageInfo?: boolean;
  beforeScore?: ReactNode;
  markup?: { ink: InkControls; mode: InkMode; color: string; fingerInk: boolean; detectPen: () => void };
}) {
  const image = sheet && sheetKind(sheet.mime) === "image" ? sheet : undefined;
  const prepared = usePreparedSheetImage(image?.id);
  let score;
  if (!sheet) {
    score = <p className={`text-sm text-muted ${fitToScreen ? "p-4" : ""}`}>표시할 악보를 선택해 주세요.</p>;
  } else if (!image) {
    score = <ScoreView sheetId={sheet.id} songId={sheet.songId} fromKey={sheet.sheetKey} toKey={performanceKey} fitToScreen={fitToScreen} />;
  } else if (markup) {
    score = <ImageSheetInk key={image.id} sheet={image} prepared={prepared} fitToScreen={fitToScreen} {...markup} />;
  } else {
    score = (
      <SheetImage
        prepared={prepared}
        sheetId={image.id}
        label={sheetOptionLabel(image)}
        fitToScreen={fitToScreen}
        draggable={fitToScreen ? false : undefined}
        className={fitToScreen ? "h-full w-full object-contain" : "h-auto w-full border border-line object-contain"}
      />
    );
  }

  return (
    <div className={fitToScreen ? "flex h-full min-h-0 flex-col" : "space-y-2"}>
      {!fitToScreen && showImageInfo && image && (
        <p className="text-sm text-muted">
          이미지 원본 · {image.sheetKey || "키 미지정"}
          {image.sheetKey !== performanceKey && ` · 연주 키 ${performanceKey}와 다릅니다.`}
        </p>
      )}
      {beforeScore && <div className={fitToScreen ? "max-h-[26dvh] shrink-0 touch-pan-y overflow-y-auto px-3" : undefined}>{beforeScore}</div>}
      {fitToScreen ? <div className="min-h-0 flex-1">{score}</div> : score}
    </div>
  );
}

export function EditableSheetPreview({ sheet, performanceKey, itemId, inkRevision }: {
  sheet?: Sheet; performanceKey: string; itemId: string; inkRevision: number;
}) {
  const tools = useInkTools();
  const scope = sheet && sheetKind(sheet.mime) === "image" ? { itemId, sheetId: sheet.id } : undefined;
  const ink = useSheetInk(scope, inkRevision);
  return (
    <>
      {scope && <ImageInkToolbar key={scope.sheetId} ink={ink} {...tools} />}
      <SelectedSheet sheet={sheet} performanceKey={performanceKey} markup={scope ? { ink, ...tools } : undefined} />
    </>
  );
}
