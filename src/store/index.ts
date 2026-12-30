import { create } from "zustand";
export { useAdmin, ROLE_LABEL, shrinkImage } from "./admin";
export type { Role } from "./admin";
export { useToast } from "./toast";
export type { Toast } from "./toast";
import { persist } from "zustand/middleware";
import { AREAS, area } from "../data/areas";
import { ADDONS, dish, type Lang } from "../data/menu";
import { cleanStoredOrder, createOrder, readOrderState, updateOrderStatus, type Contact } from "../lib/cloud";
import { notifyKitchen } from "../lib/notify";
import { lineKey, MAX_QTY, newOrderId, normalizeEmail, PROMO, promoState, totals, unitPrice, type Line, type Order } from "../lib/shop";
import { reportError } from "./toast";

const clampQty = (n: number) => Math.max(1, Math.min(MAX_QTY, Math.round(n) || 1));
/** Keeps a double tap from sending the same order twice while the first write is in flight. */
const sending = new Set<string>();
/** Stored baskets outlive menu changes, so everything read back is checked against today's menu. */
const cleanLines = (raw: unknown): Line[] =>
  (Array.isArray(raw) ? raw : []).flatMap((l: Partial<Line>) => {
    const d = typeof l?.id === "string" ? dish(l.id) : undefined;
    if (!d) return [];
    const addons = (Array.isArray(l.addons) ? l.addons : []).filter((a) => d.addons.includes(a) && ADDONS[a]);
    const note = typeof l.note === "string" ? l.note.slice(0, 140) : "";
    return [{ id: d.id, qty: clampQty(l.qty ?? 1), addons, note, key: lineKey(d.id, addons, note) }];
  });

interface Cart {
  lines: Line[];
  promo: string;
  add: (l: Omit<Line, "key">) => void;
  replace: (key: string, l: Omit<Line, "key">) => void;
  setQty: (key: string, qty: number) => void;
  remove: (key: string) => Line | undefined;
  restore: (l: Line) => void;
  setPromo: (code: string) => void;
  /** Drops dishes that have left the menu since they were added. */
  prune: () => void;
  clear: () => void;
}
const merge = (lines: Line[], l: Omit<Line, "key">): Line[] => {
  const key = lineKey(l.id, l.addons, l.note);
  const hit = lines.find((x) => x.key === key);
  return hit ? lines.map((x) => (x.key === key ? { ...x, qty: clampQty(x.qty + l.qty) } : x)) : [...lines, { ...l, note: l.note.trim(), qty: clampQty(l.qty), key }];
};

export const useCart = create<Cart>()(
  persist(
    (set, get) => ({
      lines: [],
      promo: "",
      add: (l) => set((s) => ({ lines: merge(s.lines, l) })),
      replace: (key, l) =>
        set((s) => {
          const next = lineKey(l.id, l.addons, l.note);
          // Same dish, same extras already in the basket: fold the two together. Otherwise edit in place.
          if (next !== key && s.lines.some((x) => x.key === next)) return { lines: merge(s.lines.filter((x) => x.key !== key), l) };
          return { lines: s.lines.map((x) => (x.key === key ? { ...l, note: l.note.trim(), qty: clampQty(l.qty), key: next } : x)) };
        }),
      setQty: (key, qty) => set((s) => ({ lines: s.lines.map((x) => (x.key === key ? { ...x, qty: clampQty(qty) } : x)) })),
      remove: (key) => {
        const hit = get().lines.find((x) => x.key === key);
        set((s) => ({ lines: s.lines.filter((x) => x.key !== key) }));
        return hit;
      },
      restore: (l) => set((s) => ({ lines: merge(s.lines, l) })),
      setPromo: (promo) => set({ promo: promo.trim().toUpperCase() }),
      prune: () =>
        set((s) => {
          const lines = s.lines.filter((l) => dish(l.id) && l.addons.every((a) => ADDONS[a]));
          return lines.length === s.lines.length ? s : { lines };
        }),
      clear: () => set({ lines: [], promo: "" }),
    }),
    {
      name: "bongofoodie-cart",
      version: 1,
      merge: (raw, now) => {
        const r = raw as Partial<Cart> | undefined;
        return { ...now, lines: cleanLines(r?.lines), promo: r?.promo === PROMO.code ? r.promo : "" };
      },
    },
  ),
);

interface Me {
  lang: Lang;
  name: string;
  phone: string;
  email: string;
  areaId: string;
  landmark: string;
  favourites: string[];
  patch: (p: Partial<Pick<Me, "lang" | "name" | "phone" | "email" | "areaId" | "landmark">>) => void;
  toggleFavourite: (id: string) => void;
  forget: () => void;
}
const BLANK = { name: "", phone: "", email: "", areaId: "", landmark: "", favourites: [] as string[] };
export const useMe = create<Me>()(
  persist(
    (set) => ({
      lang: "sw",
      ...BLANK,
      patch: (p) => set(p),
      toggleFavourite: (id) => set((s) => ({ favourites: s.favourites.includes(id) ? s.favourites.filter((x) => x !== id) : [...s.favourites, id] })),
      forget: () => set(BLANK),
    }),
    {
      name: "bongofoodie-me",
      version: 1,
      merge: (raw, now) => {
        const r = (raw ?? {}) as Partial<Me>;
        const str = (v: unknown, n: number) => (typeof v === "string" ? v.slice(0, n) : "");
        return {
          ...now,
          lang: r.lang === "en" ? "en" : "sw",
          name: str(r.name, 100),
          phone: str(r.phone, 20),
          email: normalizeEmail(str(r.email, 120)) ?? "",
          areaId: AREAS.some((a) => a.id === r.areaId) ? r.areaId! : "",
          landmark: str(r.landmark, 300),
          favourites: (Array.isArray(r.favourites) ? r.favourites : []).filter((id) => dish(id)),
        };
      },
    },
  ),
);

type SavedOrders = { mine: Order[] };
interface Orders {
  /** Orders placed on this device. */
  mine: Order[];
  /** The order book, live, for staff on duty. */
  orders: Order[];
  /** Contact details for orders in the book, fetched one by one. */
  contacts: Record<string, Contact>;
  place: (o: Pick<Order, "name" | "phone" | "areaId" | "landmark" | "slot" | "pay" | "email" | "lang">) => string | null;
  send: (id: string) => void;
  mark: (id: string, what: "receivedAt" | "cancelledAt") => void;
  drop: (id: string) => void;
  dropAll: () => void;
  setCloudOrders: (orders: Order[]) => void;
  setContact: (id: string, contact: Contact | null) => void;
  receiveOrder: (o: Order) => void;
  resetCloud: () => void;
}
export const useOrders = create<Orders>()(
  persist(
    (set, get) => ({
      mine: [],
      orders: [],
      contacts: {},
      place: (o) => {
        const { lines, promo, clear } = useCart.getState();
        if (!area(o.areaId)) return null;
        const live = lines.filter((l) => dish(l.id));
        if (!live.length) return null;
        const ok = promoState(promo, live) === "ok";
        const order: Order = {
          ...o,
          id: newOrderId(),
          createdAt: Date.now(),
          // Names and prices are copied, so a later menu change never rewrites a receipt
          lines: live.map((l) => ({ id: l.id, name: dish(l.id)!.name, qty: l.qty, addons: l.addons.map((a) => ADDONS[a].name), addonIds: l.addons, note: l.note, unit: unitPrice(l) })),
          totals: totals(live, promo),
          promo: ok ? promo : "",
          sentAt: null,
          receivedAt: null,
          cancelledAt: null,
        };
        set((s) => ({ mine: [order, ...s.mine].slice(0, 40) }));
        clear();
        void createOrder(order)
          .then(() => get().send(order.id))
          .catch(reportError);
        return order.id;
      },
      send: (id) => {
        const hit = get().mine.find((x) => x.id === id) ?? get().orders.find((x) => x.id === id);
        if (!hit || hit.sentAt || hit.cancelledAt || sending.has(id)) return;
        sending.add(id);
        void (async () => {
          const stamp = (patch: Partial<Pick<Order, "sentAt" | "cancelledAt">>) => set((s) => ({
            mine: s.mine.map((x) => (x.id === id && !x.sentAt && !x.cancelledAt ? { ...x, ...patch } : x)),
            orders: s.orders.map((x) => (x.id === id && !x.sentAt && !x.cancelledAt ? { ...x, ...patch } : x)),
          }));
          try {
            const remote = await readOrderState(id);
            if (remote.cancelledAt) { stamp({ cancelledAt: remote.cancelledAt }); return; }
            if (!remote.exists) {
              const local = get().mine.find((x) => x.id === id);
              if (!local) throw new Error("Order is not in the kitchen book.");
              await createOrder({ ...local, sentAt: null, receivedAt: null, cancelledAt: null });
            } else if (remote.sentAt) {
              stamp({ sentAt: remote.sentAt });
              return;
            }
            const at = Date.now();
            await updateOrderStatus(id, "sentAt", at);
            stamp({ sentAt: at });
            notifyKitchen("order", id);
          } catch (e) {
            reportError(e);
          } finally {
            sending.delete(id);
          }
        })();
      },
      mark: (id, what) => {
        const hit = get().mine.find((x) => x.id === id) ?? get().orders.find((x) => x.id === id);
        if (!hit || hit[what] || hit.cancelledAt || (what === "cancelledAt" && hit.receivedAt)) return;
        const at = Date.now();
        const stamp = (list: Order[]) => list.map((x) => (x.id === id && !x[what] ? { ...x, [what]: at } : x));
        set((s) => ({ mine: stamp(s.mine), orders: stamp(s.orders) }));
        void updateOrderStatus(id, what, at).catch((e) => {
          const undo = (list: Order[]) => list.map((x) => (x.id === id && x[what] === at ? { ...x, [what]: null } : x));
          set((s) => ({ mine: undo(s.mine), orders: undo(s.orders) }));
          reportError(e);
        });
      },
      drop: (id) => set((s) => ({ mine: s.mine.filter((x) => x.id !== id) })),
      dropAll: () => set({ mine: [] }),
      setCloudOrders: (orders) => set({ orders }),
      setContact: (id, contact) =>
        set((s) => {
          const old = s.contacts[id];
          const next = contact
            ? { name: contact.name || old?.name || "", phone: contact.phone || old?.phone || "", landmark: contact.landmark || old?.landmark || "" }
            : { name: old?.name ?? "", phone: old?.phone ?? "", landmark: old?.landmark ?? "" };
          return { contacts: { ...s.contacts, [id]: next } };
        }),
      receiveOrder: (o) =>
        set((s) => {
          const hit = s.orders.find((x) => x.id === o.id);
          const orders = hit
            ? s.orders.map((x) => (x.id === o.id ? { ...o, name: o.name || x.name, phone: o.phone || x.phone, landmark: o.landmark || x.landmark } : x))
            : [o, ...s.orders].slice(0, 80);
          const contacts = o.name || o.phone || o.landmark ? { ...s.contacts, [o.id]: { name: o.name, phone: o.phone, landmark: o.landmark } } : s.contacts;
          return { orders, contacts };
        }),
      resetCloud: () => set({ orders: [], contacts: {} }),
    }),
    {
      name: "bongofoodie-orders",
      version: 2,
      partialize: (s): SavedOrders => ({ mine: s.mine }),
      migrate: (persisted, version): SavedOrders => {
        const r = (persisted ?? {}) as { mine?: unknown; orders?: unknown };
        const list = version < 2 ? r.orders : r.mine;
        return { mine: Array.isArray(list) ? (list as Order[]) : [] };
      },
      merge: (raw, now): Orders => {
        const r = (raw ?? {}) as { mine?: unknown };
        const mine = (Array.isArray(r.mine) ? r.mine : [])
          .map((o) => cleanStoredOrder(o))
          .filter((o): o is Order => !!o)
          .slice(0, 40);
        return { ...now, mine };
      },
    },
  ),
);
