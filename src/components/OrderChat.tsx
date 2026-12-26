import { useEffect, useRef, useState } from "react";
import { useCopy } from "../i18n/copy";
import { sendChat, watchChat, type ChatMessage, type ChatSender } from "../lib/chat";
import { notifyKitchen } from "../lib/notify";
import { clockAt } from "../lib/time";
import { reportError } from "../store/toast";
import { Btn } from "./ui";

/** Live chat for one order: the customer talks to the kitchen, and the kitchen replies from the order card. */
export default function OrderChat({ orderId, side }: { orderId: string; side: ChatSender }) {
  const { t, lang } = useCopy(), c = t.chat;
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const log = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setFailed(false);
    setMessages([]);
    return watchChat(orderId, setMessages, (e) => {
      console.error(e);
      setFailed(true);
    });
  }, [orderId]);

  useEffect(() => {
    const el = log.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [messages.length]);

  const submit = async (ev: React.FormEvent) => {
    ev.preventDefault();
    const clean = text.trim();
    if (!clean || busy) return;
    setBusy(true);
    try {
      await sendChat(orderId, side, clean);
      setText("");
      if (side === "customer") notifyKitchen("chat", orderId, clean);
    } catch (e) {
      reportError(e);
    }
    setBusy(false);
  };

  return (
    <section className="ochat" aria-label={c.title}>
      <h2>{c.title}</h2>
      <div className="ochat-log" ref={log} aria-live="polite">
        {failed && <p className="fine">{c.failed}</p>}
        {!failed && messages.length === 0 && <p className="fine">{c.empty}</p>}
        {messages.map((m) => {
          const own = m.from === side;
          const who = own ? c.you : m.from === "customer" ? c.customer : c.kitchen;
          return (
            <p key={m.id} className="ochat-msg" data-own={own}>
              <span>{who} · {clockAt(m.at, lang)}</span>
              <b>{m.text}</b>
            </p>
          );
        })}
      </div>
      <form onSubmit={submit}>
        <input value={text} onChange={(e) => setText(e.target.value)} maxLength={400} placeholder={c.placeholder} aria-label={c.placeholder} autoComplete="off" enterKeyHint="send" />
        <Btn type="submit" tone="sun" disabled={busy || !text.trim()}>{busy ? "…" : c.send}</Btn>
      </form>
    </section>
  );
}
