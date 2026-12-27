import { area, rideMinutes, type Area } from "../data/areas";
import { ADDONS, dish, tsh, type Bi, type Lang } from "../data/menu";
import { clockAt } from "./time";

import { settings } from "./settings";

/** Branch settings from supabase/schema.sql. Live bindings: the admin page can change them. */
export let DELIVERY_FEE = settings().deliveryFee;
export let PROMO = { code: settings().promoCode, off: settings().promoOff };
export const MAX_QTY = 20;

export let CONTACT = {
  whatsapp: settings().whatsapp,
  phone: settings().phone,
  phoneLabel: settings().phoneLabel,
  email: settings().email,
  kitchen: settings().kitchen,
};

export function syncShopSettings() {
  const s = settings();
  DELIVERY_FEE = s.deliveryFee;
  PROMO = { code: s.promoCode, off: s.promoOff };
  CONTACT = { whatsapp: s.whatsapp, phone: s.phone, phoneLabel: s.phoneLabel, email: s.email, kitchen: s.kitchen };
}

/* ---------- basket ---------- */

export interface Line {
  key: string;
  id: string;
  qty: number;
  addons: string[];
  note: string;
}
export const lineKey = (id: string, addons: string[], note: string) => [id, [...addons].sort().join("+"), note.trim()].join("|");
export const unitPrice = (l: Pick<Line, "id" | "addons">) =>
  (dish(l.id)?.price ?? 0) + l.addons.reduce((n, a) => n + (ADDONS[a]?.price ?? 0), 0);

export type PromoState = "none" | "ok" | "unknown" | "needsMain";
export function promoState(code: string, lines: Line[]): PromoState {
  const c = code.trim().toUpperCase();
  if (!c) return "none";
  if (c !== PROMO.code) return "unknown";
  return lines.some((l) => !dish(l.id)?.drink) ? "ok" : "needsMain";
}

export interface Totals {
  subtotal: number;
  delivery: number;
  discount: number;
  total: number;
  count: number;
}
export function totals(lines: Line[], promo: string): Totals {
  const subtotal = lines.reduce((n, l) => n + unitPrice(l) * l.qty, 0);
  const delivery = lines.length ? DELIVERY_FEE : 0;
  const discount = promoState(promo, lines) === "ok" ? Math.min(PROMO.off, subtotal) : 0;
  return { subtotal, delivery, discount, total: subtotal + delivery - discount, count: lines.reduce((n, l) => n + l.qty, 0) };
}

/** Dishes cook side by side, so the slowest one sets the pace and extra portions add a little. */
export const prepMinutes = (lines: { id: string; qty: number }[]) =>
  Math.max(0, ...lines.map((l) => dish(l.id)?.minutes ?? 0)) + Math.min(20, Math.max(0, lines.reduce((n, l) => n + l.qty, 0) - 1) * 2);

/* ---------- people ---------- */

export function normalizePhone(input: string) {
  const d = input.replace(/[\s()-]/g, "");
  const n = d.startsWith("0") ? `+255${d.slice(1)}` : d.startsWith("255") ? `+${d}` : d;
  return /^\+255[67]\d{8}$/.test(n) ? n : null;
}
export const validName = (s: string) => {
  const t = s.trim();
  return t.length >= 2 && t.length <= 100 && /\p{L}/u.test(t);
};
export const validLandmark = (s: string) => s.trim().length >= 6 && s.trim().length <= 300;
export const validEmail = (s: string) => s.length <= 120 && /^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/.test(s);
export function normalizeEmail(input: string) {
  const t = input.trim();
  return validEmail(t) ? t : null;
}

/* ---------- orders ---------- */

export interface Order {
  id: string;
  createdAt: number;
  lines: { id: string; name: Bi; qty: number; addons: Bi[]; addonIds: string[]; note: string; unit: number }[];
  totals: Totals;
  promo: string;
  name: string;
  phone: string;
  areaId: string;
  landmark: string;
  email?: string;
  lang?: Lang;
  /** null means as soon as possible */
  slot: number | null;
  pay: "cash" | "lipa";
  sentAt: number | null;
  receivedAt: number | null;
  cancelledAt: number | null;
}

export function newOrderId() {
  const alphabet = "23456789ABCDEFGHJKMNPQRSTVWXYZ";
  const b = crypto.getRandomValues(new Uint8Array(6));
  return "BF-" + Array.from(b, (v) => alphabet[v % alphabet.length]).join("");
}

export type Stage = "saved" | "scheduled" | "cooking" | "road" | "due" | "received" | "cancelled";
export interface Progress {
  stage: Stage;
  /** 0 to 1 along the road */
  road: number;
  cookFrom: number;
  roadFrom: number;
  eta: number;
}

/** Nothing here talks to the kitchen. The times are arithmetic from when the order was sent, and the page says so. */
export function progressOf(o: Order, clock: number): Progress {
  // The page's clock ticks every few seconds and can be older than the tap that sent the order
  const now = Math.max(clock, o.sentAt ?? 0);
  const prep = prepMinutes(o.lines), ride = rideMinutes(area(o.areaId)?.km ?? 5);
  const sent = o.sentAt ?? now;
  const eta = o.slot ? Math.max(o.slot, sent + (prep + ride) * 60_000) : sent + (prep + ride) * 60_000;
  const roadFrom = eta - ride * 60_000, cookFrom = roadFrom - prep * 60_000;
  const road = Math.min(1, Math.max(0, (now - roadFrom) / (ride * 60_000)));
  const stage: Stage = o.cancelledAt ? "cancelled" : o.receivedAt ? "received" : !o.sentAt ? "saved" : now < cookFrom ? "scheduled" : now < roadFrom ? "cooking" : now < eta ? "road" : "due";
  return { stage, road: stage === "received" ? 1 : road, cookFrom, roadFrom, eta };
}

/** The kitchen reads Kiswahili, whatever language the customer browsed in. */
export function orderMessage(o: Order) {
  const a = area(o.areaId) as Area;
  const day = (at: number) => {
    const d = (t: number) => Math.floor((t + 3 * 3600_000) / 86400_000);
    return d(at) > d(o.createdAt) ? "Kesho" : "Leo";
  };
  return [
    `*Oda ${o.id}*`,
    `Jina: ${o.name}`,
    `Simu: ${o.phone}`,
    `Mtaa: ${a.name}, ${a.district} (km ${a.km})`,
    `Mahali: ${o.landmark}`,
    `Muda: ${o.slot ? `${day(o.slot)}, ${clockAt(o.slot, "sw")}` : "Mapema iwezekanavyo"}`,
    "",
    ...o.lines.flatMap((l) => [
      `${l.qty} x ${l.name.sw} = ${tsh(l.unit * l.qty)}`,
      ...(l.addons.length ? [`   Ongeza: ${l.addons.map((x) => x.sw).join(", ")}`] : []),
      ...(l.note ? [`   Maelekezo: ${l.note}`] : []),
    ]),
    "",
    `Chakula: ${tsh(o.totals.subtotal)}`,
    `Nauli: ${tsh(o.totals.delivery)}`,
    ...(o.totals.discount ? [`Punguzo (${o.promo}): -${tsh(o.totals.discount)}`] : []),
    `*Jumla: ${tsh(o.totals.total)}*`,
    `Malipo: ${o.pay === "cash" ? "Taslimu chakula kikifika" : "Lipa Namba, naomba namba ya kulipia"}`,
  ].join("\n");
}
export const whatsapp = (text: string) => `https://wa.me/${CONTACT.whatsapp}?text=${encodeURIComponent(text)}`;
