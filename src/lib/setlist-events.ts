import "server-only";

type Listener = {
  change: (changedId?: string, kind?: "ink") => void;
  close: () => void;
};

const server = globalThis as typeof globalThis & {
  payaSetlistListeners?: Set<Listener>;
  payaSetlistShutdownRegistered?: boolean;
};
const listeners = server.payaSetlistListeners ??= new Set<Listener>();

export function subscribeToSetlists(listener: Listener) {
  if (!server.payaSetlistShutdownRegistered) {
    // next start waits for active responses to finish on shutdown.
    const closeStreams = () => {
      for (const listener of listeners) listener.close();
    };
    for (const signal of ["SIGTERM", "SIGINT"] as const) {
      if (process.listenerCount(signal) > 0) process.once(signal, closeStreams);
    }
    server.payaSetlistShutdownRegistered = true;
  }
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

export function notifySetlistChange(setlistId?: string, kind?: "ink") {
  for (const listener of listeners) listener.change(setlistId, kind);
}
