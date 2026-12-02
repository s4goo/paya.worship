"use client";

import { useId, useState } from "react";
import { closestCenter, DndContext, KeyboardSensor, PointerSensor, TouchSensor, useSensor, useSensors, type DragEndEvent } from "@dnd-kit/core";
import { arrayMove, sortableKeyboardCoordinates, SortableContext, useSortable, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { Button } from "@/components/button";
import { Dropdown } from "@/components/dropdown";
import { createPart, PART_MEMO_LIMIT, PART_OPTIONS, partLabel, type Part } from "@/lib/parts";

function SortablePart({ part, editingDraft, onUpdate, onRemove }: {
  part: Part;
  editingDraft: boolean;
  onUpdate: (part: Part) => void;
  onRemove: () => void;
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: part.id });
  const [draft, setDraft] = useState<string | null>(null);
  const label = partLabel(part);

  return (
    <div
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      className={`border border-line bg-sheet ${isDragging ? "relative z-10 bg-wash" : ""}`}
    >
      <div className="flex items-stretch">
        <button
          type="button"
          className="min-h-12 min-w-12 cursor-grab touch-none text-lg text-muted active:cursor-grabbing"
          aria-label={`${label} 순서 옮기기`}
          {...attributes}
          {...listeners}
        >
          ≡
        </button>
        <div className="min-w-0 flex-1 border-x border-line px-3 py-3">
          {editingDraft ? (
            <Dropdown
              label={`${label} 파트 변경`}
              hideLabel
              className="font-semibold"
              value={label}
              onChange={(value) => {
                const option = PART_OPTIONS.find(({ label }) => label === value);
                if (option) onUpdate({ ...part, type: option.type, number: option.number });
              }}
              options={[
                ...(!PART_OPTIONS.some((option) => option.label === label) ? [{ value: label, label }] : []),
                ...PART_OPTIONS.map(({ label }) => ({ value: label, label })),
              ]}
            />
          ) : <span className="block font-semibold">{label}</span>}
          {part.memo && draft === null ? <p className="mt-1 text-sm whitespace-pre-wrap text-muted">{part.memo}</p> : null}
        </div>
        <button
          type="button"
          className="min-h-12 min-w-11 border-r border-line px-3 text-sm hover:bg-wash"
          onClick={() => setDraft(draft === null ? part.memo : null)}
          aria-label={`${label} 메모`}
          aria-expanded={draft !== null}
        >
          메모
        </button>
        <button type="button" className="min-h-12 min-w-11 px-3 text-sm text-muted hover:bg-wash" onClick={onRemove} aria-label={`${label} 빼기`}>
          빼기
        </button>
      </div>
      {draft !== null ? (
        <div className="space-y-3 border-t border-line p-3">
          <label className="block">
            <span className="mb-1 block text-sm text-muted">{label} 메모</span>
            <textarea
              className="field"
              rows={2}
              maxLength={PART_MEMO_LIMIT}
              value={editingDraft ? part.memo : draft}
              onChange={(event) => editingDraft ? onUpdate({ ...part, memo: event.target.value }) : setDraft(event.target.value)}
            />
          </label>
          {!editingDraft && <div className="flex gap-2">
            <Button
              className="min-h-11"
              onClick={() => {
                const memo = draft.trim();
                if (memo !== part.memo) onUpdate({ ...part, memo });
                setDraft(null);
              }}
            >
              저장
            </Button>
            <Button tone="ghost" className="min-h-11" onClick={() => setDraft(null)}>취소</Button>
          </div>}
        </div>
      ) : null}
    </div>
  );
}

export function OrderEditor({ flow, onChange, editingDraft = false }: { flow: Part[]; onChange: (flow: Part[]) => void; editingDraft?: boolean }) {
  const dndId = useId();
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 8 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 180, tolerance: 8 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  function onDragEnd(event: DragEndEvent) {
    const { active, over } = event;
    if (!over || active.id === over.id) return;
    const oldIndex = flow.findIndex((part) => part.id === active.id);
    const newIndex = flow.findIndex((part) => part.id === over.id);
    if (oldIndex < 0 || newIndex < 0) return;
    onChange(arrayMove(flow, oldIndex, newIndex));
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2">
        {PART_OPTIONS.map(({ type, number, label }) => (
          <Button key={label} tone="ghost" className="min-h-11 min-w-11" onClick={() => onChange([...flow, createPart(type, number)])}>
            {label}
          </Button>
        ))}
      </div>
      {flow.length === 0 ? <p className="text-sm text-muted">아직 순서가 없습니다.</p> : null}
      <DndContext id={dndId} sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}>
        <SortableContext items={flow.map((part) => part.id)} strategy={verticalListSortingStrategy}>
          <div className="space-y-2">
            {flow.map((part) => (
              <SortablePart
                key={part.id}
                part={part}
                editingDraft={editingDraft}
                onUpdate={(updated) => onChange(flow.map((item) => item.id === part.id ? updated : item))}
                onRemove={() => onChange(flow.filter((item) => item.id !== part.id))}
              />
            ))}
          </div>
        </SortableContext>
      </DndContext>
    </div>
  );
}
