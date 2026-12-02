"use client";

import { useId, useRef, useState, type ReactNode } from "react";
import { Button } from "@/components/button";
import { ScoreView } from "@/components/score-view";
import { SelectedSheet } from "@/components/selected-sheet";
import { sheetKind, sheetOptionLabel } from "@/lib/sheet-selection";
import type { Sheet } from "@/lib/types";

export function FullscreenSheet({ sheet, sheets, songTitle, performanceKey, children }: {
  sheet: Sheet;
  sheets: Sheet[];
  songTitle: string;
  performanceKey: string;
  children: ReactNode;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const swipeStart = useRef<{ x: number; y: number } | null>(null);
  const titleId = useId();
  const interactive = sheetKind(sheet.mime) === "interactive";
  // Images are registered as separate files. Use the pages in the selected image's key.
  const imagePages = interactive ? [] : sheets.filter((entry) =>
    entry.sheetKey === sheet.sheetKey && sheetKind(entry.mime) === "image",
  );
  const startingPage = interactive ? 0 : Math.max(0, imagePages.findIndex((entry) => entry.id === sheet.id));
  const [open, setOpen] = useState(false);
  const [index, setIndex] = useState(startingPage);
  const [scorePageCount, setScorePageCount] = useState(0);
  const pageCount = interactive ? scorePageCount : imagePages.length;
  const pageIndex = Math.min(index, Math.max(0, pageCount - 1));
  const imagePage = imagePages[pageIndex];

  function turnPage(direction: -1 | 1) {
    const lastPage = Math.max(0, pageCount - 1);
    setIndex((current) => Math.max(0, Math.min(Math.min(current, lastPage) + direction, lastPage)));
  }

  return (
    <>
      <div className="mb-3">
        <Button
          tone="ghost"
          className="min-h-11"
          aria-haspopup="dialog"
          onClick={() => {
            setIndex(startingPage);
            setScorePageCount(0);
            setOpen(true);
            dialog.current?.showModal();
          }}
        >
          악보 크게 보기
        </Button>
      </div>
      {!open && <SelectedSheet sheet={sheet} performanceKey={performanceKey} />}
      <dialog
        ref={dialog}
        aria-labelledby={titleId}
        onClose={() => {
          swipeStart.current = null;
          setOpen(false);
        }}
        onKeyDown={(event) => {
          if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
            event.preventDefault();
            turnPage(event.key === "ArrowLeft" ? -1 : 1);
          }
        }}
        className="fullscreen-sheet fixed inset-0 m-0 h-dvh max-h-none w-full max-w-none overflow-hidden bg-sheet p-0 text-ink"
      >
        {open && (
          <div className="flex h-full flex-col pr-[env(safe-area-inset-right)] pl-[env(safe-area-inset-left)]">
            <header className="max-h-[35dvh] shrink-0 overflow-y-auto border-b border-line px-3 pt-[max(0.5rem,env(safe-area-inset-top))] pb-2">
              <div className="flex items-center justify-between gap-3">
                <h2 id={titleId} className="min-w-0 break-words text-base font-semibold">{songTitle}</h2>
                <Button tone="ghost" className="min-h-11 shrink-0" onClick={() => dialog.current?.close()}>크게 보기 닫기</Button>
              </div>
              {children}
            </header>
            <div
              className="min-h-0 flex-1 touch-pinch-zoom"
              onTouchStart={(event) => {
                const touch = event.touches[0];
                swipeStart.current = event.touches.length === 1 ? { x: touch.clientX, y: touch.clientY } : null;
              }}
              onTouchCancel={() => { swipeStart.current = null; }}
              onTouchEnd={(event) => {
                const start = swipeStart.current;
                swipeStart.current = null;
                if (!start || event.touches.length > 0) return;
                const touch = event.changedTouches[0];
                const dx = touch.clientX - start.x;
                const dy = touch.clientY - start.y;
                if (Math.abs(dx) >= 48 && Math.abs(dx) > Math.abs(dy) * 1.5) turnPage(dx < 0 ? 1 : -1);
              }}
            >
              {interactive ? (
                <ScoreView songId={sheet.songId} sheetId={sheet.id} fromKey={sheet.sheetKey} toKey={performanceKey} pageIndex={pageIndex} onPageCountChange={setScorePageCount} />
              ) : imagePage && (
                // Uploaded images have no predefined dimensions.
                // eslint-disable-next-line @next/next/no-img-element
                <img src={`/api/sheets/${imagePage.id}`} alt={sheetOptionLabel(imagePage)} draggable={false} className="h-full w-full object-contain" />
              )}
            </div>
            <footer className="grid shrink-0 grid-cols-[1fr_auto_1fr] items-center gap-3 border-t border-line px-3 pt-2 pb-[max(0.5rem,env(safe-area-inset-bottom))]">
              <Button tone="ghost" className="min-h-11 justify-self-start" disabled={pageIndex === 0} onClick={() => turnPage(-1)}>이전 페이지</Button>
              <p aria-live="polite" className="text-sm text-muted tabular-nums">{pageCount > 0 ? `${pageIndex + 1} / ${pageCount}` : ""}</p>
              <Button tone="ghost" className="min-h-11 justify-self-end" disabled={pageIndex >= pageCount - 1} onClick={() => turnPage(1)}>다음 페이지</Button>
            </footer>
          </div>
        )}
      </dialog>
    </>
  );
}
