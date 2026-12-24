"use client";

import { useOptimistic, useState, useTransition } from "react";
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
import { DirectoryField } from "@/components/directory-field";
import { OrderEditor } from "@/components/order-editor";
import { KeyStepper } from "@/components/key-stepper";
import { SheetSelector } from "@/components/sheet-selector";
import { EditableSheetPreview } from "@/components/selected-sheet";
import { SetlistSongOrder } from "@/components/setlist-song-order";
import { SetlistUnavailable } from "@/components/setlist-unavailable";
import { PageHeader } from "@/components/page-header";
import { useSetlistUpdates } from "@/components/use-setlist-updates";
import { useSaveQueue } from "@/components/use-save-queue";
import { IMAGE_SHEET_KEY_LOCKED, sheetKind } from "@/lib/sheet-selection";
import { youtubeHref, youtubePlaylistHref, youtubeVideoId } from "@/lib/youtube";
import { isSetlistAssignment, SETLIST_ASSIGNMENT_NAME_LIMIT, SETLIST_SESSION_ROLES, type SetlistAssignment } from "@/lib/setlist-assignments";
import type { ActionResult, SetlistDetail, SetlistItem, SetlistMetaField, SongOption } from "@/lib/types";

type Field = SetlistMetaField | SetlistAssignment;
type FieldDraft = { value: string; base: string; pending?: boolean; error?: string };
type ItemUpdate = (items: SetlistItem[]) => SetlistItem[];

export function SetlistEditor({ setlist: initial, songs: initialSongs, members }: { setlist: SetlistDetail; songs: SongOption[]; members: string[] }) {
  const { setlist, songs, sync, inkRevision } = useSetlistUpdates(initial, initialSongs);
  return setlist ? <LiveEditor key={setlist.id} setlist={setlist} songs={songs ?? initialSongs} members={members} sync={sync} inkRevision={inkRevision} /> : <SetlistUnavailable />;
}

function LiveEditor({ setlist, songs, members, sync, inkRevision }: { setlist: SetlistDetail; songs: SongOption[]; members: string[]; sync: () => Promise<boolean>; inkRevision: number }) {
  const router = useRouter();
  const { enqueue, error } = useSaveQueue();
  const [, startItemChange] = useTransition();
  const [items, updateItems] = useOptimistic(setlist.items, (items, update: ItemUpdate) => update(items));
  const [drafts, setDrafts] = useState<Partial<Record<Field, FieldDraft>>>({});
  const [songId, setSongId] = useState(songs[0]?.id ?? "");
  const [selectedItemId, setSelectedItemId] = useState(setlist.items[0]?.id);
  const [localError, setLocalError] = useState<string | null>(null);
  const [openPreviews, setOpenPreviews] = useState<Record<string, boolean>>({});
  const playlistHref = youtubePlaylistHref(items.map((item) => item.youtubeUrl));
  const missingVideos = items.filter((item) => !youtubeVideoId(item.youtubeUrl)).length;
  const item = items.find((entry) => entry.id === selectedItemId) ?? items[0];
  const songToAdd = songs.find((song) => song.id === songId)?.id ?? songs[0]?.id ?? "";

  function serverValue(field: Field) {
    return isSetlistAssignment(field) ? setlist.assignments[field] ?? "" : setlist[field];
  }

  function draftField(field: Field, value: string) {
    const draft = { value, base: drafts[field]?.base ?? serverValue(field) };
    setDrafts((current) => ({ ...current, [field]: draft }));
    return draft;
  }

  async function saveField(field: Field, draft = drafts[field]) {
    if (!draft || draft.pending) return;
    if (draft.value === draft.base) {
      setDrafts((current) => ({ ...current, [field]: undefined }));
      return;
    }
    setDrafts((current) => ({ ...current, [field]: { ...draft, pending: true, error: undefined } }));
    const result = await enqueue(() => isSetlistAssignment(field)
      ? setSetlistAssignment(setlist.id, field, draft.value, draft.base)
      : updateSetlistMeta(setlist.id, field, draft.value, draft.base), false);
    setDrafts((current) => ({
      ...current,
      [field]: result.ok ? undefined : { ...draft, error: result.message },
    }));
    if (!result.ok) void sync();
  }

  function fieldFeedback(field: Field) {
    const draft = drafts[field];
    if (!draft?.error) return null;
    return (
      <div className="mt-1 space-y-2">
        <p role="alert" className="text-sm text-danger">{draft.error}</p>
        {draft.base !== serverValue(field) && (
          <p className="text-sm text-muted">저장된 값 · {serverValue(field) || "비어 있음"}</p>
        )}
        <div className="flex flex-wrap gap-2">
          <Button tone="ghost" onClick={() => setDrafts((current) => ({ ...current, [field]: undefined }))}>저장된 값 사용</Button>
          <Button tone="ghost" onClick={() => void saveField(field, { ...draft, base: serverValue(field) })}>내 수정 저장</Button>
        </div>
      </div>
    );
  }

  function editField(field: Field) {
    return {
      value: drafts[field]?.value ?? serverValue(field),
      readOnly: drafts[field]?.pending,
      onChange: (event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => draftField(field, event.target.value),
      onBlur: () => { if (!drafts[field]?.error) void saveField(field); },
    };
  }

  function assignmentField(role: SetlistAssignment, label: string) {
    return (
      <div key={role}>
        {role === "leader" ? <label className="block">
          <span className="mb-1 block text-sm text-muted">{label}</span>
          <input className="field" maxLength={SETLIST_ASSIGNMENT_NAME_LIMIT} {...editField(role)} />
        </label> : <DirectoryField label={label} names={members} value={drafts[role]?.value ?? serverValue(role)}
          disabled={drafts[role]?.pending} onChange={(value) => draftField(role, value)}
          onCommit={(value) => void saveField(role, { value, base: drafts[role]?.base ?? serverValue(role) })} />}
        {fieldFeedback(role)}
      </div>
    );
  }

  function saveItems(task: () => Promise<ActionResult<unknown>>, update?: ItemUpdate) {
    const result = enqueue(task);
    startItemChange(async () => {
      if (update) updateItems(update);
      if (!(await result).ok) void sync();
    });
    return result;
  }

  function move(fromId: string, toId: string) {
    const from = items.findIndex((entry) => entry.id === fromId);
    const to = items.findIndex((entry) => entry.id === toId);
    if (from < 0 || to < 0) return;
    const expected = items.map((entry) => entry.id);
    const ordered = arrayMove(expected, from, to);
    saveItems(() => reorderSetlistItems(setlist.id, ordered, expected), (latest) => {
      if (latest.length !== expected.length || latest.some((entry, index) => entry.id !== expected[index])) return latest;
      return arrayMove(latest, from, to);
    });
  }

  function saveSongMemo(id: string, notes: string, expected: string) {
    return enqueue(() => setItemNotes(id, notes, expected), false);
  }

  return (
    <div className="space-y-6">
      <PageHeader
        divider={false}
        eyebrow="콘티"
        title={(drafts.title?.value ?? setlist.title) || "제목 없음"}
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
        <div className="wide:col-span-2">
          <label className="block">
            <span className="mb-1 block text-sm text-muted">제목</span>
            <input className="field" {...editField("title")} />
          </label>
          {fieldFeedback("title")}
        </div>
        <div>
          <label className="block">
            <span className="mb-1 block text-sm text-muted">날짜</span>
            <input
              className="field"
              type="date"
              value={drafts.serviceDate?.value ?? setlist.serviceDate}
              readOnly={drafts.serviceDate?.pending}
              onChange={(event) => void saveField("serviceDate", draftField("serviceDate", event.target.value))}
            />
          </label>
          {fieldFeedback("serviceDate")}
        </div>
        {assignmentField("leader", "인도자")}
        <div className="wide:col-span-2">
          <label className="block">
            <span className="mb-1 block text-sm text-muted">메모</span>
            <textarea className="field min-h-24" {...editField("notes")} />
          </label>
          {fieldFeedback("notes")}
        </div>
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
              value={songToAdd}
              onChange={setSongId}
              options={songs.map((song) => ({ value: song.id, label: `${song.title}, ${song.originalKey}` }))}
            />
            <Button
              onClick={() => {
                if (!songToAdd) return;
                enqueue(async () => {
                  const result = await addSetlistItem(setlist.id, songToAdd);
                  if (result.ok) setSelectedItemId(result.data.id);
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
                  saveItems(() => setItemKey(item.id, key), (latest) => latest.map((entry) =>
                    entry.id === item.id ? { ...entry, performanceKey: key } : entry,
                  ));
                }}
              />
            </div>
            <div className="mt-4 space-y-3">
              <SheetSelector sheets={item.sheets} value={item.selectedSheetId} onChange={(sheetId) => {
                saveItems(() => setItemSheet(item.id, sheetId));
              }} />
              <details open={openPreviews[item.id] ?? false} onToggle={(event) => {
                const open = event.currentTarget.open;
                setOpenPreviews((current) => current[item.id] === open ? current : { ...current, [item.id]: open });
              }}>
                <summary className="cursor-pointer py-2 text-sm text-muted">선택한 악보 미리보기 및 편집</summary>
                {openPreviews[item.id] && <EditableSheetPreview sheet={item.sheets.find((sheet) => sheet.id === item.selectedSheetId)} performanceKey={item.performanceKey} itemId={item.id} inkRevision={inkRevision} />}
              </details>
            </div>
            <div className="mt-4">
              <h3 className="text-sm font-semibold">파트 순서</h3>
              <p className="mt-1 text-sm text-muted">파트를 끌어 순서를 바꾸고, 연필 아이콘으로 노트와 하이라이트 색상을 편집합니다.</p>
              <div className="mt-3">
                <OrderEditor
                  flow={item.flow}
                  onChange={async (flow) => {
                    const result = await saveItems(() => setItemFlow(item.id, flow, item.flow), (latest) => latest.map((entry) =>
                      entry.id === item.id ? { ...entry, flow } : entry,
                    ));
                    return result.ok;
                  }}
                />
              </div>
            </div>
            <div className="mt-3 flex flex-wrap items-center gap-3">
              <Button
                tone="danger"
                onClick={() => saveItems(() => removeSetlistItem(item.id))}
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
