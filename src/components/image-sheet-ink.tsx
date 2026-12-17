"use client";

import { memo, useCallback, useId, useRef, useState, type PointerEvent } from "react";
import { Button } from "@/components/button";
import { createId } from "@/lib/ids";
import { INK_COLORS, INK_POINT_LIMIT, INK_SCALE, type InkPoint, type InkStroke, type InkTool } from "@/lib/sheet-ink";
import type { PreparedImage } from "@/components/sheet-cache";
import { sheetOptionLabel } from "@/lib/sheet-selection";
import type { Sheet } from "@/lib/types";
import type { useSheetInk } from "@/components/use-sheet-ink";

export type InkControls = ReturnType<typeof useSheetInk>;
export type InkMode = InkTool | "view" | "erase";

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
  return { mode, color, fingerInk, detectPen, onMode: selectMode, onColor: setColor, onFingerInk: setFingerInk };
}

export function ImageInkToolbar({ ink, ...tools }: ReturnType<typeof useInkTools> & {
  ink: InkControls;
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
          이 콘티에서 현재 이미지 악보에 남긴 모든 펜과 하이라이터 자국이 지워집니다. 팀원 화면에도 반영되며 되돌릴 수 없습니다.
        </p>
        <div className="flex justify-end gap-2">
          <Button autoFocus tone="ghost" className="min-h-11" onClick={() => clearDialog.current?.close()}>취소</Button>
          <Button tone="danger" className="min-h-11" onClick={() => {
            clearDialog.current?.close();
            ink.clear();
          }}>모두 지우기</Button>
        </div>
      </dialog>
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

const Stroke = memo(function Stroke({ stroke, height, erasing = false }: {
  stroke: InkStroke; height: number; erasing?: boolean;
}) {
  const highlight = stroke.tool === "highlight";
  const width = INK_SCALE * (highlight ? 0.018 : 0.0038);
  const points = stroke.points.map(([x, y]) => `${x},${y / INK_SCALE * height}`).join(" ");
  const [x, y] = stroke.points[0];
  return (
    <g data-ink-id={stroke.id} opacity={highlight ? 0.4 : 1} style={highlight ? { mixBlendMode: "multiply" } : undefined}>
      {stroke.points.length === 1
        ? <circle cx={x} cy={y / INK_SCALE * height} r={width / 2} fill={stroke.color} />
        : <polyline points={points} fill="none" stroke={stroke.color} strokeWidth={width} strokeLinecap="round" strokeLinejoin="round" />}
      {erasing && (stroke.points.length === 1
        ? <circle cx={x} cy={y / INK_SCALE * height} r={width / 2} fill="transparent" stroke="transparent" strokeWidth={16} vectorEffect="non-scaling-stroke" />
        : <polyline points={points} fill="none" stroke="transparent" strokeWidth={16} strokeLinecap="round" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />)}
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

export function ImageSheetInk({ sheet, fitToScreen, prepared, ink, mode, color, fingerInk, detectPen }: {
  sheet: Sheet; fitToScreen: boolean; prepared: PreparedImage | null | undefined; ink: InkControls; mode: InkMode; color: string; fingerInk: boolean; detectPen: () => void;
}) {
  const [measured, setMeasured] = useState(0);
  const preparedHeight = prepared && prepared.width > 0 ? INK_SCALE * prepared.height / prepared.width : 0;
  const height = preparedHeight || measured;
  const clipId = useId();
  const [draft, setDraft] = useState<InkStroke>();
  const active = useRef<{ pointerId: number; stroke: InkStroke } | undefined>(undefined);
  const eraser = useRef<{ pointerId: number; lastX: number; lastY: number; ids: Set<string> } | undefined>(undefined);
  const fingerScroll = useRef<FingerScroll | undefined>(undefined);
  const [erasePreview, setErasePreview] = useState<ReadonlySet<string>>();
  const drawing = mode !== "view";
  const measureImage = useCallback((image: HTMLImageElement | null) => {
    if (image?.naturalWidth) setMeasured(INK_SCALE * image.naturalHeight / image.naturalWidth);
  }, []);

  function stopFingerScroll() {
    const gesture = fingerScroll.current;
    if (gesture?.frame !== undefined) window.cancelAnimationFrame(gesture.frame);
    fingerScroll.current = undefined;
  }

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

  return (
    <div
      className={`relative isolate ${fitToScreen ? "h-full" : ""}`}
      onPointerEnter={(event) => { if (event.pointerType === "pen") detectPen(); }}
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
      {height > 0 && (
        <svg
          aria-hidden="true"
          viewBox={`0 0 ${INK_SCALE} ${height}`}
          className={`absolute inset-0 h-full w-full select-none ${drawing ? "touch-none cursor-crosshair" : "pointer-events-none"}`}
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
            if (start.some((coordinate) => coordinate < 0 || coordinate > INK_SCALE)) return;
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
            ink.add(stroke);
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
          <defs><clipPath id={clipId}><rect width={INK_SCALE} height={height} /></clipPath></defs>
          <g clipPath={`url(#${clipId})`}>
            {ink.strokes.filter(({ id }) => !erasePreview?.has(id)).map((stroke) => (
              <Stroke key={stroke.id} stroke={stroke} height={height} erasing={mode === "erase"} />
            ))}
            {draft && <Stroke stroke={draft} height={height} />}
          </g>
        </svg>
      )}
    </div>
  );
}
