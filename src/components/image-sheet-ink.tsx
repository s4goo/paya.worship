"use client";

import { memo, useCallback, useId, useRef, useState, type PointerEvent } from "react";
import { Button } from "@/components/button";
import { createId } from "@/lib/ids";
import { INK_COLORS, INK_POINT_LIMIT, INK_SCALE, type InkPoint, type InkStroke, type InkTool } from "@/lib/sheet-ink";
import { sheetOptionLabel } from "@/lib/sheet-selection";
import type { Sheet } from "@/lib/types";
import type { useSheetInk } from "@/components/use-sheet-ink";

export type InkControls = ReturnType<typeof useSheetInk>;
export type InkMode = InkTool | "view";

export function useInkTools() {
  const [mode, setMode] = useState<InkMode>("view");
  const [color, setColor] = useState<string>(INK_COLORS[0].hex);
  function selectMode(next: InkMode) {
    if (next !== mode && next !== "view") setColor(INK_COLORS[next === "pen" ? 0 : 3].hex);
    setMode(next);
  }
  return { mode, color, onMode: selectMode, onColor: setColor };
}

export function ImageInkToolbar({ ink, mode, onMode, color, onColor }: {
  ink: InkControls; mode: InkMode; onMode: (mode: InkMode) => void; color: string; onColor: (color: string) => void;
}) {
  return (
    <div aria-label="악보 그리기" role="group" className="flex flex-wrap items-center gap-1.5 py-1">
      {([["view", "보기"], ["pen", "펜"], ["highlight", "하이라이터"]] as const).map(([tool, label]) => (
        <Button key={tool} tone={mode === tool ? "primary" : "ghost"} aria-pressed={mode === tool} className="min-h-11 px-2.5" onClick={() => onMode(tool)}>{label}</Button>
      ))}
      {mode !== "view" && INK_COLORS.map(({ label, hex }) => (
        <button
          key={hex} type="button" aria-label={label} aria-pressed={color === hex}
          className="grid min-h-11 min-w-9 place-items-center rounded-sm border border-transparent aria-pressed:border-ink"
          onClick={() => onColor(hex)}
        >
          <span aria-hidden="true" className="size-4 rounded-full border border-black/20" style={{ background: hex }} />
        </button>
      ))}
      <Button tone="ghost" className="min-h-11 px-2.5" disabled={!ink.canUndo} onClick={() => void ink.undo()}>되돌리기</Button>
      {ink.error ? (
        <Button tone="ghost" className="min-h-11 text-danger" onClick={ink.retry}>동기화 다시 시도</Button>
      ) : ink.saving ? <span role="status" className="text-xs text-muted">저장 중…</span> : null}
    </div>
  );
}

const Stroke = memo(function Stroke({ stroke, height }: { stroke: InkStroke; height: number }) {
  const highlight = stroke.tool === "highlight";
  const width = INK_SCALE * (highlight ? 0.018 : 0.0038);
  const points = stroke.points.map(([x, y]) => `${x},${y / INK_SCALE * height}`).join(" ");
  const [x, y] = stroke.points[0];
  return (
    <g opacity={highlight ? 0.4 : 1} style={highlight ? { mixBlendMode: "multiply" } : undefined}>
      {stroke.points.length === 1
        ? <circle cx={x} cy={y / INK_SCALE * height} r={width / 2} fill={stroke.color} />
        : <polyline points={points} fill="none" stroke={stroke.color} strokeWidth={width} strokeLinecap="round" strokeLinejoin="round" />}
    </g>
  );
});

export function ImageSheetInk({ sheet, fitToScreen, ink, mode, color }: {
  sheet: Sheet; fitToScreen: boolean; ink: InkControls; mode: InkMode; color: string;
}) {
  const [height, setHeight] = useState(0);
  const clipId = useId();
  const [draft, setDraft] = useState<InkStroke>();
  const active = useRef<{ pointerId: number; stroke: InkStroke } | undefined>(undefined);
  const drawing = mode !== "view";
  const measureImage = useCallback((image: HTMLImageElement | null) => {
    if (image?.naturalWidth) setHeight(INK_SCALE * image.naturalHeight / image.naturalWidth);
  }, []);

  function point(event: Pick<PointerEvent, "clientX" | "clientY">, matrix: DOMMatrix) {
    const position = new DOMPoint(event.clientX, event.clientY).matrixTransform(matrix);
    return [Math.round(position.x), Math.round(position.y / height * INK_SCALE)] satisfies InkPoint;
  }

  function clamp(coordinate: number) {
    return Math.min(INK_SCALE, Math.max(0, coordinate));
  }

  function addPoints(event: PointerEvent<SVGSVGElement>) {
    if (active.current?.pointerId !== event.pointerId) return;
    const matrix = event.currentTarget.getScreenCTM()?.inverse();
    if (!matrix) return;
    const samples = event.nativeEvent.getCoalescedEvents?.();
    const points = active.current.stroke.points;
    for (const sample of samples?.length ? samples : [event]) {
      const [x, y] = point(sample, matrix).map(clamp);
      const [lastX, lastY] = points[points.length - 1];
      if (x === lastX && y === lastY) continue;
      if (points.length === INK_POINT_LIMIT) {
        // Keep the whole stroke when a long gesture exceeds the sampling limit.
        active.current.stroke.points = points.filter((_, index) => index % 2 === 0);
        active.current.stroke.points.push([x, y]);
        break;
      }
      points.push([x, y]);
    }
  }

  return (
    <div className={`relative isolate ${fitToScreen ? "h-full" : ""}`}>
      {/* Uploaded images are stored with their original dimensions. */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        ref={measureImage}
        src={`/api/sheets/${sheet.id}`}
        alt={sheetOptionLabel(sheet)}
        draggable={false}
        className={fitToScreen ? "h-full w-full object-contain" : "h-auto w-full"}
        onLoad={({ currentTarget }) => measureImage(currentTarget)}
      />
      {height > 0 && (
        <svg
          aria-hidden="true"
          viewBox={`0 0 ${INK_SCALE} ${height}`}
          className={`absolute inset-0 h-full w-full select-none ${drawing ? "touch-none cursor-crosshair" : "pointer-events-none"}`}
          onContextMenu={(event) => { if (drawing) event.preventDefault(); }}
          onPointerDown={(event) => {
            if (mode === "view" || event.pointerType === "touch" || event.button !== 0 || active.current) return;
            const matrix = event.currentTarget.getScreenCTM()?.inverse();
            if (!matrix) return;
            const start = point(event, matrix);
            if (start.some((coordinate) => coordinate < 0 || coordinate > INK_SCALE)) return;
            event.preventDefault();
            event.currentTarget.setPointerCapture(event.pointerId);
            const stroke = { id: createId(), tool: mode, color, points: [start] };
            active.current = { pointerId: event.pointerId, stroke };
            setDraft({ ...stroke });
          }}
          onPointerMove={(event) => {
            if (active.current?.pointerId !== event.pointerId) return;
            addPoints(event);
            setDraft({ ...active.current.stroke });
          }}
          onPointerUp={(event) => {
            if (active.current?.pointerId !== event.pointerId) return;
            addPoints(event);
            const { stroke } = active.current;
            active.current = undefined;
            setDraft(undefined);
            ink.add(stroke);
          }}
          onLostPointerCapture={(event) => {
            if (active.current?.pointerId !== event.pointerId) return;
            active.current = undefined;
            setDraft(undefined);
          }}
        >
          <defs><clipPath id={clipId}><rect width={INK_SCALE} height={height} /></clipPath></defs>
          <g clipPath={`url(#${clipId})`}>
            {ink.strokes.map((stroke) => <Stroke key={stroke.id} stroke={stroke} height={height} />)}
            {draft && <Stroke stroke={draft} height={height} />}
          </g>
        </svg>
      )}
    </div>
  );
}
