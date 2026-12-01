"use client";

import { useCallback, useEffect, useId, useRef, useState } from "react";
import Link from "next/link";
import { setItemKey } from "@/actions/setlists";
import { KeyStepper } from "@/components/key-stepper";
import { ScoreView } from "@/components/score-view";
import { SheetKeyBar } from "@/components/sheet-key-bar";
import { useRefreshOnShow } from "@/components/use-refresh-on-show";
import { useSaveQueue } from "@/components/use-save-queue";
import { formatServiceDate } from "@/lib/format";
import { partLabel, type Part } from "@/lib/parts";
import { defaultSheetKey, sheetKeyOptions, sheetsForKey } from "@/lib/sheet-keys";
import { stepKey } from "@/lib/transpose";
import { youtubeHref } from "@/lib/youtube";
import type { SetlistDetail, Sheet } from "@/lib/types";

function PartOrder({ flow }: { flow: Part[] }) {
  const [openId, setOpenId] = useState<string | null>(null);
  const memoId = useId();
  const openPart = flow.find((part) => part.id === openId && part.memo);
  if (flow.length === 0) return null;

  const badge = "inline-flex min-h-11 min-w-11 items-center justify-center border px-3 text-sm font-semibold";

  return (
    <section aria-label="곡 순서" className="mb-4">
      <ol role="list" className="flex flex-wrap gap-2">
        {flow.map((part) => {
          const label = partLabel(part);
          const expanded = part.id === openPart?.id;
          return (
            <li key={part.id}>
              {part.memo ? (
                <button
                  type="button"
                  className={`${badge} gap-2 ${expanded ? "border-ink bg-ink text-white" : "border-ink bg-wash hover:bg-sheet"}`}
                  aria-expanded={expanded}
                  aria-controls={memoId}
                  onClick={() => setOpenId(expanded ? null : part.id)}
                >
                  {label}
                  <span className="text-xs">메모</span>
                  <span aria-hidden="true">{expanded ? "▴" : "▾"}</span>
                </button>
              ) : (
                <span className={`${badge} border-line`}>{label}</span>
              )}
            </li>
          );
        })}
      </ol>
      <div id={memoId} hidden={!openPart} className="mt-2 border border-line bg-wash px-3 py-2 text-sm">
        {openPart ? (
          <>
            <p className="font-semibold">{partLabel(openPart)} 메모</p>
            <p className="mt-1 whitespace-pre-wrap">{openPart.memo}</p>
          </>
        ) : null}
      </div>
    </section>
  );
}

function SheetStage({ sheets, preferredKey, fallbackKey }: { sheets: Sheet[]; preferredKey: string; fallbackKey: string }) {
  const keys = sheetKeyOptions(sheets);
  const [overrideKey, setOverrideKey] = useState<string | null>(null);
  const [overrideFor, setOverrideFor] = useState(preferredKey);
  const [pageId, setPageId] = useState<string | null>(null);
  const [pageFor, setPageFor] = useState("");
  const manual = overrideFor === preferredKey && overrideKey !== null;
  const activeKey = manual ? overrideKey : defaultSheetKey(sheets, preferredKey, fallbackKey);
  const pages = sheetsForKey(sheets, activeKey);
  const sheet = pages.find((item) => item.id === (pageFor === activeKey ? pageId : null)) ?? pages[0];
  if (!sheet) {
    return <p className="text-sm text-muted">이 곡에는 아직 악보가 없습니다. 곡 화면에서 이미지를 올려 주세요.</p>;
  }
  const image = sheet.mime.startsWith("image/");
  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3">
      <SheetKeyBar
        keys={keys}
        selected={activeKey}
        onSelect={(key) => {
          setOverrideFor(preferredKey);
          setOverrideKey(key);
        }}
      />
      {!manual && preferredKey && activeKey && activeKey !== preferredKey ? (
        <p className="text-sm text-muted">
          {preferredKey} 악보가 없어 {activeKey} 악보를 보여 줍니다.
        </p>
      ) : null}
      {pages.length > 1 ? (
        <div className="flex gap-2 overflow-x-auto">
          {pages.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setPageFor(activeKey);
                setPageId(item.id);
              }}
              className={`min-h-11 shrink-0 border px-3 text-sm font-semibold ${item.id === sheet.id ? "border-ink bg-wash" : "border-line"}`}
            >
              {item.label || item.originalName}
            </button>
          ))}
        </div>
      ) : null}
      <div className="min-h-[50vh] flex-1 overflow-hidden border border-line bg-sheet">
        {image ? (
          // Local sheet uploads have no fixed remote size.
          // eslint-disable-next-line @next/next/no-img-element
          <img src={`/api/sheets/${sheet.id}`} alt={sheet.originalName} className="max-h-[70vh] w-full object-contain" />
        ) : (
          <iframe title={sheet.originalName} src={`/api/sheets/${sheet.id}`} className="h-[70vh] w-full" />
        )}
      </div>
    </div>
  );
}

export function PresentView({ setlist }: { setlist: SetlistDetail }) {
  useRefreshOnShow();
  const { enqueue, error } = useSaveQueue();
  const itemsRef = useRef(setlist.items);
  const [items, setItems] = useState(setlist.items);

  useEffect(() => {
    setItems((current) => {
      const byId = new Map(setlist.items.map((item) => [item.id, item]));
      let changed = false;
      const next = current.map((item) => {
        const fresh = byId.get(item.id);
        if (!fresh) return item;
        if (
          fresh.youtubeUrl === item.youtubeUrl &&
          fresh.originalKey === item.originalKey &&
          fresh.hasScore === item.hasScore &&
          JSON.stringify(fresh.flow) === JSON.stringify(item.flow) &&
          JSON.stringify(fresh.sheets) === JSON.stringify(item.sheets)
        ) {
          return item;
        }
        changed = true;
        return {
          ...item,
          youtubeUrl: fresh.youtubeUrl,
          sheets: fresh.sheets,
          songTitle: fresh.songTitle,
          originalKey: fresh.originalKey,
          hasScore: fresh.hasScore,
          flow: fresh.flow,
        };
      });
      if (!changed) return current;
      itemsRef.current = next;
      return next;
    });
  }, [setlist]);
  const [selectedIndex, setSelectedIndex] = useState(0);
  const lastSongIndex = Math.max(items.length - 1, 0);
  const songIndex = Math.min(selectedIndex, lastSongIndex);
  const current = items[songIndex];

  const moveSong = useCallback((direction: -1 | 1) => {
    setSelectedIndex((index) => Math.min(Math.max(Math.min(index, lastSongIndex) + direction, 0), lastSongIndex));
  }, [lastSongIndex]);

  const changeKey = useCallback(
    (itemId: string, key: string) => {
      const next = itemsRef.current.map((item) => (item.id === itemId ? { ...item, performanceKey: key } : item));
      itemsRef.current = next;
      setItems(next);
      enqueue(() => setItemKey(itemId, key));
    },
    [enqueue],
  );
  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      const target = event.target;
      if (target instanceof HTMLElement && ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName)) return;
      if (event.key === "ArrowRight" || event.key === "ArrowLeft") {
        event.preventDefault();
        moveSong(event.key === "ArrowRight" ? 1 : -1);
      } else if ((event.key === "ArrowUp" || event.key === "ArrowDown") && current) {
        event.preventDefault();
        const delta = event.key === "ArrowUp" ? 1 : -1;
        changeKey(current.id, stepKey(current.performanceKey, delta));
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [changeKey, current, moveSong]);

  return (
    <div className="flex min-h-screen flex-col bg-sheet text-ink">
      <header className="flex flex-col gap-2 border-b border-line px-4 pt-[max(1rem,env(safe-area-inset-top))] pb-4 wide:flex-row wide:items-end wide:justify-between wide:px-8">
        <div className="min-w-0">
          <Link href={`/setlists/${setlist.id}`} className="inline-flex min-h-11 items-center text-sm font-semibold">
            편집으로 돌아가기
          </Link>
          <h1 className="text-xl font-semibold wide:text-2xl">{setlist.title}</h1>
          <p className="text-sm text-muted">{formatServiceDate(setlist.serviceDate)}</p>
          <p className="text-sm">{setlist.serviceLabel}</p>
        </div>
        <p className="text-sm text-muted">방향키 좌우로 곡 이동, 위아래로 키 변경</p>
      </header>

      {!current ? (
        <div className="flex flex-1 items-center justify-center px-6">
          <div className="text-center">
            <p>이 콘티에 곡이 없습니다.</p>
            <Link href={`/setlists/${setlist.id}`} className="mt-3 inline-block font-semibold">
              곡 올리기
            </Link>
          </div>
        </div>
      ) : (
        <div className="flex min-h-0 min-w-0 flex-1 flex-col desktop:flex-row">
          <aside className="flex gap-2 overflow-x-auto border-b border-line px-4 py-2 tablet:px-8 desktop:w-64 desktop:flex-col desktop:overflow-y-auto desktop:border-r desktop:border-b-0 desktop:px-0">
            {items.map((item, index) => {
              const active = item.id === current.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setSelectedIndex(index)}
                  aria-current={active ? "true" : undefined}
                  className={`min-h-12 shrink-0 border-b-2 px-3 py-2 text-left desktop:border-b-0 desktop:border-l-2 ${active ? "border-ink bg-wash" : "border-transparent hover:bg-wash"}`}
                >
                  <span className="block text-xs text-muted">
                    {index + 1}
                    <span className="ml-2 font-bold text-chord">{item.performanceKey}</span>
                  </span>
                  <span className="block font-semibold">{item.songTitle}</span>
                </button>
              );
            })}
          </aside>
          <section className="flex min-w-0 flex-1 flex-col px-4 py-5 wide:px-8">
            <div className="mb-4 flex flex-col gap-4 wide:flex-row wide:flex-wrap wide:items-end wide:justify-between">
              <div className="min-w-0">
                <h2 className="text-2xl font-semibold wide:text-3xl">{current.songTitle}</h2>
                {youtubeHref(current.youtubeUrl) ? (
                  <a className="mt-2 inline-flex min-h-11 items-center border border-line px-3 text-sm font-semibold hover:bg-wash" href={youtubeHref(current.youtubeUrl) ?? undefined} target="_blank" rel="noreferrer">
                    유튜브 바로가기
                  </a>
                ) : null}
                {current.notes ? <p className="mt-1 text-sm text-muted">{current.notes}</p> : null}
              </div>
              <KeyStepper
                value={current.performanceKey}
                referenceKey={current.originalKey}
                onChange={(key) => changeKey(current.id, key)}
              />
            </div>
            <PartOrder key={`parts-${current.id}`} flow={current.flow} />
            {current.hasScore ? (
              <ScoreView songId={current.songId} fromKey={current.originalKey} toKey={current.performanceKey} />
            ) : (
              <SheetStage
                key={current.id}
                sheets={current.sheets}
                preferredKey={current.performanceKey}
                fallbackKey={current.originalKey}
              />
            )}
            {error ? <p className="mt-4 text-sm text-danger">{error}</p> : null}
            <div className="sticky bottom-0 mt-6 border-t border-line bg-sheet py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
              <div className="grid grid-cols-2 gap-2 wide:flex wide:justify-between">
                <button
                  type="button"
                  className="min-h-12 border border-line bg-sheet px-4 font-semibold hover:bg-wash disabled:opacity-30"
                  onClick={() => moveSong(-1)}
                  disabled={songIndex === 0}
                >
                  이전 곡
                </button>
                <button
                  type="button"
                  className="min-h-12 bg-ink px-4 font-semibold text-white hover:bg-black disabled:opacity-30 wide:min-w-28"
                  onClick={() => moveSong(1)}
                  disabled={songIndex >= lastSongIndex}
                >
                  다음 곡
                </button>
              </div>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
