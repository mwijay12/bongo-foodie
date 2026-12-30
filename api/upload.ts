import { createHash } from "node:crypto";
import type { IncomingMessage, ServerResponse } from "node:http";

/** Signed Cloudinary upload for dish photos. Credentials stay on the server. */

type VercelRequest = IncomingMessage & { body?: unknown };

const MAX_BODY = 4 * 1024 * 1024;
const MAX_DATA_URL = 2_800_000;
const MAX_BYTES = 3_000_000;
const WINDOW_MS = 10 * 60_000;
const MAX_UPLOADS = 30;
const ID = /^[A-Za-z0-9_-]{1,60}$/;
const DATA_URL = /^data:image\/(png|jpeg|webp);base64,([A-Za-z0-9+/=\r\n]+)$/;
const FIREBASE_PROJECT_ID = process.env.FIREBASE_PROJECT_ID?.trim() || "bongofoodie";
const FIREBASE_WEB_API_KEY =
  process.env.FIREBASE_WEB_API_KEY?.trim() ||
  process.env.VITE_FIREBASE_API_KEY?.trim() ||
  "AIzaSyCcwncpZgfkebeo7R7gcK8V1plSmy11cB8";
const STAFF_EMAILS = new Set(
  (process.env.UPLOAD_STAFF_EMAILS ?? process.env.FINANCE_ADMIN_EMAILS ?? "davidbyanmwijage@gmail.com,mwijaydavie@gmail.com")
    .split(",")
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean),
);
const SIGNIN_MAX_AGE_SEC = 8 * 3600;

const isObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === "object" && !Array.isArray(v);

function decodeJwtPayload(token: string): Record<string, unknown> | null {
  try {
    const part = token.split(".")[1];
    if (!part) return null;
    const parsed: unknown = JSON.parse(Buffer.from(part, "base64url").toString("utf8"));
    return isObj(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

async function lookupFirebaseUser(token: string): Promise<{ uid: string; email: string } | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 6000);
  try {
    const res = await fetch(
      `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(FIREBASE_WEB_API_KEY)}`,
      {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ idToken: token }),
        signal: controller.signal,
      },
    );
    if (!res.ok) return null;
    const data: unknown = await res.json();
    const users = isObj(data) && Array.isArray(data.users) ? data.users : [];
    const user = users[0];
    if (!isObj(user)) return null;
    if (user.disabled === true || user.emailVerified !== true) return null;
    const email = typeof user.email === "string" ? user.email.trim().toLowerCase() : "";
    const uid = typeof user.localId === "string" ? user.localId : "";
    const providers = Array.isArray(user.providerUserInfo) ? user.providerUserInfo : [];
    const google = providers.some((p) => isObj(p) && p.providerId === "google.com");
    if (!uid || !email || !google || !STAFF_EMAILS.has(email)) return null;
    return { uid, email };
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

async function staffUser(req: VercelRequest): Promise<{ uid: string; email: string } | null> {
  const header = Array.isArray(req.headers.authorization) ? req.headers.authorization[0] : req.headers.authorization;
  const match = /^Bearer\s+(\S+)$/i.exec(header ?? "");
  if (!match) return null;
  const token = match[1];
  if (token.length < 40 || token.length > 4096) return null;
  const claims = decodeJwtPayload(token);
  if (!claims) return null;
  const now = Math.floor(Date.now() / 1000);
  const exp = typeof claims.exp === "number" ? claims.exp : 0;
  const authTime = typeof claims.auth_time === "number" ? claims.auth_time : 0;
  const firebase = isObj(claims.firebase) ? claims.firebase : {};
  const email = typeof claims.email === "string" ? claims.email.trim().toLowerCase() : "";
  if (claims.aud !== FIREBASE_PROJECT_ID) return null;
  if (claims.iss !== `https://securetoken.google.com/${FIREBASE_PROJECT_ID}`) return null;
  if (exp <= now + 5 || authTime <= 0 || now - authTime > SIGNIN_MAX_AGE_SEC) return null;
  if (claims.email_verified !== true || firebase.sign_in_provider !== "google.com") return null;
  if (!STAFF_EMAILS.has(email)) return null;
  const verified = await lookupFirebaseUser(token);
  if (!verified || verified.email !== email) return null;
  return verified;
}

async function readBody(req: VercelRequest): Promise<unknown> {
  if (req.body !== undefined) return typeof req.body === "string" ? JSON.parse(req.body || "{}") : req.body;
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of req) {
    const buf = typeof chunk === "string" ? Buffer.from(chunk) : (chunk as Buffer);
    size += buf.length;
    if (size > MAX_BODY) throw new Error("too_large");
    chunks.push(buf);
  }
  const raw = Buffer.concat(chunks).toString("utf8");
  return raw ? JSON.parse(raw) : {};
}

interface CloudinaryConfig {
  cloudName: string;
  apiKey: string;
  apiSecret: string;
}

function cloudinaryConfig(): CloudinaryConfig | null {
  const url = process.env.CLOUDINARY_URL?.trim();
  if (url) {
    try {
      const parsed = new URL(url);
      const cloudName = parsed.hostname;
      const apiKey = decodeURIComponent(parsed.username);
      const apiSecret = decodeURIComponent(parsed.password);
      if (parsed.protocol === "cloudinary:" && cloudName && apiKey && apiSecret) return { cloudName, apiKey, apiSecret };
    } catch {
      return null;
    }
  }
  const cloudName = process.env.CLOUDINARY_CLOUD_NAME?.trim();
  const apiKey = process.env.CLOUDINARY_API_KEY?.trim();
  const apiSecret = process.env.CLOUDINARY_API_SECRET?.trim();
  return cloudName && apiKey && apiSecret ? { cloudName, apiKey, apiSecret } : null;
}

function validImageBytes(mime: string, bytes: Buffer): boolean {
  if (bytes.length < 100 || bytes.length > MAX_BYTES) return false;
  if (mime === "image/png") return bytes.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]));
  if (mime === "image/jpeg") return bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  if (mime === "image/webp") {
    return bytes.subarray(0, 4).toString("ascii") === "RIFF" && bytes.subarray(8, 12).toString("ascii") === "WEBP";
  }
  return false;
}

const hits = new Map<string, number[]>();
function limited(uid: string): boolean {
  const now = Date.now();
  const recent = (hits.get(uid) ?? []).filter((t) => now - t < WINDOW_MS);
  if (recent.length >= MAX_UPLOADS) {
    hits.set(uid, recent);
    return true;
  }
  recent.push(now);
  hits.set(uid, recent);
  if (hits.size > 5000) {
    for (const [k, v] of hits) if (!v.some((t) => now - t < WINDOW_MS)) hits.delete(k);
  }
  return false;
}

function escapeRegex(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export default async function handler(req: VercelRequest, res: ServerResponse) {
  const json = (status: number, body: unknown) => {
    res.statusCode = status;
    res.setHeader("content-type", "application/json; charset=utf-8");
    res.setHeader("cache-control", "no-store");
    res.setHeader("x-content-type-options", "nosniff");
    res.end(JSON.stringify(body));
  };

  if (req.method !== "POST") {
    res.setHeader("allow", "POST");
    return json(405, { ok: false, error: "method_not_allowed" });
  }

  const staff = await staffUser(req);
  if (!staff) return json(401, { ok: false, error: "unauthorized" });
  if (limited(staff.uid)) return json(429, { ok: false, error: "too_many_requests" });

  let raw: unknown;
  try {
    raw = await readBody(req);
  } catch (e) {
    if (e instanceof Error && e.message === "too_large") return json(413, { ok: false, error: "too_large" });
    return json(400, { ok: false, error: "bad_json" });
  }
  const body = isObj(raw) ? raw : {};
  const id = typeof body.id === "string" ? body.id.trim() : "";
  const dataUrl = typeof body.dataUrl === "string" ? body.dataUrl.trim() : "";
  if (!ID.test(id)) return json(400, { ok: false, error: "bad_id" });
  if (!dataUrl || dataUrl.length > MAX_DATA_URL) return json(400, { ok: false, error: "bad_image" });
  const match = DATA_URL.exec(dataUrl);
  if (!match) return json(400, { ok: false, error: "bad_image" });
  const mime = `image/${match[1] === "jpg" ? "jpeg" : match[1]}`;
  let bytes: Buffer;
  try {
    bytes = Buffer.from(match[2].replace(/\s+/g, ""), "base64");
  } catch {
    return json(400, { ok: false, error: "bad_image" });
  }
  if (!validImageBytes(mime, bytes)) return json(400, { ok: false, error: "bad_image" });

  const cfg = cloudinaryConfig();
  if (!cfg) {
    console.error("upload missing Cloudinary env");
    return json(503, { ok: false, error: "upload_unconfigured" });
  }

  const publicId = `bongofoodie/dishes/${id}`;
  const timestamp = Math.floor(Date.now() / 1000);
  const params: Record<string, string> = {
    invalidate: "true",
    overwrite: "true",
    public_id: publicId,
    timestamp: String(timestamp),
  };
  const toSign = Object.keys(params)
    .sort()
    .map((k) => `${k}=${params[k]}`)
    .join("&");
  const signature = createHash("sha1").update(`${toSign}${cfg.apiSecret}`).digest("hex");

  const form = new FormData();
  form.set("file", new Blob([new Uint8Array(bytes)], { type: mime }), id);
  form.set("api_key", cfg.apiKey);
  form.set("timestamp", String(timestamp));
  form.set("signature", signature);
  form.set("public_id", publicId);
  form.set("overwrite", "true");
  form.set("invalidate", "true");

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 25_000);
  try {
    const upstream = await fetch(`https://api.cloudinary.com/v1_1/${encodeURIComponent(cfg.cloudName)}/image/upload`, {
      method: "POST",
      body: form,
      signal: controller.signal,
    });
    const data: unknown = await upstream.json().catch(() => null);
    if (!upstream.ok) {
      console.error("cloudinary upload failed", upstream.status, isObj(data) ? data.error : "");
      return json(502, { ok: false, error: "upload_failed" });
    }
    const url = isObj(data) && typeof data.secure_url === "string" ? data.secure_url : "";
    const allowed = new RegExp(`^https://res[.]cloudinary[.]com/${escapeRegex(cfg.cloudName)}/image/upload/[A-Za-z0-9_./?=&%-]+$`);
    if (!url || url.length > 500 || !allowed.test(url)) {
      console.error("cloudinary upload returned unexpected url");
      return json(502, { ok: false, error: "upload_failed" });
    }
    return json(200, { ok: true, url });
  } catch {
    console.error("cloudinary upload request failed");
    return json(502, { ok: false, error: "upload_failed" });
  } finally {
    clearTimeout(timer);
  }
}
