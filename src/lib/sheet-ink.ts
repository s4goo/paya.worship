import { isId } from "./ids.ts";

export const INK_SCALE = 10_000;
export const INK_POINT_LIMIT = 2048;
export const INK_COLORS = [
  { label: "검정", hex: "#1b1e23" },
  { label: "빨강", hex: "#b12234" },
  { label: "파랑", hex: "#2563eb" },
  { label: "노랑", hex: "#facc15" },
  { label: "초록", hex: "#36b766" },
] as const;

export type InkColor = typeof INK_COLORS[number]["hex"];

export function isInkColor(color: unknown): color is InkColor {
  return INK_COLORS.some(({ hex }) => hex === color);
}

export type InkTool = "pen" | "highlight";
export type InkPoint = [number, number];
export const INK_SEGMENT_LIMIT = 128;
export type ScoreSegment = { anchor: string; path: InkPoint[] };
export type ScorePoints = { version: 1; segments: ScoreSegment[] };
export type InkStroke = { id: string; tool: InkTool; color: string; points: InkPoint[] | ScorePoints };

function validPath(path: unknown, min: number, max: number): path is InkPoint[] {
  return Array.isArray(path) && path.length > 0 && path.length <= INK_POINT_LIMIT
    && path.every((point) => Array.isArray(point) && point.length === 2
      && point.every((value) => Number.isInteger(value) && value >= min && value <= max));
}

function validScorePoints(value: unknown): value is ScorePoints {
  if (!value || typeof value !== "object") return false;
  const { version, segments } = value as Partial<ScorePoints>;
  if (version !== 1 || !Array.isArray(segments) || !segments.length || segments.length > INK_SEGMENT_LIMIT) return false;
  let total = 0;
  return segments.every((part) => {
    if (!part || typeof part.anchor !== "string"
      || !/^\d{1,6}:\d{1,4}(?::\d{1,6}:(?:c\d{1,4}|n\d{1,4}:\d{1,4}))?$/.test(part.anchor)
      || !validPath(part.path, -99999, 99999)) return false;
    total += part.path.length;
    return total <= INK_POINT_LIMIT;
  });
}

export function isInkStroke(input: unknown): input is InkStroke {
  if (!input || typeof input !== "object") return false;
  const { id, tool, color, points } = input as Partial<InkStroke>;
  return typeof id === "string" && isId(id)
    && (tool === "pen" || tool === "highlight")
    && isInkColor(color)
    && (Array.isArray(points) ? validPath(points, 0, INK_SCALE) : validScorePoints(points));
}
