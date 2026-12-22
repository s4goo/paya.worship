"use client";

import { loadScoreXml, loadSheetImage, peekScoreXml, peekSheetImage, retainSheetImages, warmScoreRenderer } from "@/components/sheet-cache";
import { loadSheetInk, peekSheetInk, sheetInkUrl, warmSheetInk } from "@/components/use-sheet-ink";
import { sheetKind } from "@/lib/sheet-selection";
import { sheetsToWarm } from "@/lib/sheet-warmup";

type StageItem = {
  id: string;
  selectedSheetId: string | null;
  sheets: readonly { id: string; mime: string }[];
};

type StageSheet = { id: string; mime: string };

export function warmNearbyStage(items: readonly StageItem[], index: number, inkEpoch: number) {
  warmScoreRenderer();
  const nearby = sheetsToWarm(items, index);
  const current = items[index];
  const currentSheet = current?.sheets.find((sheet) => sheet.id === current.selectedSheetId);
  retainSheetImages([
    currentSheet && sheetKind(currentSheet.mime) === "image" ? currentSheet.id : undefined,
    ...nearby.filter((sheet) => sheet.kind === "image").map((sheet) => sheet.sheetId),
  ].filter((id): id is string => Boolean(id)));
  for (const sheet of nearby) {
    if (sheet.kind === "image") {
      void loadSheetImage(sheet.sheetId, "ahead");
    } else {
      void loadScoreXml(`/api/sheets/${sheet.sheetId}`, "ahead");
    }
    warmSheetInk(sheet.itemId, sheet.sheetId, inkEpoch);
  }
}

export function stageSheetReady(itemId: string, sheet: StageSheet) {
  const content = sheetKind(sheet.mime) === "image" ? peekSheetImage(sheet.id) : peekScoreXml(`/api/sheets/${sheet.id}`);
  return Boolean(content && peekSheetInk(sheetInkUrl(itemId, sheet.id)));
}

export function prepareStageSheet(itemId: string, sheet: StageSheet) {
  return Promise.all([
    sheetKind(sheet.mime) === "image" ? loadSheetImage(sheet.id, "visible") : loadScoreXml(`/api/sheets/${sheet.id}`, "visible"),
    loadSheetInk(sheetInkUrl(itemId, sheet.id)),
  ]).then(() => undefined);
}
