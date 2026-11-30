"use client";

import { useEffect, useRef, useState } from "react";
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
  updateSetlistMeta,
} from "@/actions/setlists";
import { Button, ButtonLink } from "@/components/button";
import { OrderEditor } from "@/components/order-editor";
import { KeyStepper } from "@/components/key-stepper";
import { PageHeader } from "@/components/page-header";
import { useRefreshOnShow } from "@/components/use-refresh-on-show";
import { useSaveQueue } from "@/components/use-save-queue";
import { samePartOrder } from "@/lib/parts";
import { youtubeHref, youtubePlaylistHref, youtubeVideoId } from "@/lib/youtube";
import { SERVICE_LABELS } from "@/lib/sections";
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
  const [serviceLabel, setServiceLabel] = useState(setlist.serviceLabel);
  const [notes, setNotes] = useState(setlist.notes);
  const [songId, setSongId] = useState(songs[0]?.id ?? "");
  const [localError, setLocalError] = useState<string | null>(null);
  const playlistHref = youtubePlaylistHref(items.map((item) => item.youtubeUrl));
  const missingVideos = items.filter((item) => !youtubeVideoId(item.youtubeUrl)).length;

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
      serviceLabel: next.serviceLabel ?? serviceLabel,
      notes: next.notes ?? notes,
    };
  }

  function move(index: number, direction: -1 | 1) {
    const current = itemsRef.current;
    const nextIndex = index + direction;
    if (nextIndex < 0 || nextIndex >= current.length) return;
    const copy = current.slice();
    const [item] = copy.splice(index, 1);
    copy.splice(nextIndex, 0, item);
    commit(copy);
    enqueue(() => reorderSetlistItems(setlist.id, copy.map((entry) => entry.id)));
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="콘티"
        title={title || "제목 없음"}
        description="곡마다 키와 순서를 바꾸면 바로 저장됩니다."
        actions={
          <>
            <ButtonLink href={`/setlists/${setlist.id}/present`}>크게 보기</ButtonLink>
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
          </>
        }
      />

      {playlistHref && missingVideos > 0 ? (
        <p className="text-sm text-muted">유튜브 링크가 없는 {missingVideos}곡은 재생목록에서 빠집니다.</p>
      ) : null}

      <section className="grid gap-4 border-t border-line pt-5 sm:grid-cols-2">
        <label className="block sm:col-span-2">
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
        <label className="block">
          <span className="mb-1 block text-sm text-muted">예배</span>
          <input
            className="field"
            list="service-labels"
            value={serviceLabel}
            onChange={(event) => setServiceLabel(event.target.value)}
            onBlur={() => enqueue(() => updateSetlistMeta(meta()))}
          />
          <datalist id="service-labels">
            {SERVICE_LABELS.map((label) => (
              <option key={label} value={label} />
            ))}
          </datalist>
        </label>
        <label className="block sm:col-span-2">
          <span className="mb-1 block text-sm text-muted">메모</span>
          <textarea
            className="field min-h-24"
            value={notes}
            onChange={(event) => setNotes(event.target.value)}
            onBlur={() => enqueue(() => updateSetlistMeta(meta()))}
          />
        </label>
      </section>

      <section className="border-t border-line pt-5">
        <h2 className="text-lg font-semibold">곡 올리기</h2>
        {songs.length === 0 ? (
          <p className="mt-2 text-sm text-muted">
            먼저{" "}
            <Link className="font-semibold underline" href="/songs/new">
              곡을 추가
            </Link>
            해 주세요.
          </p>
        ) : (
          <div className="mt-3 flex flex-col gap-2 sm:flex-row sm:items-center">
            <select className="field w-full sm:max-w-md" value={songId} onChange={(event) => setSongId(event.target.value)} aria-label="추가할 곡">
              {songs.map((song) => (
                <option key={song.id} value={song.id}>
                  {song.title}, {song.originalKey}
                </option>
              ))}
            </select>
            <Button
              onClick={() => {
                if (!songId) return;
                enqueue(async () => {
                  const result = await addSetlistItem(setlist.id, songId);
                  if (result.ok) commit([...itemsRef.current, result.data]);
                  return result;
                });
              }}
              className="w-full sm:w-auto"
            >
              콘티에 추가
            </Button>
          </div>
        )}
      </section>

      {error || localError ? <p className="text-sm text-danger">{localError ?? error}</p> : null}

      <div className="space-y-4">
        {items.length === 0 ? <p className="text-sm text-muted">이 예배에는 아직 곡이 없습니다.</p> : null}
        {items.map((item, index) => (
          <article key={item.id} className="border-t border-line py-5">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div className="flex gap-3">
                <div className="flex flex-col gap-1">
                  <Button tone="ghost" className="h-11 w-11 px-0" onClick={() => move(index, -1)} disabled={index === 0} aria-label="곡을 위로">
                    ↑
                  </Button>
                  <Button
                    tone="ghost"
                    className="h-11 w-11 px-0"
                    onClick={() => move(index, 1)}
                    disabled={index === items.length - 1}
                    aria-label="곡을 아래로"
                  >
                    ↓
                  </Button>
                </div>
                <div>
                  <p className="text-sm text-muted">
                    {index + 1}. 원곡 {item.originalKey}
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
              </div>
              <KeyStepper
                value={item.performanceKey}
                referenceKey={item.originalKey}
                onChange={(key) => {
                  commit(itemsRef.current.map((entry) => (entry.id === item.id ? { ...entry, performanceKey: key } : entry)));
                  enqueue(() => setItemKey(item.id, key));
                }}
              />
            </div>
            <div className="mt-4">
              <h3 className="text-sm font-semibold text-muted">이 예배 순서</h3>
              <div className="mt-2">
                <OrderEditor
                  flow={item.flow}
                  onChange={(flow) => {
                    commit(itemsRef.current.map((entry) => (entry.id === item.id ? { ...entry, flow } : entry)));
                    enqueue(() => setItemFlow(item.id, flow));
                  }}
                />
              </div>
              {!samePartOrder(item.flow, item.songFlow) ? (
                <button
                  type="button"
                  className="mt-2 text-sm font-semibold underline"
                  onClick={() => {
                    commit(itemsRef.current.map((entry) => (entry.id === item.id ? { ...entry, flow: item.songFlow } : entry)));
                    enqueue(() => setItemFlow(item.id, item.songFlow));
                  }}
                >
                  곡 기본 순서로
                </button>
              ) : null}
            </div>
            <label className="mt-4 block">
              <span className="mb-1 block text-sm text-muted">이 곡 메모</span>
              <input
                className="field"
                value={item.notes}
                placeholder="예: 여성 리드, 2절부터"
                onChange={(event) => {
                  const notes = event.target.value;
                  commit(itemsRef.current.map((entry) => (entry.id === item.id ? { ...entry, notes } : entry)));
                }}
                onBlur={() => {
                  const notes = itemsRef.current.find((entry) => entry.id === item.id)?.notes ?? "";
                  enqueue(() => setItemNotes(item.id, notes));
                }}
              />
            </label>
            <div className="mt-3 flex flex-wrap items-center gap-3">
              {item.sheets.map((sheet) => (
                <a key={sheet.id} className="text-sm font-semibold text-chord" href={`/api/sheets/${sheet.id}`} target="_blank" rel="noreferrer">
                  {sheet.label}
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
        ))}
      </div>
    </div>
  );
}
