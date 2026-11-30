"use client";

import { useState, type FormEvent } from "react";
import { deleteSheet, updateSheetMeta, uploadSheet } from "@/actions/sheets";
import { MAJOR_KEYS, MINOR_KEYS } from "@/lib/transpose";
import type { Sheet } from "@/lib/types";
import { Button } from "@/components/button";

export function SheetPanel({ songId, sheets }: { songId: string; sheets: Sheet[] }) {
  const [items, setItems] = useState(sheets);
  const [openId, setOpenId] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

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
    setOpenId(result.data.id);
    setMessage(null);
  }

  return (
    <section className="border-t border-line pt-6">
      <h2 className="text-lg font-semibold">악보</h2>
      <p className="mt-1 text-sm text-muted">PDF나 이미지로 올려 두면 이 곡에 붙어 있습니다. 파일은 data/sheets에 저장됩니다.</p>

      <form onSubmit={onUpload} className="mt-4 grid gap-3 md:grid-cols-2 xl:grid-cols-[minmax(0,1fr)_10rem_8rem_auto] xl:items-end">
        <input type="hidden" name="songId" value={songId} />
        <label className="block text-sm">
          <span className="mb-1 block text-muted">파일</span>
          <input name="file" type="file" accept="application/pdf,image/png,image/jpeg,image/webp" required className="block w-full text-sm" />
        </label>
        <label className="block text-sm">
          <span className="mb-1 block text-muted">이름</span>
          <input name="label" defaultValue="악보" className="field" />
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
        <Button type="submit" disabled={pending} className="w-full md:col-span-2 xl:col-auto xl:w-auto">
          {pending ? "올리는 중" : "올리기"}
        </Button>
      </form>
      {message ? <p className="mt-3 text-sm text-danger">{message}</p> : null}

      <ul className="mt-5 space-y-3">
        {items.length === 0 ? <li className="text-sm text-muted">아직 올린 악보가 없습니다.</li> : null}
        {items.map((sheet) => {
          const open = openId === sheet.id;
          const image = sheet.mime.startsWith("image/");
          return (
            <li key={sheet.id} className="border-t border-line py-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="font-semibold">{sheet.label}</p>
                  <p className="text-sm text-muted">
                    {sheet.originalName}
                    {sheet.sheetKey ? `, ${sheet.sheetKey}` : ""}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Button tone="ghost" onClick={() => setOpenId(open ? null : sheet.id)}>
                    {open ? "접기" : "보기"}
                  </Button>
                  <a className="inline-flex items-center border border-line px-3 py-2 text-sm font-semibold hover:bg-wash" href={`/api/sheets/${sheet.id}`} target="_blank" rel="noreferrer">
                    새 탭
                  </a>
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
                </div>
              </div>
              <div className="mt-3 grid gap-2 sm:grid-cols-2">
                <input
                  className="field"
                  aria-label="악보 이름"
                  defaultValue={sheet.label}
                  onBlur={async (event) => {
                    const label = event.target.value;
                    const result = await updateSheetMeta(sheet.id, label, sheet.sheetKey);
                    if (!result.ok) setMessage(result.message);
                    else setItems((current) => current.map((item) => (item.id === sheet.id ? { ...item, label: label.trim() || "악보" } : item)));
                  }}
                />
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
              {open ? (
                <div className="mt-3 overflow-hidden border border-line bg-sheet">
                  {image ? (
                    // Sheet files are local uploads, not remote images with a known size.
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={`/api/sheets/${sheet.id}`} alt={sheet.label} className="max-h-[40rem] w-full object-contain" />
                  ) : (
                    <iframe title={sheet.label} src={`/api/sheets/${sheet.id}`} className="h-80 w-full md:h-[36rem]" />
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
