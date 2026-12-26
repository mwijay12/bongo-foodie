import { useSyncExternalStore } from "react";

/** Chromium's install prompt event, which only exists in browsers that support it. */
export interface InstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed"; platform: string }>;
}

interface PromptWindow extends Window {
  __bongoInstallPrompt?: InstallPromptEvent | null;
  __bongoPwaStarted?: boolean;
}

export interface InstallState {
  available: boolean;
  installed: boolean;
  ios: boolean;
}

const win = () => window as PromptWindow;
const isStandalone = () => {
  if (typeof window === "undefined") return false;
  const nav = navigator as Navigator & { standalone?: boolean };
  return window.matchMedia("(display-mode: standalone)").matches || window.matchMedia("(display-mode: fullscreen)").matches || nav.standalone === true;
};
const isIos = () => {
  if (typeof navigator === "undefined") return false;
  const ua = navigator.userAgent;
  return /iPad|iPhone|iPod/.test(ua) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
};

let promptEvent: InstallPromptEvent | null = null;
let state: InstallState = { available: false, installed: false, ios: false };
const listeners = new Set<() => void>();

function setState(next: Partial<InstallState>) {
  const merged = { ...state, ...next };
  if (merged.available === state.available && merged.installed === state.installed && merged.ios === state.ios) return;
  state = merged;
  listeners.forEach((fn) => fn());
}

const subscribe = (fn: () => void) => {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
};
const snapshot = () => state;

function syncPrompt() {
  if (typeof window === "undefined") return;
  const fromPage = win().__bongoInstallPrompt ?? null;
  if (fromPage && fromPage !== promptEvent) promptEvent = fromPage;
  setState({ available: !!promptEvent && !state.installed });
}

/** Captures the install prompt from the inline page script and registers the service worker in production. */
export function startPwa() {
  if (typeof window === "undefined") return;
  const w = win();
  setState({ ios: isIos(), installed: isStandalone() });
  if (!w.__bongoPwaStarted) {
    w.__bongoPwaStarted = true;
    promptEvent = w.__bongoInstallPrompt ?? null;
    if (promptEvent) setState({ available: true });
    window.addEventListener("bongo:install-available", syncPrompt);
    window.addEventListener("appinstalled", () => {
      promptEvent = null;
      w.__bongoInstallPrompt = null;
      setState({ available: false, installed: true });
    });
    const display = window.matchMedia("(display-mode: standalone)");
    display.addEventListener?.("change", () => setState({ installed: isStandalone() }));
  }

  if (!import.meta.env.PROD || !("serviceWorker" in navigator)) return;
  const register = () => {
    navigator.serviceWorker
      .register("/sw.js", { scope: "/" })
      .then((reg) => {
        if (reg.waiting) reg.waiting.postMessage("SKIP_WAITING");
      })
      .catch((e) => console.warn("sw registration failed", e instanceof Error ? e.message : e));
  };
  if (document.readyState === "complete") register();
  else window.addEventListener("load", register, { once: true });
}

export async function promptInstall(): Promise<"accepted" | "dismissed" | "unavailable"> {
  const event = promptEvent;
  if (!event) return "unavailable";
  promptEvent = null;
  const w = win();
  w.__bongoInstallPrompt = null;
  setState({ available: false });
  try {
    await event.prompt();
    const choice = await event.userChoice;
    return choice.outcome === "accepted" ? "accepted" : "dismissed";
  } catch {
    return "unavailable";
  }
}

export function useInstall() {
  const s = useSyncExternalStore(subscribe, snapshot, snapshot);
  return { ...s, prompt: promptInstall };
}

export { isStandalone };
