"use client";

import { useState, type FormEvent } from "react";
import { deleteSheet, updateSheetMeta, uploadSheet } from "@/actions/sheets";
import { KeyStepper } from "@/components/key-stepper";
import { ScoreView } from "@/components/score-view";
import { SheetKeyBar } from "@/components/sheet-key-bar";
import { defaultSheetKey, sheetKeyOptions, sheetsForKey } from "@/lib/sheet-keys";
import { MAJOR_KEYS, MINOR_KEYS } from "@/lib/transpose";
import type { Sheet } from "@/lib/types";
import { Button } from "@/components/button";

export function SheetPanel({
  songId,
  sheets,
  originalKey,
  hasScore = false,
  fixed = false,
}: {
  songId: string;
  sheets: Sheet[];
  originalKey: string;
  hasScore?: boolean;
  fixed?: boolean;
}) {
  const [items, setItems] = useState(sheets);
  const [previewKey, setPreviewKey] = useState(originalKey);
  const [pickedKey, setPickedKey] = useState<string | null>(null);
  const [openId, setOpenId] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const keys = sheetKeyOptions(items);
  const activeKey = pickedKey ?? defaultSheetKey(items, originalKey, originalKey);
  const visible = sheetsForKey(items, activeKey);

  async function onUpload(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    setPending(true);
    const result = await uploadSheet(new FormData(form));
    setPending(false);
    if (!result.ok) {
      setMessage(result.message);
      return;
    }
    form.reset();
    setItems((current) => [...current, result.data]);
    setPickedKey(result.data.sheetKey);
    setOpenId(result.data.id);
    setMessage(null);
  }

  return (
    <section className="border-t border-line pt-6">
      <h2 className="text-lg font-semibold">악보</h2>
      <p className="mt-1 text-sm text-muted">
        {fixed
          ? "기본 키 악보를 보여 줍니다. 다른 키 악보는 sheets 폴더에 두고, 키를 눌러 볼 수 있습니다."
          : "악보 이미지를 올리면 이 곡에 붙어 있습니다. 키를 적으면 그 키의 악보로 둡니다."}
      </p>

      {fixed ? null : (
      <form onSubmit={onUpload} className="mt-4 grid gap-3 desktop:grid-cols-[minmax(0,1fr)_10rem_auto] desktop:items-end">
        <input type="hidden" name="songId" value={songId} />
        <label className="block text-sm">
          <span className="mb-1 block text-muted">이미지</span>
          <input name="file" type="file" accept="image/png,image/jpeg,image/webp,image/gif" required className="block w-full text-sm" />
        </label>
        <label className="block text-sm">
          <span className="mb-1 block text-muted">악보 키</span>
          <select name="sheetKey" className="field" defaultValue="">
            <option value="">없음</option>
            {MAJOR_KEYS.map((key) => (
              <option key={key} value={key}>
                {key}
              </option>
            ))}
            {MINOR_KEYS.map((key) => (
              <option key={key} value={key}>
                {key}
              </option>
            ))}
          </select>
        </label>
        <Button type="submit" disabled={pending} className="w-full desktop:w-auto">
          {pending ? "올리는 중" : "올리기"}
        </Button>
      </form>
      )}
      {message ? <p className="mt-3 text-sm text-danger">{message}</p> : null}
      {hasScore ? (
        <div className="mt-4 space-y-3">
          <KeyStepper value={previewKey} referenceKey={originalKey} onChange={setPreviewKey} />
          <p className="text-sm text-muted">MusicXML 악보입니다. 키를 바꾸면 음표와 코드가 같이 바뀝니다. 이 미리보기는 저장되지 않습니다.</p>
          <ScoreView songId={songId} fromKey={originalKey} toKey={previewKey} />
        </div>
      ) : null}
      <div className="mt-4">
        <SheetKeyBar keys={keys} selected={activeKey} onSelect={setPickedKey} />
      </div>

      <ul className="mt-5 space-y-3">
        {items.length === 0 && !hasScore ? <li className="text-sm text-muted">아직 올린 악보가 없습니다.</li> : null}
        {hasScore && items.length > 0 ? <li className="text-sm text-muted">키별 이미지</li> : null}
        {items.length > 0 && visible.length === 0 ? <li className="text-sm text-muted">이 키의 악보는 아직 없습니다.</li> : null}
        {visible.map((sheet) => {
          const open = openId === sheet.id;
          const image = sheet.mime.startsWith("image/");
          return (
            <li key={sheet.id} className="border-t border-line py-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="font-semibold">{sheet.label || sheet.originalName}</p>
                  {sheet.sheetKey ? <p className="text-sm text-muted">{sheet.sheetKey}</p> : null}
                </div>
                <div className="flex flex-wrap gap-2">
                  <Button tone="ghost" onClick={() => setOpenId(open ? null : sheet.id)}>
                    {open ? "접기" : "보기"}
                  </Button>
                  <a className="inline-flex items-center border border-line px-3 py-2 text-sm font-semibold hover:bg-wash" href={`/api/sheets/${sheet.id}`} target="_blank" rel="noreferrer">
                    새 탭
                  </a>
                  {fixed ? null : (
                    <Button
                      tone="danger"
                      onClick={async () => {
                        if (!window.confirm("이 악보 파일을 삭제합니다.")) return;
                        const result = await deleteSheet(sheet.id);
                        if (!result.ok) {
                          setMessage(result.message);
                          return;
                        }
                        setItems((current) => current.filter((item) => item.id !== sheet.id));
                        if (openId === sheet.id) setOpenId(null);
                      }}
                    >
                      삭제
                    </Button>
                  )}
                </div>
              </div>
              {fixed ? null : (
              <div className="mt-3 max-w-xs">
                <input
                  className="field"
                  aria-label="악보 키"
                  placeholder="악보에 적힌 키"
                  defaultValue={sheet.sheetKey}
                  onBlur={async (event) => {
                    const sheetKey = event.target.value;
                    const result = await updateSheetMeta(sheet.id, sheet.label, sheetKey);
                    if (!result.ok) {
                      setMessage(result.message);
                      event.target.value = sheet.sheetKey;
                      return;
                    }
                    setItems((current) => current.map((item) => (item.id === sheet.id ? { ...item, sheetKey: sheetKey.trim() } : item)));
                  }}
                />
              </div>
              )}
              {open ? (
                <div className="mt-3 overflow-hidden border border-line bg-sheet">
                  {image ? (
                    // Sheet files are local uploads, not remote images with a known size.
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={`/api/sheets/${sheet.id}`} alt={sheet.originalName} className="max-h-[40rem] w-full object-contain" />
                  ) : (
                    <iframe title={sheet.originalName} src={`/api/sheets/${sheet.id}`} className="h-80 w-full desktop:h-[36rem]" />
                  )}
                </div>
              ) : null}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
