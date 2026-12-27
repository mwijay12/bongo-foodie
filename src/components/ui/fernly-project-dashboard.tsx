import { useEffect, useId, useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { AnimatePresence, motion } from "motion/react";
import {
  AlertTriangle,
  ArrowLeft,
  Bell,
  BellOff,
  BellRing,
  Bike,
  CalendarDays,
  Check,
  ChefHat,
  ChevronRight,
  CircleCheck,
  ClipboardList,
  Clock,
  Eye,
  LayoutDashboard,
  LoaderCircle,
  LockKeyhole,
  LogOut,
  MapPin,
  MapPinned,
  MessageSquare,
  PackageCheck,
  Phone,
  ReceiptText,
  Search,
  Send,
  Settings,
  ShieldCheck,
  Timer,
  Users,
  UtensilsCrossed,
  Wallet,
  X,
  type LucideIcon,
} from "lucide-react";
import OrderChat from "../OrderChat";
import { Mark, Wordmark } from "../Logo";
import { FinanceView } from "./FinanceView";
import { area, KITCHEN, rideMinutes, routeOf } from "../../data/areas";
import { anyDish, plateOf, tsh, type Bi } from "../../data/menu";
import { useCopy } from "../../i18n/copy";
import type { Contact } from "../../lib/cloud";
import { useGoogleSignIn } from "../../lib/google";
import { useNow } from "../../lib/motion";
import { progressOf, type Order, type Progress, type Stage } from "../../lib/shop";
import { formatSessionLeft, SESSION_WARN_MS, useSessionGuard, type SessionEndReason } from "../../lib/session";
import { clockAt, darTime, isOpen, phaseOf } from "../../lib/time";
import { AreasTab, MenuTab, SettingsTab } from "../../pages/Admin";
import { useMe, useOrders, useToast } from "../../store";
import { ROLE_LABEL, useAdmin, type Role } from "../../store/admin";
import { say } from "../../store/toast";

/* ------------------------------------------------------------------ */
/*  Types, labels and small calculations                              */
/* ------------------------------------------------------------------ */

type View = "overview" | "orders" | "kitchen" | "dispatch" | "menu" | "finance" | "settings" | "areas";
type Urgency = "late" | "critical" | "soon" | "calm" | "done";
type NotifyState = NotificationPermission | "unsupported";
type Tag = { sw: string; en: string };

const DAY = 86_400_000;
const DAR_OFFSET = 3 * 3_600_000;
const EASE: [number, number, number, number] = [0.22, 1, 0.36, 1];

const ROLE_VIEWS: Record<Role, View[]> = {
  admin: ["overview", "orders", "kitchen", "dispatch", "menu", "finance", "settings", "areas"],
  cook: ["kitchen", "orders"],
  driver: ["dispatch", "orders"],
  waiter: ["kitchen", "dispatch", "orders"],
};
const ROLE_DEFAULT: Record<Role, View> = { admin: "overview", cook: "kitchen", driver: "dispatch", waiter: "kitchen" };
const ROLE_ICON: Record<Role, LucideIcon> = { admin: ShieldCheck, cook: ChefHat, driver: Bike, waiter: UtensilsCrossed };
const PREVIEW_ROLES: Role[] = ["admin", "cook", "driver", "waiter"];
const ROLE_SHORT: Record<Role, Tag> = {
  admin: { sw: "Admin", en: "Admin" },
  cook: { sw: "Mpishi", en: "Cook" },
  driver: { sw: "Dereva", en: "Driver" },
  waiter: { sw: "Mhudumu", en: "Waiter" },
};

const VIEW_META: Record<View, { title: Tag; nav: Tag; mobile: Tag; icon: LucideIcon }> = {
  overview: { title: { sw: "Mkutano", en: "Overview" }, nav: { sw: "Mkutano wa jiko", en: "Overview" }, mobile: { sw: "Mkutano", en: "Home" }, icon: LayoutDashboard },
  orders: { title: { sw: "Oda", en: "Orders" }, nav: { sw: "Oda", en: "Orders" }, mobile: { sw: "Oda", en: "Orders" }, icon: ReceiptText },
  kitchen: { title: { sw: "Jikoni", en: "Kitchen" }, nav: { sw: "Mstari wa jiko", en: "Kitchen line" }, mobile: { sw: "Jiko", en: "Kitchen" }, icon: ChefHat },
  dispatch: { title: { sw: "Njiani", en: "Dispatch" }, nav: { sw: "Njia za mjini", en: "City routes" }, mobile: { sw: "Njiani", en: "Routes" }, icon: Bike },
  menu: { title: { sw: "Menyu", en: "Menu" }, nav: { sw: "Menyu", en: "Menu" }, mobile: { sw: "Menyu", en: "Menu" }, icon: UtensilsCrossed },
  finance: { title: { sw: "Fedha", en: "Finance" }, nav: { sw: "Fedha na uchambuzi", en: "Finance & analytics" }, mobile: { sw: "Fedha", en: "Finance" }, icon: Wallet },
  settings: { title: { sw: "Mipangilio", en: "Settings" }, nav: { sw: "Mipangilio", en: "Settings" }, mobile: { sw: "Mipangilio", en: "Settings" }, icon: Settings },
  areas: { title: { sw: "Mitaa", en: "Areas" }, nav: { sw: "Mitaa", en: "Delivery areas" }, mobile: { sw: "Mitaa", en: "Areas" }, icon: MapPin },
};

const STAGE_COLOR: Record<Stage, string> = {
  saved: "#8da3bd",
  scheduled: "#8ecae6",
  cooking: "#ffc233",
  road: "#5dd9e8",
  due: "#f58220",
  received: "#67dfae",
  cancelled: "#ff6e57",
};
const STAGES: Stage[] = ["saved", "scheduled", "cooking", "road", "due"];
const DONE: Stage[] = ["received", "cancelled"];

const URGENCY_LABEL: Record<Urgency, Tag> = {
  late: { sw: "Imechelewa", en: "Late" },
  critical: { sw: "Sasa hivi", en: "Due now" },
  soon: { sw: "Karibu", en: "Soon" },
  calm: { sw: "Salama", en: "On track" },
  done: { sw: "Imekamilika", en: "Done" },
};
const URGENCY_RANK: Record<Urgency, number> = { late: 0, critical: 1, soon: 2, calm: 3, done: 4 };

const WEEKDAYS: Record<"sw" | "en", string[]> = {
  sw: ["Jpi", "J2", "J3", "J4", "Alh", "Iju", "Jmo"],
  en: ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"],
};

interface DeadlineInfo {
  progress: Progress;
  eta: number;
  urgency: Urgency;
  active: boolean;
}

interface OrderRow {
  order: Order;
  deadline: DeadlineInfo;
  now: number;
}

interface AlertInfo {
  row: OrderRow;
  key: string;
}

interface Focus {
  id: string;
  nonce: number;
}

const pad2 = (n: number) => String(n).padStart(2, "0");
const dayStartOf = (ts: number) => {
  const d = new Date(ts + DAR_OFFSET);
  return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()) - DAR_OFFSET;
};
const shortMoney = (n: number) => (n >= 1_000_000 ? `${(n / 1_000_000).toFixed(1)}m` : n >= 1000 ? `${Math.round(n / 1000)}k` : String(Math.round(n)));

function urgencyOf(order: Order, now: number): DeadlineInfo {
  const progress = progressOf(order, now);
  if (order.cancelledAt || progress.stage === "received") {
    return { progress, eta: progress.eta, urgency: "done", active: false };
  }
  if (!order.sentAt) {
    const wait = Math.max(0, now - order.createdAt);
    return { progress, eta: progress.eta, urgency: wait >= 180_000 ? "late" : wait >= 60_000 ? "critical" : "soon", active: true };
  }
  const left = progress.eta - now;
  return { progress, eta: progress.eta, urgency: left < 0 ? "late" : left <= 300_000 ? "critical" : left <= 900_000 ? "soon" : "calm", active: true };
}

function deadlineText(order: Order, deadline: DeadlineInfo, now: number, sw: boolean) {
  if (order.cancelledAt) return sw ? "Imeghairiwa" : "Cancelled";
  if (deadline.progress.stage === "received") return sw ? "Imefika" : "Delivered";
  if (!order.sentAt) {
    const mins = Math.max(1, Math.floor(Math.max(0, now - order.createdAt) / 60_000));
    return sw ? `Haijatumwa kwa dakika ${mins}` : `Unsent for ${mins} min`;
  }
  const left = deadline.eta - now;
  if (left < 0) {
    const mins = Math.max(1, Math.ceil(-left / 60_000));
    return sw ? `Imechelewa dakika ${mins}` : `${mins} min late`;
  }
  if (left < 60_000) return sw ? "Inafika sasa" : "Due now";
  const mins = Math.ceil(left / 60_000);
  return sw ? `Dakika ${mins}` : `${mins} min`;
}

function sortRows(rows: OrderRow[]) {
  return [...rows].sort((a, b) => {
    const r = URGENCY_RANK[a.deadline.urgency] - URGENCY_RANK[b.deadline.urgency];
    if (r) return r;
    if (a.deadline.active && b.deadline.active) {
      const av = a.order.sentAt ? a.deadline.eta : a.order.createdAt;
      const bv = b.order.sentAt ? b.deadline.eta : b.order.createdAt;
      return av - bv;
    }
    return b.order.createdAt - a.order.createdAt;
  });
}

function alertsFrom(rows: OrderRow[]): AlertInfo[] {
  return sortRows(
    rows.filter(({ order, deadline }) => {
      if (!deadline.active) return false;
      if (order.sentAt) return deadline.urgency === "late" || deadline.urgency === "critical";
      return deadline.urgency === "late" || deadline.urgency === "critical";
    }),
  ).map((row) => ({
    row,
    key: `${row.order.id}:${row.order.sentAt ? "sent" : "unsent"}:${row.deadline.urgency}`,
  }));
}

function upcomingFrom(rows: OrderRow[]): AlertInfo[] {
  return sortRows(rows.filter(({ order, deadline }) => !!order.sentAt && deadline.active && deadline.urgency === "soon")).map((row) => ({
    row,
    key: `${row.order.id}:sent:soon`,
  }));
}

function areaLine(order: Order) {
  const a = area(order.areaId);
  return a ? `${a.name}, ${a.district}` : "";
}

function countItems(order: Order) {
  return order.lines.reduce((n, l) => n + l.qty, 0);
}

/* ------------------------------------------------------------------ */
/*  Bilingual presentational pieces                                   */
/* ------------------------------------------------------------------ */

function StageBadge({ stage }: { stage: Stage }) {
  const { t } = useCopy();
  return (
    <span className="bfa-pill bfa-stage-pill" data-stage={stage}>
      <i style={{ background: STAGE_COLOR[stage] }} aria-hidden="true" />
      {t.order.stage[stage]}
    </span>
  );
}

function DeadlineBadge({ row }: { row: OrderRow }) {
  const { lang } = useCopy();
  const sw = lang === "sw";
  return (
    <span className="bfa-pill bfa-deadline-pill" data-urgency={row.deadline.urgency}>
      {row.deadline.urgency === "late" ? <AlertTriangle size={13} aria-hidden="true" /> : <Timer size={13} aria-hidden="true" />}
      {deadlineText(row.order, row.deadline, row.now, sw)}
    </span>
  );
}

function CardHead({ eyebrow, title, meta }: { eyebrow: string; title: string; meta?: ReactNode }) {
  return (
    <div className="bfa-card-head">
      <div>
        <span className="bfa-eyebrow">{eyebrow}</span>
        <h3 className="dsp">{title}</h3>
      </div>
      {meta !== undefined && <span className="bfa-card-meta">{meta}</span>}
    </div>
  );
}

function EmptyLine({ icon: Icon, title, body }: { icon: LucideIcon; title: string; body: string }) {
  return (
    <div className="bfa-empty-line">
      <span className="bfa-empty-icon" aria-hidden="true"><Icon size={20} /></span>
      <div>
        <b>{title}</b>
        <p>{body}</p>
      </div>
    </div>
  );
}

function ViewHead({ eyebrow, title, body, children }: { eyebrow: string; title: string; body: string; children?: ReactNode }) {
  return (
    <div className="bfa-view-head">
      <div>
        <p className="bfa-eyebrow">{eyebrow}</p>
        <h2 className="dsp">{title}</h2>
        <p className="bfa-view-lead">{body}</p>
      </div>
      {children && <div className="bfa-view-summary">{children}</div>}
    </div>
  );
}

function DeskToast() {
  const toast = useToast((s) => s.toast);
  const hide = useToast((s) => s.hide);
  useEffect(() => {
    if (!toast) return;
    const id = window.setTimeout(hide, 4200);
    return () => window.clearTimeout(id);
  }, [toast, hide]);
  return (
    <div className="bfa-toast-host" role="status" aria-live="polite">
      <AnimatePresence>
        {toast && (
          <motion.div key={toast.id} className="bfa-toast" initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 12 }}>
            {toast.text}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Sign-in gate                                                      */
/* ------------------------------------------------------------------ */

function AccessGate({ checked }: { checked: boolean }) {
  const { lang } = useCopy();
  const sw = lang === "sw";
  const role = useAdmin((s) => s.role);
  const email = useAdmin((s) => s.email);
  const logout = useAdmin((s) => s.logout);
  const patchMe = useMe((s) => s.patch);
  const { busy, err, signIn } = useGoogleSignIn();
  const phase = phaseOf(darTime(Date.now()));
  const denied = checked && !!email && !role;

  return (
    <div className="bfa-gate">
      <section className="bfa-gate-art">
        <a className="bfa-gate-brand" href="/" aria-label="BongoFoodie">
          <Mark className="bfa-gate-mark" />
          <Wordmark phase={phase} className="bfa-gate-word" />
        </a>
        <div className="bfa-gate-copy">
          <p className="bfa-gate-kicker"><i aria-hidden="true" /> BongoFoodie · Dar es Salaam</p>
          <h1 className="dsp">
            {sw ? <>Jiko lina <span>macho.</span></> : <>The kitchen <span>is watching.</span></>}
          </h1>
          <p>
            {sw
              ? "Oda, menyu na njia za mjini viko mezani moja. Ingia kwa akaunti ya jiko kuanza zamu."
              : "Orders, menu and city routes sit on one desk. Sign in with the kitchen account to start your shift."}
          </p>
        </div>
        <div className="bfa-gate-marks" aria-hidden="true">
          <span><b>01</b>{sw ? "Oda live" : "Live orders"}</span>
          <span><b>02</b>{sw ? "Mstari wa jiko" : "Kitchen line"}</span>
          <span><b>03</b>{sw ? "Njia za mjini" : "City routes"}</span>
        </div>
      </section>

      <section className="bfa-gate-side">
        <button type="button" className="bfa-gate-lang" onClick={() => patchMe({ lang: sw ? "en" : "sw" })}>
          {sw ? "English" : "Kiswahili"}
        </button>
        <div className="bfa-gate-panel">
          <p className="bfa-gate-eyebrow">{sw ? "Mfanyakazi wa jiko · Kitchen staff" : "Kitchen staff · Mfanyakazi wa jiko"}</p>
          <h2 className="dsp">{sw ? "Karibu mezani." : "Welcome to the pass."}</h2>
          <p className="bfa-gate-lead">
            {sw
              ? "Ingia kwa Google kufungua daftari la oda, mstari wa kupika na njia za kufikisha chakula."
              : "Use Google to open the order book, the cooking line and the routes that get food across Dar."}
          </p>

          {!checked ? (
            <div className="bfa-gate-state" role="status">
              <LoaderCircle size={20} className="bfa-spin" aria-hidden="true" />
              <span>{sw ? "Tunakagua akaunti yako..." : "Checking your account..."}</span>
            </div>
          ) : denied ? (
            <>
              <div className="bfa-gate-denied" role="alert">
                <AlertTriangle size={22} aria-hidden="true" />
                <div>
                  <b>{sw ? "Akaunti hii haipo kwenye orodha ya jiko." : "This account is not on the kitchen list."}</b>
                  <p><code>{email}</code></p>
                  <p>{sw ? "Tumia akaunti ya Google inayosimamia jiko." : "Use the Google account that manages the kitchen."}</p>
                </div>
              </div>
              <button type="button" className="bfa-google-btn" onClick={signIn} disabled={busy}>
                {busy ? <LoaderCircle size={20} className="bfa-spin" aria-hidden="true" /> : <span className="bfa-google-g" aria-hidden="true">G</span>}
                {busy ? (sw ? "Inafungua Google..." : "Opening Google...") : sw ? "Tumia akaunti nyingine" : "Use another account"}
              </button>
              <button type="button" className="bfa-text-btn" onClick={logout}>
                <LogOut size={16} aria-hidden="true" /> {sw ? "Toka" : "Sign out"}
              </button>
            </>
          ) : (
            <>
              <button type="button" className="bfa-google-btn" onClick={signIn} disabled={busy}>
                {busy ? <LoaderCircle size={20} className="bfa-spin" aria-hidden="true" /> : <span className="bfa-google-g" aria-hidden="true">G</span>}
                {busy ? (sw ? "Inafungua Google..." : "Opening Google...") : sw ? "Endelea na Google" : "Continue with Google"}
              </button>
              <ul className="bfa-gate-points">
                <li><CircleCheck size={18} aria-hidden="true" />{sw ? "Oda mpya zinaonekana mara moja" : "New orders appear as they arrive"}</li>
                <li><CircleCheck size={18} aria-hidden="true" />{sw ? "Menyu, picha na mipangilio ya duka" : "Menu, photos and shop settings"}</li>
                <li><CircleCheck size={18} aria-hidden="true" />{sw ? "Arifa za oda zinazochelewa" : "Alerts for orders running late"}</li>
              </ul>
            </>
          )}

          {err && <p className="bfa-gate-error" role="alert">{err}</p>}
          <p className="bfa-gate-note">
            {sw
              ? "Wateja hawahitaji akaunti. Oda zao zinaingia jikoni moja kwa moja."
              : "Customers do not need an account. Their orders reach the kitchen directly."}
          </p>
          <a className="bfa-gate-back" href="/">
            <ArrowLeft size={16} aria-hidden="true" /> {sw ? "Rudi BongoFoodie" : "Back to BongoFoodie"}
          </a>
        </div>
      </section>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Overview                                                          */
/* ------------------------------------------------------------------ */

interface StatItem {
  label: string;
  value: string;
  sub: string;
  color: string;
  icon: LucideIcon;
}

function Overview({
  rows,
  alerts,
  upcoming,
  contacts,
  now,
  role,
  menuRev,
  onNavigate,
  onOpenOrders,
}: {
  rows: OrderRow[];
  alerts: AlertInfo[];
  upcoming: AlertInfo[];
  contacts: Record<string, Contact>;
  now: number;
  role: Role;
  menuRev: number;
  onNavigate: (view: View) => void;
  onOpenOrders: (id: string) => void;
}) {
  const { t, lang } = useCopy();
  const sw = lang === "sw";
  const dt = darTime(now);
  const open = isOpen(dt);
  const todayStart = dayStartOf(now);
  const tomorrow = todayStart + DAY;

  const todayRows = rows.filter((r) => r.order.createdAt >= todayStart && r.order.createdAt < tomorrow);
  const paidToday = todayRows.filter((r) => !r.order.cancelledAt);
  const revenue = paidToday.reduce((n, r) => n + r.order.totals.total, 0);
  const average = paidToday.length ? revenue / paidToday.length : 0;
  const itemsToday = paidToday.reduce((n, r) => n + countItems(r.order), 0);
  const deliveredToday = rows.filter((r) => {
    const at = r.order.receivedAt;
    return !!at && at >= todayStart && at < tomorrow;
  }).length;

  const activeRows = rows.filter((r) => r.deadline.active);
  const savedCount = activeRows.filter((r) => r.deadline.progress.stage === "saved").length;
  const liveRows = activeRows.filter((r) => r.deadline.progress.stage !== "saved");
  const inKitchen = liveRows.filter((r) => r.deadline.progress.stage === "scheduled" || r.deadline.progress.stage === "cooking").length;
  const onRoad = liveRows.filter((r) => r.deadline.progress.stage === "road" || r.deadline.progress.stage === "due").length;
  const watchTotal = alerts.length + upcoming.length;
  const watchRows: { alert: AlertInfo; kind: "urgent" | "soon" }[] = [
    ...alerts.map((alert) => ({ alert, kind: "urgent" as const })),
    ...upcoming.map((alert) => ({ alert, kind: "soon" as const })),
  ];

  const greeting =
    dt.h < 12 ? (sw ? "Habari za asubuhi" : "Good morning") : dt.h < 17 ? (sw ? "Habari za mchana" : "Good afternoon") : sw ? "Habari za jioni" : "Good evening";

  const lead = alerts.length
    ? sw
      ? `Kuna oda ${activeRows.length} kwenye foleni. ${alerts.length} ${alerts.length === 1 ? "inahitaji" : "zinahitaji"} uangalizi wa haraka${upcoming.length ? `, na ${upcoming.length} ${upcoming.length === 1 ? "inakaribia" : "zinakaribia"} muda.` : "."}`
      : `${activeRows.length} ${activeRows.length === 1 ? "order is" : "orders are"} in the queue. ${alerts.length} ${alerts.length === 1 ? "needs" : "need"} attention now${upcoming.length ? `, and ${upcoming.length} ${upcoming.length === 1 ? "is" : "are"} due within 15 minutes.` : "."}`
    : upcoming.length
      ? sw
        ? `Kuna oda ${liveRows.length} kwenye foleni. ${upcoming.length} ${upcoming.length === 1 ? "inakaribia" : "zinakaribia"} muda wa kufika.`
        : `${liveRows.length} ${liveRows.length === 1 ? "order is" : "orders are"} in play. ${upcoming.length} ${upcoming.length === 1 ? "is" : "are"} due within 15 minutes.`
      : liveRows.length
        ? sw
          ? `Oda ${liveRows.length} zinaendelea, zote ziko kwenye muda.`
          : `${liveRows.length} ${liveRows.length === 1 ? "order is" : "orders are"} in play and everything is on time.`
        : sw
          ? "Hakuna oda inayoendelea sasa. Oda mpya itaonekana hapa mara moja."
          : "Nothing is in play right now. A new order will show up here straight away.";

  const stats: StatItem[] = [
    {
      label: sw ? "Oda leo" : "Orders today",
      value: String(todayRows.length),
      sub: `${deliveredToday} ${sw ? "zimefikishwa" : "delivered"}`,
      color: "#ffc233",
      icon: ReceiptText,
    },
    {
      label: sw ? "Mapato leo" : "Revenue today",
      value: tsh(revenue),
      sub: `${sw ? "Wastani" : "Average"} ${tsh(average)}`,
      color: "#67dfae",
      icon: Wallet,
    },
    {
      label: sw ? "Uangalizi" : "Watchlist",
      value: String(watchTotal),
      sub: watchTotal
        ? `${alerts.length} ${sw ? "dharura" : "urgent"}${upcoming.length ? ` · ${upcoming.length} ${sw ? "karibu" : "due soon"}` : ""}`
        : sw
          ? "Hakuna inayochelewa"
          : "Nothing needs eyes",
      color: alerts.length ? "#ff6e57" : "#5dd9e8",
      icon: Timer,
    },
    {
      label: sw ? "Bidhaa leo" : "Items today",
      value: String(itemsToday),
      sub: sw ? "Zilizouzwa leo" : "Sold today",
      color: "#5dd9e8",
      icon: UtensilsCrossed,
    },
  ];

  const stageCounts = useMemo(() => {
    const counts: Record<Stage, number> = { saved: 0, scheduled: 0, cooking: 0, road: 0, due: 0, received: 0, cancelled: 0 };
    rows.forEach((r) => {
      counts[r.deadline.progress.stage] += 1;
    });
    return counts;
  }, [rows]);
  const pipelineTotal = STAGES.reduce((n, s) => n + stageCounts[s], 0);

  const week = useMemo(() => {
    const start = todayStart - 6 * DAY;
    return Array.from({ length: 7 }, (_, i) => {
      const from = start + i * DAY;
      const to = from + DAY;
      const total = rows.reduce((n, r) => (!r.order.cancelledAt && r.order.createdAt >= from && r.order.createdAt < to ? n + r.order.totals.total : n), 0);
      const dow = new Date(from + DAR_OFFSET).getUTCDay();
      return { from, total, label: WEEKDAYS[lang][dow], today: i === 6 };
    });
  }, [rows, todayStart, lang]);
  const weekTotal = week.reduce((n, d) => n + d.total, 0);
  const weekMax = Math.max(1, ...week.map((d) => d.total));

  const topDishes = useMemo(() => {
    const from = todayStart - 6 * DAY;
    const map = new Map<string, { qty: number; name: Bi; image?: string }>();
    rows.forEach((r) => {
      if (r.order.cancelledAt || r.order.createdAt < from) return;
      r.order.lines.forEach((l) => {
        const d = anyDish(l.id);
        const hit = map.get(l.id) ?? { qty: 0, name: d?.name ?? l.name, image: d ? plateOf(d) : undefined };
        hit.qty += l.qty;
        map.set(l.id, hit);
      });
    });
    return [...map.entries()].sort((a, b) => b[1].qty - a[1].qty).slice(0, 5);
  }, [rows, todayStart, menuRev]);

  const recent = useMemo(() => [...rows].sort((a, b) => b.order.createdAt - a.order.createdAt).slice(0, 5), [rows]);

  const desks: { view: View; icon: LucideIcon; label: string; desc: string; count: number; unit: string }[] = [
    {
      view: "orders",
      icon: ReceiptText,
      label: sw ? "Daftari la oda" : "Order book",
      desc: sw ? "Oda zote, ujumbe na hatua" : "Every order, chat and action",
      count: activeRows.length,
      unit: sw ? "hai" : "live",
    },
    {
      view: "kitchen",
      icon: ChefHat,
      label: sw ? "Mstari wa jiko" : "Kitchen line",
      desc: sw ? "Tiketi na orodha ya kupika" : "Tickets and prep list",
      count: inKitchen,
      unit: sw ? "kupika" : "to cook",
    },
    {
      view: "dispatch",
      icon: Bike,
      label: sw ? "Njia za mjini" : "City routes",
      desc: sw ? "Ramani, simu na kufikisha" : "Routes, calls and drop-offs",
      count: onRoad,
      unit: sw ? "njiani" : "on road",
    },
  ];

  return (
    <div className="bfa-overview">
      <motion.section className="bfa-hero" initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.45, ease: EASE }}>
        <div className="bfa-hero-main">
          <p className="bfa-hero-kicker">
            <span className="bfa-open-dot" data-open={open} aria-hidden="true" />
            {sw ? "Dar es Salaam" : "Dar es Salaam"} · {open ? (sw ? "Jiko liko wazi" : "Kitchen open") : sw ? "Jiko limefungwa" : "Kitchen closed"} · {clockAt(now, lang)}
          </p>
          <h2 className="dsp">
            {greeting},<br />
            <span>{ROLE_LABEL[role][lang]}.</span>
          </h2>
          <p className="bfa-hero-lead">{lead}</p>
          <div className="bfa-hero-actions">
            <button type="button" className="bfa-btn bfa-btn-lg" data-tone="ink" onClick={() => onNavigate("orders")}>
              <ReceiptText size={18} aria-hidden="true" /> {alerts.length ? (sw ? "Angalia oda za dharura" : "Open urgent orders") : upcoming.length ? (sw ? "Angalia zinazokaribia" : "Open due-soon orders") : sw ? "Fungua daftari" : "Open order book"}
              <ChevronRight size={18} aria-hidden="true" />
            </button>
            <button type="button" className="bfa-btn bfa-btn-lg" data-tone="outline-ink" onClick={() => onNavigate("kitchen")}>
              <ChefHat size={18} aria-hidden="true" /> {sw ? "Mstari wa jiko" : "Kitchen line"}
            </button>
          </div>
        </div>
        <motion.aside className="bfa-hero-side" initial={{ opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 0.5, delay: 0.1, ease: EASE }}>
          <span className="bfa-hero-live"><i aria-hidden="true" /> {sw ? "Sasa jikoni" : "Live now"}</span>
          <b className="dsp">{pad2(liveRows.length)}</b>
          <p>{sw ? "oda zinazoendelea" : liveRows.length === 1 ? "order in play" : "orders in play"}</p>
          <div className="bfa-hero-mini">
            <span><b>{pad2(inKitchen)}</b>{sw ? "jikoni" : "kitchen"}</span>
            <span><b>{pad2(onRoad)}</b>{sw ? "njiani" : "on road"}</span>
          </div>
        </motion.aside>
      </motion.section>

      {role === "admin" && (
        <motion.div className="bfa-desks" initial="hide" animate="show" variants={{ hide: {}, show: { transition: { staggerChildren: 0.06 } } }}>
          {desks.map((desk) => {
            const Icon = desk.icon;
            return (
              <motion.button
                key={desk.view}
                type="button"
                className="bfa-desk"
                onClick={() => onNavigate(desk.view)}
                variants={{ hide: { opacity: 0, y: 12 }, show: { opacity: 1, y: 0 } }}
                transition={{ duration: 0.35, ease: EASE }}
              >
                <span className="bfa-desk-icon" aria-hidden="true"><Icon size={21} /></span>
                <span className="bfa-desk-text">
                  <b>{desk.label}</b>
                  <small>{desk.desc}</small>
                </span>
                <span className="bfa-desk-count"><b className="dsp">{pad2(desk.count)}</b><small>{desk.unit}</small></span>
                <ChevronRight size={17} className="bfa-desk-arrow" aria-hidden="true" />
              </motion.button>
            );
          })}
        </motion.div>
      )}

      <div className="bfa-stats">
        {stats.map((s, i) => {
          const Icon = s.icon;
          return (
            <motion.article
              key={s.label}
              className="bfa-stat"
              data-long={s.value.length > 10 ? "true" : "false"}
              style={{ "--stat": s.color } as CSSProperties}
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4, delay: 0.06 * i, ease: EASE }}
            >
              <div className="bfa-stat-head">
                <span>{s.label}</span>
                <span className="bfa-stat-icon" aria-hidden="true"><Icon size={16} /></span>
              </div>
              <b className="bfa-stat-value dsp">{s.value}</b>
              <small className="bfa-stat-sub">{s.sub}</small>
            </motion.article>
          );
        })}
      </div>

      <div className="bfa-grid">
        <motion.section className="bfa-card" initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4, delay: 0.08, ease: EASE }}>
          <CardHead eyebrow={sw ? "Mtiririko wa oda" : "Order pipeline"} title={sw ? "Oda zinaenda wapi?" : "Where orders stand"} meta={`${pipelineTotal} ${sw ? "hai" : "live"}`} />
          <div className="bfa-pipeline-bar" aria-hidden="true">
            {pipelineTotal === 0 ? (
              <span className="bfa-pipeline-idle" />
            ) : (
              STAGES.map((stage) => {
                const count = stageCounts[stage];
                if (!count) return null;
                return (
                  <motion.span
                    key={stage}
                    style={{ background: STAGE_COLOR[stage] }}
                    initial={{ width: 0 }}
                    animate={{ width: `${(count / pipelineTotal) * 100}%` }}
                    transition={{ duration: 0.6, ease: EASE }}
                  />
                );
              })
            )}
          </div>
          <div className="bfa-pipeline-list">
            {[...STAGES, "received" as const].map((stage) => {
              const count = stage === "received" ? deliveredToday : stageCounts[stage];
              const label = stage === "received" ? (sw ? "Zilizofika leo" : "Delivered today") : t.order.stage[stage];
              return (
                <div className="bfa-pipeline-row" key={stage}>
                  <span className="bfa-pipeline-label"><i style={{ background: STAGE_COLOR[stage] }} aria-hidden="true" />{label}</span>
                  <b className="dsp">{pad2(count)}</b>
                </div>
              );
            })}
          </div>
        </motion.section>

        <motion.section className="bfa-card" initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4, delay: 0.14, ease: EASE }}>
          <CardHead
            eyebrow={sw ? "Macho ya jiko" : "Kitchen watch"}
            title={
              watchTotal === 0
                ? sw ? "Mstari ni shwari" : "All quiet"
                : alerts.length && upcoming.length
                  ? sw ? "Dharura na zinazokaribia" : "Urgent & approaching"
                  : alerts.length
                    ? sw ? "Oda za dharura" : "Orders needing eyes"
                    : sw ? "Zinazokaribia muda" : "Approaching deadline"
            }
            meta={watchTotal ? `${watchTotal} ${sw ? "uangalizi" : "on watch"}` : undefined}
          />
          {watchTotal === 0 ? (
            <EmptyLine icon={CircleCheck} title={sw ? "Hakuna inayochelewa" : "Nothing is late"} body={sw ? "Oda zote ziko kwenye muda. Ukiwa na shaka, fungua daftari." : "Every live order is on time. Open the order book any time to check."} />
          ) : (
            <div className="bfa-alert-list">
              {watchRows.slice(0, 4).map(({ alert: a, kind }) => {
                const { order: o, deadline } = a.row;
                const place = area(o.areaId)?.name ?? (sw ? "Mtaa" : "Area");
                return (
                  <button type="button" className="bfa-alert-row" key={a.key} data-urgency={deadline.urgency} onClick={() => onOpenOrders(o.id)}>
                    <span className="bfa-alert-icon" aria-hidden="true">
                      {kind === "urgent" ? <AlertTriangle size={17} /> : <Timer size={17} />}
                    </span>
                    <span className="bfa-alert-text">
                      <b>{o.id} · {place}</b>
                      <small>
                        {deadlineText(o, deadline, a.row.now, sw)} · {kind === "urgent" ? (o.sentAt ? URGENCY_LABEL[deadline.urgency][lang] : sw ? "Haijatumwa" : "Not sent") : sw ? "Inakaribia" : "Due soon"}
                      </small>
                    </span>
                    <ChevronRight size={17} aria-hidden="true" />
                  </button>
                );
              })}
              {watchTotal > 4 && (
                <button type="button" className="bfa-card-link" onClick={() => onNavigate("orders")}>
                  +{watchTotal - 4} {sw ? "zaidi kwenye daftari" : "more in the order book"} <ChevronRight size={15} aria-hidden="true" />
                </button>
              )}
            </div>
          )}
        </motion.section>

        <motion.section className="bfa-card" initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4, delay: 0.16, ease: EASE }}>
          <CardHead eyebrow={sw ? "Siku saba" : "Last seven days"} title={sw ? "Mapato ya wiki" : "Weekly revenue"} meta={tsh(weekTotal)} />
          <div className="bfa-chart" role="img" aria-label={sw ? `Chati ya mapato ya siku saba: ${tsh(weekTotal)}` : `Seven-day revenue chart: ${tsh(weekTotal)}`}>
            {week.map((day) => (
              <div className="bfa-chart-col" key={day.from} data-today={day.today}>
                <span className="bfa-chart-val" title={tsh(day.total)}>{day.total ? shortMoney(day.total) : "—"}</span>
                <div className="bfa-chart-track">
                  <motion.span
                    className="bfa-chart-bar"
                    initial={{ height: 0 }}
                    animate={{ height: `${Math.max(3, (day.total / weekMax) * 100)}%` }}
                    transition={{ duration: 0.65, delay: 0.04, ease: EASE }}
                  />
                </div>
                <span className="bfa-chart-day">{day.label}</span>
              </div>
            ))}
          </div>
          <p className="bfa-fine">{sw ? "Mapato ya oda zisizoghairiwa, kwa siku iliyowekwa. Muda ni wa Dar es Salaam." : "Revenue from orders that were not cancelled, by the day they were placed. Dar time."}</p>
        </motion.section>

        <motion.section className="bfa-card" initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4, delay: 0.2, ease: EASE }}>
          <CardHead eyebrow={sw ? "Sahani zinazopendwa" : "Dishes moving"} title={sw ? "Vilivyouzwa zaidi" : "Top plates"} meta={sw ? "siku 7" : "7 days"} />
          {topDishes.length === 0 ? (
            <EmptyLine icon={UtensilsCrossed} title={sw ? "Bado hakuna mauzo" : "No sales yet"} body={sw ? "Sahani zitakapouzwa, orodha yao itaonekana hapa." : "Once dishes start selling, their ranking will appear here."} />
          ) : (
            <ol className="bfa-topdishes">
              {topDishes.map(([id, d], i) => (
                <li key={id} className="bfa-topdish">
                  <span className="bfa-topdish-rank dsp">{pad2(i + 1)}</span>
                  {d.image ? <img src={d.image} alt="" loading="lazy" /> : <span className="bfa-topdish-blank" aria-hidden="true"><UtensilsCrossed size={17} /></span>}
                  <span className="bfa-topdish-info">
                    <b>{d.name[lang]}</b>
                    <small>{sw ? "vipande" : "plates"} · {sw ? "siku 7" : "7 days"}</small>
                  </span>
                  <b className="bfa-topdish-qty dsp">{d.qty}×</b>
                </li>
              ))}
            </ol>
          )}
        </motion.section>

        <motion.section className="bfa-card bfa-card-wide" initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4, delay: 0.22, ease: EASE }}>
          <CardHead
            eyebrow={sw ? "Karibuni" : "Latest"}
            title={sw ? "Oda za hivi karibuni" : "Recent orders"}
            meta={<button type="button" className="bfa-card-link" onClick={() => onNavigate("orders")}>{sw ? "Zote" : "View all"} <ChevronRight size={15} aria-hidden="true" /></button>}
          />
          {recent.length === 0 ? (
            <EmptyLine icon={ReceiptText} title={sw ? "Daftari bado ni tupu" : "The order book is empty"} body={sw ? "Oda mpya itaonekana hapa mara mteja anapoweka." : "A new order will appear here the moment a customer places one."} />
          ) : (
            <div className="bfa-recent-list">
              {recent.map((row) => {
                const { order: o, deadline } = row;
                const contact = contacts[o.id];
                const name = o.name || contact?.name || (sw ? "Mteja" : "Customer");
                const first = o.lines[0] ? `${o.lines[0].qty} × ${o.lines[0].name[lang]}` : "";
                return (
                  <button type="button" key={o.id} className="bfa-recent-row" data-urgency={deadline.urgency} onClick={() => onOpenOrders(o.id)}>
                    <span className="bfa-recent-stage" style={{ background: STAGE_COLOR[deadline.progress.stage] }} aria-hidden="true" />
                    <span className="bfa-recent-main">
                      <b>{o.id} · {name}</b>
                      <small>{deadline.progress.stage === "saved" ? (sw ? "Bado haijatumwa" : "Not sent yet") : t.order.stage[deadline.progress.stage]} · {first}{o.lines.length > 1 ? ` +${o.lines.length - 1}` : ""}</small>
                    </span>
                    <span className="bfa-recent-side">
                      <b>{tsh(o.totals.total)}</b>
                      <small>{area(o.areaId)?.name ?? ""} · {clockAt(o.createdAt, lang)}</small>
                    </span>
                    <ChevronRight size={16} aria-hidden="true" />
                  </button>
                );
              })}
            </div>
          )}
        </motion.section>
      </div>

      {savedCount > 0 && !alerts.length && (
        <p className="bfa-fine bfa-footnote">
          {sw ? `${savedCount} ${savedCount === 1 ? "oda" : "oda"} bado ${savedCount === 1 ? "haijatumwa" : "hazijatumwa"} jikoni.` : `${savedCount} ${savedCount === 1 ? "order is" : "orders are"} still waiting to be sent to the kitchen.`}
        </p>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Order book                                                        */
/* ------------------------------------------------------------------ */

type OrderFilter = "active" | "all" | "received" | "cancelled";

function OrderActions({ order, deadline, role, currentMarker = "orders" }: { order: Order; deadline: DeadlineInfo; role: Role; currentMarker?: string }) {
  const { lang } = useCopy();
  const sw = lang === "sw";
  const mark = useOrders((s) => s.mark);
  const send = useOrders((s) => s.send);
  const stage = deadline.progress.stage;
  const canSend = role === "admin" || role === "cook" || role === "waiter";
  const canReceive = role === "admin" || role === "driver" || role === "waiter";
  const deliverable = stage === "road" || stage === "due";
  const cancellable = stage === "saved" || stage === "scheduled" || stage === "cooking";

  const deliver = () => {
    if (window.confirm(sw ? `Thibitisha oda ${order.id} imefikishwa?` : `Confirm order ${order.id} has been delivered?`)) {
      mark(order.id, "receivedAt");
    }
  };
  const cancel = () => {
    if (window.confirm(sw ? `Ghairi oda ${order.id}? Hatua hii haiwezi kurudishwa.` : `Cancel order ${order.id}? This cannot be undone.`)) {
      mark(order.id, "cancelledAt");
    }
  };

  return (
    <>
      {stage === "saved" && canSend && (
        <button type="button" className="bfa-btn" onClick={() => send(order.id)}>
          <Send size={16} aria-hidden="true" />{sw ? "Tuma jikoni" : "Send to kitchen"}
        </button>
      )}
      {deliverable && canReceive && (
        <button type="button" className="bfa-btn" onClick={deliver} data-marker={currentMarker}>
          <PackageCheck size={16} aria-hidden="true" />{sw ? "Nimefikisha" : "Delivered"}
        </button>
      )}
      {cancellable && canSend && (
        <button type="button" className="bfa-btn" data-tone="danger" onClick={cancel}>
          <X size={16} aria-hidden="true" />{sw ? "Ghairi" : "Cancel"}
        </button>
      )}
    </>
  );
}

function OrderCard({ row, role, contacts }: { row: OrderRow; role: Role; contacts: Record<string, Contact> }) {
  const { t, lang } = useCopy();
  const sw = lang === "sw";
  const { order: o, deadline } = row;
  const [chat, setChat] = useState(false);
  const contact = contacts[o.id];
  const name = o.name || contact?.name || "";
  const phone = o.phone || contact?.phone || "";
  const landmark = o.landmark || contact?.landmark || "";
  const a = area(o.areaId);
  const tel = phone.replace(/[^\d+]/g, "");
  const mapUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent([landmark, a?.name, a?.district, "Dar es Salaam"].filter(Boolean).join(", "))}`;
  const count = countItems(o);

  return (
    <motion.article
      layout
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.32, ease: EASE }}
      className="bfa-order"
      data-stage={deadline.progress.stage}
      data-urgency={deadline.urgency}
    >
      <header className="bfa-order-head">
        <div>
          <span className="bfa-order-kicker">{sw ? `Oda · ${count} bidhaa` : `Order · ${count} ${count === 1 ? "item" : "items"}`}</span>
          <h3 className="dsp">{o.id}</h3>
        </div>
        <div className="bfa-order-total">
          <b className="dsp">{tsh(o.totals.total)}</b>
          <small>{clockAt(o.createdAt, lang)}</small>
        </div>
      </header>

      <div className="bfa-tagrow">
        <StageBadge stage={deadline.progress.stage} />
        <DeadlineBadge row={row} />
      </div>

      <div className="bfa-order-customer">
        <div className="bfa-order-contact">
          <span className="bfa-order-ico" aria-hidden="true"><Users size={17} /></span>
          <span>
            <b>{name || (sw ? "Mteja" : "Customer")}</b>
            {phone ? <a href={`tel:${tel}`}>{phone}</a> : <small>{sw ? "Hakuna namba" : "No phone"}</small>}
          </span>
        </div>
        <div className="bfa-order-contact">
          <span className="bfa-order-ico" aria-hidden="true"><MapPin size={17} /></span>
          <span>
            <b>{a?.name ?? (sw ? "Mtaa haujulikani" : "Unknown area")}{a ? `, ${a.district}` : ""}</b>
            <small>{landmark || (sw ? "Hakuna maelekezo ya mahali" : "No place note")}</small>
          </span>
        </div>
      </div>

      <ul className="bfa-order-items">
        {o.lines.map((l, i) => (
          <li key={`${l.id}-${i}`}>
            <span>
              <b>{l.qty} × {l.name[lang]}</b>
              {l.addons.length > 0 && <small>+ {l.addons.map((x) => x[lang]).join(", ")}</small>}
              {l.note && <em>“{l.note}”</em>}
            </span>
            <small className="bfa-order-lineprice">{tsh(l.unit * l.qty)}</small>
          </li>
        ))}
      </ul>

      <p className="bfa-order-meta">
        <CalendarDays size={14} aria-hidden="true" />
        {o.slot ? clockAt(o.slot, lang) : sw ? "Mapema iwezekanavyo" : "As soon as possible"}
        <span aria-hidden="true">·</span>
        {o.pay === "cash" ? t.checkout.cash : t.checkout.lipa}
      </p>

      <footer className="bfa-order-foot">
        <div className="bfa-order-links">
          {phone && <a className="bfa-chip-link" href={`tel:${tel}`}><Phone size={15} aria-hidden="true" />{sw ? "Piga" : "Call"}</a>}
          <a className="bfa-chip-link" href={mapUrl} target="_blank" rel="noreferrer"><MapPinned size={15} aria-hidden="true" />{sw ? "Ramani" : "Map"}</a>
          <button type="button" className="bfa-chip-link" data-on={chat} aria-expanded={chat} onClick={() => setChat((v) => !v)}>
            <MessageSquare size={15} aria-hidden="true" />{chat ? (sw ? "Funga ujumbe" : "Hide chat") : sw ? "Ujumbe" : "Message"}
          </button>
        </div>
        <div className="bfa-order-actions">
          <OrderActions order={o} deadline={deadline} role={role} />
        </div>
      </footer>

      {chat && (
        <motion.div className="bfa-order-chat" initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} transition={{ duration: 0.28, ease: EASE }}>
          <OrderChat orderId={o.id} side="kitchen" />
        </motion.div>
      )}
    </motion.article>
  );
}

function OrdersView({ rows, alerts, upcoming, role, contacts, focus }: { rows: OrderRow[]; alerts: AlertInfo[]; upcoming: AlertInfo[]; role: Role; contacts: Record<string, Contact>; focus: Focus | null }) {
  const { t, lang } = useCopy();
  const sw = lang === "sw";
  const [q, setQ] = useState("");
  const [filter, setFilter] = useState<OrderFilter>("active");

  useEffect(() => {
    if (!focus) return;
    setQ(focus.id);
    setFilter("all");
  }, [focus]);

  const filters: { id: OrderFilter; label: string; count: number }[] = [
    { id: "active", label: sw ? "Zinazoendelea" : "Live", count: rows.filter((r) => !DONE.includes(r.deadline.progress.stage)).length },
    { id: "all", label: t.menu.all, count: rows.length },
    { id: "received", label: sw ? "Zilizofika" : "Delivered", count: rows.filter((r) => r.deadline.progress.stage === "received").length },
    { id: "cancelled", label: sw ? "Zilizoghairiwa" : "Cancelled", count: rows.filter((r) => r.deadline.progress.stage === "cancelled").length },
  ];

  const inFilter = (row: OrderRow) => {
    if (filter === "all") return true;
    const stage = row.deadline.progress.stage;
    if (filter === "active") return !DONE.includes(stage);
    return stage === filter;
  };

  const needle = q.trim().toLowerCase();
  const shown = sortRows(
    rows.filter((row) => {
      if (!inFilter(row)) return false;
      if (!needle) return true;
      const { order: o } = row;
      const contact = contacts[o.id];
      const hay = [o.id, o.name, contact?.name, o.phone, contact?.phone, o.landmark, contact?.landmark, area(o.areaId)?.name, area(o.areaId)?.district]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      return hay.includes(needle);
    }),
  );

  const liveCount = rows.filter((r) => !DONE.includes(r.deadline.progress.stage)).length;
  const clear = () => {
    setQ("");
    setFilter("active");
  };
  const lead =
    role === "cook"
      ? sw ? "Tuma oda zilizohifadhiwa, simamia ujumbe na uone kila sahani kabla ya kupika." : "Send saved orders, watch messages and check every plate before it hits the fire."
      : role === "driver"
        ? sw ? "Oda zilizo tayari kufikisha ziko mbele. Piga simu, fungua ramani na thibitisha zilizofika." : "Ready drop-offs come first. Call, open the map and confirm deliveries as they land."
        : role === "waiter"
          ? sw ? "Sukuma oda mstari kwa mstari: tuma, kamilisha au thibitisha oda zilizofikishwa." : "Move the line order by order: send, complete or confirm orders as they are delivered."
          : sw ? "Tafuta, fuata muda, fungua ujumbe na upeleke oda hatua inayofuata." : "Search, watch the clock, open messages and move each order to its next step.";

  return (
    <div className="bfa-view">
      <ViewHead
        eyebrow={sw ? "Oda · moja kwa moja" : "Orders · live"}
        title={sw ? "Kila oda, kwa mpangilio." : "Every order, in order."}
        body={lead}
      >
        <span><b className="dsp">{pad2(liveCount)}</b>{sw ? "hai" : "live"}</span>
        <span data-alert={alerts.length > 0}><b className="dsp">{pad2(alerts.length)}</b>{sw ? "dharura" : "urgent"}</span>
        <span data-soon={upcoming.length > 0}><b className="dsp">{pad2(upcoming.length)}</b>{sw ? "karibu" : "due soon"}</span>
      </ViewHead>

      <div className="bfa-order-tools">
        <div className="bfa-filters" role="group" aria-label={sw ? "Chuja oda" : "Filter orders"}>
          {filters.map((f) => (
            <button key={f.id} type="button" aria-pressed={filter === f.id} onClick={() => setFilter(f.id)}>
              {f.label} <span>{f.count}</span>
            </button>
          ))}
        </div>
        <label className="bfa-search">
          <Search size={17} aria-hidden="true" />
          <input
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder={sw ? "Tafuta oda, jina, simu au mtaa..." : "Search order, name, phone or area..."}
            aria-label={sw ? "Tafuta oda" : "Search orders"}
          />
          {q && (
            <button type="button" className="bfa-search-clear" onClick={() => setQ("")} aria-label={sw ? "Futa utafutaji" : "Clear search"}>
              <X size={15} aria-hidden="true" />
            </button>
          )}
        </label>
      </div>

      {shown.length > 0 ? (
        <div className="bfa-orders-grid">
          {shown.map((row) => (
            <OrderCard key={row.order.id} row={row} role={role} contacts={contacts} />
          ))}
        </div>
      ) : (
        <div className="bfa-empty-card">
          <span className="bfa-empty-icon" aria-hidden="true"><ReceiptText size={24} /></span>
          <b className="dsp">{rows.length ? (sw ? "Hakuna oda inayolingana." : "No order matches that.") : sw ? "Daftari bado ni tupu." : "The order book is empty."}</b>
          <p>
            {rows.length
              ? sw ? "Badilisha kichujio au utafutaji." : "Try another filter or search."
              : sw ? "Oda mpya itaonekana hapa mara mteja anapoweka." : "New orders will appear here as soon as a customer places one."}
          </p>
          {rows.length > 0 && <button type="button" className="bfa-btn" data-tone="ghost" onClick={clear}>{sw ? "Ondoa vichujio" : "Clear filters"}</button>}
        </div>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Kitchen line                                                      */
/* ------------------------------------------------------------------ */

interface PrepItem {
  id: string;
  name: Bi;
  image?: string;
  qty: number;
  orders: Set<string>;
  notes: number;
  extras: number;
}

function KitchenTicket({ row, onOpenOrders }: { row: OrderRow; onOpenOrders: (id: string) => void }) {
  const { lang } = useCopy();
  const sw = lang === "sw";
  const { order: o, deadline } = row;
  const p = deadline.progress;
  const a = area(o.areaId);
  const [chat, setChat] = useState(false);
  const span = Math.max(60_000, p.roadFrom - p.cookFrom);
  const pct = Math.max(0, Math.min(100, ((row.now - p.cookFrom) / span) * 100));

  return (
    <motion.article layout initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.32, ease: EASE }} className="bfa-ticket" data-urgency={deadline.urgency} data-stage={p.stage}>
      <header className="bfa-ticket-head">
        <div>
          <span className="bfa-ticket-kicker">{sw ? "Tiketi ya jiko" : "Kitchen ticket"} · {clockAt(o.sentAt ?? o.createdAt, lang)}</span>
          <h3 className="dsp">{o.id}</h3>
        </div>
        <div className="bfa-tagrow bfa-tagrow-end">
          <StageBadge stage={p.stage} />
          <DeadlineBadge row={row} />
        </div>
      </header>

      <p className="bfa-ticket-where">
        <MapPin size={14} aria-hidden="true" /> {a?.name ?? "—"} · {areaLine(o) ? a?.district : ""} · {countItems(o)} {sw ? "bidhaa" : "items"}
      </p>

      <ul className="bfa-ticket-lines">
        {o.lines.map((l, i) => (
          <li key={`${l.id}-${i}`}>
            <b className="dsp">{l.qty}×</b>
            <span>
              <strong>{l.name[lang]}</strong>
              {l.addons.length > 0 && <small>+ {l.addons.map((x) => x[lang]).join(", ")}</small>}
              {l.note && <em><MessageSquare size={13} aria-hidden="true" /> {l.note}</em>}
            </span>
          </li>
        ))}
      </ul>

      <div className="bfa-ticket-progress">
        <div className="bfa-ticket-track" aria-hidden="true">
          <motion.span initial={{ width: 0 }} animate={{ width: `${pct}%` }} transition={{ duration: 0.6, ease: EASE }} />
        </div>
        <div className="bfa-ticket-times">
          <span>{sw ? "Anza" : "Start"} {clockAt(p.cookFrom, lang)}</span>
          <span>{sw ? "Njiani" : "Road"} {clockAt(p.roadFrom, lang)}</span>
          <span>{sw ? "Kufika" : "ETA"} {clockAt(p.eta, lang)}</span>
        </div>
      </div>

      <footer className="bfa-ticket-foot">
        <button type="button" className="bfa-chip-link" data-on={chat} aria-expanded={chat} onClick={() => setChat((v) => !v)}>
          <MessageSquare size={15} aria-hidden="true" />{chat ? (sw ? "Funga ujumbe" : "Hide chat") : sw ? "Ujumbe" : "Message"}
        </button>
        <button type="button" className="bfa-chip-link" onClick={() => onOpenOrders(o.id)}>
          <ClipboardList size={15} aria-hidden="true" />{sw ? "Oda kamili" : "Full order"}
        </button>
      </footer>
      {chat && (
        <motion.div className="bfa-order-chat" initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} transition={{ duration: 0.28, ease: EASE }}>
          <OrderChat orderId={o.id} side="kitchen" />
        </motion.div>
      )}
    </motion.article>
  );
}

function KitchenBoard({ rows, role, alerts, upcoming, onOpenOrders }: { rows: OrderRow[]; role: Role; alerts: AlertInfo[]; upcoming: AlertInfo[]; onOpenOrders: (id: string) => void }) {
  const { lang } = useCopy();
  const sw = lang === "sw";
  const [checked, setChecked] = useState<Set<string>>(() => new Set());

  const sentLive = rows.filter(
    ({ order, deadline }) => !!order.sentAt && deadline.active && ["scheduled", "cooking", "road", "due"].includes(deadline.progress.stage),
  );
  const toCook = sortRows(sentLive.filter((r) => r.deadline.progress.stage === "scheduled" || r.deadline.progress.stage === "cooking"));
  const away = sortRows(sentLive.filter((r) => r.deadline.progress.stage === "road" || r.deadline.progress.stage === "due"));
  const watchTotal = alerts.length + upcoming.length;

  const prep = useMemo(() => {
    const map = new Map<string, PrepItem>();
    toCook.forEach(({ order }) => {
      order.lines.forEach((l) => {
        const d = anyDish(l.id);
        const hit = map.get(l.id) ?? { id: l.id, name: d?.name ?? l.name, image: d ? plateOf(d) : undefined, qty: 0, orders: new Set<string>(), notes: 0, extras: 0 };
        hit.qty += l.qty;
        hit.orders.add(order.id);
        if (l.note) hit.notes += 1;
        if (l.addons.length) hit.extras += 1;
        map.set(l.id, hit);
      });
    });
    return [...map.values()].sort((a, b) => b.qty - a.qty);
  }, [toCook]);

  const prepSignature = prep.map((p) => `${p.id}:${p.qty}:${p.orders.size}:${p.notes}:${p.extras}`).join("|");
  useEffect(() => {
    setChecked(new Set<string>());
  }, [prepSignature]);

  const toggle = (id: string) =>
    setChecked((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  return (
    <div className="bfa-view">
      <ViewHead
        eyebrow={sw ? "Jikoni · wakati halisi" : "Kitchen · live"}
        title={sw ? "Nini kinaenda kwenye moto?" : "What hits the fire next?"}
        body={sw ? "Tiketi zilizotumwa pekee ndizo zinazoingia hapa. Orodha ya kushoto inajumlisha sahani zote zinazopikwa sasa." : "Only sent tickets land here. The list on the left adds up every plate on the fire right now."}
      >
        <span><b className="dsp">{pad2(toCook.length)}</b>{sw ? "kupika" : "to cook"}</span>
        <span><b className="dsp">{pad2(away.length)}</b>{sw ? "njiani" : "on road"}</span>
        <span data-alert={alerts.length > 0} data-soon={upcoming.length > 0}><b className="dsp">{pad2(watchTotal)}</b>{sw ? "uangalizi" : "watch"}</span>
      </ViewHead>

      <div className="bfa-kitchen-layout">
        <aside className="bfa-kitchen-side">
          <section className="bfa-card bfa-prep-card">
            <CardHead eyebrow={sw ? "Orodha ya kushoto" : "Prep list"} title={sw ? "Pika kwa wingi" : "Cook in batches"} meta={`${prep.length} ${sw ? "sahani" : "dishes"}`} />
            {prep.length === 0 ? (
              <EmptyLine icon={ChefHat} title={sw ? "Moto hauna kitu" : "Nothing on the fire"} body={sw ? "Tiketi mpya za kupika zitaonekana hapa." : "New cooking tickets will appear here."} />
            ) : (
              <>
                <div className="bfa-prep-list">
                  {prep.map((item) => {
                    const done = checked.has(item.id);
                    return (
                      <button type="button" key={item.id} className="bfa-prep-item" data-done={done} aria-pressed={done} onClick={() => toggle(item.id)}>
                        <span className="bfa-prep-check" aria-hidden="true">{done && <Check size={13} />}</span>
                        {item.image ? <img src={item.image} alt="" loading="lazy" /> : <span className="bfa-topdish-blank" aria-hidden="true"><UtensilsCrossed size={16} /></span>}
                        <span className="bfa-prep-text">
                          <b>{item.name[lang]}</b>
                          <small>
                            {item.orders.size} {sw ? "oda" : item.orders.size === 1 ? "order" : "orders"}
                            {item.notes > 0 ? ` · ${item.notes} ${sw ? "maelekezo" : "notes"}` : ""}
                            {item.extras > 0 ? ` · ${item.extras} ${sw ? "nyongeza" : "extras"}` : ""}
                          </small>
                        </span>
                        <b className="bfa-prep-qty dsp">{item.qty}×</b>
                      </button>
                    );
                  })}
                </div>
                <p className="bfa-fine">{sw ? "Alama za kushoto ni za skrini hii tu; oda zinabaki kama zilivyo." : "The ticks are only on this screen; orders are not changed."}</p>
              </>
            )}
          </section>

          <section className="bfa-card bfa-away-card">
            <CardHead eyebrow={sw ? "Njiani" : "On the road"} title={sw ? "Zilizotoka jikoni" : "Out of the kitchen"} meta={`${away.length}`} />
            {away.length === 0 ? (
              <p className="bfa-fine">{sw ? "Hakuna oda iliyoanza safari sasa." : "No order has started its ride yet."}</p>
            ) : (
              <div className="bfa-away-list">
                {away.map((row) => (
                  <div key={row.order.id} className="bfa-away-row" data-urgency={row.deadline.urgency}>
                    <i style={{ background: STAGE_COLOR[row.deadline.progress.stage] }} aria-hidden="true" />
                    <span>
                      <b>{row.order.id}</b>
                      <small>{area(row.order.areaId)?.name ?? "—"} · {clockAt(row.deadline.eta, lang)}</small>
                    </span>
                    <DeadlineBadge row={row} />
                  </div>
                ))}
              </div>
            )}
          </section>
        </aside>

        <div className="bfa-tickets">
          {toCook.length > 0 ? (
            toCook.map((row) => <KitchenTicket key={row.order.id} row={row} onOpenOrders={onOpenOrders} />)
          ) : (
            <div className="bfa-empty-card">
              <span className="bfa-empty-icon" aria-hidden="true"><ChefHat size={24} /></span>
              <b className="dsp">{away.length ? (sw ? "Mstari umekwisha." : "The line is clear.") : sw ? "Mstari ni tulivu." : "The line is calm."}</b>
              <p>
                {away.length
                  ? sw ? "Oda zilizobaki ziko njiani. Tiketi mpya itaonekana hapa mara oda inapoingia." : "What remains is already on the road. A new ticket will appear here when an order comes in."
                  : sw ? "Hakuna oda inayosubiri kupikwa. Oda mpya itaonekana hapa mara moja." : "No order is waiting to cook. A new one will appear here straight away."}
              </p>
              {role === "admin" && <button type="button" className="bfa-btn" data-tone="ghost" onClick={() => onOpenOrders("")}>{sw ? "Fungua daftari la oda" : "Open the order book"}</button>}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Dispatch                                                          */
/* ------------------------------------------------------------------ */

function pointAlongRoute(pts: readonly (readonly [number, number])[], at: number): readonly [number, number] {
  if (!pts.length) return [KITCHEN.x, KITCHEN.z];
  const target = Math.max(0, Math.min(1, at));
  const spans: { from: readonly [number, number]; to: readonly [number, number]; len: number }[] = [];
  let total = 0;
  for (let i = 1; i < pts.length; i += 1) {
    const from = pts[i - 1];
    const to = pts[i];
    const len = Math.hypot(to[0] - from[0], to[1] - from[1]);
    spans.push({ from, to, len });
    total += len;
  }
  if (!total) return pts[0];
  let left = total * target;
  for (const span of spans) {
    if (left <= span.len) {
      const t = span.len ? left / span.len : 0;
      return [span.from[0] + (span.to[0] - span.from[0]) * t, span.from[1] + (span.to[1] - span.from[1]) * t];
    }
    left -= span.len;
  }
  return pts[pts.length - 1];
}

function RouteSketch({ areaId, road, stage }: { areaId: string; road: number; stage: Stage }) {
  const { lang } = useCopy();
  const sw = lang === "sw";
  const a = area(areaId);
  const rawId = useId();
  const uid = rawId.replace(/[^a-zA-Z0-9]/g, "");

  const geometry = useMemo(() => {
    if (!a) return null;
    const route = routeOf(a);
    if (route.length < 4) return null;
    const pts = Array.from({ length: route.length / 2 }, (_, i) => [route[i * 2], route[i * 2 + 1]] as const);
    const xs = [KITCHEN.x, ...pts.map((p) => p[0])];
    const zs = [KITCHEN.z, ...pts.map((p) => p[1])];
    const minX = Math.min(...xs), maxX = Math.max(...xs), minZ = Math.min(...zs), maxZ = Math.max(...zs);
    const midX = (minX + maxX) / 2, midZ = (minZ + maxZ) / 2;
    const span = Math.max(maxX - minX, maxZ - minZ, 0.6);
    const margin = span * 0.5;
    const side = span + margin * 2;
    const path = pts.map((p, i) => `${i === 0 ? "M" : "L"} ${p[0].toFixed(3)} ${p[1].toFixed(3)}`).join(" ");
    const end = pts[pts.length - 1];
    return { pts, path, end, side, viewBox: `${(midX - side / 2).toFixed(3)} ${(midZ - side / 2).toFixed(3)} ${side.toFixed(3)} ${side.toFixed(3)}` };
  }, [a]);

  if (!a || !geometry) {
    return (
      <div className="bfa-route-sketch bfa-route-sketch-empty">
        <MapPinned size={26} aria-hidden="true" />
        <span>{sw ? "Ramani ya mtaa haipatikani." : "Area map is unavailable."}</span>
      </div>
    );
  }

  const grid = geometry.side / 11;
  const dot = geometry.side * 0.018;
  const ring = geometry.side * 0.025;
  const rider = pointAlongRoute(geometry.pts, road);
  return (
    <div className="bfa-route-sketch">
      <svg viewBox={geometry.viewBox} preserveAspectRatio="xMidYMid meet" role="img" aria-label={sw ? `Njia ya barabara kutoka jikoni hadi ${a.name}` : `Road route from the kitchen to ${a.name}`}>
        <defs>
          <pattern id={`grid-${uid}`} width={grid} height={grid} patternUnits="userSpaceOnUse">
            <path d={`M ${grid} 0 L 0 0 0 ${grid}`} fill="none" stroke="rgba(185,224,220,0.12)" strokeWidth="1" vectorEffect="non-scaling-stroke" />
          </pattern>
          <linearGradient id={`route-${uid}`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#ffc233" />
            <stop offset="1" stopColor="#f58220" />
          </linearGradient>
        </defs>
        <rect x="-100" y="-100" width="200" height="200" fill={`url(#grid-${uid})`} pointerEvents="none" />
        {[1, 2, 3].map((n) => (
          <circle key={n} cx={KITCHEN.x} cy={KITCHEN.z} r={geometry.side * 0.11 * n} className="bfa-route-ring" />
        ))}
        <motion.path
          key={`${a.id}-${uid}`}
          d={geometry.path}
          fill="none"
          stroke={`url(#route-${uid})`}
          strokeWidth="4"
          strokeLinecap="round"
          strokeLinejoin="round"
          vectorEffect="non-scaling-stroke"
          initial={{ pathLength: 0, opacity: 0.25 }}
          animate={{ pathLength: 1, opacity: 1 }}
          transition={{ duration: 1.05, ease: EASE }}
        />
        <circle cx={KITCHEN.x} cy={KITCHEN.z} r={ring} className="bfa-route-origin" />
        <circle cx={geometry.end[0]} cy={geometry.end[1]} r={ring * 1.8} className="bfa-route-halo" />
        <circle cx={geometry.end[0]} cy={geometry.end[1]} r={dot + ring * 0.25} className="bfa-route-dest" />
        <g className="bfa-route-rider" data-stage={stage}>
          <motion.circle
            initial={false}
            animate={{ cx: rider[0], cy: rider[1] }}
            transition={{ duration: 0.8, ease: EASE }}
            r={ring * 2.1}
            className="bfa-route-rider-halo"
          />
          <motion.circle
            initial={false}
            animate={{ cx: rider[0], cy: rider[1] }}
            transition={{ duration: 0.8, ease: EASE }}
            r={dot + ring * 0.55}
            className="bfa-route-rider-dot"
          />
        </g>
      </svg>
      <span className="bfa-route-tag bfa-route-tag-kitchen">{sw ? "Jiko" : "Kitchen"}</span>
      <span className="bfa-route-tag bfa-route-tag-home">{a.name}</span>
    </div>
  );
}

function DispatchPanel({ row, role, contacts }: { row: OrderRow; role: Role; contacts: Record<string, Contact> }) {
  const { t, lang } = useCopy();
  const sw = lang === "sw";
  const { order: o, deadline } = row;
  const p = deadline.progress;
  const a = area(o.areaId);
  const contact = contacts[o.id];
  const name = o.name || contact?.name || (sw ? "Mteja" : "Customer");
  const phone = o.phone || contact?.phone || "";
  const landmark = o.landmark || contact?.landmark || "";
  const tel = phone.replace(/[^\d+]/g, "");
  const mapUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent([landmark, a?.name, a?.district, "Dar es Salaam"].filter(Boolean).join(", "))}`;
  const [chat, setChat] = useState(false);
  const mark = useOrders((s) => s.mark);
  const canReceive = role === "admin" || role === "driver" || role === "waiter";
  const deliverable = p.stage === "road" || p.stage === "due";

  const statusNote =
    p.stage === "scheduled"
      ? sw ? `Itaanza kupikwa ${clockAt(p.cookFrom, lang)}.` : `Cooking starts at ${clockAt(p.cookFrom, lang)}.`
      : p.stage === "cooking"
        ? sw ? `Inapikwa; inatarajiwa kuanza njiani ${clockAt(p.roadFrom, lang)}.` : `In the kitchen; expected on the road at ${clockAt(p.roadFrom, lang)}.`
        : p.stage === "road"
          ? sw ? `Iko njiani; inatarajiwa kufika ${clockAt(p.eta, lang)}.` : `On the road; expected to arrive at ${clockAt(p.eta, lang)}.`
          : sw ? `Inatakiwa kuwa imefika ${clockAt(p.eta, lang)}.` : `Should have arrived at ${clockAt(p.eta, lang)}.`;

  const deliver = () => {
    if (window.confirm(sw ? `Thibitisha oda ${o.id} imefikishwa?` : `Confirm order ${o.id} has been delivered?`)) {
      mark(o.id, "receivedAt");
    }
  };

  return (
    <section className="bfa-route-panel" aria-label={sw ? `Oda ya kufikisha ${o.id}` : `Delivery order ${o.id}`}>
      <header className="bfa-route-head">
        <div>
          <span className="bfa-eyebrow">{sw ? "Oda ya kufikisha" : "Delivery run"} · {clockAt(o.createdAt, lang)}</span>
          <h3 className="dsp">{o.id}</h3>
        </div>
        <DeadlineBadge row={row} />
      </header>

      <RouteSketch areaId={o.areaId} road={p.road} stage={p.stage} />
      <div className="bfa-route-progress" data-stage={p.stage}>
        <div className="bfa-route-progress-meta">
          <span>{sw ? "Jiko" : "Kitchen"}</span>
          <b>{Math.round(p.road * 100)}%</b>
          <span>{a?.name ?? (sw ? "Mteja" : "Customer")}</span>
        </div>
        <div className="bfa-route-progress-track" aria-hidden="true">
          <motion.span initial={false} animate={{ width: `${Math.round(p.road * 100)}%` }} transition={{ duration: 0.7, ease: EASE }} />
        </div>
      </div>

      <div className="bfa-route-body">
        <div className="bfa-route-status" data-urgency={deadline.urgency}>
          <Timer size={18} aria-hidden="true" />
          <p><b>{statusNote}</b><span>{deadlineText(o, deadline, row.now, sw)} · {p.stage === "saved" ? (sw ? "Haijatumwa" : "Not sent") : t.order.stage[p.stage]}</span></p>
        </div>

        <div className="bfa-route-address">
          <span className="bfa-route-pin" aria-hidden="true"><MapPin size={19} /></span>
          <div className="bfa-route-address-text">
            <b>{name}</b>
            <span>{landmark || a?.name || (sw ? "Hakuna maelekezo ya mahali" : "No place note")}</span>
            <small>{a ? `${a.name}, ${a.district}` : ""}{phone ? ` · ${phone}` : ""}</small>
          </div>
        </div>

        <div className="bfa-contact-links">
          {phone ? (
            <a className="bfa-contact-btn" href={`tel:${tel}`}><Phone size={16} aria-hidden="true" /><span>{sw ? "Piga simu" : "Call"}</span></a>
          ) : (
            <span className="bfa-contact-btn" data-disabled="true"><Phone size={16} aria-hidden="true" /><span>{sw ? "Hakuna namba" : "No phone"}</span></span>
          )}
          <a className="bfa-contact-btn" href={mapUrl} target="_blank" rel="noreferrer"><MapPinned size={16} aria-hidden="true" /><span>{sw ? "Fungua ramani" : "Open map"}</span></a>
          <button type="button" className="bfa-contact-btn" data-on={chat} aria-expanded={chat} onClick={() => setChat((v) => !v)}>
            <MessageSquare size={16} aria-hidden="true" /><span>{chat ? (sw ? "Funga ujumbe" : "Hide chat") : sw ? "Ujumbe" : "Message"}</span>
          </button>
        </div>

        <div className="bfa-route-facts">
          <div className="bfa-fact"><span>{sw ? "Umbali" : "Distance"}</span><b>{a?.km ?? "—"} km</b></div>
          <div className="bfa-fact"><span>{sw ? "Njiani" : "Ride"}</span><b>{a ? rideMinutes(a.km) : "—"} {sw ? "dk" : "min"}</b></div>
          <div className="bfa-fact"><span>{sw ? "Kufika" : "ETA"}</span><b>{clockAt(p.eta, lang)}</b></div>
          <div className="bfa-fact"><span>{sw ? "Malipo" : "Payment"}</span><b>{o.pay === "cash" ? t.checkout.cash : t.checkout.lipa}</b></div>
        </div>

        <ul className="bfa-route-items">
          {o.lines.map((l, i) => (
            <li key={`${l.id}-${i}`}>
              <span>
                <b>{l.qty} × {l.name[lang]}</b>
                {l.addons.length > 0 && <small>+ {l.addons.map((x) => x[lang]).join(", ")}</small>}
                {l.note && <em>“{l.note}”</em>}
              </span>
              <small>{tsh(l.unit * l.qty)}</small>
            </li>
          ))}
        </ul>

        <div className="bfa-route-total">
          <span>{sw ? "Jumla ya oda" : "Order total"} · {sw ? "nauli" : "delivery"} {tsh(o.totals.delivery)}</span>
          <b className="dsp">{tsh(o.totals.total)}</b>
        </div>

        {deliverable && canReceive ? (
          <button type="button" className="bfa-btn bfa-btn-xl" onClick={deliver}>
            <PackageCheck size={20} aria-hidden="true" /> {sw ? "Nimefikisha" : "Delivered"}
          </button>
        ) : (
          <p className="bfa-route-hold">
            <Clock size={16} aria-hidden="true" />
            {p.stage === "scheduled" || p.stage === "cooking"
              ? sw ? "Kitufe cha kufikisha kitafunguka oda ikiingia njiani." : "The delivered button unlocks when this order hits the road."
              : sw ? "Oda hii imekamilika." : "This order is already closed."}
          </p>
        )}

        {chat && (
          <motion.div className="bfa-order-chat" initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} transition={{ duration: 0.28, ease: EASE }}>
            <OrderChat orderId={o.id} side="kitchen" />
          </motion.div>
        )}
      </div>
    </section>
  );
}

function DispatchBoard({ rows, role, contacts, alerts, upcoming }: { rows: OrderRow[]; role: Role; contacts: Record<string, Contact>; alerts: AlertInfo[]; upcoming: AlertInfo[] }) {
  const { lang } = useCopy();
  const sw = lang === "sw";
  const [selectedId, setSelectedId] = useState("");
  const [scope, setScope] = useState<"all" | "road">("all");

  const deliveries = sortRows(
    rows.filter(
      ({ order, deadline }) => !!order.sentAt && deadline.active && ["scheduled", "cooking", "road", "due"].includes(deadline.progress.stage),
    ),
  );
  const roadRows = deliveries.filter((r) => r.deadline.progress.stage === "road" || r.deadline.progress.stage === "due");
  const onRoad = roadRows.length;
  const shown = scope === "road" ? roadRows : deliveries;
  const selected = shown.find((r) => r.order.id === selectedId) ?? shown[0];
  const watchTotal = alerts.length + upcoming.length;

  return (
    <div className="bfa-view">
      <ViewHead
        eyebrow={sw ? "Njiani · Dar es Salaam" : "Dispatch · Dar es Salaam"}
        title={sw ? "Nani anaenda wapi?" : "Who is going where?"}
        body={
          role === "driver"
            ? sw ? "Oda za kufikisha ziko mbele. Fuata njia, piga simu kwa mteja na thibitisha kila kufikishwa." : "Delivery orders come first. Follow the route, call the customer and confirm each drop-off."
            : sw ? "Chagua oda upande wa kushoto, uone njia ya barabara, piga simu kwa mteja na ufungue ramani." : "Pick an order on the left to see its road route, call the customer and open the map."
        }
      >
        <span><b className="dsp">{pad2(deliveries.length)}</b>{sw ? "kufikisha" : "deliveries"}</span>
        <span><b className="dsp">{pad2(onRoad)}</b>{sw ? "njiani" : "on road"}</span>
        <span data-alert={alerts.length > 0} data-soon={upcoming.length > 0}><b className="dsp">{pad2(watchTotal)}</b>{sw ? "uangalizi" : "watch"}</span>
      </ViewHead>

      {deliveries.length > 0 && (
        <div className="bfa-run-tools">
          <div className="bfa-filters" role="group" aria-label={sw ? "Chuja safari" : "Filter runs"}>
            <button type="button" aria-pressed={scope === "all"} onClick={() => setScope("all")}>
              {sw ? "Zote" : "All"} <span>{deliveries.length}</span>
            </button>
            <button type="button" aria-pressed={scope === "road"} onClick={() => setScope("road")}>
              {sw ? "Njiani sasa" : "On the road"} <span>{onRoad}</span>
            </button>
          </div>
          <p className="bfa-run-hint">
            <Timer size={14} aria-hidden="true" />
            {alerts.length
              ? sw ? `${alerts.length} zinahitaji kuangaliwa mara moja.` : `${alerts.length} ${alerts.length === 1 ? "needs" : "need"} attention right now.`
              : upcoming.length
                ? sw ? `${upcoming.length} zinakaribia muda wa kufika.` : `${upcoming.length} ${upcoming.length === 1 ? "is" : "are"} due within 15 minutes.`
                : sw ? "Zote ziko kwenye muda." : "Everything is on track."}
          </p>
        </div>
      )}

      {!selected ? (
        <div className="bfa-empty-card">
          <span className="bfa-empty-icon" aria-hidden="true"><Bike size={26} /></span>
          <b className="dsp">{deliveries.length ? (sw ? "Hakuna oda njiani sasa." : "No runs on the road right now.") : sw ? "Hakuna mtu wa kufikishia sasa." : "No drop-offs right now."}</b>
          <p>
            {deliveries.length
              ? sw ? "Oda zilizopangwa zinasubiri jikoni. Zote ziko kwenye orodha ya kufikisha." : "Scheduled orders are still in the kitchen. They are waiting in the full delivery list."
              : sw ? "Oda itakapotumwa na kuanza safari, itaonekana hapa pamoja na njia yake." : "When an order is sent and starts moving, it will appear here with its route."}
          </p>
          {deliveries.length > 0 && (
            <button type="button" className="bfa-btn" data-tone="ghost" onClick={() => setScope("all")}>
              {sw ? "Ona kufikisha zote" : "Show all deliveries"}
            </button>
          )}
        </div>
      ) : (
        <div className="bfa-dispatch-layout">
          <div className="bfa-run-list" role="group" aria-label={sw ? "Oda za kufikisha" : "Deliveries"}>
            {shown.map((row) => {
              const { order: o, deadline } = row;
              const a = area(o.areaId);
              const count = countItems(o);
              const active = selected.order.id === o.id;
              return (
                <button key={o.id} type="button" className="bfa-run" aria-pressed={active} data-urgency={deadline.urgency} onClick={() => setSelectedId(o.id)}>
                  <span className="bfa-run-top">
                    <b className="bfa-run-id dsp">{o.id}</b>
                    <DeadlineBadge row={row} />
                  </span>
                  <span className="bfa-run-area"><MapPin size={14} aria-hidden="true" />{a?.name ?? "—"}{a ? `, ${a.district}` : ""} · {a?.km ?? "—"} km</span>
                  <span className="bfa-run-meta">
                    <span><i style={{ background: STAGE_COLOR[deadline.progress.stage] }} aria-hidden="true" />{deadline.progress.stage === "road" ? (sw ? "Njiani" : "On the road") : deadline.progress.stage === "due" ? (sw ? "Inafika" : "Due") : deadline.progress.stage === "cooking" ? (sw ? "Inapikwa" : "Cooking") : (sw ? "Imepangwa" : "Scheduled")}</span>
                    <span>{count} {sw ? "bidhaa" : "items"}</span>
                    <b>{tsh(o.totals.total)}</b>
                  </span>
                </button>
              );
            })}
          </div>
          <DispatchPanel key={selected.order.id} row={selected} role={role} contacts={contacts} />
        </div>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Menu, settings and areas                                          */
/* ------------------------------------------------------------------ */

const MANAGE_COPY: Record<"menu" | "settings" | "areas", { eyebrow: Tag; title: Tag; body: Tag }> = {
  menu: {
    eyebrow: { sw: "Menyu · wateja wanaona", en: "Menu · customers see this" },
    title: { sw: "Sahani za BongoFoodie.", en: "The BongoFoodie plates." },
    body: { sw: "Badilisha bei, maelezo au picha. Kila mabadiliko yanaonekana kwa wateja mara moja.", en: "Change prices, descriptions or photos. Every change reaches customers straight away." },
  },
  settings: {
    eyebrow: { sw: "Mipangilio · duka", en: "Settings · shop" },
    title: { sw: "Jiko lako, linavyofanya kazi.", en: "Your kitchen, your rules." },
    body: { sw: "Nauli, saa za kufungua, msimbo wa punguzo na namba za malipo.", en: "Delivery fee, opening hours, promo code and payment numbers." },
  },
  areas: {
    eyebrow: { sw: "Mitaa · kufikisha", en: "Areas · delivery" },
    title: { sw: "Tunafikia wapi?", en: "Where do we deliver?" },
    body: { sw: "Zima mtaa ambao hupatiki sasa. Mitaa iliyozimwa haitaonekana kwenye malipo.", en: "Turn off any area you cannot reach right now. Hidden areas are left out of checkout." },
  },
};

function ManagementView({ view }: { view: "menu" | "settings" | "areas" }) {
  const { lang } = useCopy();
  const sw = lang === "sw";
  const copy = MANAGE_COPY[view];
  return (
    <div className="bfa-view">
      <ViewHead eyebrow={copy.eyebrow[lang]} title={copy.title[lang]} body={copy.body[lang]}>
        <span className="bfa-view-note">{sw ? "Hubadilika mara moja" : "Changes go live at once"}</span>
      </ViewHead>
      <div className="bfa-paper">
        {view === "menu" && <MenuTab />}
        {view === "settings" && <SettingsTab />}
        {view === "areas" && <AreasTab />}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  The desk                                                          */
/* ------------------------------------------------------------------ */

function Desk({ role }: { role: Role }) {
  const { lang } = useCopy();
  const sw = lang === "sw";
  const email = useAdmin((s) => s.email);
  const logout = useAdmin((s) => s.logout);
  const menuRev = useAdmin((s) => s.menuRev);
  const patchMe = useMe((s) => s.patch);
  const orders = useOrders((s) => s.orders);
  const contacts = useOrders((s) => s.contacts);
  const now = useNow(15_000);

  const session = useSessionGuard(role !== null, (reason: SessionEndReason) => {
    if (reason === "idle") say("Kipindi kimeisha kwa sababu ya kutokuwa hai. Ingia tena.", "Session ended after inactivity. Sign in again.");
    else if (reason === "absolute") say("Kipindi cha saa 8 kimeisha. Ingia tena.", "The 8-hour session ended. Sign in again.");
    else say("Umetolewa kwenye kipindi hiki.", "You have been signed out of this session.");
    logout();
  });
  const [warnDismissed, setWarnDismissed] = useState(false);

  useEffect(() => {
    if (!session.warning || !session.active) setWarnDismissed(false);
  }, [session.warning, session.active]);

  const [previewRole, setPreviewRole] = useState<Role | null>(null);
  const activeRole = role === "admin" && previewRole ? previewRole : role;
  const previewing = activeRole !== role;
  const views = ROLE_VIEWS[activeRole];

  const [view, setView] = useState<View>(() => {
    const hash = window.location.hash.replace(/^#\/?/, "");
    return (views as string[]).includes(hash) ? (hash as View) : ROLE_DEFAULT[activeRole];
  });
  const [focus, setFocus] = useState<Focus | null>(null);

  const rows = useMemo<OrderRow[]>(() => orders.map((order) => ({ order, deadline: urgencyOf(order, now), now })), [orders, now]);
  const alerts = useMemo(() => alertsFrom(rows), [rows]);
  const upcoming = useMemo(() => upcomingFrom(rows), [rows]);
  const attention = useMemo(() => [...alerts, ...upcoming], [alerts, upcoming]);
  const attentionCount = attention.length;
  const activeCount = rows.filter((r) => r.deadline.active).length;

  const meta = VIEW_META[view];
  const RoleIcon = ROLE_ICON[activeRole];
  const accountName = email?.split("@")[0] || ROLE_LABEL[role][lang];
  const initial = (email?.[0] ?? "B").toUpperCase();

  useEffect(() => {
    if (!views.includes(view)) setView(ROLE_DEFAULT[activeRole]);
  }, [views, view, activeRole]);

  useEffect(() => {
    const hash = `#${view}`;
    if (window.location.hash !== hash) window.history.replaceState(null, "", `${window.location.pathname}${window.location.search}${hash}`);
  }, [view]);

  useEffect(() => {
    const prefix = attentionCount ? `(${attentionCount}) ` : "";
    document.title = `${prefix}${meta.title[lang]} · ${ROLE_LABEL[activeRole][lang]} | BongoFoodie Jiko`;
    return () => {
      document.title = "BongoFoodie Jiko | Kitchen desk";
    };
  }, [attentionCount, lang, meta, activeRole]);

  const supported = typeof window !== "undefined" && "Notification" in window;
  const [permission, setPermission] = useState<NotifyState>(() => (supported ? Notification.permission : "unsupported"));
  const [muted, setMuted] = useState(false);
  const notified = useRef<Set<string>>(new Set());
  const primed = useRef(false);

  useEffect(() => {
    if (!supported || permission !== "granted" || muted) return;
    const currentKeys = new Set(attention.map((a) => a.key));
    if (!primed.current) {
      notified.current = currentKeys;
      primed.current = true;
      return;
    }
    for (const alert of attention) {
      if (notified.current.has(alert.key)) continue;
      notified.current.add(alert.key);
      const { order: o, deadline } = alert.row;
      const soon = deadline.urgency === "soon";
      const title = sw
        ? `Oda ${o.id}: ${soon ? "inakaribia muda" : URGENCY_LABEL[deadline.urgency].sw}`
        : `Order ${o.id}: ${soon ? "due soon" : URGENCY_LABEL[deadline.urgency].en}`;
      const place = [o.name, area(o.areaId)?.name].filter(Boolean).join(" · ");
      const body = `${place ? `${place} · ` : ""}${deadlineText(o, deadline, alert.row.now, sw)}`;
      try {
        new Notification(title, { body, tag: alert.key, icon: "/icons/icon-192.png" });
      } catch {
        /* the in-page alert strip still works */
      }
    }
  }, [attention, permission, muted, supported, sw]);

  const askNotify = async () => {
    if (!supported) return;
    if (permission === "granted") {
      setMuted((m) => !m);
      return;
    }
    if (permission === "denied") return;
    try {
      setPermission(await Notification.requestPermission());
    } catch {
      /* keep the in-page alerts */
    }
  };

  const bellOn = permission === "granted" && !muted;
  const bellTitle =
    permission === "unsupported"
      ? sw ? "Browser hii haiunga mkono arifa" : "This browser does not support notifications"
      : permission === "denied"
        ? sw ? "Arifa zimezuiwa kwenye browser" : "Notifications are blocked in the browser"
        : permission === "granted"
          ? bellOn ? (sw ? "Zima arifa za kivinjari" : "Mute browser alerts") : sw ? "Washa arifa za kivinjari" : "Unmute browser alerts"
          : sw ? "Washa arifa za oda za dharura na zinazokaribia" : "Enable alerts for urgent and due-soon orders";

  const navigate = (next: View) => {
    if (views.includes(next)) setView(next);
  };
  const openOrders = (id?: string) => {
    if (id) setFocus({ id, nonce: Date.now() });
    if (views.includes("orders")) setView("orders");
  };
  const switchRole = (next: Role) => {
    if (role !== "admin") return;
    setFocus(null);
    setPreviewRole(next === role ? null : next);
    setView(ROLE_DEFAULT[next]);
  };
  const roleSwitch = (where: "side" | "mobile") => (
    <div className={`bfa-preview bfa-preview-${where}`} role="group" aria-label={sw ? "Angalia kama mfanyakazi" : "View as staff"}>
      <span className="bfa-preview-label" aria-hidden="true"><Eye size={13} aria-hidden="true" /><span>{sw ? "Unaona kama" : "View as"}</span></span>
      <div className="bfa-preview-opts">
        {PREVIEW_ROLES.map((r) => {
          const Icon = ROLE_ICON[r];
          return (
            <button key={r} type="button" data-role={r} aria-pressed={activeRole === r} onClick={() => switchRole(r)} title={ROLE_LABEL[r][lang]}>
              <Icon size={15} aria-hidden="true" />
              <span>{ROLE_SHORT[r][lang]}</span>
            </button>
          );
        })}
      </div>
    </div>
  );

  return (
    <>
      <div className="bfa-shell" data-role={activeRole} data-preview={role === "admin"}>
        <a className="bfa-skip" href="#bfa-main">{sw ? "Ruka hadi maudhui" : "Skip to content"}</a>

        <aside className="bfa-side" aria-label={sw ? "Menyu ya jiko" : "Kitchen navigation"}>
          <div className="bfa-brand">
            <Mark className="bfa-mark" />
            <span className="bfa-brand-text">
              <b className="dsp">BongoFoodie</b>
              <small>{sw ? "Meza ya jiko" : "Kitchen desk"}</small>
            </span>
          </div>

          <div className="bfa-role">
            <span className="bfa-role-icon" aria-hidden="true"><RoleIcon size={20} /></span>
            <span className="bfa-role-text">
              <small>{previewing ? (sw ? "Unaona kama" : "Viewing as") : (sw ? "Zamu yako" : "Your shift")}</small>
              <b>{ROLE_LABEL[activeRole][lang]}</b>
            </span>
            <i className="bfa-role-dot" aria-hidden="true" />
          </div>

          {role === "admin" && roleSwitch("side")}

          <nav className="bfa-nav" aria-label={sw ? "Sehemu za jiko" : "Kitchen sections"}>
            {views.map((v) => {
              const vm = VIEW_META[v];
              const Icon = vm.icon;
              return (
                <button key={v} type="button" aria-current={view === v ? "page" : undefined} onClick={() => navigate(v)}>
                  <Icon size={19} aria-hidden="true" />
                  <span>{vm.nav[lang]}</span>
                  {v === "orders" && activeCount > 0 && <em>{activeCount}</em>}
                  {v === "kitchen" && attentionCount > 0 && <em data-urgent={alerts.length > 0}>{attentionCount}</em>}
                </button>
              );
            })}
          </nav>

          <div className="bfa-side-foot">
            <div
              className="bfa-session-chip"
              data-warn={session.warning}
              data-testid="session-chip"
              title={session.reason === "absolute" ? (sw ? "Kikomo cha saa 8 cha kipindi" : "8-hour session limit") : (sw ? "Kipindi kinaisha baada ya dakika 20 bila kugusa" : "Session ends after 20 minutes idle")}
            >
              <LockKeyhole size={13} aria-hidden="true" />
              <span>{sw ? "Kipindi" : "Session"} <b>{session.active ? formatSessionLeft(session.remaining) : "—"}</b></span>
            </div>
            <div className="bfa-account">
              <span className="bfa-avatar dsp" aria-hidden="true">{initial}</span>
              <span className="bfa-account-text">
                <b>{accountName}</b>
                <small>{email ?? ROLE_LABEL[role][lang]}</small>
              </span>
            </div>
            <div className="bfa-side-actions">
              <button type="button" className="bfa-side-btn" onClick={session.lockNow} title={sw ? "Funga kipindi sasa" : "Lock this session now"}>
                <LockKeyhole size={16} aria-hidden="true" /> {sw ? "Funga" : "Lock"}
              </button>
              <button type="button" className="bfa-side-btn" onClick={logout}>
                <LogOut size={16} aria-hidden="true" /> {sw ? "Toka" : "Sign out"}
              </button>
            </div>
          </div>
        </aside>

        <div className="bfa-frame">
          <div className="bfa-top-wrap">
            <header className="bfa-top">
              <div className="bfa-top-inner">
                <div className="bfa-title">
                  <p className="bfa-kicker">{sw ? "BongoFoodie · Dar es Salaam" : "BongoFoodie · Dar es Salaam"}</p>
                  <h1 className="dsp">{meta.title[lang]}</h1>
                </div>
                <div className="bfa-top-actions">
                  <span className="bfa-clock">
                    <Clock size={17} aria-hidden="true" />
                    <span>
                      <small>DAR</small>
                      <b>{clockAt(now, lang)}</b>
                    </span>
                  </span>
                  <button
                    type="button"
                    className="bfa-iconbtn bfa-bell"
                    onClick={askNotify}
                    disabled={permission === "unsupported" || permission === "denied"}
                    data-notify={bellOn ? "on" : permission === "default" ? "ready" : "off"}
                    aria-pressed={permission === "granted" ? bellOn : false}
                    aria-label={bellTitle}
                    title={bellTitle}
                  >
                    {permission === "unsupported" || permission === "denied" || muted ? (
                      <BellOff size={19} aria-hidden="true" />
                    ) : bellOn ? (
                      <BellRing size={19} aria-hidden="true" />
                    ) : (
                      <Bell size={19} aria-hidden="true" />
                    )}
                    {attentionCount > 0 && !bellOn && <i className="bfa-bell-dot" data-kind={alerts.length ? "urgent" : "soon"} aria-hidden="true" />}
                  </button>
                  <button type="button" className="bfa-iconbtn bfa-lang" onClick={() => patchMe({ lang: sw ? "en" : "sw" })} aria-label={sw ? "Read in English" : "Soma kwa Kiswahili"} title={sw ? "Read in English" : "Soma kwa Kiswahili"}>
                    {sw ? "EN" : "SW"}
                  </button>
                  <button
                    type="button"
                    className="bfa-iconbtn bfa-session-mobile"
                    data-warn={session.warning}
                    data-testid="session-lock-mobile"
                    onClick={session.lockNow}
                    aria-label={sw ? "Funga kipindi sasa" : "Lock this session now"}
                    title={`${sw ? "Kipindi" : "Session"} ${session.active ? formatSessionLeft(session.remaining) : "—"} · ${sw ? "bonyeza kufunga" : "click to lock"}`}
                  >
                    <LockKeyhole size={18} aria-hidden="true" />
                  </button>
                </div>
              </div>
            </header>
            {role === "admin" && roleSwitch("mobile")}
          </div>

          {attentionCount > 0 && (
            <div className="bfa-strip" role="region" aria-label={sw ? "Oda zinazohitaji uangalizi" : "Orders needing attention"}>
              <div className="bfa-strip-inner">
                {alerts.length > 0 && (
                  <>
                    <span className="bfa-strip-label" data-kind="urgent"><AlertTriangle size={15} aria-hidden="true" />{sw ? "Dharura" : "Urgent"} · {alerts.length}</span>
                    {alerts.slice(0, 3).map((a) => (
                      <button type="button" key={a.key} className="bfa-strip-btn" data-kind="urgent" onClick={() => openOrders(a.row.order.id)}>
                        <b>{a.row.order.id}</b>
                        <span>{deadlineText(a.row.order, a.row.deadline, a.row.now, sw)}</span>
                      </button>
                    ))}
                    {alerts.length > 3 && (
                      <button type="button" className="bfa-strip-more" onClick={() => navigate("orders")}>
                        +{alerts.length - 3} <ChevronRight size={14} aria-hidden="true" />
                      </button>
                    )}
                  </>
                )}
                {upcoming.length > 0 && (
                  <>
                    <span className="bfa-strip-label" data-kind="soon" data-after={alerts.length > 0}><Timer size={15} aria-hidden="true" />{sw ? "Karibu" : "Due soon"} · {upcoming.length}</span>
                    {upcoming.slice(0, 2).map((a) => (
                      <button type="button" key={a.key} className="bfa-strip-btn" data-kind="soon" onClick={() => openOrders(a.row.order.id)}>
                        <b>{a.row.order.id}</b>
                        <span>{deadlineText(a.row.order, a.row.deadline, a.row.now, sw)}</span>
                      </button>
                    ))}
                    {upcoming.length > 2 && (
                      <button type="button" className="bfa-strip-more" onClick={() => navigate("orders")}>
                        +{upcoming.length - 2} <ChevronRight size={14} aria-hidden="true" />
                      </button>
                    )}
                  </>
                )}
              </div>
            </div>
          )}

          <main className="bfa-main" id="bfa-main">
            <AnimatePresence mode="wait" initial={false}>
              <motion.div key={view} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} transition={{ duration: 0.24, ease: EASE }}>
                {view === "overview" && activeRole === "admin" && (
                  <Overview rows={rows} alerts={alerts} upcoming={upcoming} contacts={contacts} now={now} role={activeRole} menuRev={menuRev} onNavigate={navigate} onOpenOrders={openOrders} />
                )}
                {view === "orders" && <OrdersView rows={rows} alerts={alerts} upcoming={upcoming} role={activeRole} contacts={contacts} focus={focus} />}
                {view === "kitchen" && <KitchenBoard rows={rows} role={activeRole} alerts={alerts} upcoming={upcoming} onOpenOrders={openOrders} />}
                {view === "dispatch" && <DispatchBoard rows={rows} role={activeRole} contacts={contacts} alerts={alerts} upcoming={upcoming} />}
                {view === "finance" && activeRole === "admin" && <FinanceView now={now} />}
                {(view === "menu" || view === "settings" || view === "areas") && <ManagementView view={view} />}
              </motion.div>
            </AnimatePresence>
          </main>
        </div>

        <nav className="bfa-mobile-nav" aria-label={sw ? "Sehemu za jiko" : "Kitchen sections"}>
          {views.map((v) => {
            const vm = VIEW_META[v];
            const Icon = vm.icon;
            return (
              <button key={v} type="button" aria-current={view === v ? "page" : undefined} onClick={() => navigate(v)}>
                <Icon size={19} aria-hidden="true" />
                <span>{vm.mobile[lang]}</span>
                {v === "orders" && activeCount > 0 && <em>{activeCount}</em>}
                {v === "kitchen" && attentionCount > 0 && <em data-urgent={alerts.length > 0}>{attentionCount}</em>}
              </button>
            );
          })}
        </nav>

        <DeskToast />
      </div>

      <AnimatePresence>
        {session.warning && session.active && !warnDismissed && (
          <motion.div
            className="bfa-session-warn"
            data-session-warn=""
            data-testid="session-warning"
            role="dialog"
            aria-modal="true"
            aria-labelledby="bfa-session-title"
            aria-describedby="bfa-session-desc"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            onKeyDown={(e) => {
              if (e.key === "Escape") {
                session.lockNow();
                return;
              }
              if (e.key !== "Tab") return;
              const items = Array.from(e.currentTarget.querySelectorAll<HTMLElement>("button:not(:disabled)"));
              if (!items.length) return;
              const first = items[0];
              const last = items[items.length - 1];
              if (e.shiftKey && (document.activeElement === first || !e.currentTarget.contains(document.activeElement))) {
                e.preventDefault();
                last.focus();
              } else if (!e.shiftKey && (document.activeElement === last || !e.currentTarget.contains(document.activeElement))) {
                e.preventDefault();
                first.focus();
              }
            }}
          >
            <motion.div
              className="bfa-session-card"
              initial={{ opacity: 0, y: 16, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 10, scale: 0.98 }}
              transition={{ duration: 0.26, ease: EASE }}
            >
              <span className="bfa-session-kicker"><LockKeyhole size={14} aria-hidden="true" /> {sw ? "Kipindi kinakaribia kuisha" : "Session ending soon"}</span>
              <h2 id="bfa-session-title" className="dsp">
                {session.reason === "absolute"
                  ? (sw ? "Saa 8 za kipindi zinaisha" : "Your 8-hour session is ending")
                  : (sw ? "Bado muda mfupi" : "A few moments left")}
              </h2>
              <p id="bfa-session-desc">
                {session.reason === "absolute"
                  ? (sw ? "Kwa usalama, kipindi hiki kitafungwa kinapofikia saa 8. Ingia tena ili kuendelea." : "For security, this session closes at the 8-hour limit. Sign in again to continue.")
                  : (sw ? "Kwa sababu hakuna kugusa kwa muda, kipindi kitafungwa. Bonyeza hapa chini ili kuendelea." : "Because the desk has been idle, this session will close. Press below to stay signed in.")}
              </p>
              <div className="bfa-session-count" aria-live="off">
                <b>{formatSessionLeft(session.remaining)}</b>
                <span>{sw ? "zimebaki" : "remaining"}</span>
                <em>{session.reason === "absolute" ? (sw ? "kikomo cha saa 8" : "8-hour cap") : (sw ? "kutokuwa hai" : "idle timer")}</em>
              </div>
              <div className="bfa-session-meter" aria-hidden="true">
                <motion.i
                  initial={{ width: `${Math.min(100, Math.max(4, Math.round((session.remaining / SESSION_WARN_MS) * 100)))}%` }}
                  animate={{ width: `${Math.min(100, Math.max(4, Math.round((session.remaining / SESSION_WARN_MS) * 100)))}%` }}
                  transition={{ duration: 0.35, ease: EASE }}
                />
              </div>
              <div className="bfa-session-actions">
                {session.reason === "absolute" ? (
                  <button type="button" className="bfa-fin-btn dark" onClick={() => setWarnDismissed(true)} autoFocus>
                    <Check size={16} aria-hidden="true" /> {sw ? "Endelea kwa muda uliobaki" : "Continue for now"}
                  </button>
                ) : (
                  <button type="button" className="bfa-fin-btn dark" onClick={session.stay} autoFocus>
                    <Check size={16} aria-hidden="true" /> {sw ? "Endelea ndani" : "Stay signed in"}
                  </button>
                )}
                <button type="button" className="bfa-fin-btn ghost" onClick={session.lockNow}>
                  <LogOut size={16} aria-hidden="true" /> {sw ? "Toka sasa" : "Sign out now"}
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}

/* ------------------------------------------------------------------ */
/*  Entry                                                             */
/* ------------------------------------------------------------------ */

export default function FernlyDashboard() {
  const authChecked = useAdmin((s) => s.authChecked);
  const role = useAdmin((s) => s.role);

  if (!authChecked || !role) {
    return (
      <>
        <AccessGate checked={authChecked} />
        <DeskToast />
      </>
    );
  }
  return <Desk role={role} />;
}
