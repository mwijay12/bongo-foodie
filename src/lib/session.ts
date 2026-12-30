import { useCallback, useEffect, useRef, useState } from "react";

export const SESSION_IDLE_MS = 20 * 60_000;
export const SESSION_WARN_MS = 2 * 60_000;
export const SESSION_MAX_MS = 8 * 60 * 60_000;
export const SESSION_KEY = "bongofoodie-session-v1";

export interface StoredSession {
  startedAt: number;
  lastActiveAt: number;
}

export type SessionEndReason = "idle" | "absolute" | "manual";

export interface SessionSnapshot {
  startedAt: number;
  lastActiveAt: number;
  clock: number;
  idleLeft: number;
  maxLeft: number;
  remaining: number;
  reason: "idle" | "absolute";
  warning: boolean;
}

function readRaw(): StoredSession | null {
  try {
    const text = localStorage.getItem(SESSION_KEY);
    if (!text) return null;
    const v = JSON.parse(text) as Partial<StoredSession>;
    const now = Date.now();
    if (typeof v.startedAt !== "number" || typeof v.lastActiveAt !== "number") return null;
    if (!Number.isFinite(v.startedAt) || !Number.isFinite(v.lastActiveAt)) return null;
    if (v.startedAt <= 0 || v.lastActiveAt <= 0) return null;
    if (v.startedAt > now + 60_000 || v.lastActiveAt > now + 60_000) return null;
    if (v.lastActiveAt < v.startedAt) return null;
    return { startedAt: v.startedAt, lastActiveAt: v.lastActiveAt };
  } catch {
    return null;
  }
}

export function readSession(): StoredSession | null {
  return readRaw();
}

export function writeSession(s: StoredSession) {
  try {
    localStorage.setItem(SESSION_KEY, JSON.stringify(s));
  } catch {
    /* storage may be unavailable in private mode; in-memory timers still work */
  }
}

export function clearSession() {
  try {
    localStorage.removeItem(SESSION_KEY);
  } catch {
    /* ignore */
  }
}

export function expiryReason(s: StoredSession, now = Date.now()): SessionEndReason | null {
  if (now - s.startedAt >= SESSION_MAX_MS) return "absolute";
  if (now - s.lastActiveAt >= SESSION_IDLE_MS) return "idle";
  return null;
}

function snapshot(s: StoredSession, now: number): SessionSnapshot {
  const idleLeft = Math.max(0, SESSION_IDLE_MS - (now - s.lastActiveAt));
  const maxLeft = Math.max(0, SESSION_MAX_MS - (now - s.startedAt));
  const remaining = Math.min(idleLeft, maxLeft);
  return {
    startedAt: s.startedAt,
    lastActiveAt: s.lastActiveAt,
    clock: now,
    idleLeft,
    maxLeft,
    remaining,
    reason: maxLeft <= idleLeft ? "absolute" : "idle",
    warning: remaining <= SESSION_WARN_MS,
  };
}

const emptySnapshot = (): SessionSnapshot => ({
  startedAt: 0,
  lastActiveAt: 0,
  clock: 0,
  idleLeft: SESSION_IDLE_MS,
  maxLeft: SESSION_MAX_MS,
  remaining: SESSION_IDLE_MS,
  reason: "idle",
  warning: false,
});

export function formatSessionLeft(ms: number): string {
  const total = Math.max(0, Math.ceil(ms / 1000));
  if (total >= 3600) return `${Math.floor(total / 3600)}h ${String(Math.floor((total % 3600) / 60)).padStart(2, "0")}m`;
  return `${String(Math.floor(total / 60)).padStart(2, "0")}:${String(total % 60).padStart(2, "0")}`;
}

/**
 * Tracks one admin session per browser: idle expiry, an absolute cap, a warning
 * window, cross-tab activity/logout, and manual lock. State lives in localStorage
 * so a refresh does not hand out a fresh idle window.
 */
export function useSessionGuard(enabled: boolean, onEnd: (reason: SessionEndReason) => void) {
  const onEndRef = useRef(onEnd);
  onEndRef.current = onEnd;
  const [snap, setSnap] = useState<SessionSnapshot>(emptySnapshot);
  const ref = useRef<StoredSession>({ startedAt: 0, lastActiveAt: 0 });
  const endedRef = useRef(false);
  const lastEventWriteRef = useRef(0);

  useEffect(() => {
    if (!enabled) {
      endedRef.current = true;
      return;
    }
    endedRef.current = false;
    const now = Date.now();
    const existing = readSession();
    if (existing) {
      const why = expiryReason(existing, now);
      if (why) {
        endedRef.current = true;
        clearSession();
        onEndRef.current(why);
        return;
      }
      ref.current = existing;
    } else {
      ref.current = { startedAt: now, lastActiveAt: now };
      writeSession(ref.current);
    }
    setSnap(snapshot(ref.current, now));
    lastEventWriteRef.current = 0;

    let timer = 0;
    const end = (why: SessionEndReason) => {
      if (endedRef.current) return;
      endedRef.current = true;
      clearSession();
      onEndRef.current(why);
    };
    const check = () => {
      if (endedRef.current) return null;
      const t = Date.now();
      const why = expiryReason(ref.current, t);
      if (why) {
        end(why);
        return null;
      }
      const next = snapshot(ref.current, t);
      setSnap(next);
      return next;
    };
    const loop = () => {
      const next = check();
      if (!next || endedRef.current) return;
      timer = window.setTimeout(loop, next.warning ? 1000 : 5000);
    };
    timer = window.setTimeout(loop, 1000);

    const mark = (force: boolean) => {
      if (endedRef.current) return;
      const t = Date.now();
      if (!force && t - lastEventWriteRef.current < 1200) return;
      lastEventWriteRef.current = t;
      if (expiryReason(ref.current, t)) {
        check();
        return;
      }
      ref.current = { ...ref.current, lastActiveAt: t };
      writeSession(ref.current);
      setSnap(snapshot(ref.current, t));
    };
    const inWarning = (e: Event) => {
      const t = e.target as Element | null;
      return !!t && typeof t.closest === "function" && !!t.closest("[data-session-warn]");
    };
    const onActive = (e: Event) => {
      if (!inWarning(e)) mark(true);
    };
    const onMove = (e: Event) => {
      if (!inWarning(e)) mark(false);
    };
    const onKey = (e: Event) => {
      if (!inWarning(e)) mark(true);
    };
    const onVisible = () => {
      if (document.visibilityState === "visible") check();
    };
    const onStorage = (e: StorageEvent) => {
      if (e.key !== SESSION_KEY || endedRef.current) return;
      if (!e.newValue) {
        end("manual");
        return;
      }
      const next = readSession();
      if (!next) {
        end("manual");
        return;
      }
      const why = expiryReason(next, Date.now());
      if (why) {
        end(why);
        return;
      }
      ref.current = next;
      setSnap(snapshot(next, Date.now()));
    };

    window.addEventListener("pointerdown", onActive, true);
    window.addEventListener("keydown", onKey, true);
    window.addEventListener("pointermove", onMove, { passive: true });
    window.addEventListener("wheel", onMove, { passive: true });
    window.addEventListener("touchstart", onMove, { passive: true });
    window.addEventListener("scroll", onMove, { capture: true, passive: true });
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("storage", onStorage);

    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("pointerdown", onActive, true);
      window.removeEventListener("keydown", onKey, true);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("wheel", onMove);
      window.removeEventListener("touchstart", onMove);
      window.removeEventListener("scroll", onMove, true);
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("storage", onStorage);
    };
  }, [enabled]);

  const stay = useCallback(() => {
    if (!enabled || endedRef.current) return;
    const now = Date.now();
    if (expiryReason(ref.current, now)) {
      endedRef.current = true;
      clearSession();
      onEndRef.current(expiryReason(ref.current, now) ?? "idle");
      return;
    }
    ref.current = { ...ref.current, lastActiveAt: now };
    writeSession(ref.current);
    setSnap(snapshot(ref.current, now));
  }, [enabled]);

  const lockNow = useCallback(() => {
    if (!enabled || endedRef.current) return;
    endedRef.current = true;
    clearSession();
    onEndRef.current("manual");
  }, [enabled]);

  return { ...snap, active: enabled && !endedRef.current, stay, lockNow };
}
