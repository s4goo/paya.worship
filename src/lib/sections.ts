export const SECTION_TYPES = [
  { id: "intro", label: "Intro", ko: "인트로" },
  { id: "verse", label: "Verse", ko: "절" },
  { id: "prechorus", label: "Pre-Chorus", ko: "프리코러스" },
  { id: "chorus", label: "Chorus", ko: "후렴" },
  { id: "bridge", label: "Bridge", ko: "브릿지" },
  { id: "tag", label: "Tag", ko: "태그" },
  { id: "instrumental", label: "Instrumental", ko: "간주" },
  { id: "outro", label: "Outro", ko: "아웃트로" },
  { id: "custom", label: "Other", ko: "기타" },
] as const;

export type SectionType = (typeof SECTION_TYPES)[number]["id"];

const SECTION_IDS = new Set<string>(SECTION_TYPES.map((section) => section.id));

export function isSectionType(value: string): value is SectionType {
  return SECTION_IDS.has(value);
}

export function sectionMeta(type: string) {
  return SECTION_TYPES.find((section) => section.id === type) ?? SECTION_TYPES[SECTION_TYPES.length - 1];
}

export function nextSectionLabel(type: SectionType, existing: { type: string }[]) {
  const meta = sectionMeta(type);
  const count = existing.filter((section) => section.type === type).length + 1;
  if (count === 1 && type !== "verse") return meta.label;
  return `${meta.label} ${count}`;
}

export const SERVICE_LABELS = [
  "주일 1부",
  "주일 2부",
  "주일 3부",
  "수요예배",
  "금요예배",
  "새벽기도",
  "특별집회",
] as const;
