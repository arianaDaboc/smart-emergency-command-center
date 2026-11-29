import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { ApiError } from '../api';
import { liveStatus, onLiveChange, onLiveStatus } from '../live';

/** Slow safety refresh used while the real-time connection is open. */
const LIVE_FALLBACK_MS = 30000;

let snapshot = liveStatus();
function subscribeLive(cb: () => void) {
  return onLiveStatus(() => { snapshot = liveStatus(); cb(); });
}

/** Real-time connection state (connected + server instance), for the status chip. */
export function useLiveStatus() {
  return useSyncExternalStore(subscribeLive, () => snapshot);
}

/**
 * Loads data immediately and keeps it current. Pages with intervalMs > 0 are operational screens: they reload
 * as soon as the server announces a change over the WebSocket, and refresh every 30 s as a safety net.
 * Without the real-time connection they fall back to polling every `intervalMs` (default 5 s).
 */
export function usePolling<T>(loader: () => Promise<T>, intervalMs = 5000, deps: unknown[] = []) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const loaderRef = useRef(loader);
  loaderRef.current = loader;

  const reload = useCallback(async () => {
    try {
      const d = await loaderRef.current();
      setData(d);
      setError(null);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'Server unreachable');
    } finally {
      setLoading(false);
    }
  }, []);

  const live = useLiveStatus();
  const period = intervalMs > 0 ? (live.connected ? Math.max(intervalMs, LIVE_FALLBACK_MS) : intervalMs) : 0;

  useEffect(() => {
    setLoading(true);
    reload();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reload, ...deps]);

  useEffect(() => {
    if (period <= 0) return;
    const t = setInterval(reload, period);
    return () => clearInterval(t);
  }, [reload, period]);

  useEffect(() => {
    if (intervalMs <= 0) return;
    let pending: ReturnType<typeof setTimeout> | null = null;
    const off = onLiveChange(() => {
      if (pending) return;                        // several changes close together: one reload
      pending = setTimeout(() => { pending = null; reload(); }, 250);
    });
    return () => { off(); if (pending) clearTimeout(pending); };
  }, [reload, intervalMs]);

  return { data, error, loading, reload, setData };
}

/** Runs an action and keeps its error message / field errors / busy flag. */
export function useAction() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fields, setFields] = useState<Record<string, string>>({});

  const run = useCallback(async <T,>(fn: () => Promise<T>): Promise<T | undefined> => {
    setBusy(true);
    setError(null);
    setFields({});
    try {
      return await fn();
    } catch (e) {
      if (e instanceof ApiError) {
        setError(e.message);
        setFields(e.fields ?? {});
      } else {
        setError('Server unreachable');
      }
      return undefined;
    } finally {
      setBusy(false);
    }
  }, []);

  return { busy, error, fields, run, setError };
}
