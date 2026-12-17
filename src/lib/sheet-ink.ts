import { isId } from "./ids";

export const INK_SCALE = 10_000;
export const INK_POINT_LIMIT = 2048;
export const INK_COLORS = [
  { label: "검정", hex: "#1b1e23" },
  { label: "빨강", hex: "#b12234" },
  { label: "파랑", hex: "#2563eb" },
  { label: "노랑", hex: "#facc15" },
  { label: "초록", hex: "#36b766" },
] as const;

export type InkTool = "pen" | "highlight";
export type InkPoint = [number, number];
export type InkStroke = { id: string; tool: InkTool; color: string; points: InkPoint[] };

export function isInkStroke(input: unknown): input is InkStroke {
  if (!input || typeof input !== "object") return false;
  const { id, tool, color, points } = input as Partial<InkStroke>;
  return typeof id === "string" && isId(id)
    && (tool === "pen" || tool === "highlight")
    && INK_COLORS.some(({ hex }) => hex === color)
    && Array.isArray(points) && points.length > 0 && points.length <= INK_POINT_LIMIT
    && points.every((point) => Array.isArray(point) && point.length === 2
      && point.every((value) => Number.isInteger(value) && value >= 0 && value <= INK_SCALE));
}
