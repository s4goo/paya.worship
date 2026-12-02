"use client";

import { useId, useRef, useState, type FormEvent } from "react";
import { closestCenter, DndContext, DragOverlay, KeyboardSensor, MouseSensor, TouchSensor, useSensor, useSensors, type DragEndEvent } from "@dnd-kit/core";
import { rectSortingStrategy, SortableContext, sortableKeyboardCoordinates, useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { Button } from "@/components/button";
import type { ActionResult, SetlistItem } from "@/lib/types";

const iconButton = "flex h-11 w-11 shrink-0 items-center justify-center text-muted hover:bg-wash hover:text-ink focus-visible:-outline-offset-2";

function SongCard({ item, index, selected, onSelect, onEditMemo }: {
  item: SetlistItem;
  index: number;
  selected: boolean;
  onSelect: () => void;
  onEditMemo: () => void;
}) {
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } = useSortable({ id: item.id });

  return (
    <li
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      className={`min-w-0 border border-line rounded-sm ${selected ? "border-l-2 border-l-ink bg-wash" : "bg-sheet"} ${isDragging ? "opacity-40" : ""}`}
    >
      <div className="flex h-11 items-center">
        <button
          type="button"
          ref={setActivatorNodeRef}
          {...attributes}
          {...listeners}
          aria-label={`${index + 1}. ${item.songTitle} 순서 옮기기`}
          className={`${iconButton} cursor-grab touch-none active:cursor-grabbing`}
        >
          <svg aria-hidden="true" width="16" height="16" viewBox="0 0 16 16" fill="currentColor">
            <path d="M4 3h2v2H4zm6 0h2v2h-2zM4 7h2v2H4zm6 0h2v2h-2zm-6 4h2v2H4zm6 0h2v2h-2z" />
          </svg>
        </button>
        <span className="min-w-0 flex-1 truncate text-center text-xs tabular-nums text-muted">
          {index + 1} <span className="ml-1 font-semibold text-chord">{item.performanceKey}</span>
        </span>
        <button
          type="button"
          aria-label={`${item.songTitle} 메모 편집`}
          aria-haspopup="dialog"
          title={item.notes ? "메모 편집" : "메모 추가"}
          className={`${iconButton} relative ${item.notes ? "text-chord" : ""}`}
          onClick={onEditMemo}
        >
          <svg aria-hidden="true" width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.35" strokeLinecap="round" strokeLinejoin="round">
            <path d="m3 10.9 7.6-7.6a1.5 1.5 0 0 1 2.1 2.1l-7.6 7.6-2.8.7L3 10.9Z M9.6 4.3l2.1 2.1" />
          </svg>
          {item.notes && <span aria-hidden="true" className="absolute right-2.5 top-2.5 size-1.5 rounded-full bg-chord" />}
        </button>
      </div>
      <button
        type="button"
        aria-current={selected ? "true" : undefined}
        onClick={onSelect}
        className="block h-11 w-full truncate px-3 text-left text-sm font-semibold hover:bg-stage focus-visible:-outline-offset-2"
        title={item.songTitle}
      >
        {item.songTitle}
      </button>
    </li>
  );
}

export function SetlistSongOrder({ items, selectedId, onSelect, onReorder, onSaveMemo }: {
  items: SetlistItem[];
  selectedId: string;
  onSelect: (id: string) => void;
  onReorder: (fromId: string, toId: string) => void;
  onSaveMemo: (id: string, notes: string) => Promise<ActionResult>;
}) {
  const contextId = useId();
  const memoTitleId = useId();
  const dialog = useRef<HTMLDialogElement>(null);
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [memoItem, setMemoItem] = useState<SetlistItem | null>(null);
  const [memo, setMemo] = useState("");
  const [memoError, setMemoError] = useState("");
  const [savingMemo, setSavingMemo] = useState(false);
  const dragging = items.find((item) => item.id === draggingId);
  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 160, tolerance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  function finishDrag({ active, over }: DragEndEvent) {
    setDraggingId(null);
    if (over && active.id !== over.id) onReorder(String(active.id), String(over.id));
  }

  function editMemo(item: SetlistItem) {
    setMemoItem(item);
    setMemo(item.notes);
    setMemoError("");
    dialog.current?.showModal();
  }

  async function saveMemo(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!memoItem || savingMemo) return;
    const notes = memo.trim();
    if (notes === memoItem.notes) {
      dialog.current?.close();
      return;
    }
    setSavingMemo(true);
    setMemoError("");
    try {
      const result = await onSaveMemo(memoItem.id, notes);
      if (result.ok) dialog.current?.close();
      else setMemoError(result.message);
    } catch {
      setMemoError("곡 메모를 저장하지 못했습니다.");
    } finally {
      setSavingMemo(false);
    }
  }

  return (
    <section aria-label="콘티 곡 순서" className="space-y-3 border-t border-line pt-5">
      <div>
        <h2 className="text-lg font-semibold">곡 순서</h2>
        <p className="mt-1 text-sm text-muted">손잡이를 끌어 순서를 바꾸고, 곡 이름을 눌러 편집합니다.</p>
      </div>
      <DndContext
        id={contextId}
        sensors={sensors}
        collisionDetection={closestCenter}
        onDragStart={({ active }) => setDraggingId(String(active.id))}
        onDragCancel={() => setDraggingId(null)}
        onDragEnd={finishDrag}
      >
        <SortableContext items={items.map((item) => item.id)} strategy={rectSortingStrategy}>
          <ol className="grid max-h-[12rem] grid-cols-[repeat(auto-fill,minmax(min(100%,9rem),1fr))] items-start gap-2 overflow-y-auto overscroll-contain">
            {items.map((item, index) => (
              <SongCard
                key={item.id}
                item={item}
                index={index}
                selected={selectedId === item.id}
                onSelect={() => onSelect(item.id)}
                onEditMemo={() => editMemo(item)}
              />
            ))}
          </ol>
        </SortableContext>
        <DragOverlay dropAnimation={null}>
          {dragging && (
            <div aria-hidden="true" className="flex h-[90px] items-center border border-ink bg-sheet px-3 text-sm font-semibold shadow-md">
              <span className="truncate">{dragging.songTitle}</span>
            </div>
          )}
        </DragOverlay>
      </DndContext>
      <dialog
        ref={dialog}
        aria-labelledby={memoTitleId}
        onCancel={(event) => { if (savingMemo) event.preventDefault(); }}
        className="fixed inset-0 m-auto w-[min(30rem,94vw)] border border-line bg-sheet p-5 text-ink backdrop:bg-black/40"
      >
        <form onSubmit={saveMemo} className="space-y-4">
          <h3 id={memoTitleId} className="text-lg font-semibold">{memoItem?.songTitle} 메모</h3>
          <textarea
            aria-label="곡 메모"
            className="field"
            rows={3}
            maxLength={500}
            placeholder="예: 여성 리드, 2절부터"
            value={memo}
            onChange={(event) => setMemo(event.target.value)}
            disabled={savingMemo}
          />
          {memoError && <p role="alert" className="text-sm text-danger">{memoError}</p>}
          <div className="flex justify-end gap-2">
            <Button tone="ghost" className="min-h-11" onClick={() => dialog.current?.close()} disabled={savingMemo}>취소</Button>
            <Button type="submit" className="min-h-11" disabled={savingMemo}>{savingMemo ? "저장 중…" : "저장"}</Button>
          </div>
        </form>
      </dialog>
    </section>
  );
}
