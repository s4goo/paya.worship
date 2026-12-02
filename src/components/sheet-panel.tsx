"use client";

import { useState, type FormEvent } from "react";
import { deleteSheet, updateSheetMeta, uploadSheet } from "@/actions/sheets";
import { Button } from "@/components/button";
import { KeyStepper } from "@/components/key-stepper";
import { SelectedSheet } from "@/components/selected-sheet";
import { SheetSelector } from "@/components/sheet-selector";
import { defaultSheetId, sheetKind, type SheetKind } from "@/lib/sheet-selection";
import { MAJOR_KEYS, MINOR_KEYS } from "@/lib/transpose";
import type { Sheet } from "@/lib/types";

function SheetKeyInput({ value }: { value: string }) {
  return (
    <label className="block text-sm">
      <span className="mb-1 block text-muted">악보 키</span>
      <select name="sheetKey" required className="field" defaultValue={value}>
        <option value="" disabled>키 선택</option>
        {[...MAJOR_KEYS, ...MINOR_KEYS].map((key) => <option key={key} value={key}>{key}</option>)}
      </select>
    </label>
  );
}

export function SheetPanel({ songId, sheets, originalKey, fixed = false }: {
  songId: string; sheets: Sheet[]; originalKey: string; hasScore?: boolean; fixed?: boolean;
}) {
  const [items, setItems] = useState(sheets);
  const [previousSheets, setPreviousSheets] = useState(sheets);
  const [kind, setKind] = useState<SheetKind>("image");
  const [selectedId, setSelectedId] = useState<string | null>(defaultSheetId(sheets, originalKey));
  const [previewKey, setPreviewKey] = useState(originalKey);
  const [message, setMessage] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const selected = items.find((sheet) => sheet.id === selectedId);
  if (previousSheets !== sheets) {
    setPreviousSheets(sheets);
    setItems(sheets);
  }

  async function onUpload(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    setPending(true);
    setMessage(null);
    try {
      const result = await uploadSheet(new FormData(form));
      if (!result.ok) { setMessage(result.message); return; }
      form.reset();
      setKind("image");
      setItems((current) => [...current.filter((sheet) => sheet.id !== result.data.id), result.data]);
      setSelectedId(result.data.id);
      setPreviewKey(result.data.sheetKey);
    } catch {
      setMessage("악보를 올리지 못했습니다. 다시 시도해 주세요.");
    } finally {
      setPending(false);
    }
  }

  async function saveMeta(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selected) return;
    const data = new FormData(event.currentTarget);
    const label = String(data.get("label") ?? "").trim();
    const sheetKey = String(data.get("sheetKey") ?? "").trim();
    setPending(true);
    try {
      const result = await updateSheetMeta(selected.id, label, sheetKey);
      if (!result.ok) { setMessage(result.message); return; }
      setItems((current) => current.map((sheet) => sheet.id === selected.id ? { ...sheet, label, sheetKey } : sheet));
      setPreviewKey(sheetKey);
      setMessage("악보 정보를 저장했습니다.");
    } catch {
      setMessage("악보 정보를 저장하지 못했습니다.");
    } finally {
      setPending(false);
    }
  }

  async function remove() {
    if (!selected || !window.confirm("이 악보를 삭제합니다.")) return;
    setPending(true);
    try {
      const result = await deleteSheet(selected.id);
      if (!result.ok) { setMessage(result.message); return; }
      setItems((current) => current.filter((sheet) => sheet.id !== selected.id));
      setSelectedId(null);
    } catch {
      setMessage("악보를 삭제하지 못했습니다.");
    } finally {
      setPending(false);
    }
  }

  return (
    <section className="space-y-4 border-t border-line pt-6">
      <h2 className="text-lg font-semibold">악보</h2>
      <p className="text-sm text-muted">이미지는 등록한 원본을 보여 줍니다. 인터랙티브 악보는 MusicXML의 음표와 코드를 연주 키에 맞춰 그립니다.</p>
      {!fixed && (
        <form onSubmit={onUpload}>
          <input type="hidden" name="songId" value={songId} />
          <fieldset disabled={pending} className="grid gap-3 wide:grid-cols-2">
            <label className="block text-sm">
              <span className="mb-1 block text-muted">악보 종류</span>
              <select name="kind" className="field" value={kind} onChange={(event) => setKind(event.target.value as SheetKind)}>
                <option value="image">이미지 악보</option>
                <option value="interactive">인터랙티브 악보 (MusicXML)</option>
              </select>
            </label>
            <label className="block text-sm">
              <span className="mb-1 block text-muted">악보 이름</span>
              <input name="label" className="field" required maxLength={80} placeholder="예: 건반용, 멜로디 악보" />
            </label>
            <SheetKeyInput value="" />
            <label className="block text-sm">
              <span className="mb-1 block text-muted">{kind === "image" ? "이미지 파일 (20MB 이하)" : "MusicXML 파일 (2MB 이하)"}</span>
              <input key={kind} name="file" type="file" required className="block w-full text-sm" accept={kind === "image" ? "image/png,image/jpeg,image/webp,image/gif" : ".musicxml,.xml"} />
            </label>
            <p className="text-sm text-muted wide:col-span-2">악보 키에는 파일에 적힌 기준 키를 지정해 주세요.</p>
            <Button type="submit" className="justify-self-start">{pending ? "처리 중…" : "악보 올리기"}</Button>
          </fieldset>
        </form>
      )}
      {message && <p role="status" className="text-sm text-muted">{message}</p>}
      <SheetSelector sheets={items} value={selectedId} disabled={pending} onChange={(id) => {
        setSelectedId(id);
        setPreviewKey(items.find((sheet) => sheet.id === id)?.sheetKey || originalKey);
        setMessage(null);
      }} />
      {selected && (
        <>
          {!fixed && (
            <form key={selected.id + selected.label + selected.sheetKey} onSubmit={saveMeta}>
              <fieldset disabled={pending} className="grid gap-3 wide:grid-cols-2">
                <label className="block text-sm">
                  <span className="mb-1 block text-muted">악보 이름</span>
                  <input name="label" defaultValue={selected.label} className="field" required maxLength={80} />
                </label>
                <SheetKeyInput value={selected.sheetKey} />
                <div className="flex gap-2">
                  <Button type="submit" tone="ghost">악보 정보 저장</Button>
                  <Button tone="danger" onClick={remove}>삭제</Button>
                </div>
              </fieldset>
            </form>
          )}
          {sheetKind(selected.mime) === "interactive" && (
            <div className="space-y-2">
              <KeyStepper value={previewKey} referenceKey={selected.sheetKey} onChange={setPreviewKey} />
              <p className="text-sm text-muted">미리보기 키</p>
            </div>
          )}
          <SelectedSheet sheet={selected} performanceKey={previewKey} />
        </>
      )}
    </section>
  );
}
