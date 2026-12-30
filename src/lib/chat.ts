import type { Firestore, Unsubscribe } from "firebase/firestore";
import { loadDb } from "./firebase";

export type ChatSender = "customer" | "kitchen";

export interface ChatMessage {
  id: string;
  from: ChatSender;
  text: string;
  at: number;
}

/* Firestore (and its connection) loads only when a chat actually opens. */
type Fs = typeof import("firebase/firestore");
const fs = () => import("firebase/firestore");
const box = (f: Fs, db: Firestore, orderId: string) => f.collection(db, "orders", orderId, "messages");

/** Live messages for one order, oldest first. */
export function watchChat(orderId: string, onMessages: (list: ChatMessage[]) => void, onError: (e: unknown) => void): Unsubscribe {
  let dead = false;
  let unsub: Unsubscribe | undefined;
  (async () => {
    const f = await fs();
    const db = await loadDb();
    if (dead) return;
    const q = f.query(box(f, db, orderId), f.orderBy("at", "asc"), f.limit(100));
    unsub = f.onSnapshot(q, (snap) => {
      const out: ChatMessage[] = [];
      snap.forEach((d) => {
        const v = d.data();
        if ((v.from === "customer" || v.from === "kitchen") && typeof v.text === "string" && typeof v.at === "number") {
          out.push({ id: d.id, from: v.from, text: v.text.slice(0, 400), at: v.at });
        }
      });
      onMessages(out);
    }, onError);
  })().catch(onError);
  return () => {
    dead = true;
    unsub?.();
  };
}

export async function sendChat(orderId: string, from: ChatSender, text: string): Promise<void> {
  const clean = text.trim().slice(0, 400);
  if (!clean) return;
  const f = await fs();
  const db = await loadDb();
  await f.addDoc(box(f, db, orderId), { from, text: clean, at: Date.now() });
}
