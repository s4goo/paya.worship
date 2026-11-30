const PITCH_CLASS: Record<string, number> = {
  C: 0,
  "C#": 1,
  Db: 1,
  D: 2,
  "D#": 3,
  Eb: 3,
  E: 4,
  F: 5,
  "F#": 6,
  Gb: 6,
  G: 7,
  "G#": 8,
  Ab: 8,
  A: 9,
  "A#": 10,
  Bb: 10,
  B: 11,
};

const SHARP_NAMES = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];
const FLAT_NAMES = ["C", "Db", "D", "Eb", "E", "F", "Gb", "G", "Ab", "A", "Bb", "B"];

const MAJOR_SPELLING = ["C", "Db", "D", "Eb", "E", "F", "F#", "G", "Ab", "A", "Bb", "B"];
const MINOR_SPELLING = ["C", "C#", "D", "Eb", "E", "F", "F#", "G", "G#", "A", "Bb", "B"];

const KEY_PATTERN = /^([A-Ga-g])([#b]?)(m?)$/;
const CHORD_PATTERN = /^([A-G](?:#|b)?)([^/]*)(?:\/([A-G](?:#|b)?))?$/;

export const MAJOR_KEYS = MAJOR_SPELLING;
export const MINOR_KEYS = MINOR_SPELLING.map((root) => `${root}m`);

export type ParsedKey = {
  root: string;
  minor: boolean;
};

export function parseKey(key: string): ParsedKey | null {
  const match = KEY_PATTERN.exec(key.trim());
  if (!match) return null;
  const root = match[1].toUpperCase() + match[2];
  if (noteToIndex(root) == null) return null;
  return { root, minor: match[3] === "m" };
}

export function canonicalKey(key: string) {
  const parsed = parseKey(key);
  if (!parsed) return null;
  return parsed.minor ? `${parsed.root}m` : parsed.root;
}

export function noteToIndex(note: string) {
  return PITCH_CLASS[note] ?? null;
}

export function compareKeys(left: string, right: string) {
  const a = parseKey(left);
  const b = parseKey(right);
  if (!a || !b) return left.localeCompare(right, "ko");
  const pitch = (noteToIndex(a.root) ?? 0) - (noteToIndex(b.root) ?? 0);
  if (pitch !== 0) return pitch;
  if (a.minor !== b.minor) return a.minor ? 1 : -1;
  return left.localeCompare(right, "ko");
}

function mod(value: number, base: number) {
  return ((value % base) + base) % base;
}

function spell(index: number, flats: boolean) {
  const names = flats ? FLAT_NAMES : SHARP_NAMES;
  return names[mod(index, 12)];
}

export function preferFlats(key: string) {
  const parsed = parseKey(key);
  if (!parsed) return false;
  if (parsed.root.includes("b")) return true;
  if (parsed.root.includes("#")) return false;
  if (parsed.root === "F") return true;
  if (parsed.minor && (parsed.root === "D" || parsed.root === "G" || parsed.root === "C")) return true;
  return false;
}

export function stepKey(key: string, delta: number) {
  const parsed = parseKey(key);
  if (!parsed) return key;
  const index = noteToIndex(parsed.root);
  if (index == null) return key;
  const spelling = parsed.minor ? MINOR_SPELLING : MAJOR_SPELLING;
  return `${spelling[mod(index + delta, 12)]}${parsed.minor ? "m" : ""}`;
}

export function semitoneDelta(fromKey: string, toKey: string) {
  const from = parseKey(fromKey);
  const to = parseKey(toKey);
  if (!from || !to) return 0;
  const fromIndex = noteToIndex(from.root);
  const toIndex = noteToIndex(to.root);
  if (fromIndex == null || toIndex == null) return 0;
  return mod(toIndex - fromIndex, 12);
}

export function signedSemitoneDelta(fromKey: string, toKey: string) {
  const upward = semitoneDelta(fromKey, toKey);
  if (upward === 0) return 0;
  if (upward <= 6) return upward;
  return upward - 12;
}

export function formatKeyShift(fromKey: string, toKey: string) {
  const delta = signedSemitoneDelta(fromKey, toKey);
  if (delta === 0) return "원키";
  const sign = delta > 0 ? "+" : "−";
  return `${sign}${Math.abs(delta)}`;
}

export function transposeChordSymbol(symbol: string, delta: number, flats: boolean) {
  const normalized = symbol.trim().replace(/^[a-g]/, (letter) => letter.toUpperCase());
  const match = CHORD_PATTERN.exec(normalized);
  if (!match) return null;
  const rootIndex = noteToIndex(match[1]);
  if (rootIndex == null) return null;
  const suffix = match[2] ?? "";
  let bass = "";
  if (match[3]) {
    const bassIndex = noteToIndex(match[3]);
    if (bassIndex == null) return null;
    bass = `/${spell(bassIndex + delta, flats)}`;
  }
  return `${spell(rootIndex + delta, flats)}${suffix}${bass}`;
}

export function transposeChart(body: string, fromKey: string, toKey: string) {
  if (!parseKey(fromKey) || !parseKey(toKey)) return body;
  const delta = semitoneDelta(fromKey, toKey);
  if (delta === 0) return body;
  const flats = preferFlats(toKey);
  return body.replace(/\[([^\]]+)\]/g, (full, inner: string) => {
    const next = transposeChordSymbol(inner, delta, flats);
    return next ? `[${next}]` : full;
  });
}
