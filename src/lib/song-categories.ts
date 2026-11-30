export type SongCategory = {
  id: string;
  label: string;
  options: readonly string[];
};

// 곡 목록 필터에 그대로 나타납니다. 항목을 추가한 뒤 song.json의 categories에 같은 id로 값을 적으면 됩니다.
export const SONG_CATEGORIES: readonly SongCategory[] = [
  {
    id: "tempo",
    label: "빠르기",
    options: ["느린곡", "중간", "빠른곡"],
  },
];

export function emptyCategories() {
  return Object.fromEntries(SONG_CATEGORIES.map((category) => [category.id, ""])) as Record<string, string>;
}

export function normalizeCategories(input: unknown) {
  const categories = emptyCategories();
  if (input == null) return { categories, message: null as string | null };
  if (typeof input !== "object" || Array.isArray(input)) {
    return { categories, message: "카테고리를 확인해 주세요." };
  }
  const record = input as Record<string, unknown>;
  for (const [key, raw] of Object.entries(record)) {
    const category = SONG_CATEGORIES.find((item) => item.id === key);
    if (!category) return { categories, message: "알 수 없는 카테고리입니다." };
    if (typeof raw !== "string") return { categories, message: `${category.label} 값을 확인해 주세요.` };
    const value = raw.trim();
    if (!value) continue;
    if (!category.options.includes(value)) {
      return { categories, message: `${category.label}는 ${category.options.join(", ")} 중에서 적어 주세요.` };
    }
    categories[key] = value;
  }
  return { categories, message: null as string | null };
}

export function serializeCategories(categories: Record<string, string>) {
  return JSON.stringify(pickKnown(categories));
}

function pickKnown(categories: Record<string, string>) {
  const known = emptyCategories();
  for (const category of SONG_CATEGORIES) known[category.id] = categories[category.id]?.trim() ?? "";
  return known;
}
