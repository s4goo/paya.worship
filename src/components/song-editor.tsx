"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { deleteSong, saveSong } from "@/actions/songs";
import { Button } from "@/components/button";
import { KeyField } from "@/components/key-field";
import { SheetPanel } from "@/components/sheet-panel";
import { SONG_CATEGORIES } from "@/lib/song-categories";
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
    categories: song.categories,
  };
}

export function SongEditor({ song }: { song: SongDetail }) {
  const router = useRouter();
  const fixed = song.fixed;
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
          <input
            className="field text-xl font-semibold"
            value={draft.title}
            readOnly={fixed}
            onChange={(event) => setDraft({ ...draft, title: event.target.value })}
          />
        </label>
        <label className="block">
          <span className="mb-1 block text-sm text-muted">아티스트</span>
          <input className="field" value={draft.artist} readOnly={fixed} onChange={(event) => setDraft({ ...draft, artist: event.target.value })} />
        </label>
        <div className="grid gap-4 wide:grid-cols-[12rem_minmax(0,1fr)_auto] wide:items-end">
          <label className="block">
            <span className="mb-1 block text-sm text-muted">원곡 키</span>
            <KeyField value={draft.originalKey} disabled={fixed} onChange={(originalKey) => setDraft({ ...draft, originalKey })} />
          </label>
          <label className="block min-w-0">
            <span className="mb-1 block text-sm text-muted">유튜브</span>
            <input
              className="field"
              inputMode="url"
              placeholder="https://youtu.be/..."
              value={draft.youtubeUrl}
              readOnly={fixed}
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
        <div className="grid gap-4 desktop:grid-cols-2">
          {SONG_CATEGORIES.map((category) => (
            <label key={category.id} className="block">
              <span className="mb-1 block text-sm text-muted">{category.label}</span>
              <select
                className="field"
                disabled={fixed}
                value={draft.categories[category.id] ?? ""}
                onChange={(event) => setDraft({ ...draft, categories: { ...draft.categories, [category.id]: event.target.value } })}
              >
                <option value="">없음</option>
                {category.options.map((option) => (
                  <option key={option} value={option}>
                    {option}
                  </option>
                ))}
              </select>
            </label>
          ))}
        </div>
        <label className="block">
          <span className="mb-1 block text-sm text-muted">메모</span>
          <textarea className="field" value={draft.memo} readOnly={fixed} onChange={(event) => setDraft({ ...draft, memo: event.target.value })} />
        </label>
      </section>

      <SheetPanel songId={song.id} sheets={song.sheets} originalKey={song.originalKey} hasScore={song.hasScore} fixed={fixed} />

      <div className="sticky bottom-0 z-20 -mx-4 flex flex-col gap-3 border-t border-line bg-sheet px-4 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] wide:-mx-8 wide:flex-row wide:items-center wide:justify-between wide:px-8">
        <p className={`text-sm ${message ? "text-danger" : "text-muted"}`}>
          {fixed
            ? "고정 곡입니다. 내용과 악보는 sheets 폴더에서 수정합니다."
            : (message ?? (dirty ? "아직 저장하지 않은 수정이 있습니다." : "곡 정보가 저장되어 있습니다. 악보는 올리면 바로 저장됩니다."))}
        </p>
        {fixed ? null : (
          <div className="grid grid-cols-2 gap-2 wide:flex">
            <Button tone="danger" onClick={remove}>
              곡 삭제
            </Button>
            <Button onClick={save} disabled={!dirty || saving}>
              {saving ? "저장 중" : "곡 저장"}
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}
