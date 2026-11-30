"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { setItemKey } from "@/actions/setlists";
import { ChordChart } from "@/components/chord-chart";
import { KeyStepper } from "@/components/key-stepper";
import { useSaveQueue } from "@/components/use-save-queue";
import { formatServiceDate } from "@/lib/format";
import { stepKey, transposeChart } from "@/lib/transpose";
import type { Section, SetlistDetail, SetlistItem } from "@/lib/types";

type Step = {
  item: SetlistItem;
  section: Section | null;
  sectionNumber: number;
  sectionCount: number;
};

function buildSequence(items: SetlistItem[]): Step[] {
  return items.flatMap((item): Step[] => {
    const sections = item.flow
      .map((id) => item.sections.find((section) => section.id === id) ?? null)
      .filter((section): section is Section => Boolean(section));
    if (sections.length === 0) {
      return [{ item, section: null, sectionNumber: 1, sectionCount: 1 }];
    }
    return sections.map((section, index) => ({
      item,
      section,
      sectionNumber: index + 1,
      sectionCount: sections.length,
    }));
  });
}

export function PresentView({ setlist }: { setlist: SetlistDetail }) {
  const { enqueue, error } = useSaveQueue();
  const itemsRef = useRef(setlist.items);
  const [items, setItems] = useState(setlist.items);
  const [cursor, setCursor] = useState(0);
  const sequence = useMemo(() => buildSequence(items), [items]);
  const safeCursor = Math.min(cursor, Math.max(sequence.length - 1, 0));
  const current = sequence[safeCursor] ?? null;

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
      if (event.key === "ArrowRight") {
        event.preventDefault();
        setCursor((value) => Math.min(value + 1, Math.max(sequence.length - 1, 0)));
      } else if (event.key === "ArrowLeft") {
        event.preventDefault();
        setCursor((value) => Math.max(value - 1, 0));
      } else if ((event.key === "ArrowUp" || event.key === "ArrowDown") && current) {
        event.preventDefault();
        const delta = event.key === "ArrowUp" ? 1 : -1;
        changeKey(current.item.id, stepKey(current.item.performanceKey, delta));
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [changeKey, current, sequence.length]);

  const body =
    current?.section == null
      ? ""
      : transposeChart(current.section.body, current.item.chartKey, current.item.performanceKey);

  return (
    <div className="flex min-h-screen flex-col bg-sheet text-ink">
      <header className="flex flex-col gap-2 border-b border-line px-4 pt-[max(1rem,env(safe-area-inset-top))] pb-4 sm:px-8 md:flex-row md:items-end md:justify-between">
        <div className="min-w-0">
          <Link href={`/setlists/${setlist.id}`} className="inline-flex min-h-11 items-center text-sm font-semibold">
            편집으로 돌아가기
          </Link>
          <h1 className="text-xl font-semibold sm:text-2xl">{setlist.title}</h1>
          <p className="text-sm text-muted">{formatServiceDate(setlist.serviceDate)}</p>
          <p className="text-sm">{setlist.serviceLabel}</p>
        </div>
        <p className="text-sm text-muted">방향키 좌우로 섹션, 위아래로 키</p>
      </header>

      {items.length === 0 || !current ? (
        <div className="flex flex-1 items-center justify-center px-6">
          <div className="text-center">
            <p>이 콘티에 곡이 없습니다.</p>
            <Link href={`/setlists/${setlist.id}`} className="mt-3 inline-block font-semibold">
              곡 올리기
            </Link>
          </div>
        </div>
      ) : (
        <div className="flex min-h-0 min-w-0 flex-1 flex-col md:flex-row">
          <aside className="flex gap-2 overflow-x-auto border-b border-line px-4 py-2 md:w-56 md:flex-col md:overflow-y-auto md:border-r md:border-b-0 md:px-0 lg:w-64">
            {items.map((item, index) => {
              const active = item.id === current.item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    const next = sequence.findIndex((step) => step.item.id === item.id);
                    if (next >= 0) setCursor(next);
                  }}
                  className={`min-h-12 shrink-0 border-b-2 px-3 py-2 text-left md:border-b-0 md:border-l-2 ${active ? "border-ink bg-wash" : "border-transparent hover:bg-wash"}`}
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
          <section className="flex min-w-0 flex-1 flex-col px-4 py-5 sm:px-8">
            <div className="mb-6 flex flex-col gap-4 md:flex-row md:flex-wrap md:items-end md:justify-between">
              <div className="min-w-0">
                <p className="text-sm font-semibold">
                  {current.section?.label ?? "순서 없음"} {safeCursor + 1}/{sequence.length}
                </p>
                <h2 className="mt-1 text-2xl font-semibold sm:text-3xl">{current.item.songTitle}</h2>
                {current.item.notes ? <p className="mt-1 text-sm text-muted">{current.item.notes}</p> : null}
              </div>
              <KeyStepper
                value={current.item.performanceKey}
                referenceKey={current.item.chartKey}
                onChange={(key) => changeKey(current.item.id, key)}
              />
            </div>
            <div className="flex-1">
              <ChordChart body={body} size="lg" />
            </div>
            {error ? <p className="mt-4 text-sm text-danger">{error}</p> : null}
            <div className="sticky bottom-0 mt-6 border-t border-line bg-sheet py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
              {current.item.sheets.length > 0 ? (
                <div className="mb-2 flex flex-wrap gap-3 text-sm">
                  {current.item.sheets.map((sheet) => (
                    <a key={sheet.id} className="inline-flex min-h-11 items-center font-semibold text-chord" href={`/api/sheets/${sheet.id}`} target="_blank" rel="noreferrer">
                      {sheet.label}
                    </a>
                  ))}
                </div>
              ) : null}
              <div className="grid grid-cols-2 gap-2 sm:flex sm:justify-between">
                <button
                  type="button"
                  className="min-h-12 border border-line bg-sheet px-4 font-semibold hover:bg-wash disabled:opacity-30"
                  onClick={() => setCursor((value) => Math.max(value - 1, 0))}
                  disabled={safeCursor === 0}
                >
                  이전
                </button>
                <button
                  type="button"
                  className="min-h-12 bg-ink px-4 font-semibold text-white hover:bg-black disabled:opacity-30 sm:min-w-28"
                  onClick={() => setCursor((value) => Math.min(value + 1, sequence.length - 1))}
                  disabled={safeCursor >= sequence.length - 1}
                >
                  다음
                </button>
              </div>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
