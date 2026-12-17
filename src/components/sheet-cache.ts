"use client";

// Sheet files are served with Cache-Control: private, no-store, so the browser
// will not reuse them when the next song opens. Keep the decoded bytes here.

export type PreparedImage = { url: string; width: number; height: number; image: HTMLImageElement };

type LoadPriority = "visible" | "ahead";
type Task<T> = { started: boolean; promise: Promise<T>; start: () => void };

const images = new Map<string, PreparedImage>();
const imageTasks = new Map<string, Task<PreparedImage | null>>();
const scores = new Map<string, string>();
const scoreTasks = new Map<string, Task<string | null>>();
const aheadQueue: Array<() => Promise<unknown>> = [];
let aheadRunning = false;
let scoreRenderer: Promise<unknown> | undefined;

function pumpAhead() {
  if (aheadRunning) return;
  const next = aheadQueue.shift();
  if (!next) return;
  aheadRunning = true;
  void next().finally(() => {
    aheadRunning = false;
    pumpAhead();
  });
}

function loadShared<T>(key: string, tasks: Map<string, Task<T>>, priority: LoadPriority, work: () => Promise<T>) {
  const existing = tasks.get(key);
  if (existing) {
    if (priority === "visible") existing.start();
    return existing.promise;
  }
  let start!: () => void;
  const task = { started: false } as Task<T>;
  const promise = new Promise<T>((resolve) => {
    start = () => {
      if (task.started) return;
      task.started = true;
      resolve(work());
    };
  });
  task.promise = promise;
  task.start = start;
  tasks.set(key, task);
  void promise.finally(() => {
    if (tasks.get(key) === task) tasks.delete(key);
  });
  if (priority === "visible") start();
  else {
    aheadQueue.push(() => {
      start();
      return promise;
    });
    pumpAhead();
  }
  return promise;
}

function releaseImage(id: string) {
  const prepared = images.get(id);
  if (!prepared) return;
  URL.revokeObjectURL(prepared.url);
  images.delete(id);
}

export function peekSheetImage(id: string) {
  return images.get(id);
}

export function retainSheetImages(ids: readonly string[]) {
  const keep = new Set(ids);
  for (const id of images.keys()) {
    if (!keep.has(id)) releaseImage(id);
  }
}

async function fetchSheetImage(id: string): Promise<PreparedImage | null> {
  try {
    const response = await fetch(`/api/sheets/${id}`, { cache: "no-store" });
    if (!response.ok) return null;
    const blob = await response.blob();
    const url = URL.createObjectURL(blob);
    try {
      const image = new Image();
      image.decoding = "async";
      image.src = url;
      await image.decode();
      if (image.naturalWidth <= 0 || image.naturalHeight <= 0) throw new Error("Empty sheet image");
      const prepared = { url, width: image.naturalWidth, height: image.naturalHeight, image };
      images.set(id, prepared);
      return prepared;
    } catch {
      URL.revokeObjectURL(url);
      return null;
    }
  } catch {
    return null;
  }
}

export function loadSheetImage(id: string, priority: LoadPriority = "visible") {
  const ready = images.get(id);
  if (ready) return Promise.resolve(ready);
  return loadShared(id, imageTasks, priority, () => fetchSheetImage(id));
}

export function peekScoreXml(url: string) {
  return scores.get(url);
}

export function loadScoreXml(url: string, priority: LoadPriority = "visible") {
  const ready = scores.get(url);
  if (ready) return Promise.resolve(ready);
  return loadShared(url, scoreTasks, priority, async () => {
    try {
      const response = await fetch(url, { cache: "no-store" });
      if (!response.ok) return null;
      const xml = await response.text();
      if (!xml) return null;
      scores.set(url, xml);
      return xml;
    } catch {
      return null;
    }
  });
}

export function warmScoreRenderer() {
  scoreRenderer ??= import("opensheetmusicdisplay").catch((error: unknown) => {
    scoreRenderer = undefined;
    throw error;
  });
  void scoreRenderer.catch(() => undefined);
}
