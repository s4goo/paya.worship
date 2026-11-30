import { isId } from "@/lib/ids";
import { isSectionType, sectionMeta, type SectionType } from "@/lib/sections";

export type Part = {
  id: string;
  type: SectionType;
  number: number | null;
};

export type LegacySection = {
  id: string;
  type: string;
  label: string;
};

const NUMBERED = new Set<SectionType>(["verse", "chorus"]);

export function partNumber(type: SectionType, number: number | null) {
  if (!NUMBERED.has(type)) return null;
  if (number == null || !Number.isInteger(number) || number < 1 || number > 4) return 1;
  return number;
}

export function partLabel(part: Pick<Part, "type" | "number">) {
  if (part.type === "verse") return `${partNumber(part.type, part.number)}절`;
  if (part.type === "chorus") return `코러스 ${partNumber(part.type, part.number)}`;
  return sectionMeta(part.type).ko;
}

export function createPart(type: SectionType, number: number | null = null): Part {
  return { id: crypto.randomUUID(), type, number: partNumber(type, number) };
}

export function samePartOrder(left: Part[], right: Part[]) {
  if (left.length !== right.length) return false;
  return left.every((part, index) => part.type === right[index]?.type && part.number === right[index]?.number);
}

export function invalidPartMessage(parts: Part[]) {
  if (parts.length > 200) return "순서가 너무 깁니다.";
  const ids = new Set<string>();
  for (const part of parts) {
    if (!isId(part.id) || ids.has(part.id)) return "순서를 다시 저장해 주세요.";
    ids.add(part.id);
    if (!isSectionType(part.type)) return "파트 종류를 확인해 주세요.";
    if (NUMBERED.has(part.type) && partNumber(part.type, part.number) !== part.number) {
      return "절과 코러스는 1부터 4까지 선택할 수 있습니다.";
    }
    if (!NUMBERED.has(part.type) && part.number != null) return "파트 정보를 확인해 주세요.";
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
    const next = { ...part, id: crypto.randomUUID() };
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
        return { id, type, number: partNumber(type, section ? numberFromLabel(section.label) : 1) };
      });
    return uniqueIds(parts);
  }

  const parts: Part[] = [];
  for (const item of raw) {
    if (!item || typeof item !== "object") continue;
    const record = item as { id?: unknown; type?: unknown; number?: unknown };
    if (typeof record.id !== "string" || typeof record.type !== "string" || !isSectionType(record.type)) continue;
    const number = typeof record.number === "number" ? record.number : null;
    parts.push({ id: record.id, type: record.type, number: partNumber(record.type, number) });
  }
  return uniqueIds(parts);
}
