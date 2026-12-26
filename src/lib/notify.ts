export type NotifyKind = "order" | "chat";

/** Fire-and-forget heads-up to the kitchen's email/SMS. Does nothing offline or when /api is not served. */
export function notifyKitchen(kind: NotifyKind, orderId: string, text?: string) {
  try {
    void fetch("/api/notify", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ kind, orderId, text }),
      keepalive: true,
    }).catch(() => {});
  } catch {
    /* fetch missing or storage blocked: the order and chat still live in Firestore */
  }
}
