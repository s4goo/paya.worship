import { createId, isId } from "./ids.ts";
import { isSectionType, sectionMeta, type SectionType } from "./sections.ts";
import { isInkColor, type InkColor } from "./sheet-ink.ts";

export type Part = {
  id: string;
  type: SectionType;
  number: number | null;
  memo: string;
  scoreNote?: string;
  highlightColor?: InkColor | null;
};

export type LegacySection = {
  id: string;
  type: string;
  label: string;
};

export const PART_OPTIONS = [
  { type: "intro", number: null, label: "Intro" },
  { type: "verse", number: null, label: "V" },
  { type: "verse", number: 1, label: "V1" },
  { type: "verse", number: 2, label: "V2" },
  { type: "verse", number: 3, label: "V3" },
  { type: "verse", number: 4, label: "V4" },
  { type: "prechorus", number: null, label: "PC" },
  { type: "chorus", number: null, label: "C" },
  { type: "chorus", number: 1, label: "C1" },
  { type: "chorus", number: 2, label: "C2" },
  { type: "chorus", number: 3, label: "C3" },
  { type: "chorus", number: 4, label: "C4" },
  { type: "bridge", number: null, label: "B" },
  { type: "bridge", number: 1, label: "B1" },
  { type: "bridge", number: 2, label: "B2" },
  { type: "tag", number: null, label: "Tag" },
  { type: "outro", number: null, label: "Outro" },
] as const satisfies readonly (Pick<Part, "type" | "number"> & { label: string })[];

export const PART_MEMO_LIMIT = 500;
export const PART_SCORE_NOTE_LIMIT = 15;
const noteSegmenter = typeof Intl.Segmenter === "function" ? new Intl.Segmenter("ko") : undefined;

export function scoreNoteLength(note: string) {
  return noteSegmenter ? Array.from(noteSegmenter.segment(note)).length : Array.from(note).length;
}

function partOption(type: SectionType, number: number | null) {
  return PART_OPTIONS.find((option) => option.type === type && option.number === number);
}

function defaultPartNumber(type: SectionType) {
  return type === "verse" || type === "chorus" ? 1 : null;
}

function partNumber(type: SectionType, number: number | null) {
  if (number === null || partOption(type, number)) return number;
  return defaultPartNumber(type);
}

export function partLabel(part: Pick<Part, "type" | "number">) {
  return partOption(part.type, part.number)?.label ?? sectionMeta(part.type).ko;
}

export function partHighlightBackground(part: Part) {
  return part.highlightColor ? `${part.highlightColor}66` : undefined;
}

export function groupConsecutiveParts(flow: readonly Part[]) {
  const groups: [Part, ...Part[]][] = [];
  for (const part of flow) {
    const group = groups.at(-1);
    if (group && group[0].type === part.type && group[0].number === part.number) {
      group.push(part);
    } else {
      groups.push([part]);
    }
  }
  return groups;
}

export function sheetPartGroups(flow: readonly Part[]) {
  const groups: { label: string; members: { part: Part; repeat: number | null }[] }[] = [];
  for (const parts of groupConsecutiveParts(flow)) {
    const [part] = parts;
    const label = partLabel(part);
    if (parts.length > 1) {
      const members = parts.map((entry, index) => ({ part: entry, repeat: index + 1 }));
      const runs: (typeof members)[] = [];
      for (const member of members) {
        const run = runs.at(-1);
        if (run && (run[0].part.highlightColor ?? null) === (member.part.highlightColor ?? null)) {
          run.push(member);
        } else {
          runs.push([member]);
        }
      }
      for (const run of runs) {
        if (run.filter(({ part }) => part.scoreNote?.trim()).length > 1) {
          for (const member of run) groups.push({ label, members: [member] });
        } else {
          groups.push({ label: run.length > 1 ? `${label}×${run.length}` : label, members: run });
        }
      }
      continue;
    }

    const previous = groups.at(-1);
    const last = previous?.members.at(-1);
    const member = { part, repeat: null };
    if (part.type === "verse" && part.number !== null && !part.memo && !part.scoreNote?.trim()
      && previous && last?.part.type === "verse" && last.part.number === part.number - 1
      && last.repeat === null && !last.part.memo && !last.part.scoreNote?.trim()
      && (last.part.highlightColor ?? null) === (part.highlightColor ?? null)) {
      previous.label += `,${part.number}`;
      previous.members.push(member);
    } else {
      groups.push({ label, members: [member] });
    }
  }
  return groups;
}

export function createPart(type: SectionType, number: number | null = null): Part {
  return { id: createId(), type, number: partNumber(type, number), memo: "" };
}

export function samePartOrder(left: Part[], right: Part[]) {
  if (left.length !== right.length) return false;
  return left.every((part, index) => part.type === right[index]?.type && part.number === right[index]?.number);
}

export function invalidPartMessage(parts: Part[]) {
  if (!Array.isArray(parts)) return "순서를 다시 저장해 주세요.";
  if (parts.length > 200) return "순서가 너무 깁니다.";
  const ids = new Set<string>();
  for (const part of parts) {
    if (!part || typeof part.id !== "string" || !isId(part.id) || ids.has(part.id)) return "순서를 다시 저장해 주세요.";
    ids.add(part.id);
    if (!isSectionType(part.type)) return "파트 종류를 확인해 주세요.";
    if (partNumber(part.type, part.number) !== part.number) return "파트 번호를 확인해 주세요.";
    if (typeof part.memo !== "string") return "순서 메모를 확인해 주세요.";
    if (part.memo.length > PART_MEMO_LIMIT) return `순서 메모는 ${PART_MEMO_LIMIT}자 이하로 적어 주세요.`;
    if (part.scoreNote !== undefined && (typeof part.scoreNote !== "string"
      || /[\r\n\u2028\u2029]/.test(part.scoreNote) || scoreNoteLength(part.scoreNote) > PART_SCORE_NOTE_LIMIT)) {
      return `악보 위 노트는 공백 포함 ${PART_SCORE_NOTE_LIMIT}자 이하로 한 줄에 적어 주세요.`;
    }
    if (part.highlightColor != null && !isInkColor(part.highlightColor)) return "하이라이트 색상을 확인해 주세요.";
  }
  return null;
}

function numberFromLabel(label: string) {
  const match = /(\d+)/.exec(label);
  const number = match ? Number(match[1]) : 1;
  return number >= 1 && number <= 4 ? number : 1;
}

function uniqueIds(parts: Part[]) {
  const seen = new Set<string>();
  return parts.map((part) => {
    if (!seen.has(part.id)) {
      seen.add(part.id);
      return part;
    }
    const next = { ...part, id: createId() };
    seen.add(next.id);
    return next;
  });
}

export function readParts(raw: unknown, legacy: LegacySection[] = []): Part[] {
  if (!Array.isArray(raw)) return [];
  if (raw.length === 0) return [];

  if (typeof raw[0] === "string") {
    const parts = raw
      .filter((item): item is string => typeof item === "string")
      .map((id) => {
        const section = legacy.find((item) => item.id === id);
        const type = section && isSectionType(section.type) ? section.type : "custom";
        const number = type === "verse" || type === "chorus" ? numberFromLabel(section?.label ?? "") : null;
        return { id, type, number, memo: "" };
      });
    return uniqueIds(parts);
  }

  const parts: Part[] = [];
  for (const item of raw) {
    if (!item || typeof item !== "object") continue;
    const record = item as { id?: unknown; type?: unknown; number?: unknown; memo?: unknown; scoreNote?: unknown; highlightColor?: unknown };
    if (typeof record.id !== "string" || typeof record.type !== "string" || !isSectionType(record.type)) continue;
    const number =
      record.number === null || typeof record.number === "number" ? record.number : defaultPartNumber(record.type);
    const memo = typeof record.memo === "string" ? record.memo : "";
    const part: Part = { id: record.id, type: record.type, number: partNumber(record.type, number), memo };
    if (typeof record.scoreNote === "string") part.scoreNote = record.scoreNote;
    if (record.highlightColor === null || isInkColor(record.highlightColor)) part.highlightColor = record.highlightColor;
    parts.push(part);
  }
  return uniqueIds(parts);
}
