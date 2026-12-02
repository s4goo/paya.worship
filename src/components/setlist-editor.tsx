"use client";

import { useEffect, useRef, useState } from "react";
import { arrayMove } from "@dnd-kit/sortable";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  addSetlistItem,
  deleteSetlist,
  removeSetlistItem,
  reorderSetlistItems,
  setItemFlow,
  setItemKey,
  setItemNotes,
  setItemSheet,
  setSetlistAssignment,
  updateSetlistMeta,
} from "@/actions/setlists";
import { Button, ButtonLink } from "@/components/button";
import { Dropdown } from "@/components/dropdown";
import { OrderEditor } from "@/components/order-editor";
import { KeyStepper } from "@/components/key-stepper";
import { SheetSelector } from "@/components/sheet-selector";
import { SelectedSheet } from "@/components/selected-sheet";
import { SetlistSongOrder } from "@/components/setlist-song-order";
import { PageHeader } from "@/components/page-header";
import { useRefreshOnShow } from "@/components/use-refresh-on-show";
import { useSaveQueue } from "@/components/use-save-queue";
import { sheetLinkLabel, sortSheets } from "@/lib/sheet-keys";
import { IMAGE_SHEET_KEY_LOCKED, sheetKind } from "@/lib/sheet-selection";
import { youtubeHref, youtubePlaylistHref, youtubeVideoId } from "@/lib/youtube";
import { SETLIST_ASSIGNMENT_NAME_LIMIT, SETLIST_SESSION_ROLES, type SetlistAssignment } from "@/lib/setlist-assignments";
import type { SetlistDetail, SetlistItem, SetlistMeta, SongOption } from "@/lib/types";

function withLatestSongs(current: SetlistItem[], incoming: SetlistItem[]) {
  const byId = new Map(incoming.map((item) => [item.id, item]));
  let changed = false;
  const next = current.map((item) => {
    const fresh = byId.get(item.id);
    if (!fresh) return item;
    const sameSong =
      fresh.youtubeUrl === item.youtubeUrl &&
      fresh.songTitle === item.songTitle &&
      fresh.artist === item.artist &&
      fresh.originalKey === item.originalKey &&
      fresh.hasScore === item.hasScore &&
      JSON.stringify(fresh.songFlow) === JSON.stringify(item.songFlow) &&
      JSON.stringify(fresh.sheets) === JSON.stringify(item.sheets);
    if (sameSong) return item;
    changed = true;
    return {
      ...item,
      youtubeUrl: fresh.youtubeUrl,
      songTitle: fresh.songTitle,
      artist: fresh.artist,
      originalKey: fresh.originalKey,
      hasScore: fresh.hasScore,
      songFlow: fresh.songFlow,
      sheets: fresh.sheets,
    };
  });
  return changed ? next : current;
}

export function SetlistEditor({ setlist, songs }: { setlist: SetlistDetail; songs: SongOption[] }) {
  const router = useRouter();
  useRefreshOnShow();
  const { enqueue, error } = useSaveQueue();
  const itemsRef = useRef<SetlistItem[]>(setlist.items);
  const [items, setItems] = useState(setlist.items);
  const [title, setTitle] = useState(setlist.title);
  const [serviceDate, setServiceDate] = useState(setlist.serviceDate);
  const [assignments, setAssignments] = useState(setlist.assignments);
  const savedAssignments = useRef(setlist.assignments);
  const [notes, setNotes] = useState(setlist.notes);
  const [songId, setSongId] = useState(songs[0]?.id ?? "");
  const [selectedItemId, setSelectedItemId] = useState(setlist.items[0]?.id);
  const [localError, setLocalError] = useState<string | null>(null);
  const [openPreviews, setOpenPreviews] = useState<Record<string, boolean>>({});
  const playlistHref = youtubePlaylistHref(items.map((item) => item.youtubeUrl));
  const missingVideos = items.filter((item) => !youtubeVideoId(item.youtubeUrl)).length;
  const item = items.find((entry) => entry.id === selectedItemId) ?? items[0];

  useEffect(() => {
    setItems((current) => {
      const next = withLatestSongs(current, setlist.items);
      itemsRef.current = next;
      return next;
    });
  }, [setlist]);

  function commit(next: SetlistItem[]) {
    itemsRef.current = next;
    setItems(next);
  }

  function meta(next: Partial<SetlistMeta> = {}): SetlistMeta {
    return {
      id: setlist.id,
      title: next.title ?? title,
      serviceDate: next.serviceDate ?? serviceDate,
      notes: next.notes ?? notes,
    };
  }

  function assignmentField(role: SetlistAssignment, label: string) {
    return (
      <label key={role} className="block">
        <span className="mb-1 block text-sm text-muted">{label}</span>
        <input
          className="field"
          maxLength={SETLIST_ASSIGNMENT_NAME_LIMIT}
          value={assignments[role] ?? ""}
          onChange={(event) => {
            const name = event.target.value;
            setAssignments((current) => ({ ...current, [role]: name }));
          }}
          onBlur={(event) => {
            const name = event.target.value.trim();
            setAssignments((current) => ({ ...current, [role]: name }));
            enqueue(async () => {
              if (name === (savedAssignments.current[role] ?? "")) return { ok: true, data: null };
              const result = await setSetlistAssignment(setlist.id, role, name);
              if (result.ok) savedAssignments.current = { ...savedAssignments.current, [role]: name };
              return result;
            });
          }}
        />
      </label>
    );
  }

  function move(fromId: string, toId: string) {
    enqueue(async () => {
      const current = itemsRef.current;
      const from = current.findIndex((entry) => entry.id === fromId);
      const to = current.findIndex((entry) => entry.id === toId);
      if (from < 0 || to < 0) return { ok: false, message: "순서를 저장하지 못했습니다." };
      const next = arrayMove(current, from, to);
      commit(next);

      function restoreOrder() {
        const byId = new Map(itemsRef.current.map((entry) => [entry.id, entry]));
        commit(current.map((entry) => byId.get(entry.id) ?? entry));
      }

      try {
        const result = await reorderSetlistItems(setlist.id, next.map((entry) => entry.id));
        if (!result.ok) restoreOrder();
        return result;
      } catch (error) {
        restoreOrder();
        throw error;
      }
    });
  }

  async function saveSongMemo(id: string, notes: string) {
    const result = await setItemNotes(id, notes);
    if (result.ok) commit(itemsRef.current.map((entry) => entry.id === id ? { ...entry, notes } : entry));
    return result;
  }

  return (
    <div className="space-y-6">
      <PageHeader
        divider={false}
        eyebrow="콘티"
        title={title || "제목 없음"}
        description="곡마다 키와 순서를 바꾸면 바로 저장됩니다."
        actions={
          <>
            <ButtonLink href={`/setlists/${setlist.id}/practice`} tone="ghost" className="min-h-11">연습 시작</ButtonLink>
            
            {playlistHref ? (
              <a
                className="inline-flex min-h-11 items-center justify-center border border-line bg-sheet px-3 text-sm font-semibold hover:bg-wash"
                href={playlistHref}
                target="_blank"
                rel="noreferrer"
              >
                재생목록
              </a>
            ) : null}
            <Button
              tone="danger"
              onClick={async () => {
                if (!window.confirm("이 콘티를 삭제합니다. 곡 라이브러리의 곡은 남아 있습니다.")) return;
                const result = await deleteSetlist(setlist.id);
                if (!result.ok) {
                  setLocalError(result.message);
                  return;
                }
                router.push("/setlists");
                router.refresh();
              }}
            >
              콘티 삭제
            </Button>
            <ButtonLink href={`/setlists/${setlist.id}/present`} className="min-h-11">합주 시작</ButtonLink>
          </>
        }
      />

      {playlistHref && missingVideos > 0 ? (
        <p className="text-sm text-muted">유튜브 링크가 없는 {missingVideos}곡은 재생목록에서 빠집니다.</p>
      ) : null}

      <section className="grid gap-4 wide:grid-cols-2">
        <label className="block wide:col-span-2">
          <span className="mb-1 block text-sm text-muted">제목</span>
          <input
            className="field"
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            onBlur={() => enqueue(() => updateSetlistMeta(meta()))}
          />
        </label>
        <label className="block">
          <span className="mb-1 block text-sm text-muted">날짜</span>
          <input
            className="field"
            type="date"
            value={serviceDate}
            onChange={(event) => {
              const nextDate = event.target.value;
              setServiceDate(nextDate);
              enqueue(() => updateSetlistMeta(meta({ serviceDate: nextDate })));
            }}
          />
        </label>
        {assignmentField("leader", "인도자")}
        <label className="block wide:col-span-2">
          <span className="mb-1 block text-sm text-muted">메모</span>
          <textarea
            className="field min-h-24"
            value={notes}
            onChange={(event) => setNotes(event.target.value)}
            onBlur={() => enqueue(() => updateSetlistMeta(meta()))}
          />
        </label>
        <section aria-labelledby="setlist-sessions" className="border-t border-line pt-4 wide:col-span-2">
          <h2 id="setlist-sessions" className="text-lg font-semibold">세션</h2>
          <div className="mt-3 grid grid-cols-2 gap-4 wide:grid-cols-3">
            {SETLIST_SESSION_ROLES.map(({ id, label }) => assignmentField(id, label))}
          </div>
        </section>

      </section>

      <section className="border-t border-line pt-5">
        <h2 className="text-lg font-semibold">곡 추가</h2>
        {songs.length === 0 ? (
          <p className="mt-2 text-sm text-muted">곡 라이브러리가 비어 있습니다.</p>
        ) : (
          <div className="mt-3 flex flex-col gap-2 wide:flex-row wide:items-center">
            <Dropdown
              label="추가할 곡"
              hideLabel
              className="wide:max-w-md wide:flex-1"
              value={songId}
              onChange={setSongId}
              options={songs.map((song) => ({ value: song.id, label: `${song.title}, ${song.originalKey}` }))}
            />
            <Button
              onClick={() => {
                if (!songId) return;
                enqueue(async () => {
                  const result = await addSetlistItem(setlist.id, songId);
                  if (result.ok) {
                    commit([...itemsRef.current, result.data]);
                    setSelectedItemId(result.data.id);
                  }
                  return result;
                });
              }}
              className="w-full shrink-0 whitespace-nowrap wide:w-auto"
            >
              콘티에 추가
            </Button>
          </div>
        )}
        <Link href="/songs/new" className="mt-1 inline-flex min-h-11 items-center text-sm text-muted underline underline-offset-2 hover:text-ink">
          찾는 곡이 없나요?
        </Link>
      </section>

      {error || localError ? <p className="text-sm text-danger">{localError ?? error}</p> : null}

      {item ? (
        <>
          <SetlistSongOrder items={items} selectedId={item.id} onSelect={setSelectedItemId} onReorder={move} onSaveMemo={saveSongMemo} />
          <article key={item.id} className="border-t border-line py-5">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <p className="text-sm text-muted">
                  {items.indexOf(item) + 1}. 원곡 {item.originalKey}
                </p>
                <h2 className="text-xl font-semibold">
                  <Link href={`/songs/${item.songId}`} className="underline decoration-line underline-offset-2">
                    {item.songTitle}
                  </Link>
                </h2>
                {item.artist ? <p className="text-sm text-muted">{item.artist}</p> : null}
                {youtubeHref(item.youtubeUrl) ? (
                  <a className="mt-1 inline-flex min-h-11 items-center text-sm font-semibold underline" href={youtubeHref(item.youtubeUrl) ?? undefined} target="_blank" rel="noreferrer">
                    유튜브 바로가기
                  </a>
                ) : null}
              </div>
              <KeyStepper
                value={item.performanceKey}
                referenceKey={item.originalKey}
                disabledReason={item.sheets.some((sheet) => sheet.id === item.selectedSheetId && sheetKind(sheet.mime) === "image")
                  ? IMAGE_SHEET_KEY_LOCKED : undefined}
                onChange={(key) => {
                  commit(itemsRef.current.map((entry) => (entry.id === item.id ? { ...entry, performanceKey: key } : entry)));
                  enqueue(() => setItemKey(item.id, key));
                }}
              />
            </div>
            <div className="mt-4 space-y-3">
              <SheetSelector sheets={item.sheets} value={item.selectedSheetId} onChange={(sheetId) => {
                enqueue(async () => {
                  const result = await setItemSheet(item.id, sheetId);
                  if (result.ok) commit(itemsRef.current.map((entry) => entry.id === item.id ? { ...entry, ...result.data } : entry));
                  return result;
                });
              }} />
              <details open={openPreviews[item.id] ?? false} onToggle={(event) => {
                const open = event.currentTarget.open;
                setOpenPreviews((current) => current[item.id] === open ? current : { ...current, [item.id]: open });
              }}>
                <summary className="cursor-pointer py-2 text-sm text-muted">선택한 악보 미리보기</summary>
                {openPreviews[item.id] && <SelectedSheet sheet={item.sheets.find((sheet) => sheet.id === item.selectedSheetId)} performanceKey={item.performanceKey} />}
              </details>
            </div>
            <div className="mt-4">
              <h3 className="text-sm font-semibold">순서</h3>
              <p className="mt-1 text-sm text-muted">항목을 눌러 추가하고, 손잡이를 끌어 순서를 바꿉니다.</p>
              <div className="mt-3">
                <OrderEditor
                  flow={item.flow}
                  onChange={(flow) => {
                    commit(itemsRef.current.map((entry) => (entry.id === item.id ? { ...entry, flow } : entry)));
                    enqueue(() => setItemFlow(item.id, flow));
                  }}
                />
              </div>
            </div>
            <div className="mt-3 flex flex-wrap items-center gap-3">
              {sortSheets(item.sheets).map((sheet) => (
                <a key={sheet.id} className="text-sm font-semibold text-chord" href={`/api/sheets/${sheet.id}`} target="_blank" rel="noreferrer">
                  {sheetLinkLabel(sheet)}
                </a>
              ))}
              <Button
                tone="danger"
                onClick={() => {
                  enqueue(async () => {
                    const result = await removeSetlistItem(item.id);
                    if (result.ok) commit(itemsRef.current.filter((entry) => entry.id !== item.id));
                    return result;
                  });
                }}
              >
                콘티에서 빼기
              </Button>
            </div>
          </article>
        </>
      ) : <p className="text-sm text-muted">이 예배에는 아직 곡이 없습니다.</p>}
    </div>
  );
}
