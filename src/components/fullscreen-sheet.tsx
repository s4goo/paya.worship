"use client";

import { useId, useRef, useState, type ReactNode } from "react";
import { Button } from "@/components/button";
import { ImageInkToolbar, useInkTools } from "@/components/image-sheet-ink";
import { SelectedSheet } from "@/components/selected-sheet";
import { useSheetInk } from "@/components/use-sheet-ink";
import { sheetKind } from "@/lib/sheet-selection";
import type { Sheet } from "@/lib/types";

export function FullscreenSheet({ sheet, itemId, editableInk, showImageInfo, inkRevision, songTitle, performanceKey, songIndex, songCount, onMoveSong, partOrder, orderEditor, preparing = false }: {
  sheet?: Sheet;
  itemId: string;
  editableInk: boolean;
  showImageInfo: boolean;
  inkRevision: number;
  songTitle: string;
  performanceKey: string;
  songIndex: number;
  songCount: number;
  onMoveSong: (direction: -1 | 1) => void;
  partOrder?: ReactNode;
  orderEditor?: ReactNode;
  preparing?: boolean;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const swipeStart = useRef<{ x: number; y: number } | null>(null);
  const titleId = useId();
  const [open, setOpen] = useState(false);
  const tools = useInkTools();
  const scope = sheet && sheetKind(sheet.mime) === "image" ? { itemId, sheetId: sheet.id } : undefined;
  const ink = useSheetInk(scope, inkRevision);
  const mode = editableInk && scope ? tools.mode : "view";
  const markup = scope ? { ink, ...tools, mode } : undefined;
  const toolbar = editableInk && scope ? (
    <ImageInkToolbar key={`${scope.itemId}:${scope.sheetId}`} ink={ink} {...tools} />
  ) : null;
  const firstSong = songIndex === 0;
  const lastSong = songIndex >= songCount - 1;

  return (
    <>
      <div className="mb-3">
        <Button
          tone="ghost"
          className="min-h-11 aria-disabled:opacity-40"
          aria-haspopup="dialog"
          aria-disabled={!sheet}
          onClick={() => {
            if (!sheet) return;
            setOpen(true);
            dialog.current?.showModal();
          }}
        >
          전체화면으로 악보 보기
        </Button>
      </div>
      {!open && (
        <>
          {toolbar}
          <SelectedSheet
            key={itemId}
            sheet={sheet}
            performanceKey={performanceKey}
            markup={markup}
            showImageInfo={showImageInfo}
            beforeScore={partOrder || orderEditor ? (
              <div className="w-full">
                {partOrder}
                {orderEditor ? <div className="mt-2 flex justify-center">{orderEditor}</div> : null}
              </div>
            ) : undefined}
          />
        </>
      )}
      <dialog
        ref={dialog}
        aria-labelledby={titleId}
        onClose={(event) => {
          if (event.target !== event.currentTarget) return;
          swipeStart.current = null;
          setOpen(false);
        }}
        onKeyDown={(event) => {
          if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
            event.preventDefault();
            onMoveSong(event.key === "ArrowLeft" ? -1 : 1);
          }
        }}
        className="fullscreen-sheet fixed inset-0 m-0 h-dvh max-h-none w-full max-w-none overflow-hidden bg-sheet p-0 text-ink"
      >
        {open && (
          <div className="flex h-full flex-col pr-[env(safe-area-inset-right)] pl-[env(safe-area-inset-left)]">
            <header className="max-h-[35dvh] shrink-0 overflow-y-auto border-b border-line px-3 pt-[max(0.5rem,env(safe-area-inset-top))] pb-2">
              <div className="flex items-center justify-between gap-3">
                <h2 id={titleId} className="min-w-0 break-words text-base font-semibold">{songTitle}</h2>
                <Button tone="ghost" className="min-h-11 shrink-0" onClick={() => dialog.current?.close()}>전체화면 닫기</Button>
              </div>
              {toolbar}
            </header>
            <div
              className="min-h-0 flex-1 touch-pinch-zoom"
              onTouchStart={(event) => {
                if (mode !== "view") return;
                const touch = event.touches[0];
                swipeStart.current = event.touches.length === 1 ? { x: touch.clientX, y: touch.clientY } : null;
              }}
              onTouchCancel={() => { swipeStart.current = null; }}
              onTouchEnd={(event) => {
                const start = swipeStart.current;
                swipeStart.current = null;
                if (mode !== "view" || !start || event.touches.length > 0) return;
                const touch = event.changedTouches[0];
                const dx = touch.clientX - start.x;
                const dy = touch.clientY - start.y;
                if (Math.abs(dx) >= 48 && Math.abs(dx) > Math.abs(dy) * 1.5) onMoveSong(dx < 0 ? 1 : -1);
              }}
            >
              <SelectedSheet key={itemId} sheet={sheet} performanceKey={performanceKey} fitToScreen markup={markup} beforeScore={partOrder} />
            </div>
            <footer className="grid shrink-0 grid-cols-[1fr_auto_1fr] items-center gap-3 border-t border-line px-3 pt-2 pb-[max(0.5rem,env(safe-area-inset-bottom))]">
              {preparing ? <p role="status" className="col-span-3 text-center text-sm text-muted">다음 악보를 불러오는 중</p> : null}
              <Button tone="ghost" className="min-h-11 justify-self-start aria-disabled:opacity-40" aria-disabled={firstSong} onClick={() => onMoveSong(-1)}>이전 곡</Button>
              <p aria-live="polite" aria-label={`${songCount}곡 중 ${songIndex + 1}번째 곡`} className="text-sm text-muted tabular-nums">{songIndex + 1} / {songCount}</p>
              <Button tone="ghost" className="min-h-11 justify-self-end aria-disabled:opacity-40" aria-disabled={lastSong} onClick={() => onMoveSong(1)}>다음 곡</Button>
            </footer>
          </div>
        )}
      </dialog>
    </>
  );
}
