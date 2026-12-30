import type { Bi } from "../data/menu";
import type { Order } from "./shop";

export const DAY_MS = 86_400_000;
export const DAR_OFFSET = 3 * 3_600_000;
export const MAX_FINANCE_AMOUNT = 1_000_000_000;
export const MIN_FINANCE_AT = 1_600_000_000_000;
export const MAX_FINANCE_AT = 4_102_444_800_000;

export type FinanceKind = "income" | "expense" | "petty_topup" | "petty_spend";
export type FinanceAccount = "cash" | "lipa" | "bank" | "petty";
export type FinanceMethod = "cash" | "lipa" | "bank" | "other";

export interface FinanceEntry {
  id: string;
  at: number;
  kind: FinanceKind;
  amount: number;
  category: string;
  account: FinanceAccount;
  method: FinanceMethod;
  note: string;
  ref: string;
  createdBy: string;
  createdAt: number;
  voidedAt: number | null;
  voidedBy: string;
  voidReason: string;
}

export type FinanceInput = Pick<FinanceEntry, "kind" | "amount" | "category" | "account" | "method" | "note" | "ref" | "at">;

export const FINANCE_KINDS: FinanceKind[] = ["income", "expense", "petty_topup", "petty_spend"];
export const FINANCE_ACCOUNTS: FinanceAccount[] = ["cash", "lipa", "bank", "petty"];
export const FINANCE_METHODS: FinanceMethod[] = ["cash", "lipa", "bank", "other"];

export const KIND_META: Record<FinanceKind, { name: Bi; hint: Bi }> = {
  income: {
    name: { sw: "Mapato", en: "Income" },
    hint: { sw: "Fedha zilizoingia bila kuwa oda", en: "Money received outside orders" },
  },
  expense: {
    name: { sw: "Matumizi", en: "Expense" },
    hint: { sw: "Malipo yaliyotoka kwenye akaunti", en: "Money paid from an account" },
  },
  petty_topup: {
    name: { sw: "Ongeza kwenye petty", en: "Petty cash top-up" },
    hint: { sw: "Kuhamisha fedha kwenye petty cash", en: "Move money into petty cash" },
  },
  petty_spend: {
    name: { sw: "Matumizi ya petty", en: "Petty cash spend" },
    hint: { sw: "Matumizi madogo kutoka petty cash", en: "Small purchase paid from petty cash" },
  },
};

export const ACCOUNT_META: Record<FinanceAccount, { name: Bi; short: Bi }> = {
  cash: { name: { sw: "Fedha taslimu", en: "Cash" }, short: { sw: "Cash", en: "Cash" } },
  lipa: { name: { sw: "Lipa (mobile money)", en: "Lipa (mobile money)" }, short: { sw: "Lipa", en: "Lipa" } },
  bank: { name: { sw: "Benki", en: "Bank" }, short: { sw: "Benki", en: "Bank" } },
  petty: { name: { sw: "Petty cash", en: "Petty cash" }, short: { sw: "Petty", en: "Petty" } },
};

export const METHOD_META: Record<FinanceMethod, Bi> = {
  cash: { sw: "Fedha taslimu", en: "Cash" },
  lipa: { sw: "Lipa / mobile money", en: "Lipa / mobile money" },
  bank: { sw: "Benki / transfer", en: "Bank / transfer" },
  other: { sw: "Nyingine", en: "Other" },
};

export const INCOME_CATEGORIES: { id: string; name: Bi }[] = [
  { id: "catering", name: { sw: "Catering na hafla", en: "Catering & events" } },
  { id: "wholesale", name: { sw: "Mauzo ya jumla", en: "Wholesale" } },
  { id: "delivery", name: { sw: "Ada ya kufikisha", en: "Delivery fees" } },
  { id: "other_income", name: { sw: "Mapato mengine", en: "Other income" } },
];

export const EXPENSE_CATEGORIES: { id: string; name: Bi }[] = [
  { id: "ingredients", name: { sw: "Malighafi na vyakula", en: "Ingredients & food" } },
  { id: "packaging", name: { sw: "Vifungashio", en: "Packaging" } },
  { id: "transport", name: { sw: "Usafiri na mafuta", en: "Transport & fuel" } },
  { id: "wages", name: { sw: "Posho na mishahara", en: "Wages & salaries" } },
  { id: "rent", name: { sw: "Kodi ya jiko", en: "Kitchen rent" } },
  { id: "utilities", name: { sw: "Maji, umeme na gesi", en: "Water, power & gas" } },
  { id: "marketing", name: { sw: "Matangazo", en: "Marketing" } },
  { id: "repairs", name: { sw: "Matengenezo", en: "Repairs" } },
  { id: "supplies", name: { sw: "Vifaa vya jikoni", en: "Kitchen supplies" } },
  { id: "other_expense", name: { sw: "Matumizi mengine", en: "Other expense" } },
];

const TOPUP_CATEGORY = { id: "petty_topup", name: { sw: "Uhamishaji wa petty", en: "Petty cash transfer" } };
const EXTRA_CATEGORIES: Record<string, Bi> = {
  order_sales: { sw: "Mauzo ya oda zilizofika", en: "Delivered order sales" },
};

const incomeIds = new Set(INCOME_CATEGORIES.map((c) => c.id));
const expenseIds = new Set(EXPENSE_CATEGORIES.map((c) => c.id));

export function categoriesFor(kind: FinanceKind): { id: string; name: Bi }[] {
  if (kind === "income") return INCOME_CATEGORIES;
  if (kind === "expense" || kind === "petty_spend") return EXPENSE_CATEGORIES;
  return [TOPUP_CATEGORY];
}

export function accountsFor(kind: FinanceKind): FinanceAccount[] {
  if (kind === "petty_spend") return ["petty"];
  if (kind === "petty_topup") return ["cash", "lipa", "bank"];
  return ["cash", "lipa", "bank"];
}

export function methodsFor(kind: FinanceKind, account: FinanceAccount): FinanceMethod[] {
  if (kind === "petty_spend" || (kind === "petty_topup" && account === "cash")) return ["cash"];
  if (kind === "petty_topup" && account === "lipa") return ["lipa"];
  if (kind === "petty_topup" && account === "bank") return ["bank"];
  return FINANCE_METHODS;
}

export function defaultAccount(kind: FinanceKind): FinanceAccount {
  return kind === "petty_spend" ? "petty" : "cash";
}

export function defaultMethod(kind: FinanceKind, account: FinanceAccount): FinanceMethod {
  if (account === "cash") return "cash";
  if (account === "lipa") return "lipa";
  if (account === "bank") return "bank";
  return kind === "petty_spend" ? "cash" : "other";
}

export function categoryLabel(kind: FinanceKind, id: string, lang: "sw" | "en"): string {
  if (kind === "petty_topup") return TOPUP_CATEGORY.name[lang];
  const list = kind === "income" ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;
  const found = list.find((c) => c.id === id);
  if (found) return found.name[lang];
  const extra = EXTRA_CATEGORIES[id];
  if (extra) return extra[lang];
  return list[list.length - 1].name[lang];
}

export function normalizeCategory(kind: FinanceKind, id: unknown): string {
  if (kind === "petty_topup") return TOPUP_CATEGORY.id;
  const allowed = kind === "income" ? incomeIds : expenseIds;
  const clean = cleanText(id, 48);
  if (allowed.has(clean)) return clean;
  if (kind === "income" && clean === "order_sales") return clean;
  return kind === "income" ? "other_income" : "other_expense";
}

function cleanText(v: unknown, max: number): string {
  return typeof v === "string" ? v.trim().replace(/\s+/g, " ").slice(0, max) : "";
}

export function normalizeFinanceEntry(raw: unknown, idHint?: string): FinanceEntry | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Record<string, unknown>;
  const id = cleanText(idHint ?? r.id, 64);
  if (!/^[A-Za-z0-9_-]{6,64}$/.test(id)) return null;
  const kind = r.kind as FinanceKind;
  if (!FINANCE_KINDS.includes(kind)) return null;
  const amount = Number(r.amount);
  if (!Number.isFinite(amount) || amount <= 0 || amount > MAX_FINANCE_AMOUNT) return null;
  const at = Number(r.at);
  if (!Number.isFinite(at) || at < MIN_FINANCE_AT || at > MAX_FINANCE_AT) return null;
  const createdAt = Number(r.createdAt ?? at);
  if (!Number.isFinite(createdAt) || createdAt < MIN_FINANCE_AT || createdAt > MAX_FINANCE_AT) return null;
  let account = r.account as FinanceAccount;
  if (!FINANCE_ACCOUNTS.includes(account)) return null;
  if (kind === "petty_spend") account = "petty";
  if (kind === "petty_topup" && account === "petty") account = "cash";
  if ((kind === "income" || kind === "expense") && account === "petty") {
    if (kind === "expense") account = "petty";
    else account = "cash";
  }
  const method = FINANCE_METHODS.includes(r.method as FinanceMethod) ? (r.method as FinanceMethod) : defaultMethod(kind, account);
  const voidedAtRaw = r.voidedAt;
  const voidedAt = voidedAtRaw == null ? null : Number(voidedAtRaw);
  if (voidedAt !== null && (!Number.isFinite(voidedAt) || voidedAt < MIN_FINANCE_AT)) return null;
  const category = normalizeCategory(kind, r.category);
  return {
    id,
    at: Math.round(at),
    kind,
    amount: Math.round(amount),
    category,
    account,
    method,
    note: cleanText(r.note, 240),
    ref: cleanText(r.ref, 48),
    createdBy: cleanText(r.createdBy, 120).toLowerCase(),
    createdAt: Math.round(createdAt),
    voidedAt: voidedAt === null ? null : Math.round(voidedAt),
    voidedBy: voidedAt === null ? "" : cleanText(r.voidedBy, 120).toLowerCase(),
    voidReason: voidedAt === null ? "" : cleanText(r.voidReason, 160),
  };
}

export function newFinanceId(now = Date.now()): string {
  const bytes = new Uint8Array(5);
  if (typeof crypto !== "undefined" && crypto.getRandomValues) crypto.getRandomValues(bytes);
  else for (let i = 0; i < bytes.length; i++) bytes[i] = Math.floor(Math.random() * 256);
  const suffix = Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
  return `fin-${now.toString(36)}-${suffix}`;
}

export function sourceAccount(entry: Pick<FinanceEntry, "kind" | "account">): FinanceAccount {
  return entry.kind === "petty_topup" ? entry.account : entry.account;
}

export function sortedEntries(entries: FinanceEntry[]): FinanceEntry[] {
  return [...entries].sort((a, b) => b.at - a.at || b.createdAt - a.createdAt);
}

/* Dar es Salaam is a fixed UTC+3, so day boundaries can be computed without Intl. */
export function darDayStart(ts: number): number {
  return Math.floor((ts + DAR_OFFSET) / DAY_MS) * DAY_MS - DAR_OFFSET;
}

export function darDateKey(ts: number): string {
  return new Date(ts + DAR_OFFSET).toISOString().slice(0, 10);
}

export function fromDarInput(value: string): number | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/.exec(value);
  if (!m) return null;
  const ts = Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]), Number(m[4]), Number(m[5])) - DAR_OFFSET;
  return Number.isFinite(ts) ? ts : null;
}

export function toDarInput(ts: number): string {
  return new Date(ts + DAR_OFFSET).toISOString().slice(0, 16);
}

const MONTHS_SW = ["Jan", "Feb", "Mac", "Apr", "Mei", "Jun", "Jul", "Ago", "Sep", "Okt", "Nov", "Des"];
const MONTHS_EN = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

export function formatDarDate(ts: number, lang: "sw" | "en" = "en", withYear = true): string {
  const d = new Date(ts + DAR_OFFSET);
  const months = lang === "sw" ? MONTHS_SW : MONTHS_EN;
  return `${String(d.getUTCDate()).padStart(2, "0")} ${months[d.getUTCMonth()]}${withYear ? ` ${d.getUTCFullYear()}` : ""}`;
}

export function formatDarDateTime(ts: number, lang: "sw" | "en" = "en"): string {
  const d = new Date(ts + DAR_OFFSET);
  return `${formatDarDate(ts, lang)} · ${String(d.getUTCHours()).padStart(2, "0")}:${String(d.getUTCMinutes()).padStart(2, "0")}`;
}

export function formatShortDay(ts: number, lang: "sw" | "en" = "en"): string {
  return formatDarDate(ts, lang, false).slice(0, 6);
}

export type RangePreset = "today" | "7d" | "30d" | "month";

export interface FinanceRange {
  preset: RangePreset;
  from: number;
  to: number;
  days: number;
  label: Bi;
}

export const RANGE_PRESETS: RangePreset[] = ["today", "7d", "30d", "month"];

export const PRESET_META: Record<RangePreset, Bi> = {
  today: { sw: "Leo", en: "Today" },
  "7d": { sw: "Siku 7", en: "7 days" },
  "30d": { sw: "Siku 30", en: "30 days" },
  month: { sw: "Mwezi huu", en: "This month" },
};

export function rangeFor(preset: RangePreset, now: number): FinanceRange {
  const today = darDayStart(now);
  const end = today + DAY_MS;
  if (preset === "today") return { preset, from: today, to: end, days: 1, label: PRESET_META[preset] };
  if (preset === "7d") return { preset, from: today - 6 * DAY_MS, to: end, days: 7, label: PRESET_META[preset] };
  if (preset === "30d") return { preset, from: today - 29 * DAY_MS, to: end, days: 30, label: PRESET_META[preset] };
  const d = new Date(now + DAR_OFFSET);
  const from = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1) - DAR_OFFSET;
  return { preset, from, to: end, days: Math.max(1, Math.round((end - from) / DAY_MS)), label: PRESET_META[preset] };
}

export function rangeLabel(range: FinanceRange, lang: "sw" | "en"): string {
  if (range.preset === "today") return formatDarDate(range.from, lang);
  return `${formatDarDate(range.from, lang)} – ${formatDarDate(range.to - DAY_MS, lang)}`;
}

export interface AccountFlow {
  id: FinanceAccount;
  inflow: number;
  outflow: number;
  net: number;
  orderSales: number;
  manualIn: number;
  expenses: number;
  transfersIn: number;
  transfersOut: number;
}

export interface DailyPoint {
  from: number;
  sales: number;
  otherIncome: number;
  expenses: number;
  net: number;
  orders: number;
}

export interface DishSale {
  id: string;
  name: Bi;
  qty: number;
  revenue: number;
  orders: number;
}

export interface CategoryTotal {
  id: string;
  name: Bi;
  amount: number;
  count: number;
}

export interface FinanceSummary {
  from: number;
  to: number;
  orderCount: number;
  itemsSold: number;
  deliveredSales: number;
  salesCash: number;
  salesLipa: number;
  otherIncome: number;
  totalIncome: number;
  expenses: number;
  directExpenses: number;
  pettySpent: number;
  netProfit: number;
  margin: number;
  avgTicket: number;
  pettyIn: number;
  pettyOut: number;
  pettyBalance: number;
  pendingOrders: number;
  accounts: Record<FinanceAccount, AccountFlow>;
  daily: DailyPoint[];
  expenseByCategory: CategoryTotal[];
  incomeByCategory: CategoryTotal[];
  topDishes: DishSale[];
  activeEntries: number;
  voidedEntries: number;
  entryCount: number;
  generatedAt: number;
}

function emptyFlow(id: FinanceAccount): AccountFlow {
  return { id, inflow: 0, outflow: 0, net: 0, orderSales: 0, manualIn: 0, expenses: 0, transfersIn: 0, transfersOut: 0 };
}

const round = (n: number) => Math.round(n * 100) / 100;

export function summarizeFinance(params: { orders: Order[]; entries: FinanceEntry[]; from: number; to: number; now?: number }): FinanceSummary {
  const { from, to } = params;
  const now = params.now ?? Date.now();
  const orderMap = new Map<string, Order>();
  for (const o of params.orders) orderMap.set(o.id, o);
  const orders = [...orderMap.values()];

  const accounts: Record<FinanceAccount, AccountFlow> = {
    cash: emptyFlow("cash"),
    lipa: emptyFlow("lipa"),
    bank: emptyFlow("bank"),
    petty: emptyFlow("petty"),
  };
  const dailyMap = new Map<number, DailyPoint>();
  for (let i = 0; i < Math.max(1, Math.round((to - from) / DAY_MS)); i++) {
    const day = from + i * DAY_MS;
    dailyMap.set(day, { from: day, sales: 0, otherIncome: 0, expenses: 0, net: 0, orders: 0 });
  }

  let deliveredSales = 0;
  let salesCash = 0;
  let salesLipa = 0;
  let orderCount = 0;
  let itemsSold = 0;
  let pendingOrders = 0;
  const dishMap = new Map<string, DishSale>();

  for (const o of orders) {
    if (o.cancelledAt) continue;
    if (!o.receivedAt) {
      pendingOrders++;
      continue;
    }
    if (o.receivedAt < from || o.receivedAt >= to) continue;
    const pay: FinanceAccount = o.pay === "lipa" ? "lipa" : "cash";
    const amount = Math.max(0, Number(o.totals.total) || 0);
    deliveredSales += amount;
    orderCount++;
    accounts[pay].inflow += amount;
    accounts[pay].orderSales += amount;
    if (pay === "lipa") salesLipa += amount;
    else salesCash += amount;
    const day = darDayStart(o.receivedAt);
    const point = dailyMap.get(day);
    if (point) {
      point.sales += amount;
      point.orders++;
    }
    const seenDishes = new Set<string>();
    for (const item of o.lines ?? []) {
      const qty = Math.max(0, Number(item.qty) || 0);
      if (!qty) continue;
      itemsSold += qty;
      const revenue = Math.max(0, Number(item.unit) || 0) * qty;
      const sale = dishMap.get(item.id) ?? { id: item.id, name: item.name, qty: 0, revenue: 0, orders: 0 };
      sale.qty += qty;
      sale.revenue += revenue;
      if (!seenDishes.has(item.id)) {
        sale.orders++;
        seenDishes.add(item.id);
      }
      dishMap.set(item.id, sale);
    }
  }

  let otherIncome = 0;
  let expenses = 0;
  let directExpenses = 0;
  let pettySpent = 0;
  let pettyIn = 0;
  let pettyOut = 0;
  let pettyBalance = 0;
  let activeEntries = 0;
  let voidedEntries = 0;
  let entryCount = 0;
  const expenseMap = new Map<string, CategoryTotal>();
  const incomeMap = new Map<string, CategoryTotal>();

  for (const e of params.entries) {
    if (e.voidedAt !== null) {
      if (e.at >= from && e.at < to) voidedEntries++;
      continue;
    }
    if (e.at >= from && e.at < to) {
      entryCount++;
      activeEntries++;
    }
    if (e.kind === "petty_topup") {
      if (e.at < to) pettyBalance += e.amount;
      else continue;
      if (e.at < from) continue;
      pettyIn += e.amount;
      const flow = accounts.petty;
      flow.inflow += e.amount;
      flow.transfersIn += e.amount;
      const src = accounts[e.account === "petty" ? "cash" : e.account];
      src.outflow += e.amount;
      src.transfersOut += e.amount;
      continue;
    }
    if (e.kind === "petty_spend") {
      if (e.at < to) pettyBalance -= e.amount;
      else continue;
      if (e.at < from) continue;
      pettyOut += e.amount;
      pettySpent += e.amount;
      expenses += e.amount;
      accounts.petty.outflow += e.amount;
      accounts.petty.expenses += e.amount;
      const bucket = dailyMap.get(darDayStart(e.at));
      if (bucket) bucket.expenses += e.amount;
      const ex = expenseMap.get(e.category) ?? {
        id: e.category,
        name: { sw: categoryLabel(e.kind, e.category, "sw"), en: categoryLabel(e.kind, e.category, "en") },
        amount: 0,
        count: 0,
      };
      ex.amount += e.amount;
      ex.count++;
      expenseMap.set(e.category, ex);
      continue;
    }
    if (e.kind === "income") {
      const acc = e.account === "petty" ? "cash" : e.account;
      if (e.at < from || e.at >= to) continue;
      otherIncome += e.amount;
      accounts[acc].inflow += e.amount;
      accounts[acc].manualIn += e.amount;
      const bucket = dailyMap.get(darDayStart(e.at));
      if (bucket) bucket.otherIncome += e.amount;
      const inc = incomeMap.get(e.category) ?? {
        id: e.category,
        name: { sw: categoryLabel(e.kind, e.category, "sw"), en: categoryLabel(e.kind, e.category, "en") },
        amount: 0,
        count: 0,
      };
      inc.amount += e.amount;
      inc.count++;
      incomeMap.set(e.category, inc);
      continue;
    }
    if (e.kind === "expense") {
      if (e.at < to && e.account === "petty") pettyBalance -= e.amount;
      if (e.at < from || e.at >= to) continue;
      if (e.account === "petty") pettyOut += e.amount;
      directExpenses += e.amount;
      expenses += e.amount;
      accounts[e.account].outflow += e.amount;
      accounts[e.account].expenses += e.amount;
      const bucket = dailyMap.get(darDayStart(e.at));
      if (bucket) bucket.expenses += e.amount;
      const ex = expenseMap.get(e.category) ?? {
        id: e.category,
        name: { sw: categoryLabel(e.kind, e.category, "sw"), en: categoryLabel(e.kind, e.category, "en") },
        amount: 0,
        count: 0,
      };
      ex.amount += e.amount;
      ex.count++;
      expenseMap.set(e.category, ex);
    }
  }

  for (const flow of Object.values(accounts)) flow.net = flow.inflow - flow.outflow;
  const daily = [...dailyMap.values()].sort((a, b) => a.from - b.from);
  for (const d of daily) d.net = d.sales + d.otherIncome - d.expenses;

  const totalIncome = deliveredSales + otherIncome;
  const netProfit = totalIncome - expenses;
  const margin = totalIncome > 0 ? netProfit / totalIncome : 0;
  const expenseByCategory = [...expenseMap.values()].sort((a, b) => b.amount - a.amount);
  const incomeByCategory: CategoryTotal[] = [];
  if (deliveredSales > 0) {
    incomeByCategory.push({
      id: "order_sales",
      name: EXTRA_CATEGORIES.order_sales,
      amount: deliveredSales,
      count: orderCount,
    });
  }
  incomeByCategory.push(...[...incomeMap.values()].sort((a, b) => b.amount - a.amount));
  const topDishes = [...dishMap.values()].sort((a, b) => b.revenue - a.revenue || b.qty - a.qty).slice(0, 6);

  return {
    from,
    to,
    orderCount,
    itemsSold,
    deliveredSales: round(deliveredSales),
    salesCash: round(salesCash),
    salesLipa: round(salesLipa),
    otherIncome: round(otherIncome),
    totalIncome: round(totalIncome),
    expenses: round(expenses),
    directExpenses: round(directExpenses),
    pettySpent: round(pettySpent),
    netProfit: round(netProfit),
    margin,
    avgTicket: orderCount ? round(deliveredSales / orderCount) : 0,
    pettyIn: round(pettyIn),
    pettyOut: round(pettyOut),
    pettyBalance: round(pettyBalance),
    pendingOrders,
    accounts,
    daily,
    expenseByCategory,
    incomeByCategory,
    topDishes,
    activeEntries,
    voidedEntries,
    entryCount,
    generatedAt: now,
  };
}

export function countByKind(entries: FinanceEntry[], kind: FinanceKind): number {
  return entries.reduce((n, e) => n + (!e.voidedAt && e.kind === kind ? 1 : 0), 0);
}

export function csvCell(v: string | number): string {
  const s = String(v ?? "");
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export function financeCsv(entries: FinanceEntry[], lang: "sw" | "en", summary?: FinanceSummary): string {
  const sw = lang === "sw";
  const rows: (string | number)[][] = [];
  rows.push([sw ? "Ripoti ya fedha" : "Finance report", formatDarDateTime((summary?.generatedAt ?? Date.now()), lang)]);
  if (summary) {
    rows.push([sw ? "Kipindi" : "Period", `${formatDarDate(summary.from, lang)} - ${formatDarDate(summary.to - DAY_MS, lang)}`]);
    rows.push([sw ? "Mauzo yaliyofika" : "Delivered sales", summary.deliveredSales]);
    rows.push([sw ? "Mapato mengine" : "Other income", summary.otherIncome]);
    rows.push([sw ? "Jumla ya mapato" : "Total income", summary.totalIncome]);
    rows.push([sw ? "Matumizi" : "Expenses", summary.expenses]);
    rows.push([sw ? "Faida halisi" : "Net profit", summary.netProfit]);
    rows.push([sw ? "Salio la petty cash" : "Petty cash balance", summary.pettyBalance]);
    rows.push([]);
  }
  rows.push([
    sw ? "Tarehe" : "Date",
    sw ? "Aina" : "Kind",
    sw ? "Kategoria" : "Category",
    sw ? "Akaunti" : "Account",
    sw ? "Njia" : "Method",
    sw ? "Kumbukumbu" : "Ref",
    sw ? "Maelezo" : "Note",
    sw ? "Kiasi (TSh)" : "Amount (TSh)",
    sw ? "Hali" : "Status",
    sw ? "Aliingiza" : "Recorded by",
    sw ? "Maelezo ya kughairi" : "Void reason",
  ]);
  for (const e of entries) {
    rows.push([
      formatDarDateTime(e.at, lang),
      KIND_META[e.kind].name[lang],
      categoryLabel(e.kind, e.category, lang),
      e.kind === "petty_topup" ? `${ACCOUNT_META[e.account].name[lang]} -> ${ACCOUNT_META.petty.name[lang]}` : ACCOUNT_META[e.account].name[lang],
      METHOD_META[e.method][lang],
      e.ref,
      e.note,
      e.amount,
      e.voidedAt ? (sw ? "Imeghairiwa" : "Voided") : sw ? "Hai" : "Active",
      e.createdBy,
      e.voidReason,
    ]);
  }
  return "\uFEFF" + rows.map((r) => r.map(csvCell).join(",")).join("\r\n");
}
