import { create } from "zustand";

/* Short messages at the bottom of the screen */
export interface Toast {
  id: number;
  text: string;
  dishId?: string;
  action?: { label: string; run: () => void };
}
export const useToast = create<{ toast: Toast | null; show: (t: Omit<Toast, "id">) => void; hide: () => void }>((set) => ({
  toast: null,
  show: (t) => set({ toast: { ...t, id: Date.now() } }),
  hide: () => set({ toast: null }),
}));

/** Shows a short message in the language the site is currently reading. */
export const say = (sw: string, en: string) =>
  useToast.getState().show({ text: document.documentElement.lang === "en" ? en : sw });

/** Tells the visitor a write did not reach the cloud, and leaves the reason in the console. */
export function reportError(e: unknown) {
  console.error(e);
  say("Imeshindikana kufikia wingu. Jaribu tena.", "Could not reach the cloud. Please try again.");
}
