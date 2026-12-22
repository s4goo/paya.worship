"use client";

import { useEffect, useId, useRef, useState, type CSSProperties } from "react";
import { closestCenter, DndContext, DragOverlay, KeyboardSensor, MouseSensor, TouchSensor, useSensor, useSensors, type DragEndEvent } from "@dnd-kit/core";
import { arrayMove, rectSortingStrategy, SortableContext, sortableKeyboardCoordinates, useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { Button } from "@/components/button";
import { Dropdown } from "@/components/dropdown";
import { PencilIcon } from "@/components/pencil-icon";
import { createPart, PART_MEMO_LIMIT, PART_OPTIONS, PART_SCORE_NOTE_LIMIT, partHighlightBackground, partLabel, scoreNoteLength, type Part } from "@/lib/parts";
import { INK_COLORS, type InkColor } from "@/lib/sheet-ink";

const partOptions = PART_OPTIONS.map(({ label }) => ({ value: label, label }));
const chipButton = "inline-flex h-11 min-w-10 shrink-0 items-center justify-center rounded-sm hover:bg-wash hover:text-ink focus-visible:-outline-offset-2";

function SortablePart({ part, index, editingDraft, memoId, onEditMemo, onUpdate, onRemove }: {
  part: Part;
  index: number;
  editingDraft: boolean;
  memoId?: string;
  onEditMemo: () => void;
  onUpdate: (part: Part) => void;
  onRemove: () => void;
}) {
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } = useSortable({ id: part.id });
  const label = partLabel(part);
  const description = `${index + 1}번째 ${label}`;

  return (
    <li
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition, "--part-highlight": partHighlightBackground(part) ?? "transparent" } as CSSProperties}
      className={`flex shrink-0 items-center rounded-sm border bg-sheet ${memoId ? "border-ink" : "border-line"} ${isDragging ? "opacity-40" : ""}`}
    >
      <button
        type="button"
        ref={setActivatorNodeRef}
        {...attributes}
        {...listeners}
        aria-label={`${description} 파트 순서 옮기기`}
        className={`${chipButton} cursor-grab touch-none px-3 text-sm font-semibold text-ink active:cursor-grabbing`}
      >
        {editingDraft ? <span aria-hidden="true" className="text-base">⋮⋮</span> : (
          <span className="rounded-sm bg-(--part-highlight)">{label}</span>
        )}
      </button>
      {editingDraft && (
        <Dropdown
          label={`${description} 파트 변경`}
          hideLabel
          className="text-sm font-semibold [&_.dropdown-trigger_.truncate]:rounded-sm [&_.dropdown-trigger_.truncate]:bg-(--part-highlight)"
          value={label}
          onChange={(value) => {
            const option = PART_OPTIONS.find((entry) => entry.label === value);
            if (option) onUpdate({ ...part, type: option.type, number: option.number });
          }}
          options={partOptions.some((option) => option.value === label) ? partOptions : [{ value: label, label }, ...partOptions]}
        />
      )}
      <button
        type="button"
        className={`${chipButton} relative text-muted`}
        onClick={onEditMemo}
        aria-label={`${description} 파트 노트 및 하이라이트 편집`}
        aria-expanded={Boolean(memoId)}
        aria-controls={memoId}
        title="파트 노트 및 하이라이트 편집"
      >
        <PencilIcon />
        {(part.scoreNote?.trim() || part.memo) && <span aria-hidden="true" className="absolute top-2 right-2 size-1.5 rounded-sm bg-ink" />}
      </button>
      <button type="button" className={`${chipButton} text-muted`} onClick={onRemove} aria-label={`${description} 파트 빼기`} title="파트 빼기">
        <span aria-hidden="true" className="text-lg leading-none">×</span>
      </button>
    </li>
  );
}

export function OrderEditor({ flow, onChange, editingDraft = false }: {
  flow: Part[];
  onChange: (flow: Part[]) => void | Promise<boolean>;
  editingDraft?: boolean;
}) {
  const dndId = useId();
  const memoId = useId();
  const noteCountId = useId();
  const noteField = useRef<HTMLInputElement>(null);
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [memoDraft, setMemoDraft] = useState<{ part: Part; text: string; scoreNote: string; highlightColor: InkColor | null } | null>(null);
  const [savingMemo, setSavingMemo] = useState(false);
  const dragging = flow.find((part) => part.id === draggingId);
  const editingPart = flow.find((part) => part.id === memoDraft?.part.id);
  const editingPartId = memoDraft?.part.id;
  const memoChangedRemotely = memoDraft && (editingPart?.memo !== memoDraft.part.memo
    || editingPart?.scoreNote !== memoDraft.part.scoreNote
    || (editingPart?.highlightColor ?? null) !== (memoDraft.part.highlightColor ?? null));
  const scoreNote = (editingDraft && editingPart ? editingPart.scoreNote : memoDraft?.scoreNote) ?? "";
  const highlightColor = (editingDraft && editingPart ? editingPart.highlightColor : memoDraft?.highlightColor) ?? null;
  const noteLength = scoreNoteLength(scoreNote);
  const noteTooLong = noteLength > PART_SCORE_NOTE_LIMIT;
  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 160, tolerance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  useEffect(() => {
    if (editingPartId) noteField.current?.focus();
  }, [editingPartId]);

  function onDragEnd({ active, over }: DragEndEvent) {
    setDraggingId(null);
    if (!over || active.id === over.id) return;
    const oldIndex = flow.findIndex((part) => part.id === active.id);
    const newIndex = flow.findIndex((part) => part.id === over.id);
    if (oldIndex >= 0 && newIndex >= 0) onChange(arrayMove(flow, oldIndex, newIndex));
  }

  function updatePart(updated: Part) {
    return onChange(flow.map((part) => part.id === updated.id ? updated : part));
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-2" role="group" aria-label="파트 추가">
        {PART_OPTIONS.map(({ type, number, label }) => (
          <Button key={label} tone="ghost" className="min-h-11 min-w-11" onClick={() => onChange([...flow, createPart(type, number)])}>
            {label}
          </Button>
        ))}
      </div>
      <DndContext
        id={dndId}
        sensors={sensors}
        collisionDetection={closestCenter}
        onDragStart={({ active }) => setDraggingId(String(active.id))}
        onDragCancel={() => setDraggingId(null)}
        onDragEnd={onDragEnd}
      >
        <div className="grid min-h-20 rounded-sm border border-line bg-menu p-3">
          {flow.length === 0 ? (
            <p className="self-center text-center text-sm text-muted">위에서 파트를 눌러 순서에 추가하세요.</p>
          ) : (
            <SortableContext items={flow.map((part) => part.id)} strategy={rectSortingStrategy}>
              <ol aria-label="파트 순서" className="flex max-h-[6.75rem] flex-wrap content-start gap-2 overflow-y-auto overscroll-contain px-0.5">
                {flow.map((part, index) => (
                  <SortablePart
                    key={part.id}
                    part={part}
                    index={index}
                    editingDraft={editingDraft}
                    memoId={editingPart?.id === part.id ? memoId : undefined}
                    onEditMemo={() => {
                      if (!savingMemo) setMemoDraft((current) => current?.part.id === part.id ? null : {
                        part,
                        text: part.memo,
                        scoreNote: part.scoreNote ?? "",
                        highlightColor: part.highlightColor ?? null,
                      });
                    }}
                    onUpdate={updatePart}
                    onRemove={() => {
                      if (editingPart?.id === part.id) setMemoDraft(null);
                      onChange(flow.filter((entry) => entry.id !== part.id));
                    }}
                  />
                ))}
              </ol>
            </SortableContext>
          )}
        </div>
        <DragOverlay dropAnimation={null}>
          {dragging && (
            <div aria-hidden="true" className="flex h-full items-center rounded-sm border border-ink bg-sheet px-3 text-sm font-semibold text-ink shadow-sm">
              <span className="rounded-sm" style={{ backgroundColor: partHighlightBackground(dragging) }}>{partLabel(dragging)}</span>
            </div>
          )}
        </DragOverlay>
      </DndContext>
      {memoDraft && (
        <div id={memoId} className="max-w-lg space-y-2 rounded-sm border border-line bg-sheet p-3">
          <div role="group" aria-label="파트 하이라이트 색상">
            <p className="text-sm font-semibold">{partLabel(editingPart ?? memoDraft.part)} 하이라이트 색상</p>
            <div className="mt-1 flex flex-wrap items-center gap-1">
              {([{ label: "없음", hex: null }, ...INK_COLORS] as const).map(({ label, hex }) => (
                <button
                  key={label}
                  type="button"
                  aria-label={label === "없음" ? "하이라이트 없음" : `${label} 하이라이트`}
                  aria-pressed={highlightColor === hex}
                  title={label}
                  disabled={savingMemo || !editingPart || (!editingDraft && Boolean(memoChangedRemotely))}
                  className="grid min-h-11 min-w-11 place-items-center rounded-sm border border-transparent hover:bg-wash aria-pressed:border-ink disabled:opacity-40"
                  onClick={() => editingDraft && editingPart
                    ? updatePart({ ...editingPart, highlightColor: hex })
                    : setMemoDraft({ ...memoDraft, highlightColor: hex })}
                >
                  {hex === null ? (
                    <span aria-hidden="true" className="text-sm text-muted">없음</span>
                  ) : (
                    <span aria-hidden="true" className="size-5 rounded-full border border-black/20" style={{ backgroundColor: hex }} />
                  )}
                </button>
              ))}
            </div>
          </div>
          <label className="block">
            <span className="mb-1 block text-sm font-semibold">{partLabel(editingPart ?? memoDraft.part)} 악보 위 노트</span>
            <input
              ref={noteField}
              className="field"
              aria-describedby={noteCountId}
              aria-invalid={noteTooLong}
              value={scoreNote}
              readOnly={savingMemo}
              onChange={(event) => editingDraft && editingPart
                ? updatePart({ ...editingPart, scoreNote: event.target.value })
                : setMemoDraft({ ...memoDraft, scoreNote: event.target.value })}
            />
          </label>
          <p id={noteCountId} className={`text-xs ${noteTooLong ? "text-danger" : "text-muted"}`}>
            공백 포함 {noteLength}/{PART_SCORE_NOTE_LIMIT}자
          </p>
          <details className="text-sm">
            <summary className="cursor-pointer py-2 text-muted">파트 메모</summary>
            <textarea
              aria-label={`${partLabel(editingPart ?? memoDraft.part)} 파트 메모`}
              className="field"
              rows={2}
              maxLength={PART_MEMO_LIMIT}
              value={editingDraft && editingPart ? editingPart.memo : memoDraft.text}
              readOnly={savingMemo}
              onChange={(event) => editingDraft && editingPart
                ? updatePart({ ...editingPart, memo: event.target.value })
                : setMemoDraft({ ...memoDraft, text: event.target.value })}
            />
          </details>
          {!editingDraft && memoChangedRemotely && !savingMemo && (
            <p role="alert" className="text-sm text-danger">
              {editingPart ? "다른 기기에서 이 파트를 수정했습니다. 작성 중인 메모를 복사한 뒤 다시 열어 주세요." : "이 파트가 삭제됐습니다. 작성 중인 메모는 복사할 수 있습니다."}
            </p>
          )}
          <div className="flex gap-2">
            {!editingDraft && (
              <Button className="min-h-11" disabled={savingMemo || noteTooLong || Boolean(memoChangedRemotely)} onClick={async () => {
                if (!editingPart) return;
                const memo = memoDraft.text.trim();
                if (memo === editingPart.memo && scoreNote === (editingPart.scoreNote ?? "")
                  && highlightColor === (editingPart.highlightColor ?? null)) {
                  setMemoDraft(null);
                  return;
                }
                setSavingMemo(true);
                try {
                  if (await updatePart({ ...editingPart, memo, scoreNote, highlightColor }) !== false) setMemoDraft(null);
                } finally {
                  setSavingMemo(false);
                }
              }}>
                저장
              </Button>
            )}
            <Button tone="ghost" className="min-h-11" disabled={savingMemo} onClick={() => setMemoDraft(null)}>{editingDraft ? "닫기" : "취소"}</Button>
          </div>
        </div>
      )}
    </div>
  );
}
