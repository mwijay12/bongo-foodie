import { addDoc, collection, limit, onSnapshot, orderBy, query } from "firebase/firestore";
import type { Unsubscribe } from "firebase/firestore";
import { db } from "./firebase";

export type ChatSender = "customer" | "kitchen";

export interface ChatMessage {
  id: string;
  from: ChatSender;
  text: string;
  at: number;
}

const box = (orderId: string) => collection(db, "orders", orderId, "messages");

/** Live messages for one order, oldest first. */
export function watchChat(orderId: string, onMessages: (list: ChatMessage[]) => void, onError: (e: unknown) => void): Unsubscribe {
  const q = query(box(orderId), orderBy("at", "asc"), limit(100));
  return onSnapshot(q, (snap) => {
    const out: ChatMessage[] = [];
    snap.forEach((d) => {
      const v = d.data();
      if ((v.from === "customer" || v.from === "kitchen") && typeof v.text === "string" && typeof v.at === "number") {
        out.push({ id: d.id, from: v.from, text: v.text.slice(0, 400), at: v.at });
      }
    });
    onMessages(out);
  }, onError);
}

export async function sendChat(orderId: string, from: ChatSender, text: string): Promise<void> {
  const clean = text.trim().slice(0, 400);
  if (!clean) return;
  await addDoc(box(orderId), { from, text: clean, at: Date.now() });
}
