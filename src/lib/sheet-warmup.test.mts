import assert from "node:assert/strict";
import { test } from "node:test";
import { MUSICXML_MIME } from "./sheet-selection.ts";
import { sheetsToWarm } from "./sheet-warmup.ts";

function item(id: string, sheetId: string | null, mime = "image/jpeg") {
  return {
    id,
    selectedSheetId: sheetId,
    sheets: sheetId ? [{ id: sheetId, mime }] : [],
  };
}

test("warms the next score before the previous score and the one after next", () => {
  const items = [
    item("a", "sheet-a"),
    item("b", "sheet-b", MUSICXML_MIME),
    item("c", null),
    item("d", "sheet-d"),
    { id: "e", selectedSheetId: "gone", sheets: [] },
    item("f", "sheet-f"),
  ];

  assert.deepEqual(sheetsToWarm(items, 0), [
    { itemId: "b", sheetId: "sheet-b", kind: "interactive" },
  ]);
  assert.deepEqual(sheetsToWarm(items, 2), [
    { itemId: "d", sheetId: "sheet-d", kind: "image" },
    { itemId: "b", sheetId: "sheet-b", kind: "interactive" },
  ]);
  assert.deepEqual(sheetsToWarm(items, 3), [
    { itemId: "f", sheetId: "sheet-f", kind: "image" },
  ]);
});
