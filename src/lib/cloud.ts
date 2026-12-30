import type { Firestore, Unsubscribe } from "firebase/firestore";
import { AREAS, area } from "../data/areas";
import { cleanMenu, type Dish } from "../data/menu";
import { isStoredDishImage } from "./dishImage";
import { loadDb } from "./firebase";
import { normalizeFinanceEntry, type FinanceEntry } from "./finance";
import { DEFAULT_SETTINGS, type Settings } from "./settings";
import { normalizeEmail, type Order, type Totals } from "./shop";

/**
 * Firebase arrives after the first paint, never before it: every call below
 * loads the SDK on first use and shares the one connection. The pure
 * normalisers further down stay free of any network code.
 */
type Fs = typeof import("firebase/firestore");
const fs = () => import("firebase/firestore");

/** Subscribes once the SDK lands; the returned unsubscribe works even before that. */
function live(start: (f: Fs, db: Firestore) => Unsubscribe, onError: (e: unknown) => void): Unsubscribe {
  let dead = false;
  let unsub: Unsubscribe | undefined;
  (async () => {
    const f = await fs();
    const db = await loadDb();
    if (dead) return;
    unsub = start(f, db);
  })().catch(onError);
  return () => {
    dead = true;
    unsub?.();
  };
}

/** Name, phone and landmark: kept in their own document, never on the public order. */
export interface Contact {
  name: string;
  phone: string;
  landmark: string;
}

/** An order as the shared order book holds it, with no personal details. */
export type PublicOrder = Omit<Order, "name" | "phone" | "landmark" | "email" | "lang">;

/** The editable part of the menu, as stored in config/menu. Photos live in dishImages instead. */
export interface MenuDoc {
  overrides: Record<string, Partial<Dish>>;
  custom: Dish[];
  hidden: string[];
  disabledAreas: string[];
}
export const EMPTY_MENU: MenuDoc = { overrides: {}, custom: [], hidden: [], disabledAreas: [] };

export type Stamp = "sentAt" | "receivedAt" | "cancelledAt";

const isObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === "object" && !Array.isArray(v);
const txt = (v: unknown, fb: string, max = 600) => (typeof v === "string" ? v.slice(0, max) : fb);
const num = (v: unknown, fb: number) => (typeof v === "number" && Number.isFinite(v) ? v : fb);
const texts = (v: unknown, max = 40) => (Array.isArray(v) ? v.filter((x): x is string => typeof x === "string").slice(0, max) : []);
const biText = (v: unknown, fb: string): { sw: string; en: string } => {
  const o = isObj(v) ? v : {};
  const sw = txt(o.sw, fb, 120);
  return { sw, en: txt(o.en, sw, 120) };
};

/** Firestore rejects undefined values and class instances, so every write goes through plain JSON. */
const plain = <T>(v: T): T => JSON.parse(JSON.stringify(v)) as T;

const shopRef = (f: Fs, db: Firestore) => f.doc(db, "config", "shop");
const menuRef = (f: Fs, db: Firestore) => f.doc(db, "config", "menu");

/* ---------- reading ---------- */

export function normalizeSettings(raw: unknown): Settings {
  const r = isObj(raw) ? raw : {};
  const d = DEFAULT_SETTINGS;
  const n = (k: "deliveryFee" | "promoOff" | "openHour" | "closeHour", min: number, max: number) => Math.min(max, Math.max(min, num(r[k], d[k])));
  const s = (k: string, fb: string, max: number) => txt(r[k], fb, max);
  const t = isObj(r.tills) ? r.tills : {};
  const till = (k: "mpesa" | "tigo" | "airtel" | "halo") => txt(t[k], d.tills[k], 40);
  return {
    deliveryFee: n("deliveryFee", 0, 1000000),
    promoCode: s("promoCode", d.promoCode, 40),
    promoOff: n("promoOff", 0, 1000000),
    openHour: Math.round(n("openHour", 0, 23)),
    closeHour: Math.round(n("closeHour", 1, 24)),
    phone: s("phone", d.phone, 30),
    phoneLabel: s("phoneLabel", d.phoneLabel, 40),
    whatsapp: s("whatsapp", d.whatsapp, 30),
    email: s("email", d.email, 120),
    kitchen: s("kitchen", d.kitchen, 200),
    tills: { mpesa: till("mpesa"), tigo: till("tigo"), airtel: till("airtel"), halo: till("halo") },
  };
}

export function normalizeMenu(raw: unknown): MenuDoc {
  const r = isObj(raw) ? raw : {};
  const { overrides, custom } = cleanMenu(r.overrides, r.custom);
  const hidden = [...new Set(texts(r.hidden, 500))];
  const disabledAreas = [...new Set(texts(r.disabledAreas, 500))].filter((id) => AREAS.some((a) => a.id === id));
  return { overrides, custom, hidden, disabledAreas };
}

/** Reads an order document (or a stored copy) into a safe Order. Contact fields stay empty when absent. */
function orderFrom(raw: unknown, idHint?: string): Order | null {
  if (!isObj(raw)) return null;
  const id = txt(raw.id, idHint ?? "", 60);
  const areaId = txt(raw.areaId, "", 40);
  const createdAt = num(raw.createdAt, 0);
  if (!id || !area(areaId) || createdAt <= 0) return null;
  const lines: Order["lines"] = [];
  for (const item of (Array.isArray(raw.lines) ? raw.lines : []).slice(0, 50)) {
    if (!isObj(item)) continue;
    const lineId = txt(item.id, "", 60);
    const qty = Math.round(num(item.qty, 0));
    const unit = num(item.unit, -1);
    if (!lineId || qty < 1 || qty > 1000 || unit < 0) continue;
    const addonIds = texts(item.addonIds, 20);
    const addonNames = Array.isArray(item.addons) ? item.addons : [];
    lines.push({
      id: lineId,
      name: biText(item.name, lineId),
      qty,
      addons: addonIds.map((a, i) => biText(addonNames[i], a)),
      addonIds,
      note: txt(item.note, "", 140),
      unit: Math.round(unit),
    });
  }
  if (!lines.length) return null;
  const t = isObj(raw.totals) ? raw.totals : {};
  const totals: Totals = {
    subtotal: Math.max(0, num(t.subtotal, 0)),
    delivery: Math.max(0, num(t.delivery, 0)),
    discount: Math.max(0, num(t.discount, 0)),
    total: Math.max(0, num(t.total, 0)),
    count: Math.max(0, Math.round(num(t.count, lines.reduce((n, l) => n + l.qty, 0)))),
  };
  const clock = (k: Stamp) => {
    const v = num(raw[k], 0);
    return v > 0 ? v : null;
  };
  const slot = num(raw.slot, 0);
  const email = normalizeEmail(txt(raw.email, "", 120)) ?? "";
  return {
    id, createdAt, lines, totals,
    promo: txt(raw.promo, "", 40),
    name: txt(raw.name, "", 100),
    phone: txt(raw.phone, "", 20),
    areaId,
    landmark: txt(raw.landmark, "", 300),
    ...(email ? { email, lang: raw.lang === "en" ? "en" as const : "sw" as const } : {}),
    slot: slot > 0 ? slot : null,
    pay: raw.pay === "lipa" ? "lipa" : "cash",
    sentAt: clock("sentAt"),
    receivedAt: clock("receivedAt"),
    cancelledAt: clock("cancelledAt"),
  };
}

/** Reads a locally stored order back, keeping the contact details that belong to it. */
export const cleanStoredOrder = (raw: unknown): Order | null => orderFrom(raw);

function contactFrom(raw: unknown): Contact | null {
  if (!isObj(raw)) return null;
  const name = txt(raw.name, "", 100).trim();
  const phone = txt(raw.phone, "", 20).trim();
  const landmark = txt(raw.landmark, "", 300).trim();
  return name || phone || landmark ? { name, phone, landmark } : null;
}

/* ---------- live connections ---------- */

export function watchShop(onShop: (s: Settings) => void, onError: (e: unknown) => void): Unsubscribe {
  return live((f, db) => f.onSnapshot(shopRef(f, db), (snap) => onShop(normalizeSettings(snap.data())), onError), onError);
}

export function watchMenu(onMenu: (m: MenuDoc) => void, onError: (e: unknown) => void): Unsubscribe {
  return live((f, db) => f.onSnapshot(menuRef(f, db), (snap) => onMenu(normalizeMenu(snap.data())), onError), onError);
}

export function watchImages(onImages: (images: Record<string, string>) => void, onError: (e: unknown) => void): Unsubscribe {
  return live((f, db) => f.onSnapshot(f.collection(db, "dishImages"), (snap) => {
    const out: Record<string, string> = {};
    snap.forEach((d) => {
      const data = d.data();
      if (isObj(data) && isStoredDishImage(data.image)) out[d.id] = data.image;
    });
    onImages(out);
  }, onError), onError);
}

export function watchOrderList(onList: (orders: Order[]) => void, onError: (e: unknown) => void): Unsubscribe {
  return live((f, db) => f.onSnapshot(f.query(f.collection(db, "orders"), f.orderBy("createdAt", "desc"), f.limit(80)), (snap) => {
    const list: Order[] = [];
    snap.forEach((d) => {
      const o = orderFrom(d.data(), d.id);
      if (o) list.push(o);
    });
    onList(list);
  }, onError), onError);
}

/** Admin-only ledger stream. The rules restrict this collection to verified staff admins. */
export function watchFinanceEntries(onList: (entries: FinanceEntry[]) => void, onError: (e: unknown) => void): Unsubscribe {
  return live((f, db) => f.onSnapshot(f.query(f.collection(db, "financeEntries"), f.orderBy("at", "desc"), f.limit(1000)), (snap) => {
    const list: FinanceEntry[] = [];
    snap.forEach((d) => {
      const e = normalizeFinanceEntry(d.data(), d.id);
      if (e) list.push(e);
    });
    onList(list);
  }, onError), onError);
}

/**
 * Delivered orders for a finance period. The dashboard stream only holds the latest 80
 * created orders, so monthly reports read delivered orders straight from the order book.
 */
export async function fetchDeliveredOrders(from: number, to: number): Promise<Order[]> {
  const f = await fs();
  const db = await loadDb();
  const q = f.query(
    f.collection(db, "orders"),
    f.where("receivedAt", ">=", from),
    f.where("receivedAt", "<", to),
    f.orderBy("receivedAt", "desc"),
    f.limit(1000),
  );
  const snap = await f.getDocs(q);
  const list: Order[] = [];
  snap.forEach((d) => {
    const o = orderFrom(d.data(), d.id);
    if (o && !o.cancelledAt) list.push(o);
  });
  return list;
}

/* ---------- one-off reads ---------- */

export async function fetchOrder(id: string): Promise<Order | null> {
  if (!/^[A-Za-z0-9_-]{1,60}$/.test(id)) return null;
  const f = await fs();
  const db = await loadDb();
  const [os, cs] = await Promise.all([f.getDoc(f.doc(db, "orders", id)), f.getDoc(f.doc(db, "orderContacts", id))]);
  if (!os.exists()) return null;
  const o = orderFrom(os.data(), id);
  if (!o) return null;
  const c = cs.exists() ? contactFrom(cs.data()) : null;
  return c ? { ...o, name: c.name || o.name, phone: c.phone || o.phone, landmark: c.landmark || o.landmark } : o;
}

/** Re-reads one order's book state so a retry never duplicates or rewrites a stamp. */
export async function readOrderState(id: string): Promise<{ exists: boolean; sentAt: number | null; cancelledAt: number | null }> {
  if (!/^[A-Za-z0-9_-]{1,60}$/.test(id)) return { exists: false, sentAt: null, cancelledAt: null };
  const f = await fs();
  const db = await loadDb();
  const snap = await f.getDoc(f.doc(db, "orders", id));
  if (!snap.exists()) return { exists: false, sentAt: null, cancelledAt: null };
  const raw = snap.data();
  const stamp = (k: Stamp) => {
    const v = isObj(raw) ? raw[k] : undefined;
    return typeof v === "number" && v > 0 ? v : null;
  };
  return { exists: true, sentAt: stamp("sentAt"), cancelledAt: stamp("cancelledAt") };
}

export async function fetchContact(id: string): Promise<Contact | null> {
  const f = await fs();
  const db = await loadDb();
  const snap = await f.getDoc(f.doc(db, "orderContacts", id));
  return snap.exists() ? contactFrom(snap.data()) : null;
}

/* ---------- writes ---------- */

/** Saves the order book entry and its contact details together, so neither exists without the other. */
export async function createOrder(o: Order): Promise<void> {
  const pub: PublicOrder = {
    id: o.id, createdAt: o.createdAt, lines: o.lines, totals: o.totals, promo: o.promo,
    areaId: o.areaId, slot: o.slot, pay: o.pay, sentAt: o.sentAt, receivedAt: o.receivedAt, cancelledAt: o.cancelledAt,
  };
  const contact: Contact & { email?: string; lang?: "sw" | "en" } = { name: o.name, phone: o.phone, landmark: o.landmark };
  const email = normalizeEmail(o.email ?? "");
  if (email) {
    contact.email = email;
    contact.lang = o.lang === "en" ? "en" : "sw";
  }
  const f = await fs();
  const db = await loadDb();
  const batch = f.writeBatch(db);
  batch.set(f.doc(db, "orders", o.id), plain(pub));
  batch.set(f.doc(db, "orderContacts", o.id), plain(contact));
  await batch.commit();
}

export async function updateOrderStatus(id: string, what: Stamp, at: number): Promise<void> {
  const f = await fs();
  const db = await loadDb();
  await f.updateDoc(f.doc(db, "orders", id), { [what]: at });
}

export async function createFinanceEntry(entry: FinanceEntry): Promise<void> {
  const clean = normalizeFinanceEntry(entry, entry.id);
  if (!clean) throw new Error("Invalid finance entry");
  const f = await fs();
  const db = await loadDb();
  await f.setDoc(f.doc(db, "financeEntries", clean.id), plain(clean));
}

export async function voidFinanceEntry(id: string, by: string, reason: string, at: number): Promise<void> {
  if (!/^[A-Za-z0-9_-]{6,64}$/.test(id)) throw new Error("Invalid finance entry");
  const f = await fs();
  const db = await loadDb();
  await f.updateDoc(f.doc(db, "financeEntries", id), plain({ voidedAt: at, voidedBy: by, voidReason: reason }));
}

export const saveShop = async (s: Settings) => {
  const f = await fs();
  const db = await loadDb();
  return f.setDoc(shopRef(f, db), plain(s));
};
export const saveMenu = async (m: MenuDoc) => {
  const f = await fs();
  const db = await loadDb();
  return f.setDoc(menuRef(f, db), plain(m));
};
export const saveDishImage = async (id: string, image: string) => {
  const f = await fs();
  const db = await loadDb();
  return f.setDoc(f.doc(db, "dishImages", id), { image });
};
export const deleteDishImage = async (id: string) => {
  const f = await fs();
  const db = await loadDb();
  return f.deleteDoc(f.doc(db, "dishImages", id));
};

/** Puts the shop back the way it shipped: default settings, base menu, no uploaded photos. */
export async function resetCloud(): Promise<void> {
  const f = await fs();
  const db = await loadDb();
  const images = await f.getDocs(f.collection(db, "dishImages"));
  const batch = f.writeBatch(db);
  images.forEach((d) => batch.delete(d.ref));
  batch.set(shopRef(f, db), plain(DEFAULT_SETTINGS));
  batch.set(menuRef(f, db), plain(EMPTY_MENU));
  await batch.commit();
}
