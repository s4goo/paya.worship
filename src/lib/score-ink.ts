import { INK_POINT_LIMIT, INK_SCALE, INK_SEGMENT_LIMIT, type InkPoint, type ScorePoints, type ScoreSegment } from "./sheet-ink.ts";

// All layout coordinates are in the current page's SVG units. Only source
// indices and offsets relative to the music are persisted.
export type Anchor = { id: string; x: number; y: number; width: number };
type SymbolTarget = Anchor & { kind: "chord" | "note" };
export type Measure = Anchor & { targets: SymbolTarget[]; staff: number; system: number };
export type ScoreLayout = {
  unit: number;
  measures: Measure[];
  anchors: Map<string, Anchor>;
};

export function scoreLayout(unit: number, measures: Measure[]): ScoreLayout {
  const anchors = new Map<string, Anchor>();
  for (const measure of measures) {
    anchors.set(measure.id, measure);
    for (const target of measure.targets) anchors.set(target.id, target);
  }
  return { unit, measures, anchors };
}

function distance(anchor: Anchor, x: number, y: number) {
  return Math.hypot(Math.max(0, anchor.x - x, x - anchor.x - anchor.width), y - anchor.y);
}

function nearest(layout: ScoreLayout, [x, y]: InkPoint) {
  let best = layout.measures[0];
  let min = Infinity;
  for (const measure of layout.measures) {
    const d = distance(measure, x, y);
    if (d < min) {
      min = d;
      best = measure;
    }
  }
  return best;
}

// A compact mark around a single symbol follows its new pitch and glyph
// width. Larger handwriting stays on the staff instead of bending per note.
function symbolAt({ measures, unit }: ScoreLayout, points: InkPoint[]) {
  let left = Infinity, right = -Infinity, top = Infinity, bottom = -Infinity;
  for (const [x, y] of points) {
    left = Math.min(left, x);
    right = Math.max(right, x);
    top = Math.min(top, y);
    bottom = Math.max(bottom, y);
  }
  if (bottom - top > 7 * unit) return;
  const x = (left + right) / 2, y = (top + bottom) / 2;
  let best: SymbolTarget | undefined;
  let min = 1.7 * unit;
  for (const measure of measures) {
    for (const target of measure.targets) {
      if (right - left > target.width + 4 * unit) continue;
      const d = distance(target, x, y) + 0.1 * Math.abs(x - target.x - target.width / 2);
      if (d < min) {
        min = d;
        best = target;
      }
    }
  }
  return best;
}

function highlightRange(layout: ScoreLayout, points: InkPoint[]): Anchor[] {
  const start = points[0], end = points[points.length - 1];
  const from = symbolAt(layout, [start]);
  const to = symbolAt(layout, [end]);
  if (from && from === to) return [from];
  const first = nearest(layout, start), last = nearest(layout, end);
  const a = layout.measures.indexOf(first), b = layout.measures.indexOf(last);
  const range = layout.measures.slice(Math.min(a, b), Math.max(a, b) + 1)
    .filter((measure) => measure.staff === first.staff);
  if (from && to && from.kind === to.kind) {
    const symbols = range.flatMap((m) => m.targets.filter((t) => t.kind === from.kind));
    const i = symbols.indexOf(from), j = symbols.indexOf(to);
    if (i >= 0 && j >= 0) return symbols.slice(Math.min(i, j), Math.max(i, j) + 1);
  }
  return range;
}

function encode(anchor: Anchor, [x, y]: InkPoint, unit: number): InkPoint {
  const round = (v: number) => Math.max(-99999, Math.min(99999, Math.round(v)));
  return [round((x - anchor.x) / anchor.width * INK_SCALE), round((y - anchor.y) / unit * 100)];
}

export function projectScoreInk(layout: ScoreLayout, points: ScorePoints): InkPoint[][] {
  const lines: InkPoint[][] = [];
  for (const { anchor, path } of points.segments) {
    const box = layout.anchors.get(anchor);
    if (!box) continue; // Another page or a symbol that is no longer present.
    lines.push(path.map(([x, y]) => [box.x + x / INK_SCALE * box.width, box.y + y / 100 * layout.unit]));
  }
  return lines;
}

export function anchorScoreInk(layout: ScoreLayout, points: InkPoint[], snap: boolean): ScorePoints {
  const { unit, measures } = layout;
  const segments: ScoreSegment[] = [];
  const result = { version: 1 as const, segments };
  if (!points.length || !measures.length) return result;
  if (snap) {
    const range = highlightRange(layout, points);
    for (const target of range.slice(0, INK_SEGMENT_LIMIT)) {
      segments.push({ anchor: target.id, path: [[0, 0], [INK_SCALE, 0]] });
    }
    return result;
  }
  const symbol = symbolAt(layout, points);
  if (symbol) {
    segments.push({ anchor: symbol.id, path: points.map((p) => encode(symbol, p, unit)) });
    return result;
  }

  let current = nearest(layout, points[0]);
  let path: InkPoint[] = [];
  segments.push({ anchor: current.id, path });
  // Insert a shared endpoint at each barline, even for a fast swipe with
  // sparse events. Each segment can then move to another system independently.
  for (let i = 0; i < points.length; i++) {
    const point = points[i];
    const next = nearest(layout, point);
    if (current !== next) {
      const [x, y] = points[i - 1];
      const sameLine = current.staff === next.staff && current.system === next.system;
      const step = point[0] > x ? 1 : -1;
      const between = sameLine ? measures.filter((m) => m.system === current.system && m.staff === current.staff
        && (m.x - current.x) * step > 0 && (next.x - m.x) * step >= 0) : [next];
      if (sameLine && step < 0) between.reverse();
      for (const measure of between) {
        if (segments.length === INK_SEGMENT_LIMIT) break;
        let edge: InkPoint | undefined;
        if (sameLine && point[0] !== x) {
          const bar = step > 0 ? measure.x : current.x;
          edge = [bar, y + (point[1] - y) * (bar - x) / (point[0] - x)];
          path.push(encode(current, edge, unit));
        }
        current = measure;
        path = edge ? [encode(current, edge, unit)] : [];
        segments.push({ anchor: current.id, path });
      }
    }
    path.push(encode(current, point, unit));
  }
  // The added edge points count towards the same request budget as the input.
  if (segments.reduce((sum, part) => sum + part.path.length, 0) > INK_POINT_LIMIT) {
    for (const part of segments) {
      part.path = part.path.filter((_, i, a) => i % 2 === 0 || i === a.length - 1);
    }
  }
  return result;
}
