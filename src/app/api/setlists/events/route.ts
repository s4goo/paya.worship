import { isId } from "@/lib/ids";
import { subscribeToSetlists } from "@/lib/setlist-events";

export function GET(request: Request) {
  const setlistId = new URL(request.url).searchParams.get("setlist");
  if (!setlistId || !isId(setlistId)) return new Response(null, { status: 400 });

  const encoder = new TextEncoder();
  let cancel: (() => void) | undefined;
  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      const close = () => {
        cancel?.();
        if (controller.desiredSize !== null) controller.close();
      };
      const send = (frame: string) => {
        if (controller.desiredSize === null) return;
        // A stalled connection can catch up on reconnect instead of buffering events.
        if (controller.desiredSize <= 0) {
          close();
          return;
        }
        controller.enqueue(encoder.encode(frame));
      };
      const unsubscribe = subscribeToSetlists({
        change(changedId, kind) {
          if (!changedId || changedId === setlistId) send(kind === "ink" ? "event: ink\ndata: changed\n\n" : "data: changed\n\n");
        },
        close,
      });
      const heartbeat = setInterval(() => send("event: heartbeat\ndata:\n\n"), 25_000);
      cancel = () => {
        clearInterval(heartbeat);
        unsubscribe();
        request.signal.removeEventListener("abort", close);
      };
      request.signal.addEventListener("abort", close, { once: true });
      if (request.signal.aborted) close();
      else send(": connected\n\n");
    },
    cancel() {
      cancel?.();
    },
  }, { highWaterMark: 8 });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-store, no-transform",
    },
  });
}
