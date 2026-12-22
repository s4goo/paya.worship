"use client";

import { memo, useCallback, useId, useRef, useState, type PointerEvent } from "react";
import { Button } from "@/components/button";
import { anchorScoreInk, projectScoreInk, type ScoreLayout } from "@/lib/score-ink";
import { createId } from "@/lib/ids";
import { INK_COLORS, INK_POINT_LIMIT, INK_SCALE, type InkPoint, type InkStroke, type InkTool } from "@/lib/sheet-ink";
import type { PreparedImage } from "@/components/sheet-cache";
import { sheetOptionLabel } from "@/lib/sheet-selection";
import type { Sheet } from "@/lib/types";
import type { useSheetInk } from "@/components/use-sheet-ink";

export type InkControls = ReturnType<typeof useSheetInk>;
export type InkMode = InkTool | "view" | "erase";

export type Markup = {
  ink: InkControls; mode: InkMode; color: string; fingerInk: boolean; detectPen: () => void; snap: boolean;
};
type Draft = InkStroke & { points: InkPoint[] };

type FingerScroll = {
  pointerId: number;
  startScreenY: number;
  startScrollY: number;
  screenY: number;
  scale: number;
  frame?: number;
};

function scrollToFinger(gesture: FingerScroll) {
  const root = document.scrollingElement;
  if (!root) return;
  const requested = gesture.startScrollY + (gesture.startScreenY - gesture.screenY) / gesture.scale;
  const limit = Math.max(0, root.scrollHeight - root.clientHeight);
  const top = Math.min(limit, Math.max(0, requested));
  if (top !== requested) {
    // Reversing at either end should move the page immediately.
    gesture.startScrollY = top;
    gesture.startScreenY = gesture.screenY;
  }
  if (top !== window.scrollY) window.scrollTo({ top, behavior: "instant" });
}

export function useInkTools() {
  const [mode, setMode] = useState<InkMode>("view");
  const [color, setColor] = useState<string>(INK_COLORS[0].hex);
  const [fingerInk, setFingerInk] = useState(true);
  const [snap, setSnap] = useState(false);
  const penDetected = useRef(false);
  function selectMode(next: InkMode) {
    if (next !== mode && (next === "pen" || next === "highlight")) setColor(INK_COLORS[next === "pen" ? 0 : 3].hex);
    setMode(next);
  }
  function detectPen() {
    if (penDetected.current) return;
    penDetected.current = true;
    setFingerInk(false);
  }
  return { mode, color, snap, onSnap: setSnap, fingerInk, detectPen, onMode: selectMode, onColor: setColor, onFingerInk: setFingerInk };
}

export function InkToolbar({ ink, interactive, ...tools }: ReturnType<typeof useInkTools> & {
  ink: InkControls;
  interactive: boolean;
}) {
  const { mode, onMode, color, onColor, fingerInk, onFingerInk } = tools;
  const clearDialog = useRef<HTMLDialogElement>(null);
  const clearTitle = useId();
  const clearDescription = useId();
  return (
    <div aria-label="악보 그리기" role="group" className="flex flex-wrap items-center gap-1.5 py-1">
      {([["view", "보기"], ["pen", "펜"], ["highlight", "하이라이터"], ["erase", "지우개"]] as const).map(([tool, label]) => (
        <Button key={tool} tone={mode === tool ? "primary" : "ghost"} aria-pressed={mode === tool} className="min-h-11 px-2.5" onClick={() => onMode(tool)}>{label}</Button>
      ))}
      {(mode === "pen" || mode === "highlight") && INK_COLORS.map(({ label, hex }) => (
        <button
          key={hex} type="button" aria-label={label} aria-pressed={color === hex}
          className="grid min-h-11 min-w-9 place-items-center rounded-sm border border-transparent aria-pressed:border-ink"
          onClick={() => onColor(hex)}
        >
          <span aria-hidden="true" className="size-4 rounded-full border border-black/20" style={{ background: hex }} />
        </button>
      ))}
      <Button tone="ghost" className="min-h-11 px-2.5" title="마지막 획 되돌리기" disabled={!ink.canUndo} onClick={ink.undo}>되돌리기</Button>
      <Button tone="ghost" className="min-h-11 px-2.5" aria-haspopup="dialog" disabled={!ink.canUndo} onClick={() => clearDialog.current?.showModal()}>
        전체 지우기
      </Button>
      <dialog
        ref={clearDialog}
        role="alertdialog"
        aria-labelledby={clearTitle}
        aria-describedby={clearDescription}
        onKeyDown={(event) => event.stopPropagation()}
        className="fixed inset-0 m-auto w-[min(24rem,92vw)] space-y-4 rounded-sm border border-line bg-sheet p-5 text-ink backdrop:bg-black/40"
      >
        <h3 id={clearTitle} className="text-lg font-semibold">이 악보의 필기를 모두 지울까요?</h3>
        <p id={clearDescription} className="text-sm text-muted">
          이 콘티에서 현재 악보에 남긴 모든 펜과 하이라이터 자국이 지워집니다. 팀원 화면에도 반영되며 되돌릴 수 없습니다.
        </p>
        <div className="flex justify-end gap-2">
          <Button autoFocus tone="ghost" className="min-h-11" onClick={() => clearDialog.current?.close()}>취소</Button>
          <Button tone="danger" className="min-h-11" onClick={() => {
            clearDialog.current?.close();
            ink.clear();
          }}>모두 지우기</Button>
        </div>
      </dialog>
      {interactive && mode === "highlight" && (
        <label className="inline-flex min-h-11 items-center gap-1.5 px-2 text-sm text-muted">
          <input type="checkbox" checked={tools.snap} onChange={({ target }) => tools.onSnap(target.checked)} />
          자동 강조
        </label>
      )}
      {interactive && mode === "highlight" && tools.snap && (
        <span className="text-xs text-muted">코드·음표를 누르거나 드래그하세요. 빈 곳에서 시작하면 마디를 강조합니다.</span>
      )}
      {mode !== "view" && (
        <label className="hidden min-h-11 items-center gap-1.5 px-2 text-sm text-muted [@media(any-pointer:coarse)]:inline-flex">
          <input type="checkbox" checked={fingerInk} onChange={({ target }) => onFingerInk(target.checked)} />
          손가락으로 그리기
        </label>
      )}
      {ink.error ? (
        <div className="flex flex-wrap items-center gap-x-2">
          <span role="status" className="text-xs text-danger">{ink.error}</span>
          <Button tone="ghost" className="min-h-11 text-danger" onClick={ink.retry}>동기화 다시 시도</Button>
        </div>
      ) : ink.saving ? <span role="status" className="text-xs text-muted">저장 중…</span> : null}
    </div>
  );
}

const Stroke = memo(function Stroke({ stroke, height, layout, erasing = false }: {
  stroke: InkStroke; height: number; layout?: ScoreLayout; erasing?: boolean;
}) {
  const highlight = stroke.tool === "highlight";
  const width = layout ? layout.unit * (highlight ? 2 : 0.35) : INK_SCALE * (highlight ? 0.018 : 0.0038);
  const lines = Array.isArray(stroke.points)
    ? [layout ? stroke.points : stroke.points.map(([x, y]): InkPoint => [x, y / INK_SCALE * height])]
    : layout ? projectScoreInk(layout, stroke.points) : [];
  if (!lines.length) return null;
  const path = lines.map((line) => `M${line.join(" ")}${line.length === 1 ? " l0 0" : ""}`).join(" ");
  return (
    <g data-ink-id={stroke.id} opacity={highlight ? 0.4 : 1} style={highlight ? { mixBlendMode: "multiply" } : undefined}
      fill="none" strokeLinecap="round" strokeLinejoin="round">
      <path d={path} stroke={stroke.color} strokeWidth={width} />
      {erasing && <path d={path} stroke="transparent" strokeWidth={16} vectorEffect="non-scaling-stroke" />}
    </g>
  );
});

export function SheetImage({ prepared, sheetId, label, className, fitToScreen, draggable, onLoad }: {
  prepared: PreparedImage | null | undefined;
  sheetId: string;
  label: string;
  className: string;
  fitToScreen: boolean;
  draggable?: boolean;
  onLoad?: (image: HTMLImageElement) => void;
}) {
  const src = prepared?.url ?? (prepared === null ? `/api/sheets/${sheetId}` : undefined);
  if (!src) return null;
  const aspectRatio = !fitToScreen && prepared && prepared.width > 0 ? `${prepared.width} / ${prepared.height}` : undefined;
  return (
    // Uploaded images keep their original dimensions. Preloaded songs use a local copy.
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={src}
      alt={label}
      draggable={draggable}
      style={aspectRatio ? { aspectRatio } : undefined}
      className={className}
      ref={onLoad ? (node) => { if (node?.complete && node.naturalWidth) onLoad(node); } : undefined}
      onLoad={onLoad ? (event) => onLoad(event.currentTarget) : undefined}
    />
  );
}

export function ImageSheetInk({ sheet, fitToScreen, prepared, ...markup }: Markup & {
  sheet: Sheet; fitToScreen: boolean; prepared: PreparedImage | null | undefined;
}) {
  const [measured, setMeasured] = useState(0);
  const preparedHeight = prepared && prepared.width > 0 ? INK_SCALE * prepared.height / prepared.width : 0;
  const height = preparedHeight || measured;
  const measureImage = useCallback((image: HTMLImageElement | null) => {
    if (image?.naturalWidth) setMeasured(INK_SCALE * image.naturalHeight / image.naturalWidth);
  }, []);

  return (
    <div
      className={`relative isolate ${fitToScreen ? "h-full" : ""}`}
      onPointerEnter={(event) => { if (event.pointerType === "pen") markup.detectPen(); }}
    >
      <SheetImage
        prepared={prepared}
        sheetId={sheet.id}
        label={sheetOptionLabel(sheet)}
        fitToScreen={fitToScreen}
        draggable={false}
        className={fitToScreen ? "h-full w-full object-contain" : "h-auto w-full"}
        onLoad={preparedHeight ? undefined : measureImage}
      />
      {height > 0 && <InkSurface width={INK_SCALE} height={height} fitToScreen={fitToScreen} {...markup} />}
    </div>
  );
}

// Image sheets retain their normalized 0..10000 coordinates. For MusicXML
// the live draft uses SVG units until we can anchor the complete gesture.
export function InkSurface({ width, height, fitToScreen, layout, ink, mode, color, fingerInk, detectPen, snap }: Markup & {
  width: number; height: number; fitToScreen: boolean; layout?: ScoreLayout;
}) {
  const clipId = useId();
  const [draft, setDraft] = useState<Draft>();
  const active = useRef<{ pointerId: number; stroke: Draft } | undefined>(undefined);
  const eraser = useRef<{ pointerId: number; lastX: number; lastY: number; ids: Set<string> } | undefined>(undefined);
  const fingerScroll = useRef<FingerScroll | undefined>(undefined);
  const [erasePreview, setErasePreview] = useState<ReadonlySet<string>>();
  const drawing = mode !== "view";
  function stopFingerScroll() {
    const gesture = fingerScroll.current;
    if (gesture?.frame !== undefined) window.cancelAnimationFrame(gesture.frame);
    fingerScroll.current = undefined;
  }

  function point(event: Pick<PointerEvent, "clientX" | "clientY">, matrix: DOMMatrix) {
    const position = new DOMPoint(event.clientX, event.clientY).matrixTransform(matrix);
    if (layout) return [Math.round(position.x * 10) / 10, Math.round(position.y * 10) / 10] satisfies InkPoint;
    return [Math.round(position.x), Math.round(position.y / height * INK_SCALE)] satisfies InkPoint;
  }

  function clamp(coordinate: number, index: number) {
    return Math.min(layout ? (index ? height : width) : INK_SCALE, Math.max(0, coordinate));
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

  function eraseMarks(event: PointerEvent<SVGSVGElement>) {
    const gesture = eraser.current;
    if (!gesture || gesture.pointerId !== event.pointerId) return;
    const { clientX, clientY } = event;
    const distance = Math.hypot(clientX - gesture.lastX, clientY - gesture.lastY);
    const steps = Math.max(1, Math.ceil(distance / 6));
    const before = gesture.ids.size;
    for (let step = 0; step <= steps; step++) {
      const x = gesture.lastX + (clientX - gesture.lastX) * step / steps;
      const y = gesture.lastY + (clientY - gesture.lastY) * step / steps;
      const mark = document.elementFromPoint(x, y)?.closest("[data-ink-id]");
      const id = mark?.getAttribute("data-ink-id");
      if (mark && id && event.currentTarget.contains(mark)) gesture.ids.add(id);
    }
    gesture.lastX = clientX;
    gesture.lastY = clientY;
    if (before !== gesture.ids.size) setErasePreview(new Set(gesture.ids));
  }

  const smart = layout && snap && draft?.tool === "highlight";
  const preview = smart ? { ...draft, points: anchorScoreInk(layout, draft.points, true) } : draft;
  return (
    <svg
      aria-hidden="true"
      stroke="none"
      width={width} height={height}
      viewBox={`0 0 ${width} ${height}`}
      className={`${layout ? "" : "absolute inset-0 h-full w-full"} select-none ${drawing ? "touch-none cursor-crosshair" : "pointer-events-none"}`}
      onPointerEnter={(event) => { if (event.pointerType === "pen") detectPen(); }}
      onContextMenu={(event) => { if (drawing) event.preventDefault(); }}
      onPointerDown={(event) => {
        if (event.pointerType === "pen") {
          detectPen();
          stopFingerScroll();
        }
        if (mode === "view" || !event.isPrimary || event.button !== 0 || active.current || eraser.current) return;
        if (!fingerInk && event.pointerType === "touch") {
          if (!fitToScreen) {
            event.currentTarget.setPointerCapture(event.pointerId);
            // Screen coordinates stay independent of the scroll and browser toolbar.
            fingerScroll.current = {
              pointerId: event.pointerId,
              startScreenY: event.screenY,
              startScrollY: window.scrollY,
              screenY: event.screenY,
              scale: window.visualViewport?.scale || 1,
            };
          }
          return;
        }
        const matrix = event.currentTarget.getScreenCTM()?.inverse();
        if (!matrix) return;
        const start = point(event, matrix);
        if (start.some((coordinate, index) => coordinate !== clamp(coordinate, index))) return;
        event.preventDefault();
        event.currentTarget.setPointerCapture(event.pointerId);
        if (mode === "erase") {
          eraser.current = { pointerId: event.pointerId, lastX: event.clientX, lastY: event.clientY, ids: new Set() };
          eraseMarks(event);
          return;
        }
        const stroke = { id: createId(), tool: mode, color, points: [start] };
        active.current = { pointerId: event.pointerId, stroke };
        setDraft({ ...stroke });
      }}
      onPointerMove={(event) => {
        const scroll = fingerScroll.current;
        if (scroll?.pointerId === event.pointerId) {
          scroll.screenY = event.screenY;
          if (scroll.frame === undefined) {
            const surface = event.currentTarget;
            scroll.frame = window.requestAnimationFrame(() => {
              scroll.frame = undefined;
              if (fingerScroll.current === scroll && surface.isConnected) scrollToFinger(scroll);
            });
          }
          return;
        }
        if (eraser.current?.pointerId === event.pointerId) {
          eraseMarks(event);
          return;
        }
        if (active.current?.pointerId !== event.pointerId) return;
        addPoints(event);
        setDraft({ ...active.current.stroke });
      }}
      onPointerUp={(event) => {
        const scroll = fingerScroll.current;
        if (scroll?.pointerId === event.pointerId) {
          stopFingerScroll();
          scroll.screenY = event.screenY;
          scrollToFinger(scroll);
          return;
        }
        if (eraser.current?.pointerId === event.pointerId) {
          eraseMarks(event);
          ink.erase([...eraser.current.ids]);
          eraser.current = undefined;
          setErasePreview(undefined);
          return;
        }
        if (active.current?.pointerId !== event.pointerId) return;
        addPoints(event);
        const { stroke } = active.current;
        active.current = undefined;
        setDraft(undefined);
        if (layout) {
          const points = anchorScoreInk(layout, stroke.points, snap && stroke.tool === "highlight");
          if (points.segments.length) ink.add({ ...stroke, points });
        } else ink.add(stroke);
      }}
      onLostPointerCapture={(event) => {
        if (fingerScroll.current?.pointerId === event.pointerId) stopFingerScroll();
        if (eraser.current?.pointerId === event.pointerId) {
          eraser.current = undefined;
          setErasePreview(undefined);
        }
        if (active.current?.pointerId !== event.pointerId) return;
        active.current = undefined;
        setDraft(undefined);
      }}
    >
      <defs><clipPath id={clipId}><rect width={width} height={height} /></clipPath></defs>
      <rect width={width} height={height} fill="transparent" />
      <g clipPath={`url(#${clipId})`}>
        {ink.strokes.filter(({ id }) => !erasePreview?.has(id)).map((stroke) => (
          <Stroke key={stroke.id} stroke={stroke} height={height} layout={layout} erasing={mode === "erase"} />
        ))}
        {preview && <Stroke stroke={preview} height={height} layout={layout} />}
      </g>
    </svg>
  );
}
