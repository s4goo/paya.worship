"use client";

import { useId, useRef, useState, useTransition } from "react";
import { setItemFlow } from "@/actions/setlists";
import { Button } from "@/components/button";
import { OrderEditor } from "@/components/order-editor";
import type { Part } from "@/lib/parts";

export function PracticeOrderButton({ itemId, songTitle, flow }: { itemId: string; songTitle: string; flow: Part[] }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const originalFlow = useRef(flow);
  const [draft, setDraft] = useState<Part[] | null>(null);
  const [error, setError] = useState("");
  const [saving, startSaving] = useTransition();

  function save() {
    if (!draft || saving) return;
    setError("");
    startSaving(async () => {
      try {
        const result = await setItemFlow(itemId, draft.map((part) => ({ ...part, memo: part.memo.trim() })), originalFlow.current);
        if (result.ok) dialog.current?.close();
        else setError(result.message);
      } catch {
        setError("순서를 저장하지 못했습니다. 다시 시도해 주세요.");
      }
    });
  }

  return (
    <>
      <Button tone="ghost" className="min-h-11" aria-haspopup="dialog" onClick={() => {
        originalFlow.current = flow;
        setDraft(flow);
        setError("");
        dialog.current?.showModal();
      }}>
        파트 순서 편집
      </Button>
      <dialog
        ref={dialog}
        aria-labelledby={titleId}
        onCancel={(event) => { if (saving) event.preventDefault(); }}
        onClose={() => setDraft(null)}
        className="fixed inset-0 m-auto max-h-[85dvh] w-[min(36rem,94vw)] border border-line bg-sheet p-0 text-ink backdrop:bg-black/40"
      >
        <div className="flex max-h-[85dvh] flex-col">
          <h3 id={titleId} className="border-b border-line p-4 text-lg font-semibold">{songTitle} 파트 순서</h3>
          <fieldset disabled={saving} className="min-h-0 overflow-y-auto overscroll-contain p-4">
            {draft && <OrderEditor flow={draft} onChange={setDraft} editingDraft />}
          </fieldset>
          <div className="shrink-0 border-t border-line p-3">
            {error && <p role="alert" className="mb-2 text-sm text-danger">{error}</p>}
            <div className="flex justify-end gap-2">
              <Button tone="ghost" className="min-h-11" disabled={saving} onClick={() => dialog.current?.close()}>취소</Button>
              <Button className="min-h-11" disabled={saving} onClick={save}>{saving ? "저장 중…" : "순서 저장"}</Button>
            </div>
          </div>
        </div>
      </dialog>
    </>
  );
}
