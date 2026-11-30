"use client";

import { sectionMeta } from "@/lib/sections";
import type { SectionType } from "@/lib/sections";

export function FlowEditor({
  sections,
  flow,
  onChange,
}: {
  sections: { id: string; label: string; type: SectionType }[];
  flow: string[];
  onChange: (flow: string[]) => void;
}) {
  function move(index: number, direction: -1 | 1) {
    const next = index + direction;
    if (next < 0 || next >= flow.length) return;
    const copy = flow.slice();
    const [step] = copy.splice(index, 1);
    copy.splice(next, 0, step);
    onChange(copy);
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-2">
        {flow.length === 0 ? <p className="text-sm text-muted">순서가 비어 있습니다. 아래 섹션을 눌러 넣으세요.</p> : null}
        {flow.map((id, index) => {
          const section = sections.find((item) => item.id === id);
          return (
            <div key={`${id}-${index}`} className="flex w-full items-stretch border border-line bg-sheet sm:w-auto">
              <button
                type="button"
                className="min-h-11 min-w-11 px-3 text-sm disabled:opacity-30"
                onClick={() => move(index, -1)}
                disabled={index === 0}
                aria-label="앞으로"
              >
                앞
              </button>
              <span className="flex min-w-0 flex-1 items-center border-x border-line px-3 text-sm font-semibold sm:flex-none">{section?.label ?? "없는 섹션"}</span>
              <button
                type="button"
                className="min-h-11 min-w-11 px-3 text-sm disabled:opacity-30"
                onClick={() => move(index, 1)}
                disabled={index === flow.length - 1}
                aria-label="뒤로"
              >
                뒤
              </button>
              <button
                type="button"
                className="min-h-11 border-l border-line px-3 text-sm text-muted"
                onClick={() => onChange(flow.filter((_, stepIndex) => stepIndex !== index))}
                aria-label={`${section?.label ?? "섹션"} 빼기`}
              >
                빼기
              </button>
            </div>
          );
        })}
      </div>
      <div className="flex flex-wrap gap-2">
        {sections.map((section) => {
          const meta = sectionMeta(section.type);
          return (
            <button
              key={section.id}
              type="button"
              onClick={() => onChange([...flow, section.id])}
              className="min-h-11 border border-line bg-sheet px-3 text-sm hover:bg-wash"
            >
              + {section.label}
              <span className="ml-1 text-muted">({meta.ko})</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
