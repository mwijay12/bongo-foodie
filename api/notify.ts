import type { IncomingMessage, ServerResponse } from "node:http";
import { createTransport } from "nodemailer";
import areas from "../src/data/areas.json";

/**
 * Heads-up to the kitchen when an order arrives or a customer writes in the order chat,
 * plus a branded receipt to the customer when they opted in with an email address.
 * Email goes out through Nodemailer (SMTP). SMS goes out through an on-device Android gateway when
 * SMS_GATEWAY_URL is set (using the kitchen SIM's SMS bundle), otherwise through Beem when its keys are set.
 * Configure the environment variables from .env.example in the Vercel project.
 */

const DOCS = "https://firestore.googleapis.com/v1/projects/bongofoodie/databases/default/documents";
const DEFAULT_APP_URL = "https://bongo-foodie.vercel.app";
const DEFAULT_SUPPORT_EMAIL = "info@tanzaniareach.com";
const EMAIL_RE = /^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/;
const AREA_NAMES = new Map((areas as { id: string; name: string }[]).map((a) => [a.id, a.name]));

type Fields = Record<string, unknown>;
type Lang = "sw" | "en";
type Bi = { sw: string; en: string };

const BRAND = {
  navy: "#0B1B33",
  orange: "#F58220",
  sun: "#FFC233",
  cream: "#F7F3EC",
  paper: "#FFFDF9",
  ink: "#142033",
  muted: "#667085",
  line: "#E8E0D2",
  sand: "#F3EEE4",
  white: "#FFFFFF",
};

function decode(value: unknown): unknown {
  if (!value || typeof value !== "object") return undefined;
  const v = value as Record<string, unknown>;
  if ("stringValue" in v) return v.stringValue;
  if ("integerValue" in v) return Number(v.integerValue);
  if ("doubleValue" in v) return Number(v.doubleValue);
  if ("booleanValue" in v) return !!v.booleanValue;
  if ("nullValue" in v) return null;
  if ("arrayValue" in v) {
    const list = (v.arrayValue as { values?: unknown[] } | undefined)?.values ?? [];
    return list.map(decode);
  }
  if ("mapValue" in v) return decodeDoc((v.mapValue as { fields?: unknown } | undefined)?.fields);
  return undefined;
}

function decodeDoc(fields: unknown): Fields {
  const out: Fields = {};
  if (!fields || typeof fields !== "object") return out;
  for (const [k, v] of Object.entries(fields as Record<string, unknown>)) out[k] = decode(v);
  return out;
}

async function getDoc(name: string): Promise<Fields | null> {
  const r = await fetch(`${DOCS}/${name}`);
  if (r.status === 404) return null;
  if (!r.ok) throw new Error(`firestore ${r.status}`);
  const j = (await r.json()) as { fields?: unknown };
  return decodeDoc(j.fields);
}

const isRecord = (v: unknown): v is Fields => !!v && typeof v === "object" && !Array.isArray(v);
const str = (v: unknown, max = 200) => (typeof v === "string" ? v.slice(0, max) : "");
const text = (v: unknown, limit = 160) => (typeof v === "string" ? v.trim().slice(0, limit) : "");
const tsh = (v: unknown) => `TSh ${Math.max(0, Math.round(Number(v) || 0)).toLocaleString("en-US")}`;

function darTime(at: unknown): string {
  const n = Number(at);
  if (!Number.isFinite(n) || n <= 0) return "";
  return new Intl.DateTimeFormat("en-GB", { timeZone: "Africa/Dar_es_Salaam", dateStyle: "medium", timeStyle: "short" }).format(new Date(n));
}

function env(...names: string[]): string {
  for (const name of names) {
    const value = process.env[name]?.trim();
    if (value) return value;
  }
  return "";
}

/** Returns the trimmed address when it is a plain ASCII email that is safe to put in a header. */
export function cleanEmail(value: unknown): string {
  const s = typeof value === "string" ? value.trim() : "";
  return s.length <= 120 && EMAIL_RE.test(s) ? s : "";
}

function safeBase(raw: unknown): string {
  const v = typeof raw === "string" ? raw.trim().replace(/\/+$/, "") : "";
  return /^https?:\/\/[^\s"'<>]+$/i.test(v) ? v : DEFAULT_APP_URL;
}

function safeSupport(raw: unknown): string {
  return cleanEmail(raw) || cleanEmail(env("EMAIL_REPLY_TO", "SUPPORT_EMAIL")) || DEFAULT_SUPPORT_EMAIL;
}

function safeHeader(v: unknown, max = 120): string {
  return text(v, max).replace(/[\r\n]+/g, " ").replace(/[<>]/g, "");
}

function esc(v: string): string {
  return v.replace(/[&<>"']/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[ch] ?? ch);
}

function multiline(v: string): string {
  return esc(v).replace(/\r?\n/g, "<br>");
}

function pageLink(base: string, path: string): string {
  return `${base}/#${path}`;
}

function localized(v: unknown, lang: Lang, fallback: string): string {
  const b = isRecord(v) ? v : {};
  const sw = text(b.sw, 120), en = text(b.en, 120);
  return (lang === "en" ? en || sw : sw || en) || fallback;
}

function biText(v: unknown, fb: string): Bi {
  const b = isRecord(v) ? v : {};
  const sw = text(b.sw, 120) || fb;
  return { sw, en: text(b.en, 120) || sw };
}

interface ParsedItem {
  id: string;
  name: Bi;
  qty: number;
  unit: number;
  total: number;
  addons: Bi[];
  addonIds: string[];
  note: string;
}

function parseOrder(order: Fields, id: string) {
  const rawLines = Array.isArray(order.lines) ? order.lines : [];
  const lines: ParsedItem[] = rawLines.flatMap((raw) => {
    const l = isRecord(raw) ? raw : {};
    const lineId = text(l.id, 60) || "item";
    const qty = Math.max(1, Math.round(Number(l.qty) || 1));
    const unit = Math.max(0, Math.round(Number(l.unit) || 0));
    const addonIds = (Array.isArray(l.addonIds) ? l.addonIds : []).filter((a): a is string => typeof a === "string").slice(0, 20);
    const rawAddons = Array.isArray(l.addons) ? l.addons.slice(0, 20) : [];
    const addons = rawAddons.map((a, i) => biText(a, addonIds[i] ?? ""));
    return [{ id: lineId, name: biText(l.name, lineId), qty, unit, total: qty * unit, addons, addonIds, note: text(l.note, 140) }];
  });
  const rawTotals = isRecord(order.totals) ? order.totals : {};
  const totals = {
    subtotal: Math.max(0, Math.round(Number(rawTotals.subtotal) || 0)),
    delivery: Math.max(0, Math.round(Number(rawTotals.delivery) || 0)),
    discount: Math.max(0, Math.round(Number(rawTotals.discount) || 0)),
    total: Math.max(0, Math.round(Number(rawTotals.total) || 0)),
    count: Math.max(0, Math.round(Number(rawTotals.count) || 0)),
  };
  const slot = Number(order.slot) > 0 ? Number(order.slot) : 0;
  const areaId = str(order.areaId, 40);
  return {
    id,
    createdAt: Number(order.createdAt) > 0 ? Number(order.createdAt) : 0,
    areaId,
    areaName: AREA_NAMES.get(areaId) || areaId.replace(/[-_]+/g, " ").replace(/\b\w/g, (c) => c.toUpperCase()) || "-",
    slot: slot || null,
    pay: order.pay === "lipa" ? "lipa" as const : "cash" as const,
    promo: text(order.promo, 40),
    lines,
    totals,
  };
}

function parseContact(contact: Fields | null) {
  const c = contact ?? {};
  return {
    name: text(c.name, 100),
    phone: text(c.phone, 30),
    landmark: text(c.landmark, 300),
    email: cleanEmail(c.email),
    lang: (c.lang === "en" ? "en" : "sw") as Lang,
  };
}

interface Labels {
  note: string;
  orderNo: string;
  placed: string;
  arrival: string;
  asap: string;
  payment: string;
  cash: string;
  lipa: string;
  deliverTo: string;
  customer: string;
  customerName: string;
  phone: string;
  email: string;
  itemsCustomer: string;
  itemsKitchen: string;
  subtotal: string;
  delivery: string;
  discount: string;
  total: string;
  track: string;
  openKitchen: string;
  customerPage: string;
  replyHint: string;
  receiptHero: (name: string) => string;
  receiptKicker: string;
  receiptIntro: string;
  receiptHelp: string;
  kitchenKicker: string;
  kitchenTitle: string;
  kitchenIntro: string;
  chatKicker: string;
  chatTitle: string;
  chatIntro: string;
  chatCta: string;
  footerReceipt: string;
  footerKitchen: string;
  footerChat: string;
  subjectReceipt: (id: string, total: string) => string;
  subjectKitchen: (id: string, total: string, name: string) => string;
  subjectChat: (id: string) => string;
}

const SW: Labels = {
  note: "Maelekezo",
  orderNo: "Namba ya oda",
  placed: "Imetumwa",
  arrival: "Muda wa kufikia",
  asap: "Haraka iwezekanavyo",
  payment: "Malipo",
  cash: "Taslimu (cash)",
  lipa: "Lipa Namba",
  deliverTo: "Kufikisha",
  customer: "Mteja",
  customerName: "Jina la mteja",
  phone: "Simu",
  email: "Barua pepe",
  itemsCustomer: "Sahani zako",
  itemsKitchen: "Sahani",
  subtotal: "Chakula",
  delivery: "Nauli",
  discount: "Punguzo",
  total: "Jumla",
  track: "Fuatilia oda yako",
  openKitchen: "Fungua jikoni",
  customerPage: "Angalia ukurasa wa mteja",
  replyHint: "Jibu barua hii (Reply) kumjibu mteja moja kwa moja.",
  receiptHero: (name) => `Asante, ${name || "rafiki"}!`,
  receiptKicker: "Oda imepokelewa",
  receiptIntro: "Tumepokea oda yako. Jiko litathibitisha na kuanza kuipika.",
  receiptHelp: "Kama una swali au unahitaji kubadilisha kitu, jibu barua hii au tumia ukurasa wa oda.",
  kitchenKicker: "Oda mpya",
  kitchenTitle: "Oda mpya imeingia",
  kitchenIntro: "Mteja ameweka oda. Angalia maelezo na uanze kuipika.",
  chatKicker: "Ujumbe mpya",
  chatTitle: "Ujumbe kutoka kwa mteja",
  chatIntro: "Mteja ameandika ujumbe kwenye oda hii.",
  chatCta: "Jibu kwenye jiko",
  footerReceipt: "Umepokea barua hii kwa sababu uliweka barua pepe yako kwenye oda hii. Kama hukuweka, wasiliana nasi.",
  footerKitchen: "Taarifa hii ni ya ndani ya jiko la BongoFoodie.",
  footerChat: "Taarifa hii ni ya ndani ya jiko la BongoFoodie.",
  subjectReceipt: (id, total) => `Oda yako ${id} imepokelewa · ${total}`,
  subjectKitchen: (id, total, name) => `Oda mpya ${id} · ${total}${name ? ` · ${name}` : ""}`,
  subjectChat: (id) => `Ujumbe mpya kwenye oda ${id}`,
};

const EN: Labels = {
  note: "Note",
  orderNo: "Order number",
  placed: "Placed",
  arrival: "Arrival time",
  asap: "As soon as possible",
  payment: "Payment",
  cash: "Cash on delivery",
  lipa: "Lipa Namba",
  deliverTo: "Deliver to",
  customer: "Customer",
  customerName: "Customer name",
  phone: "Phone",
  email: "Email",
  itemsCustomer: "Your order",
  itemsKitchen: "Items",
  subtotal: "Food",
  delivery: "Delivery",
  discount: "Discount",
  total: "Total",
  track: "Track your order",
  openKitchen: "Open kitchen",
  customerPage: "View customer page",
  replyHint: "Reply to this email to answer the customer directly.",
  receiptHero: (name) => `Thank you, ${name || "friend"}!`,
  receiptKicker: "Order received",
  receiptIntro: "We have your order. The kitchen will confirm and start cooking.",
  receiptHelp: "If you have a question or need to change something, reply to this email or open the order page.",
  kitchenKicker: "New order",
  kitchenTitle: "A new order has arrived",
  kitchenIntro: "A customer has placed an order. Check the details and start cooking.",
  chatKicker: "New message",
  chatTitle: "A message from the customer",
  chatIntro: "The customer wrote a message on this order.",
  chatCta: "Answer in the kitchen",
  footerReceipt: "You received this email because you added your email address to this order. If you did not, please contact us.",
  footerKitchen: "This message is internal to the BongoFoodie kitchen.",
  footerChat: "This message is internal to the BongoFoodie kitchen.",
  subjectReceipt: (id, total) => `Your order ${id} was received · ${total}`,
  subjectKitchen: (id, total, name) => `New order ${id} · ${total}${name ? ` · ${name}` : ""}`,
  subjectChat: (id) => `New message on order ${id}`,
};

export interface MailContent {
  subject: string;
  text: string;
  html: string;
  replyTo: string;
}

export interface OrderMails {
  kitchen: MailContent;
  customer: (MailContent & { to: string }) | null;
  sms: string;
}

export interface ChatMails {
  kitchen: MailContent;
  sms: string;
}

interface MailOptions {
  appUrl?: string;
  supportEmail?: string;
}

function shell(opts: { base: string; lang: Lang; preheader: string; body: string; footer: string; support: string }): string {
  const logo = `${opts.base}/icons/icon-192.png`;
  const tagline = opts.lang === "en" ? "AFRICAN FOOD · DAR ES SALAAM" : "CHAKULA CHA AFRIKA · DAR ES SALAAM";
  return `<!doctype html>
<html lang="${opts.lang}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="light only">
<title>BongoFoodie</title>
</head>
<body style="margin:0;padding:0;background:${BRAND.sand};-webkit-text-size-adjust:100%;">
<div style="display:none;max-height:0;max-width:0;overflow:hidden;opacity:0;">${esc(opts.preheader)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:${BRAND.sand};">
  <tr>
    <td align="center" style="padding:24px 12px;">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="width:100%;max-width:600px;background:${BRAND.white};border:1px solid ${BRAND.line};border-radius:18px;overflow:hidden;">
        <tr>
          <td style="padding:22px 28px;background:${BRAND.navy};">
            <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
              <tr>
                <td width="52" valign="middle" style="width:52px;">
                  <img src="${esc(logo)}" width="48" height="48" alt="BongoFoodie" style="display:block;width:48px;height:48px;border:0;border-radius:12px;">
                </td>
                <td valign="middle" style="padding-left:14px;font-family:Arial,Helvetica,sans-serif;">
                  <div style="font-size:24px;line-height:1.1;font-weight:800;letter-spacing:-0.02em;color:${BRAND.white};">Bongo<span style="color:${BRAND.sun};">Foodie</span></div>
                  <div style="padding-top:4px;font-size:10px;line-height:1.3;font-weight:700;letter-spacing:0.12em;color:${BRAND.orange};">${tagline}</div>
                </td>
              </tr>
            </table>
          </td>
        </tr>
        <tr>
          <td style="padding:28px;font-family:Arial,Helvetica,sans-serif;font-size:15px;line-height:1.6;color:${BRAND.ink};">
            ${opts.body}
          </td>
        </tr>
        <tr>
          <td style="padding:20px 28px 24px;background:${BRAND.paper};border-top:1px solid ${BRAND.line};font-family:Arial,Helvetica,sans-serif;">
            <p style="margin:0 0 6px;font-size:12px;line-height:1.6;color:${BRAND.muted};">BongoFoodie · Kijitonyama, Dar es Salaam<br><a href="mailto:${esc(opts.support)}" style="color:${BRAND.navy};text-decoration:underline;">${esc(opts.support)}</a></p>
            <p style="margin:0;font-size:11px;line-height:1.55;color:#8A94A6;">${esc(opts.footer)}</p>
          </td>
        </tr>
      </table>
    </td>
  </tr>
</table>
</body>
</html>`;
}

function hero(kicker: string, title: string, intro: string): string {
  return `<div style="margin:0 0 4px;font-size:11px;line-height:1.3;font-weight:700;letter-spacing:0.14em;text-transform:uppercase;color:${BRAND.orange};">${esc(kicker)}</div>
<h1 style="margin:0;font-size:28px;line-height:1.15;font-weight:800;letter-spacing:-0.02em;color:${BRAND.navy};">${esc(title)}</h1>
<p style="margin:12px 0 0;font-size:15px;line-height:1.6;color:${BRAND.ink};">${esc(intro)}</p>`;
}

function orderBadge(label: string, id: string, right?: string): string {
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:20px 0 0;">
  <tr>
    <td style="padding:13px 16px;background:#FFF4E5;border:1px solid #F7D5AE;border-radius:12px;font-family:Arial,Helvetica,sans-serif;">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
        <tr>
          <td valign="middle" style="font-size:11px;line-height:1.3;font-weight:700;letter-spacing:0.1em;text-transform:uppercase;color:#9A5A12;">${esc(label)}</td>
          ${right ? `<td align="right" valign="middle" style="font-size:11px;line-height:1.3;color:#9A5A12;">${esc(right)}</td>` : ""}
        </tr>
        <tr>
          <td colspan="2" style="padding-top:3px;font-size:19px;line-height:1.25;font-weight:800;letter-spacing:0.05em;color:${BRAND.navy};">${esc(id)}</td>
        </tr>
      </table>
    </td>
  </tr>
</table>`;
}

type Fact = [label: string, valueHtml: string];

function factsHtml(facts: Fact[]): string {
  if (!facts.length) return "";
  const rows: string[] = [];
  for (let i = 0; i < facts.length; i += 2) {
    const cell = (f?: Fact) => `<td width="50%" valign="top" style="width:50%;padding:9px 14px 9px 0;font-family:Arial,Helvetica,sans-serif;">${f ? `<div style="font-size:10px;line-height:1.3;font-weight:700;letter-spacing:0.09em;text-transform:uppercase;color:${BRAND.muted};">${esc(f[0])}</div><div style="padding-top:3px;font-size:14px;line-height:1.45;font-weight:700;color:${BRAND.navy};">${f[1]}</div>` : ""}</td>`;
    rows.push(`<tr>${cell(facts[i])}${cell(facts[i + 1])}</tr>`);
  }
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:20px 0 0;background:${BRAND.cream};border-radius:12px;">
  <tr><td style="padding:4px 18px 4px 18px;"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">${rows.join("")}</table></td></tr>
</table>`;
}

function itemsHtml(items: ParsedItem[], lang: Lang, labels: Labels, emptyText: string): string {
  if (!items.length) return `<p style="margin:10px 0 0;font-size:14px;color:${BRAND.muted};">${esc(emptyText)}</p>`;
  const rows = items.map((item) => {
    const addons = item.addons.map((a) => localized(a, lang, "")).filter(Boolean);
    if (!addons.length && item.addonIds.length) addons.push(...item.addonIds);
    const name = localized(item.name, lang, item.id);
    return `<tr>
      <td valign="top" style="padding:12px 12px 12px 0;border-bottom:1px solid #EFE8DC;font-family:Arial,Helvetica,sans-serif;">
        <div style="font-size:15px;line-height:1.45;font-weight:700;color:${BRAND.ink};">${item.qty} × ${esc(name)}</div>
        ${addons.length ? `<div style="padding-top:3px;font-size:13px;line-height:1.45;color:${BRAND.muted};">+ ${esc(addons.join(", "))}</div>` : ""}
        ${item.note ? `<div style="padding-top:3px;font-size:13px;line-height:1.45;color:${BRAND.muted};"><b style="color:${BRAND.ink};">${esc(labels.note)}:</b> ${esc(item.note)}</div>` : ""}
      </td>
      <td align="right" valign="top" style="padding:12px 0;border-bottom:1px solid #EFE8DC;white-space:nowrap;font-family:Arial,Helvetica,sans-serif;font-size:14px;line-height:1.45;font-weight:700;color:${BRAND.ink};">${tsh(item.total)}</td>
    </tr>`;
  });
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin-top:10px;">${rows.join("")}</table>`;
}

function totalsHtml(totals: { subtotal: number; delivery: number; discount: number; total: number }, promo: string, labels: Labels): string {
  const row = (label: string, value: string) => `<tr>
    <td valign="top" style="padding:5px 0;font-family:Arial,Helvetica,sans-serif;font-size:14px;line-height:1.45;color:${BRAND.muted};">${esc(label)}</td>
    <td align="right" valign="top" style="padding:5px 0;font-family:Arial,Helvetica,sans-serif;font-size:14px;line-height:1.45;color:${BRAND.ink};">${value}</td>
  </tr>`;
  const discountLabel = totals.discount > 0 && promo ? `${labels.discount} (${promo})` : labels.discount;
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:14px 0 0;">
    ${row(labels.subtotal, tsh(totals.subtotal))}
    ${row(labels.delivery, tsh(totals.delivery))}
    ${totals.discount > 0 ? row(discountLabel, `−${tsh(totals.discount)}`) : ""}
    <tr>
      <td colspan="2" style="padding-top:10px;">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:${BRAND.navy};border-radius:12px;">
          <tr>
            <td valign="middle" style="padding:13px 18px;font-family:Arial,Helvetica,sans-serif;font-size:11px;line-height:1.3;font-weight:700;letter-spacing:0.12em;text-transform:uppercase;color:${BRAND.white};">${esc(labels.total)}</td>
            <td align="right" valign="middle" style="padding:13px 18px;font-family:Arial,Helvetica,sans-serif;font-size:20px;line-height:1.25;font-weight:800;color:${BRAND.sun};">${tsh(totals.total)}</td>
          </tr>
        </table>
      </td>
    </tr>
  </table>`;
}

function sectionTitle(title: string): string {
  return `<h2 style="margin:26px 0 0;font-family:Arial,Helvetica,sans-serif;font-size:13px;line-height:1.3;font-weight:800;letter-spacing:0.1em;text-transform:uppercase;color:${BRAND.navy};">${esc(title)}</h2>`;
}

function ctaHtml(href: string, label: string, secondary?: { href: string; label: string }): string {
  return `<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:24px 0 0;">
  <tr>
    <td align="left" style="border-radius:10px;background:${BRAND.orange};">
      <a href="${esc(href)}" style="display:inline-block;padding:14px 24px;font-family:Arial,Helvetica,sans-serif;font-size:15px;line-height:1.2;font-weight:700;color:${BRAND.navy};text-decoration:none;border-radius:10px;">${esc(label)} →</a>
    </td>
  </tr>
</table>
${secondary ? `<p style="margin:12px 0 0;font-family:Arial,Helvetica,sans-serif;font-size:13px;line-height:1.5;"><a href="${esc(secondary.href)}" style="color:${BRAND.navy};text-decoration:underline;">${esc(secondary.label)}</a></p>` : ""}`;
}

function paymentLabel(pay: "cash" | "lipa", labels: Labels): string {
  return pay === "lipa" ? labels.lipa : labels.cash;
}

function customerBlock(contact: ReturnType<typeof parseContact>, labels: Labels): string {
  const phoneHref = `tel:${contact.phone.replace(/[^\d+]/g, "")}`;
  const contactLine = [
    contact.phone ? `<a href="${esc(phoneHref)}" style="color:${BRAND.navy};text-decoration:underline;font-weight:700;">${esc(contact.phone)}</a>` : "",
    contact.email ? `<a href="mailto:${esc(contact.email)}" style="color:${BRAND.navy};text-decoration:underline;font-weight:700;">${esc(contact.email)}</a>` : "",
  ].filter(Boolean).join(" &nbsp;·&nbsp; ");
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:20px 0 0;background:${BRAND.paper};border:1px solid ${BRAND.line};border-radius:12px;">
  <tr>
    <td style="padding:14px 18px;font-family:Arial,Helvetica,sans-serif;">
      <div style="font-size:10px;line-height:1.3;font-weight:700;letter-spacing:0.09em;text-transform:uppercase;color:${BRAND.muted};">${esc(labels.customer)}</div>
      <div style="padding-top:3px;font-size:18px;line-height:1.35;font-weight:800;color:${BRAND.navy};">${esc(contact.name || "-")}</div>
      ${contactLine ? `<div style="padding-top:4px;font-size:14px;line-height:1.6;color:${BRAND.ink};">${contactLine}</div>` : ""}
      ${contact.email ? `<div style="padding-top:5px;font-size:12px;line-height:1.5;color:${BRAND.muted};">${esc(labels.replyHint)}</div>` : ""}
    </td>
  </tr>
</table>`;
}

function deliveryFacts(parsed: ReturnType<typeof parseOrder>, contact: ReturnType<typeof parseContact>, labels: Labels): Fact[] {
  const arrival = parsed.slot ? darTime(parsed.slot) : labels.asap;
  return [
    [labels.arrival, esc(arrival)],
    [labels.payment, esc(paymentLabel(parsed.pay, labels))],
    [labels.deliverTo, `${esc(contact.landmark || "-")}${parsed.areaName ? `, ${esc(parsed.areaName)}` : ""}`],
  ];
}

function plainItems(parsed: ReturnType<typeof parseOrder>, lang: Lang, labels: Labels): string[] {
  return parsed.lines.map((item) => {
    const addons = item.addons.map((a) => localized(a, lang, "")).filter(Boolean);
    if (!addons.length && item.addonIds.length) addons.push(...item.addonIds);
    const notes = [addons.length ? `+ ${addons.join(", ")}` : "", item.note ? `${labels.note}: ${item.note}` : ""].filter(Boolean).join(" · ");
    return `- ${item.qty} x ${localized(item.name, lang, item.id)} (${tsh(item.total)})${notes ? ` [${notes}]` : ""}`;
  });
}

function plainTotals(parsed: ReturnType<typeof parseOrder>, labels: Labels): string[] {
  const out = [`${labels.subtotal}: ${tsh(parsed.totals.subtotal)}`, `${labels.delivery}: ${tsh(parsed.totals.delivery)}`];
  if (parsed.totals.discount > 0) out.push(`${labels.discount}${parsed.promo ? ` (${parsed.promo})` : ""}: -${tsh(parsed.totals.discount)}`);
  out.push(`${labels.total.toUpperCase()}: ${tsh(parsed.totals.total)}`);
  return out;
}

/** Builds the branded emails for an order: a Swahili kitchen alert and, when the customer opted in, their receipt. */
export function orderMails(order: Fields, contact: Fields | null, id: string, opts: MailOptions = {}): OrderMails {
  const parsed = parseOrder(order, id);
  const c = parseContact(contact);
  const base = safeBase(opts.appUrl || env("APP_URL", "PUBLIC_APP_URL") || DEFAULT_APP_URL);
  const support = safeSupport(opts.supportEmail);
  const orderUrl = pageLink(base, `/oda/${encodeURIComponent(parsed.id)}`);
  const adminUrl = `${base}/admin`;
  const orderName = safeHeader(c.name, 40);
  const customerLabels = c.lang === "en" ? EN : SW;

  const kitchenFacts = [
    [SW.arrival, esc(parsed.slot ? darTime(parsed.slot) : SW.asap)],
    [SW.payment, esc(paymentLabel(parsed.pay, SW))],
    [SW.deliverTo, `${esc(c.landmark || "-")}${parsed.areaName ? `, ${esc(parsed.areaName)}` : ""}`],
  ] as Fact[];
  const kitchenHtml = shell({
    base,
    lang: "sw",
    preheader: `Oda mpya ${parsed.id} · ${tsh(parsed.totals.total)}${orderName ? ` · ${orderName}` : ""}`,
    body: [
      hero(SW.kitchenKicker, SW.kitchenTitle, SW.kitchenIntro),
      orderBadge(SW.orderNo, parsed.id, parsed.createdAt ? `${SW.placed}: ${darTime(parsed.createdAt)}` : ""),
      customerBlock(c, SW),
      factsHtml(kitchenFacts),
      sectionTitle(SW.itemsKitchen),
      itemsHtml(parsed.lines, "sw", SW, "-"),
      totalsHtml(parsed.totals, parsed.promo, SW),
      ctaHtml(adminUrl, SW.openKitchen, { href: orderUrl, label: SW.customerPage }),
    ].join(""),
    footer: SW.footerKitchen,
    support,
  });
  const kitchenText = [
    `Oda mpya: ${parsed.id}`,
    `Mteja: ${c.name || "-"}${c.phone ? `, ${c.phone}` : ""}${c.email ? `, ${c.email}` : ""}`,
    `Mahali: ${c.landmark || "-"} (${parsed.areaName || parsed.areaId || "-"})`,
    `Malipo: ${paymentLabel(parsed.pay, SW)}`,
    `Muda: ${parsed.slot ? darTime(parsed.slot) : "haraka iwezekanavyo"}`,
    "",
    "Sahani:",
    ...(plainItems(parsed, "sw", SW).length ? plainItems(parsed, "sw", SW) : ["- (hakuna)"]),
    "",
    ...plainTotals(parsed, SW),
    "",
    `Fungua jikoni: ${adminUrl}`,
    `Ukurasa wa mteja: ${orderUrl}`,
    "",
    "Jibu au fuatilia mazungumzo kwenye ukurasa wa Jiko (Messages).",
  ].join("\n");
  const kitchen: MailContent = {
    subject: SW.subjectKitchen(parsed.id, tsh(parsed.totals.total), orderName),
    text: kitchenText,
    html: kitchenHtml,
    replyTo: c.email || support,
  };

  let customer: (MailContent & { to: string }) | null = null;
  if (c.email) {
    const first = c.name.split(/\s+/)[0] || c.name;
    const facts = deliveryFacts(parsed, c, customerLabels);
    if (c.phone) facts.push([customerLabels.phone, `<a href="tel:${esc(c.phone.replace(/[^\d+]/g, ""))}" style="color:${BRAND.navy};text-decoration:underline;">${esc(c.phone)}</a>`]);
    const customerHtml = shell({
      base,
      lang: c.lang,
      preheader: `${customerLabels.receiptKicker} · ${parsed.id} · ${tsh(parsed.totals.total)}`,
      body: [
        hero(customerLabels.receiptKicker, customerLabels.receiptHero(first), customerLabels.receiptIntro),
        orderBadge(customerLabels.orderNo, parsed.id, parsed.createdAt ? `${customerLabels.placed}: ${darTime(parsed.createdAt)}` : ""),
        factsHtml(facts),
        sectionTitle(customerLabels.itemsCustomer),
        itemsHtml(parsed.lines, c.lang, customerLabels, customerLabels.asap),
        totalsHtml(parsed.totals, parsed.promo, customerLabels),
        `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:22px 0 0;background:${BRAND.cream};border-left:4px solid ${BRAND.orange};border-radius:0 10px 10px 0;">
          <tr><td style="padding:13px 16px;font-family:Arial,Helvetica,sans-serif;font-size:13px;line-height:1.6;color:${BRAND.ink};">${esc(customerLabels.receiptHelp)}</td></tr>
        </table>`,
        ctaHtml(orderUrl, customerLabels.track),
      ].join(""),
      footer: customerLabels.footerReceipt,
      support,
    });
    const customerText = [
      "BongoFoodie",
      `${customerLabels.receiptKicker}: ${parsed.id}`,
      "",
      customerLabels.receiptHero(first),
      customerLabels.receiptIntro,
      "",
      `${customerLabels.itemsCustomer}:`,
      ...(plainItems(parsed, c.lang, customerLabels).length ? plainItems(parsed, c.lang, customerLabels) : ["-"]),
      "",
      ...plainTotals(parsed, customerLabels),
      "",
      `${customerLabels.arrival}: ${parsed.slot ? darTime(parsed.slot) : customerLabels.asap}`,
      `${customerLabels.payment}: ${paymentLabel(parsed.pay, customerLabels)}`,
      `${customerLabels.deliverTo}: ${c.landmark || "-"}${parsed.areaName ? `, ${parsed.areaName}` : ""}`,
      "",
      customerLabels.receiptHelp,
      `${customerLabels.track}: ${orderUrl}`,
      "",
      `BongoFoodie · Kijitonyama, Dar es Salaam · ${support}`,
      customerLabels.footerReceipt,
    ].join("\n");
    customer = {
      to: c.email,
      subject: customerLabels.subjectReceipt(parsed.id, tsh(parsed.totals.total)),
      text: customerText,
      html: customerHtml,
      replyTo: support,
    };
  }

  return {
    kitchen,
    customer,
    sms: `BongoFoodie: oda mpya ${parsed.id}, ${tsh(parsed.totals.total)}, ${c.name || "mteja"} ${c.phone}`,
  };
}

/** Builds the branded kitchen alert for a customer chat message on an order. */
export function chatMails(order: Fields, contact: Fields | null, id: string, message: string, opts: MailOptions = {}): ChatMails {
  const parsed = parseOrder(order, id);
  const c = parseContact(contact);
  const base = safeBase(opts.appUrl || env("APP_URL", "PUBLIC_APP_URL") || DEFAULT_APP_URL);
  const support = safeSupport(opts.supportEmail);
  const adminUrl = `${base}/admin`;
  const orderUrl = pageLink(base, `/oda/${encodeURIComponent(parsed.id)}`);
  const cleanMsg = text(message, 400);
  const html = shell({
    base,
    lang: "sw",
    preheader: `Ujumbe mpya kutoka kwa mteja · ${parsed.id}`,
    body: [
      hero(SW.chatKicker, SW.chatTitle, SW.chatIntro),
      orderBadge(SW.orderNo, parsed.id, `${SW.total}: ${tsh(parsed.totals.total)}`),
      `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:20px 0 0;background:${BRAND.cream};border-left:4px solid ${BRAND.orange};border-radius:0 12px 12px 0;">
        <tr><td style="padding:16px 18px;font-family:Arial,Helvetica,sans-serif;font-size:16px;line-height:1.6;color:${BRAND.ink};">${multiline(cleanMsg)}</td></tr>
      </table>`,
      customerBlock(c, SW),
      factsHtml([
        [SW.payment, esc(paymentLabel(parsed.pay, SW))],
        [SW.arrival, esc(parsed.slot ? darTime(parsed.slot) : SW.asap)],
        [SW.deliverTo, `${esc(c.landmark || "-")}${parsed.areaName ? `, ${esc(parsed.areaName)}` : ""}`],
      ]),
      ctaHtml(adminUrl, SW.chatCta, { href: orderUrl, label: SW.customerPage }),
    ].join(""),
    footer: SW.footerChat,
    support,
  });
  const bodyText = [
    `Ujumbe mpya kutoka kwa mteja kwenye oda ${parsed.id}:`,
    "",
    cleanMsg,
    "",
    `Mteja: ${c.name || "-"}${c.phone ? `, ${c.phone}` : ""}${c.email ? `, ${c.email}` : ""}`,
    `Oda: ${tsh(parsed.totals.total)}`,
    "",
    `Jibu kwenye ukurasa wa Jiko (Messages): ${adminUrl}`,
  ].join("\n");
  return {
    kitchen: {
      subject: SW.subjectChat(parsed.id),
      text: bodyText,
      html,
      replyTo: c.email || support,
    },
    sms: `BongoFoodie: ujumbe kwenye oda ${parsed.id}: ${cleanMsg}`,
  };
}

function mailer() {
  const host = env("SMTP_HOST"), user = env("SMTP_USER"), pass = env("SMTP_PASS");
  if (!host || !user || !pass) return null;
  const kitchenTo = cleanEmail(env("ADMIN_NOTIFICATION_EMAIL", "KITCHEN_EMAIL"));
  const rawPort = Number(env("SMTP_PORT") || 587);
  const port = Number.isFinite(rawPort) && rawPort > 0 ? rawPort : 587;
  const secureEnv = env("SMTP_SECURE").toLowerCase();
  const secure = secureEnv ? secureEnv === "true" : port === 465;
  const rawFrom = (env("SMTP_FROM", "MAIL_FROM") || user).replace(/[\r\n]+/g, " ").trim();
  const from = /<[^<>]+>/.test(rawFrom) ? rawFrom : `"BongoFoodie" <${rawFrom}>`;
  const replyTo = cleanEmail(env("EMAIL_REPLY_TO", "SUPPORT_EMAIL")) || DEFAULT_SUPPORT_EMAIL;
  return { kitchenTo, from, replyTo, transport: createTransport({ host, port, secure, auth: { user, pass } }) };
}

type SmsConfig =
  | { via: "device"; url: string; user: string; pass: string; sim?: number; phone: string }
  | { via: "beem"; key: string; secret: string; sender: string; phone: string };

function smsConfig(): SmsConfig | null {
  const digits = (process.env.KITCHEN_PHONE ?? "").replace(/\D/g, "");
  const phone = digits.startsWith("0") ? `255${digits.slice(1)}` : digits;
  if (!/^255[67]\d{8}$/.test(phone)) return null;

  const gateway = env("SMS_GATEWAY_URL");
  if (gateway) {
    let url: URL;
    try {
      url = new URL(gateway);
    } catch {
      console.error("sms gateway url invalid");
      return null;
    }
    if (url.protocol !== "https:") {
      console.error("sms gateway url must use https");
      return null;
    }
    const user = env("SMS_GATEWAY_USER"), pass = env("SMS_GATEWAY_PASS");
    if (!user || !pass) {
      console.error("sms gateway credentials missing");
      return null;
    }
    const simRaw = Number(env("SMS_GATEWAY_SIM") || 0);
    const sim = Number.isInteger(simRaw) && simRaw >= 1 && simRaw <= 3 ? simRaw : undefined;
    return { via: "device", url: url.toString(), user, pass, sim, phone };
  }

  const key = process.env.BEEM_API_KEY, secret = process.env.BEEM_SECRET_KEY, sender = process.env.BEEM_SENDER;
  if (!key || !secret || !sender) return null;
  return { via: "beem", key, secret, sender, phone };
}

async function sendSms(cfg: SmsConfig, message: string): Promise<boolean> {
  if (cfg.via === "device") {
    const payload: { textMessage: { text: string }; phoneNumbers: string[]; simNumber?: number } = {
      textMessage: { text: message.slice(0, 160) },
      phoneNumbers: [`+${cfg.phone}`],
    };
    if (cfg.sim) payload.simNumber = cfg.sim;
    const r = await fetch(cfg.url, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        authorization: `Basic ${Buffer.from(`${cfg.user}:${cfg.pass}`).toString("base64")}`,
      },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(6000),
    });
    if (!r.ok) console.error("sms gateway", r.status, (await r.text()).slice(0, 300));
    return r.ok;
  }

  const r = await fetch("https://apisms.beem.africa/v1/send", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      authorization: `Basic ${Buffer.from(`${cfg.key}:${cfg.secret}`).toString("base64")}`,
    },
    body: JSON.stringify({
      source_addr: cfg.sender,
      schedule_time: "",
      encoding: 0,
      message: message.slice(0, 160),
      recipients: [{ recipient_id: "kitchen", dest_addr: cfg.phone }],
    }),
  });
  if (!r.ok) console.error("beem", r.status, (await r.text()).slice(0, 300));
  return r.ok;
}

type VercelRequest = IncomingMessage & { body?: unknown };

async function readBody(req: VercelRequest): Promise<unknown> {
  if (req.body !== undefined) return typeof req.body === "string" ? JSON.parse(req.body || "{}") : req.body;
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of req) {
    const buf = typeof chunk === "string" ? Buffer.from(chunk) : (chunk as Buffer);
    size += buf.length;
    if (size > 8192) throw new Error("too_large");
    chunks.push(buf);
  }
  const raw = Buffer.concat(chunks).toString("utf8");
  return raw ? JSON.parse(raw) : {};
}

const hits = new Map<string, number[]>();
const WINDOW_MS = 10 * 60_000;
const MAX_HITS = 30;

function limited(key: string): boolean {
  const now = Date.now();
  const recent = (hits.get(key) ?? []).filter((t) => now - t < WINDOW_MS);
  if (recent.length >= MAX_HITS) {
    hits.set(key, recent);
    return true;
  }
  recent.push(now);
  hits.set(key, recent);
  if (hits.size > 5000) {
    for (const [k, v] of hits) if (!v.some((t) => now - t < WINDOW_MS)) hits.delete(k);
  }
  return false;
}

type SendState = "sent" | "skipped" | "failed";

async function deliver(
  mail: NonNullable<ReturnType<typeof mailer>>,
  to: string,
  content: MailContent,
): Promise<SendState> {
  if (!to) return "skipped";
  return mail.transport
    .sendMail({
      from: mail.from,
      to,
      subject: content.subject,
      text: content.text,
      html: content.html,
      replyTo: content.replyTo || mail.replyTo,
    })
    .then(() => "sent" as const)
    .catch((e: unknown) => {
      console.error("smtp", e instanceof Error ? e.message : e);
      return "failed" as const;
    });
}

export default async function handler(req: VercelRequest, res: ServerResponse) {
  const json = (status: number, body: unknown) => {
    res.statusCode = status;
    res.setHeader("content-type", "application/json; charset=utf-8");
    res.setHeader("cache-control", "no-store");
    res.end(JSON.stringify(body));
  };
  if (req.method !== "POST") {
    res.setHeader("allow", "POST");
    return json(405, { ok: false, error: "method_not_allowed" });
  }

  const ip = String(req.headers["x-forwarded-for"] ?? "").split(",")[0].trim() || req.socket.remoteAddress || "unknown";
  if (limited(ip)) return json(429, { ok: false, error: "too_many_requests" });

  let raw: unknown;
  try {
    raw = await readBody(req);
  } catch {
    return json(400, { ok: false, error: "bad_json" });
  }
  const b = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const kind = b.kind;
  const orderId = typeof b.orderId === "string" ? b.orderId : "";
  const message = text(b.text, 400);
  if ((kind !== "order" && kind !== "chat") || !/^[A-Za-z0-9_-]{1,60}$/.test(orderId)) {
    return json(400, { ok: false, error: "bad_request" });
  }
  if (kind === "chat" && !message) return json(400, { ok: false, error: "empty_message" });

  try {
    const order = await getDoc(`orders/${orderId}`);
    if (!order) return json(404, { ok: false, error: "order_not_found" });
    const contact = await getDoc(`orderContacts/${orderId}`).catch(() => null);
    const orderAlert = kind === "order" ? orderMails(order, contact, orderId) : null;
    const mails = orderAlert ?? chatMails(order, contact, orderId, message);
    const mail = mailer(), sms = smsConfig();

    let email: SendState = "skipped";
    let customerEmail: SendState = "skipped";
    if (mail) {
      email = await deliver(mail, mail.kitchenTo, mails.kitchen);
      if (orderAlert?.customer) {
        customerEmail = await deliver(mail, orderAlert.customer.to, orderAlert.customer);
      }
    }

    let smsState: SendState = "skipped";
    if (sms) {
      smsState = await sendSms(sms, mails.sms)
        .then((ok) => (ok ? ("sent" as const) : ("failed" as const)))
        .catch((e) => {
          console.error("sms", e instanceof Error ? e.message : e);
          return "failed" as const;
        });
    }

    return json(200, { ok: true, email, customerEmail, sms: smsState });
  } catch (e) {
    console.error("notify", e instanceof Error ? e.message : e);
    return json(500, { ok: false, error: "notify_failed" });
  }
}
