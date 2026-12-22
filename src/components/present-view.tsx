"use client";

import { useCallback, useEffect, useId, useOptimistic, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { setItemKey, setItemSheet } from "@/actions/setlists";
import { Button } from "@/components/button";
import { FullscreenSheet } from "@/components/fullscreen-sheet";
import { KeyStepper } from "@/components/key-stepper";
import { PracticeOrderButton } from "@/components/practice-order-button";
import { SheetSelector } from "@/components/sheet-selector";
import { SetlistUnavailable } from "@/components/setlist-unavailable";
import { prepareStageSheet, stageSheetReady, warmNearbyStage } from "@/components/warm-stage";
import { IMAGE_SHEET_KEY_LOCKED, sheetKind, sheetOptionLabel } from "@/lib/sheet-selection";
import { useSetlistUpdates } from "@/components/use-setlist-updates";
import { useSetlistSelection } from "@/components/use-setlist-selection";
import { formatServiceDate } from "@/lib/format";
import { partHighlightBackground, sheetPartGroups, type Part } from "@/lib/parts";

import { stepKey } from "@/lib/transpose";
import type { SetlistDetail } from "@/lib/types";
import { youtubeHref } from "@/lib/youtube";

export type StageMode = "performance" | "practice";

function PartOrder({ flow }: { flow: Part[] }) {
  const [openId, setOpenId] = useState<string | null>(null);
  const memoId = useId();
  const groups = sheetPartGroups(flow);
  if (!groups.length) return null;

  const openGroup = groups.find(({ members }) => members[0].part.id === openId && members.some(({ part }) => part.memo));
  return (
    <section aria-label="파트 순서" className="min-w-0 py-1">
      <ol role="list" className="flex flex-wrap items-end justify-center gap-y-2 text-center font-handwritten text-[clamp(1.35rem,2.7vw,2rem)] leading-none font-bold">
        {groups.map(({ label, members }, index) => {
          const id = members[0].part.id;
          const hasMemo = members.some(({ part }) => part.memo);
          const expanded = openGroup === groups[index];
          const backgroundColor = partHighlightBackground(members[0].part);
          return (
            <li key={id} className="flex min-w-0 max-w-full items-end">
              <div className="flex min-w-0 flex-col items-center">
                {members.map(({ part, repeat }) => {
                  const note = part.scoreNote?.trim();
                  return note ? (
                    <span key={part.id} className="max-w-full text-sm leading-tight font-normal wrap-anywhere whitespace-pre-wrap text-muted wide:text-base">
                      ({repeat === null ? note : `${repeat}번째 · ${note}`})
                    </span>
                  ) : null;
                })}
                {hasMemo ? (
                  <button
                    type="button"
                    className="cursor-pointer rounded-sm whitespace-nowrap underline decoration-dotted underline-offset-4"
                    style={{ backgroundColor }}
                    aria-label={`${label} 파트 메모`}
                    aria-expanded={expanded}
                    aria-controls={memoId}
                    onClick={() => setOpenId(expanded ? null : id)}
                  >
                    {label}
                  </button>
                ) : <span className="rounded-sm whitespace-nowrap" style={{ backgroundColor }}>{label}</span>}
              </div>
              {index < groups.length - 1 && <span aria-hidden="true" className="shrink-0 whitespace-pre">{" - "}</span>}
            </li>
          );
        })}
      </ol>
      <div id={memoId} hidden={!openGroup} className="mx-auto mt-2 max-w-lg space-y-1.5 border border-line bg-wash px-3 py-2 text-sm">
        {openGroup?.members.map(({ part, repeat }) => part.memo ? (
          <div key={part.id} className="flex items-baseline gap-2">
            {repeat !== null && <span className="shrink-0 font-semibold">{repeat}번째</span>}
            <p className="min-w-0 whitespace-pre-wrap">{part.memo}</p>
          </div>
        ) : null)}
      </div>
    </section>
  );
}

export function PresentView({ setlist: initial, mode }: { setlist: SetlistDetail; mode: StageMode }) {
  const { setlist, inkRevision } = useSetlistUpdates(initial);
  return setlist ? <LiveStage key={setlist.id} setlist={setlist} mode={mode} inkRevision={inkRevision} /> : <SetlistUnavailable />;
}

function LiveStage({ setlist, mode, inkRevision }: { setlist: SetlistDetail; mode: StageMode; inkRevision: number }) {
  const practice = mode === "practice";
  const [leader, setLeader] = useState(false);
  const leaderDialog = useRef<HTMLDialogElement>(null);
  const leaderTitle = useId();
  const leaderDescription = useId();
  const canEdit = practice && leader;
  const sessionView = practice && !leader;
  const [savingKey, startKeyChange] = useTransition();
  const [keyError, setKeyError] = useState<string | null>(null);
  const [items, setOptimisticKey] = useOptimistic(setlist.items, (items, change: { itemId: string; key: string; selectedSheetId?: string }) =>
    items.map((item) => (item.id === change.itemId ? {
      ...item,
      performanceKey: change.key,
      selectedSheetId: change.selectedSheetId ?? item.selectedSheetId,
    } : item)),
  );
  const { index: songIndex, select: selectSong } = useSetlistSelection(items);
  const lastSongIndex = Math.max(items.length - 1, 0);
  const current = items[songIndex];
  const selectedSheet = current?.sheets.find((sheet) => sheet.id === current.selectedSheetId);
  const imageSheet = selectedSheet != null && sheetKind(selectedSheet.mime) === "image";
  const practiceVideo = canEdit && current ? youtubeHref(current.youtubeUrl) : null;
  const navToken = useRef(0);
  const mounted = useRef(true);
  const [preparing, setPreparing] = useState(false);

  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);

  useEffect(() => {
    warmNearbyStage(items, songIndex, inkRevision);
  }, [items, songIndex, inkRevision]);

  const showSong = useCallback((index: number) => {
    const item = items[index];
    if (!item || index === songIndex) return;
    const token = ++navToken.current;
    const sheet = item.sheets.find((entry) => entry.id === item.selectedSheetId);
    const finish = () => {
      if (!mounted.current || navToken.current !== token) return;
      setPreparing(false);
      selectSong(item.id, index);
    };
    if (!sheet || stageSheetReady(item.id, sheet)) {
      finish();
      return;
    }
    setPreparing(true);
    const timer = window.setTimeout(finish, 4_000);
    void prepareStageSheet(item.id, sheet).catch(() => undefined).finally(() => {
      window.clearTimeout(timer);
      finish();
    });
  }, [items, selectSong, songIndex]);

  const moveSong = useCallback((direction: -1 | 1) => {
    showSong(Math.min(Math.max(songIndex + direction, 0), lastSongIndex));
  }, [lastSongIndex, showSong, songIndex]);

  function changeSheet(sheetId: string) {
    if (!canEdit || !current) return;
    const sheet = current.sheets.find((sheet) => sheet.id === sheetId);
    if (!sheet) return;
    const key = sheetKind(sheet.mime) === "image" && sheet.sheetKey ? sheet.sheetKey : current.performanceKey;
    setKeyError(null);
    startKeyChange(async () => {
      setOptimisticKey({ itemId: current.id, key, selectedSheetId: sheetId });
      try {
        const result = await setItemSheet(current.id, sheetId);
        if (!result.ok) setKeyError(result.message);
      } catch {
        setKeyError("악보 선택을 저장하지 못했습니다.");
      }
    });
  }

  const changeKey = useCallback((itemId: string, key: string) => {
    if (!canEdit || imageSheet) return;
    setKeyError(null);
    startKeyChange(async () => {
      setOptimisticKey({ itemId, key });
      try {
        const result = await setItemKey(itemId, key);
        setKeyError(result.ok ? null : result.message);
      } catch {
        setKeyError("키를 저장하지 못했습니다.");
      }
    });
  }, [canEdit, imageSheet, setOptimisticKey, startKeyChange]);

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      const target = event.target;
      if (document.querySelector("dialog[open]")) return;
      if (target instanceof HTMLElement && target.closest('input, textarea, [role="combobox"]')) return;
      if (event.key === "ArrowRight" || event.key === "ArrowLeft") {
        event.preventDefault();
        moveSong(event.key === "ArrowRight" ? 1 : -1);
      } else if (canEdit && current && !imageSheet && (event.key === "ArrowUp" || event.key === "ArrowDown")) {
        event.preventDefault();
        changeKey(current.id, stepKey(current.performanceKey, event.key === "ArrowUp" ? 1 : -1));
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [canEdit, changeKey, current, imageSheet, moveSong]);

  return (
    <div className="flex min-h-screen flex-col bg-sheet text-ink">
      <header className="border-b border-line px-4 pt-[max(1rem,env(safe-area-inset-top))] pb-4 wide:px-8">
        <div className="mb-2 flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
          <Link href={sessionView ? "/setlists" : `/setlists/${setlist.id}`} className="inline-flex min-h-11 items-center gap-2 text-sm font-semibold">
            <span aria-hidden="true">←</span>
            <span className="underline underline-offset-2">{sessionView ? "콘티 목록" : "편집으로 돌아가기"}</span>
          </Link>
          {practice && (
            canEdit ? (
              <Button tone="ghost" className="ml-auto min-h-11" onClick={() => {
                setLeader(false);
                setKeyError(null);
              }}>세션 모드로 돌아가기</Button>
            ) : (
              <Button tone="ghost" className="ml-auto min-h-11" aria-haspopup="dialog" onClick={() => leaderDialog.current?.showModal()}>
                인도자 모드
              </Button>
            )
          )}
        </div>
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div className="min-w-0">
            <p className="text-sm font-semibold text-muted">{canEdit ? "연습 · 인도자 모드" : practice ? "연습 모드" : "합주 모드"}</p>
            <h1 className="text-xl font-semibold wide:text-2xl">{setlist.title}</h1>
            <p className="text-sm text-muted">{formatServiceDate(setlist.serviceDate)}</p>
            <p className="text-sm">{setlist.serviceLabel}</p>
          </div>
          {!sessionView && (
            <p className="text-sm text-muted tablet:hidden">
              좌우 방향키로 곡 이동{canEdit && current && !imageSheet && " · 위아래 방향키로 키 변경"}
            </p>
          )}
        </div>
      </header>
      {practice && (
        <dialog
          ref={leaderDialog}
          aria-labelledby={leaderTitle}
          aria-describedby={leaderDescription}
          className="fixed inset-0 m-auto w-[min(24rem,calc(100%-2rem))] space-y-4 rounded-sm border border-line bg-sheet p-5 text-ink backdrop:bg-black/40"
        >
          <h2 id={leaderTitle} className="text-lg font-semibold">이 콘티의 인도자가 맞나요?</h2>
          <p id={leaderDescription} className="text-sm text-muted">편집한 순서, 악보, 연주 키와 필기는 같은 콘티를 열어 둔 팀원에게도 반영됩니다.</p>
          <div className="flex justify-end gap-2">
            <Button autoFocus tone="ghost" className="min-h-11" onClick={() => leaderDialog.current?.close()}>취소</Button>
            <Button className="min-h-11" onClick={() => {
              leaderDialog.current?.close();
              setLeader(true);
            }}>네, 인도자입니다</Button>
          </div>
        </dialog>
      )}

      {!current ? (
        <div className="flex flex-1 items-center justify-center px-6">
          <div className="text-center">
            <p>이 콘티에 곡이 없습니다.</p>
            <Link href={`/setlists/${setlist.id}`} className="mt-3 inline-block font-semibold">
              곡 추가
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
                  onClick={() => showSong(index)}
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
            <div className="mb-4">
              <h2 className="max-w-full pt-1 text-2xl font-semibold wide:text-3xl">{current.songTitle}</h2>
              {!sessionView && current.notes ? <p className="mt-2 text-sm text-muted">{current.notes}</p> : null}
              {canEdit ? (
                <div className="mt-3 space-y-2">
                  <SheetSelector sheets={current.sheets} value={current.selectedSheetId} onChange={changeSheet} disabled={savingKey} />
                  <div className="flex flex-wrap items-start gap-2">
                    <KeyStepper
                      value={current.performanceKey}
                      referenceKey={current.originalKey}
                      onChange={(key) => changeKey(current.id, key)}
                      disabledReason={imageSheet ? IMAGE_SHEET_KEY_LOCKED : undefined}
                    />
                    {practiceVideo ? (
                      <a
                        className="inline-flex min-h-12 items-center border border-line bg-sheet px-3 text-sm font-semibold hover:bg-wash"
                        href={practiceVideo}
                        target="_blank"
                        rel="noreferrer"
                      >
                        유튜브 바로가기
                      </a>
                    ) : null}
                  </div>
                  <p role="status" className="text-sm text-muted">
                    {savingKey ? "저장 중…" : imageSheet ? "악보 선택은 콘티에 저장됩니다." : "악보 선택과 연주 키는 콘티에 저장됩니다."}
                  </p>
                  {keyError ? <p role="alert" className="text-sm text-danger">{keyError}</p> : null}
                </div>
              ) : null}
              {!practice && selectedSheet && <p className="mt-2 text-sm text-muted">{sheetOptionLabel(selectedSheet)}</p>}
            </div>
            <FullscreenSheet
              sheet={selectedSheet}
              itemId={current.id}
              editableInk={canEdit}
              showImageInfo={!sessionView}
              inkRevision={inkRevision}
              songTitle={current.songTitle}
              performanceKey={current.performanceKey}
              songIndex={songIndex}
              songCount={items.length}
              onMoveSong={moveSong}
              preparing={preparing}
              partOrder={current.flow.length > 0 ? <PartOrder key={current.id} flow={current.flow} /> : undefined}
              orderEditor={canEdit ? <PracticeOrderButton key={current.id} itemId={current.id} songTitle={current.songTitle} flow={current.flow} /> : undefined}
            />
            <div className="sticky bottom-0 mt-6 border-t border-line bg-sheet py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
              {preparing ? <p role="status" className="pb-2 text-center text-sm text-muted">다음 악보를 불러오는 중</p> : null}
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
