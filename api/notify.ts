import type { IncomingMessage, ServerResponse } from "node:http";
import { createTransport } from "nodemailer";

/**
 * Heads-up to the kitchen when an order arrives or a customer writes in the order chat.
 * Email goes out through Nodemailer (SMTP). SMS goes out through an on-device Android gateway when
 * SMS_GATEWAY_URL is set (using the kitchen SIM's SMS bundle), otherwise through Beem when its keys are set.
 * Configure the environment variables from .env.example in the Vercel project.
 */

const DOCS = "https://firestore.googleapis.com/v1/projects/bongofoodie/databases/default/documents";

type Fields = Record<string, unknown>;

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

const str = (v: unknown, max = 200) => (typeof v === "string" ? v.slice(0, max) : "");
const text = (v: unknown, limit = 160) => (typeof v === "string" ? v.trim().slice(0, limit) : "");
const tsh = (v: unknown) => `TSh ${Math.max(0, Math.round(Number(v) || 0)).toLocaleString("en-US")}`;

function darTime(at: unknown): string {
  const n = Number(at);
  if (!Number.isFinite(n) || n <= 0) return "";
  return new Intl.DateTimeFormat("en-GB", { timeZone: "Africa/Dar_es_Salaam", dateStyle: "medium", timeStyle: "short" }).format(new Date(n));
}

function orderMail(order: Fields, contact: Fields | null, id: string) {
  const lines = Array.isArray(order.lines) ? (order.lines as unknown[]) : [];
  const totals = (order.totals && typeof order.totals === "object" ? order.totals : {}) as Fields;
  const name = str(contact?.name, 100), phone = str(contact?.phone, 30), landmark = str(contact?.landmark, 300);
  const items = lines.map((raw) => {
    const l = (raw && typeof raw === "object" ? raw : {}) as Fields;
    const nm = (l.name && typeof l.name === "object" ? l.name : {}) as Fields;
    const qty = Math.max(1, Math.round(Number(l.qty) || 1));
    const unit = Math.max(0, Math.round(Number(l.unit) || 0));
    const note = str(l.note, 140);
    return `- ${qty} x ${str(nm.sw) || str(nm.en) || str(l.id, 60)} (${tsh(unit * qty)})${note ? ` [${note}]` : ""}`;
  });
  const subject = `Oda mpya ${id} - ${tsh(totals.total)}`;
  const body = [
    `Oda mpya: ${id}`,
    `Mteja: ${name || "-"}${phone ? `, ${phone}` : ""}`,
    `Mahali: ${landmark || "-"} (${str(order.areaId, 40)})`,
    `Malipo: ${order.pay === "lipa" ? "Lipa Namba" : "Taslimu (cash)"}`,
    `Muda: ${order.slot ? darTime(order.slot) : "haraka iwezekanavyo"}`,
    "",
    "Sahani:",
    ...(items.length ? items : ["- (hakuna)"]),
    "",
    `Jumla ndogo: ${tsh(totals.subtotal)}`,
    `Nauli: ${tsh(totals.delivery)}`,
    `Punguzo: ${tsh(totals.discount)}`,
    `JUMLA: ${tsh(totals.total)}`,
    "",
    "Jibu au fuatilia mazungumzo kwenye ukurasa wa Jiko (Messages).",
  ].join("\n");
  const sms = `BongoFoodie: oda mpya ${id}, ${tsh(totals.total)}, ${name || "mteja"} ${phone}`;
  return { subject, body, sms };
}

function chatMail(order: Fields, contact: Fields | null, id: string, message: string) {
  const totals = (order.totals && typeof order.totals === "object" ? order.totals : {}) as Fields;
  const name = str(contact?.name, 100), phone = str(contact?.phone, 30);
  const subject = `Ujumbe mpya kwenye oda ${id}`;
  const body = [
    `Ujumbe mpya kutoka kwa mteja kwenye oda ${id}:`,
    "",
    message,
    "",
    `Mteja: ${name || "-"}${phone ? `, ${phone}` : ""}`,
    `Oda: ${tsh(totals.total)}`,
    "",
    "Jibu kwenye ukurasa wa Jiko (Messages).",
  ].join("\n");
  const sms = `BongoFoodie: ujumbe kwenye oda ${id}: ${message}`;
  return { subject, body, sms };
}

function env(...names: string[]): string {
  for (const name of names) {
    const value = process.env[name]?.trim();
    if (value) return value;
  }
  return "";
}

function mailer() {
  const host = env("SMTP_HOST"), user = env("SMTP_USER"), pass = env("SMTP_PASS");
  const to = env("KITCHEN_EMAIL", "ADMIN_NOTIFICATION_EMAIL");
  if (!host || !user || !pass || !to) return null;
  const rawPort = Number(env("SMTP_PORT") || 587);
  const port = Number.isFinite(rawPort) && rawPort > 0 ? rawPort : 587;
  const secureEnv = env("SMTP_SECURE").toLowerCase();
  const secure = secureEnv ? secureEnv === "true" : port === 465;
  return { to, from: env("MAIL_FROM", "SMTP_FROM") || user, transport: createTransport({ host, port, secure, auth: { user, pass } }) };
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
    const msg = kind === "chat" ? chatMail(order, contact, orderId, message) : orderMail(order, contact, orderId);
    const mail = mailer(), sms = smsConfig();

    let email: "sent" | "skipped" | "failed" = "skipped";
    if (mail) {
      email = await mail.transport
        .sendMail({ from: mail.from, to: mail.to, subject: msg.subject, text: msg.body })
        .then(() => "sent" as const)
        .catch((e) => {
          console.error("smtp", e instanceof Error ? e.message : e);
          return "failed" as const;
        });
    }

    let smsState: "sent" | "skipped" | "failed" = "skipped";
    if (sms) {
      smsState = await sendSms(sms, msg.sms)
        .then((ok) => (ok ? ("sent" as const) : ("failed" as const)))
        .catch((e) => {
          console.error("sms", e instanceof Error ? e.message : e);
          return "failed" as const;
        });
    }

    return json(200, { ok: true, email, sms: smsState });
  } catch (e) {
    console.error("notify", e instanceof Error ? e.message : e);
    return json(500, { ok: false, error: "notify_failed" });
  }
}
