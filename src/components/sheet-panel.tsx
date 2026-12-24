"use client";

import { useState, type FormEvent } from "react";
import { deleteSheet, updateSheetMeta, uploadSheet } from "@/actions/sheets";
import { Button } from "@/components/button";
import { Dropdown } from "@/components/dropdown";
import { KeyField } from "@/components/key-field";
import { KeyStepper } from "@/components/key-stepper";
import { SelectedSheet } from "@/components/selected-sheet";
import { SheetSelector } from "@/components/sheet-selector";
import { defaultSheetId, IMAGE_SHEET_KEY_LOCKED, sheetKind, type SheetKind } from "@/lib/sheet-selection";
import type { Sheet } from "@/lib/types";

export function SheetPanel({ songId, sheets, originalKey, fixed = false }: {
  songId: string; sheets: Sheet[]; originalKey: string; hasScore?: boolean; fixed?: boolean;
}) {
  const [items, setItems] = useState(sheets);
  const [previousSheets, setPreviousSheets] = useState(sheets);
  const [kind, setKind] = useState<SheetKind>("image");
  const [fileName, setFileName] = useState("");
  const [uploadKey, setUploadKey] = useState("");
  const [selectedId, setSelectedId] = useState<string | null>(defaultSheetId(sheets, originalKey));
  const [previewKey, setPreviewKey] = useState(originalKey);
  const [message, setMessage] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const selected = items.find((sheet) => sheet.id === selectedId);
  const imageSheet = selected != null && sheetKind(selected.mime) === "image";
  if (previousSheets !== sheets) {
    setPreviousSheets(sheets);
    setItems(sheets);
  }

  async function onUpload(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    if (!uploadKey) {
      setMessage("악보 키를 지정해 주세요.");
      return;
    }
    setPending(true);
    setMessage(null);
    try {
      const result = await uploadSheet(new FormData(form));
      if (!result.ok) { setMessage(result.message); return; }
      form.reset();
      setFileName("");
      setKind("image");
      setUploadKey("");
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
    if (!sheetKey) {
      setMessage("악보 키를 지정해 주세요.");
      return;
    }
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
      {!fixed && (
        <form onSubmit={onUpload}>
          <input type="hidden" name="songId" value={songId} />
          <fieldset disabled={pending} className="grid gap-3 wide:grid-cols-2">
            <Dropdown
              label="악보 종류"
              name="kind"
              value={kind}
              onChange={(value) => {
                setKind(value === "interactive" ? "interactive" : "image");
                setFileName("");
              }}
              options={[
                { value: "image", label: "이미지 악보" },
                { value: "interactive", label: "인터랙티브 악보 (MusicXML)" },
              ]}
            />
            <label className="block text-sm">
              <span className="mb-1 block text-muted">악보 이름</span>
              <input name="label" className="field" required maxLength={80} placeholder="예: 건반용, 멜로디 악보" />
            </label>
            <KeyField label="악보 키" name="sheetKey" required value={uploadKey} onChange={setUploadKey} />
            <label className="block text-sm">
              <span className="mb-1 block text-muted">{kind === "image" ? "이미지 파일 (20MB 이하)" : "MusicXML 파일 (2MB 이하)"}</span>
              <span className="flex min-w-0 items-center gap-3">
                <span className={`relative inline-flex min-h-11 shrink-0 items-center justify-center rounded-sm border border-line bg-sheet px-3 py-2 font-semibold text-ink transition-colors hover:bg-wash focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-ink ${pending ? "opacity-40" : ""}`}>
                  <span aria-hidden="true">파일 선택</span>
                  <input
                    key={kind}
                    name="file"
                    type="file"
                    required
                    aria-label={kind === "image" ? "이미지 파일 선택" : "MusicXML 파일 선택"}
                    className="absolute inset-0 size-full cursor-pointer opacity-0 disabled:cursor-not-allowed"
                    accept={kind === "image" ? "image/png,image/jpeg,image/webp,image/gif" : ".musicxml,.xml"}
                    onChange={(event) => setFileName(event.currentTarget.files?.[0]?.name ?? "")}
                  />
                </span>
                <span aria-live="polite" className={`min-w-0 wrap-anywhere ${fileName ? "text-ink" : "text-muted"}`}>
                  {fileName || "선택된 파일 없음"}
                </span>
              </span>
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
                <KeyField label="악보 키" name="sheetKey" required defaultValue={selected.sheetKey} />
                <div className="flex gap-2">
                  <Button type="submit" tone="ghost">악보 정보 저장</Button>
                  <Button tone="danger" onClick={remove}>삭제</Button>
                </div>
              </fieldset>
            </form>
          )}
          <div className="space-y-2">
            <p className="text-sm text-muted">미리보기 키</p>
            <KeyStepper
              value={imageSheet ? selected.sheetKey || "—" : previewKey}
              referenceKey={selected.sheetKey}
              onChange={setPreviewKey}
              disabledReason={imageSheet ? IMAGE_SHEET_KEY_LOCKED : undefined}
            />
          </div>
          <SelectedSheet sheet={selected} performanceKey={imageSheet ? selected.sheetKey : previewKey} />
        </>
      )}
    </section>
  );
}
