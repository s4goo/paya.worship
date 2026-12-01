import { createId, isId } from "./ids.ts";
import { isSectionType, sectionMeta, type SectionType } from "./sections.ts";

export type Part = {
  id: string;
  type: SectionType;
  number: number | null;
  memo: string;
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
    const record = item as { id?: unknown; type?: unknown; number?: unknown; memo?: unknown };
    if (typeof record.id !== "string" || typeof record.type !== "string" || !isSectionType(record.type)) continue;
    const number =
      record.number === null || typeof record.number === "number" ? record.number : defaultPartNumber(record.type);
    const memo = typeof record.memo === "string" ? record.memo : "";
    parts.push({ id: record.id, type: record.type, number: partNumber(record.type, number), memo });
  }
  return uniqueIds(parts);
}
