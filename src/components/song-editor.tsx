"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { deleteSong, saveSong } from "@/actions/songs";
import { ChordChart } from "@/components/chord-chart";
import { Button } from "@/components/button";
import { FlowEditor } from "@/components/flow-editor";
import { KeyField } from "@/components/key-field";
import { KeyStepper } from "@/components/key-stepper";
import { SheetPanel } from "@/components/sheet-panel";
import { nextSectionLabel, SECTION_TYPES } from "@/lib/sections";
import { transposeChart } from "@/lib/transpose";
import type { SectionType } from "@/lib/sections";
import type { SongDetail, SongDraft } from "@/lib/types";

function toDraft(song: SongDetail): SongDraft {
  return {
    id: song.id,
    title: song.title,
    artist: song.artist,
    originalKey: song.originalKey,
    chartKey: song.chartKey,
    tempo: song.tempo,
    timeSignature: song.timeSignature,
    memo: song.memo,
    sections: song.sections
      .slice()
      .sort((a, b) => a.sortOrder - b.sortOrder)
      .map(({ id, type, label, body }) => ({ id, type, label, body })),
    flow: song.flow,
  };
}

export function SongEditor({ song }: { song: SongDetail }) {
  const router = useRouter();
  const [draft, setDraft] = useState(() => toDraft(song));
  const [baseline, setBaseline] = useState(() => JSON.stringify(toDraft(song)));
  const [previewKey, setPreviewKey] = useState(song.chartKey);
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

  function updateSection(id: string, patch: Partial<SongDraft["sections"][number]>) {
    setDraft((current) => ({
      ...current,
      sections: current.sections.map((section) => (section.id === id ? { ...section, ...patch } : section)),
    }));
  }

  function addSection(type: SectionType) {
    const id = crypto.randomUUID();
    setDraft((current) => {
      const section = { id, type, label: nextSectionLabel(type, current.sections), body: "" };
      return { ...current, sections: [...current.sections, section], flow: [...current.flow, id] };
    });
  }

  function moveSection(index: number, direction: -1 | 1) {
    setDraft((current) => {
      const next = index + direction;
      if (next < 0 || next >= current.sections.length) return current;
      const sections = current.sections.slice();
      const [section] = sections.splice(index, 1);
      sections.splice(next, 0, section);
      return { ...current, sections };
    });
  }

  function removeSection(id: string) {
    setDraft((current) => ({
      ...current,
      sections: current.sections.filter((section) => section.id !== id),
      flow: current.flow.filter((step) => step !== id),
    }));
  }

  function rewriteChart() {
    if (previewKey === draft.chartKey) return;
    const confirmed = window.confirm(
      `${draft.chartKey}에 적힌 코드를 ${previewKey} 기준으로 다시 적습니다. 곡 저장 전에는 페이지를 새로고침하면 돌아갑니다.`,
    );
    if (!confirmed) return;
    setDraft((current) => ({
      ...current,
      chartKey: previewKey,
      sections: current.sections.map((section) => ({
        ...section,
        body: transposeChart(section.body, current.chartKey, previewKey),
      })),
    }));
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

  const preview = draft.flow
    .map((id) => draft.sections.find((section) => section.id === id))
    .filter((section): section is SongDraft["sections"][number] => Boolean(section));

  return (
    <div className="space-y-6">
      <div className="grid gap-6 xl:grid-cols-[minmax(0,1.15fr)_minmax(18rem,0.85fr)]">
        <div className="order-2 space-y-6 xl:order-1">
          <section>
            <div className="grid gap-4">
              <label className="block">
                <span className="mb-1 block text-sm text-muted">제목</span>
                <input
                  className="field text-xl font-semibold"
                  value={draft.title}
                  onChange={(event) => setDraft({ ...draft, title: event.target.value })}
                />
              </label>
              <label className="block">
                <span className="mb-1 block text-sm text-muted">아티스트</span>
                <input className="field" value={draft.artist} onChange={(event) => setDraft({ ...draft, artist: event.target.value })} />
              </label>
              <div className="grid gap-4 sm:grid-cols-2">
                <label className="block">
                  <span className="mb-1 block text-sm text-muted">원곡 키</span>
                  <KeyField value={draft.originalKey} onChange={(originalKey) => setDraft({ ...draft, originalKey })} />
                </label>
                <label className="block">
                  <span className="mb-1 block text-sm text-muted">코드 기준 키</span>
                  <KeyField value={draft.chartKey} onChange={(chartKey) => setDraft({ ...draft, chartKey })} />
                </label>
              </div>
              <p className="text-sm leading-6 text-muted">코드 기준 키는 지금 적혀 있는 코드 기호의 키입니다. 여기만 바꾸면 기호는 그대로 두고 해석만 바뀝니다.</p>
              <div className="grid gap-4 sm:grid-cols-2">
                <label className="block">
                  <span className="mb-1 block text-sm text-muted">템포</span>
                  <input
                    className="field"
                    inputMode="numeric"
                    value={draft.tempo ?? ""}
                    onChange={(event) => {
                      const value = event.target.value.trim();
                      setDraft({ ...draft, tempo: value === "" ? null : Number(value) });
                    }}
                  />
                </label>
                <label className="block">
                  <span className="mb-1 block text-sm text-muted">박자</span>
                  <input
                    className="field"
                    value={draft.timeSignature}
                    onChange={(event) => setDraft({ ...draft, timeSignature: event.target.value })}
                  />
                </label>
              </div>
              <label className="block">
                <span className="mb-1 block text-sm text-muted">메모</span>
                <textarea className="field" value={draft.memo} onChange={(event) => setDraft({ ...draft, memo: event.target.value })} />
              </label>
            </div>
          </section>

          <section className="space-y-3 border-t border-line pt-6">
            <div>
              <h2 className="text-lg font-semibold">섹션</h2>
              <p className="mt-1 text-sm leading-6 text-muted">코드는 가사 앞에 [G], [Am7], [D/F#]처럼 적습니다. 같은 Chorus를 순서에 여러 번 넣을 수 있습니다.</p>
            </div>
            <div className="flex flex-wrap gap-2">
              {SECTION_TYPES.map((section) => (
                <button
                  key={section.id}
                  type="button"
                  onClick={() => addSection(section.id)}
                  className="border border-line bg-sheet px-2.5 py-1 text-sm font-medium hover:bg-wash"
                >
                  {section.label}
                  <span className="ml-1 font-medium text-muted">{section.ko}</span>
                </button>
              ))}
            </div>
            {draft.sections.map((section, index) => (
              <article key={section.id} className="border-t border-line pt-4">
                <div className="grid gap-3 sm:grid-cols-[10rem_1fr]">
                  <label className="block text-sm">
                    <span className="mb-1 block text-muted">종류</span>
                    <select
                      className="field"
                      value={section.type}
                      onChange={(event) => updateSection(section.id, { type: event.target.value as SectionType })}
                    >
                      {SECTION_TYPES.map((type) => (
                        <option key={type.id} value={type.id}>
                          {type.label} ({type.ko})
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="block text-sm">
                    <span className="mb-1 block text-muted">이름</span>
                    <input className="field" value={section.label} onChange={(event) => updateSection(section.id, { label: event.target.value })} />
                  </label>
                </div>
                <textarea
                  className="field mt-3"
                  aria-label={`${section.label} 코드와 가사`}
                  value={section.body}
                  onChange={(event) => updateSection(section.id, { body: event.target.value })}
                  placeholder={"[G]한 줄의 가사\n[D]다음 줄"}
                />
                <div className="mt-3 flex flex-wrap gap-2">
                  <Button tone="ghost" onClick={() => moveSection(index, -1)} disabled={index === 0}>
                    위로
                  </Button>
                  <Button tone="ghost" onClick={() => moveSection(index, 1)} disabled={index === draft.sections.length - 1}>
                    아래로
                  </Button>
                  <Button tone="danger" onClick={() => removeSection(section.id)}>
                    섹션 삭제
                  </Button>
                </div>
              </article>
            ))}
          </section>
        </div>

        <aside className="order-1 xl:order-2">
          <div className="space-y-4 xl:sticky xl:top-6">
            <section className="border-t border-line pt-5 xl:border-t-0 xl:border-l xl:pt-0 xl:pl-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-lg font-semibold">미리보기</h2>
                  <p className="text-sm text-muted">코드 기준 {draft.chartKey}</p>
                </div>
                <KeyStepper value={previewKey} referenceKey={draft.chartKey} onChange={setPreviewKey} />
              </div>
              <div className="mt-3">
                <Button tone="ghost" onClick={rewriteChart} disabled={previewKey === draft.chartKey}>
                  코드를 {previewKey}로 옮겨 적기
                </Button>
              </div>
              <div className="mt-4">
                <h3 className="text-sm font-semibold text-muted">기본 순서</h3>
                <div className="mt-2">
                  <FlowEditor sections={draft.sections} flow={draft.flow} onChange={(flow) => setDraft({ ...draft, flow })} />
                </div>
              </div>
              <div className="mt-5 space-y-5">
                {preview.length === 0 ? <p className="text-sm text-muted">순서를 정하면 여기에 가사가 쌓입니다.</p> : null}
                {preview.map((section, index) => (
                  <div key={`${section.id}-${index}`}>
                    <p className="mb-2 text-sm font-semibold">{section.label}</p>
                    <ChordChart body={transposeChart(section.body, draft.chartKey, previewKey)} />
                  </div>
                ))}
              </div>
            </section>
          </div>
        </aside>
      </div>

      <SheetPanel songId={song.id} sheets={song.sheets} />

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
