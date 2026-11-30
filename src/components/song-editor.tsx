"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { deleteSong, saveSong } from "@/actions/songs";
import { Button } from "@/components/button";
import { KeyField } from "@/components/key-field";
import { OrderEditor } from "@/components/order-editor";
import { SheetPanel } from "@/components/sheet-panel";
import type { Part } from "@/lib/parts";
import type { SongDetail, SongDraft } from "@/lib/types";
import { youtubeHref } from "@/lib/youtube";

function toDraft(song: SongDetail): SongDraft {
  return {
    id: song.id,
    title: song.title,
    artist: song.artist,
    originalKey: song.originalKey,
    youtubeUrl: song.youtubeUrl,
    memo: song.memo,
    flow: song.flow,
  };
}

export function SongEditor({ song }: { song: SongDetail }) {
  const router = useRouter();
  const [draft, setDraft] = useState(() => toDraft(song));
  const [baseline, setBaseline] = useState(() => JSON.stringify(toDraft(song)));
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const dirty = JSON.stringify(draft) !== baseline;

  useEffect(() => {
    if (!dirty) return;
    const onBeforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault();
    };
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => window.removeEventListener("beforeunload", onBeforeUnload);
  }, [dirty]);

  function setFlow(flow: Part[]) {
    setDraft((current) => ({ ...current, flow }));
  }

  async function save() {
    setSaving(true);
    const result = await saveSong(draft);
    setSaving(false);
    if (!result.ok) {
      setMessage(result.message);
      return;
    }
    setBaseline(JSON.stringify(draft));
    setMessage(null);
    router.refresh();
  }

  async function remove() {
    if (!window.confirm("이 곡과 악보를 삭제합니다. 콘티에 들어 있는 곡은 지울 수 없습니다.")) return;
    const result = await deleteSong(song.id);
    if (!result.ok) {
      setMessage(result.message);
      return;
    }
    router.push("/songs");
    router.refresh();
  }

  return (
    <div className="space-y-6">
      <section className="grid gap-4">
        <label className="block">
          <span className="mb-1 block text-sm text-muted">제목</span>
          <input className="field text-xl font-semibold" value={draft.title} onChange={(event) => setDraft({ ...draft, title: event.target.value })} />
        </label>
        <label className="block">
          <span className="mb-1 block text-sm text-muted">아티스트</span>
          <input className="field" value={draft.artist} onChange={(event) => setDraft({ ...draft, artist: event.target.value })} />
        </label>
        <div className="grid gap-4 sm:grid-cols-[12rem_minmax(0,1fr)_auto] sm:items-end">
          <label className="block">
            <span className="mb-1 block text-sm text-muted">원곡 키</span>
            <KeyField value={draft.originalKey} onChange={(originalKey) => setDraft({ ...draft, originalKey })} />
          </label>
          <label className="block min-w-0">
            <span className="mb-1 block text-sm text-muted">유튜브</span>
            <input
              className="field"
              inputMode="url"
              placeholder="https://youtu.be/..."
              value={draft.youtubeUrl}
              onChange={(event) => setDraft({ ...draft, youtubeUrl: event.target.value })}
            />
          </label>
          {youtubeHref(draft.youtubeUrl) ? (
            <a
              className="inline-flex min-h-11 items-center justify-center border border-line bg-sheet px-3 text-sm font-semibold hover:bg-wash"
              href={youtubeHref(draft.youtubeUrl) ?? undefined}
              target="_blank"
              rel="noreferrer"
            >
              바로가기
            </a>
          ) : (
            <span className="inline-flex min-h-11 items-center px-3 text-sm text-muted">바로가기</span>
          )}
        </div>
        <label className="block">
          <span className="mb-1 block text-sm text-muted">메모</span>
          <textarea className="field" value={draft.memo} onChange={(event) => setDraft({ ...draft, memo: event.target.value })} />
        </label>
      </section>

      <SheetPanel songId={song.id} sheets={song.sheets} />

      <section className="border-t border-line pt-6">
        <h2 className="text-lg font-semibold">순서</h2>
        <p className="mt-1 text-sm leading-6 text-muted">절과 코러스를 고른 뒤 넣고, 손잡이를 끌어 이 곡의 순서를 바꿉니다. 같은 코러스를 여러 번 넣을 수 있습니다.</p>
        <div className="mt-4">
          <OrderEditor flow={draft.flow} onChange={setFlow} />
        </div>
      </section>

      <div className="sticky bottom-0 z-20 -mx-4 flex flex-col gap-3 border-t border-line bg-sheet px-4 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:-mx-6 sm:px-6 lg:-mx-8 lg:flex-row lg:items-center lg:justify-between lg:px-8">
        <p className={`text-sm ${message ? "text-danger" : "text-muted"}`}>
          {message ?? (dirty ? "아직 저장하지 않은 수정이 있습니다." : "곡 정보가 저장되어 있습니다. 악보는 올리면 바로 저장됩니다.")}
        </p>
        <div className="grid grid-cols-2 gap-2 lg:flex">
          <Button tone="danger" onClick={remove}>
            곡 삭제
          </Button>
          <Button onClick={save} disabled={!dirty || saving}>
            {saving ? "저장 중" : "곡 저장"}
          </Button>
        </div>
      </div>
    </div>
  );
}
