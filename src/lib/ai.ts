import { AREAS, rideMinutes } from "../data/areas";
import { ADDONS, ALLERGENS, MENU, dish, type Lang } from "../data/menu";
import { useAdmin } from "../store";
import { loadAuth } from "./auth";
import {
  ACCOUNT_META,
  categoryLabel,
  DAY_MS,
  FINANCE_ACCOUNTS,
  formatDarDate,
  type FinanceEntry,
  type FinanceSummary,
} from "./finance";
import { settings } from "./settings";

export interface ChefHistoryTurn {
  q: string;
  text: string;
}

export interface AiReply {
  text: string;
  dishes: string[];
  source: "inception" | "agnes";
}

const AI_TIMEOUT_MS = 24_000;
const isObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === "object" && !Array.isArray(v);

/** A compact snapshot of the same public shop data the pages show. No personal details are sent. */
export function buildChefContext(lang: Lang) {
  const off = useAdmin.getState().disabledAreas;
  const s = settings();
  const allergens = new Map(ALLERGENS.map((a) => [a.id, a.name[lang]]));
  return {
    dishes: MENU.map((d) => ({
      id: d.id,
      name: d.name[lang],
      desc: d.desc[lang],
      fact: d.fact[lang],
      price: d.price,
      minutes: d.minutes,
      kcal: d.kcal,
      protein: d.protein,
      spice: d.spice,
      cat: d.cat,
      drink: !!d.drink,
      meat: d.meat,
      addons: d.addons,
      allergens: d.allergens.map((a) => allergens.get(a) ?? a),
      when: d.when,
    })),
    addons: Object.values(ADDONS).map((a) => ({ id: a.id, name: a.name[lang], price: a.price })),
    areas: AREAS.filter((a) => !off.includes(a.id)).map((a) => ({
      id: a.id,
      name: a.name,
      district: a.district,
      km: a.km,
      ride: rideMinutes(a.km),
    })),
    shop: {
      deliveryFee: s.deliveryFee,
      promoCode: s.promoCode,
      promoOff: s.promoOff,
      openHour: s.openHour,
      closeHour: s.closeHour,
      phone: s.phone,
      phoneLabel: s.phoneLabel,
      whatsapp: s.whatsapp,
      email: s.email,
      kitchen: s.kitchen,
    },
  };
}

export async function askChefAi(question: string, lang: Lang, history: ChefHistoryTurn[] = []): Promise<AiReply> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), AI_TIMEOUT_MS);
  try {
    const res = await fetch("/api/ai", {
      method: "POST",
      headers: { "content-type": "application/json", accept: "application/json" },
      body: JSON.stringify({
        q: question,
        lang,
        history: history.slice(-4).map((h) => ({ q: h.q.slice(0, 300), text: h.text.slice(0, 900) })),
        context: buildChefContext(lang),
      }),
      signal: controller.signal,
    });
    if (!res.ok) throw new Error(`chef ${res.status}`);
    const data: unknown = await res.json();
    if (!isObj(data) || data.ok !== true) throw new Error("chef unavailable");
    const text = typeof data.text === "string" ? data.text.trim().slice(0, 1800) : "";
    if (!text) throw new Error("chef empty reply");
    const dishes: string[] = [];
    for (const raw of Array.isArray(data.dishes) ? data.dishes : []) {
      if (typeof raw !== "string" || dishes.includes(raw) || !dish(raw)) continue;
      dishes.push(raw);
      if (dishes.length === 3) break;
    }
    return { text, dishes, source: data.source === "agnes" ? "agnes" : "inception" };
  } finally {
    clearTimeout(timer);
  }
}

export interface FinanceHistoryTurn {
  q: string;
  a: string;
}

export interface FinanceAiReply {
  text: string;
  source: "inception" | "agnes";
}

/** A small, personal-data-free snapshot of the admin's finance summary for the analyst. */
export function buildFinanceAiContext(summary: FinanceSummary, entries: FinanceEntry[], lang: Lang, periodLabel: string) {
  const recentExpenses = entries
    .filter(
      (e) =>
        e.voidedAt === null &&
        (e.kind === "expense" || e.kind === "petty_spend") &&
        e.at >= summary.from &&
        e.at < summary.to,
    )
    .sort((a, b) => b.at - a.at)
    .slice(0, 10)
    .map((e) => ({
      date: formatDarDate(e.at, lang, false),
      category: categoryLabel(e.kind, e.category, lang),
      account: ACCOUNT_META[e.account].name[lang],
      amount: e.amount,
      note: e.note.slice(0, 100),
      voided: false,
    }));
  return {
    currency: "TSh",
    period: {
      label: periodLabel,
      from: formatDarDate(summary.from, lang),
      to: formatDarDate(summary.to - DAY_MS, lang),
      days: summary.daily.length,
    },
    sales: {
      delivered: summary.deliveredSales,
      cash: summary.salesCash,
      lipa: summary.salesLipa,
      orders: summary.orderCount,
      avgTicket: summary.avgTicket,
      itemsSold: summary.itemsSold,
    },
    otherIncome: summary.otherIncome,
    totalIncome: summary.totalIncome,
    expenses: summary.expenses,
    directExpenses: summary.directExpenses,
    pettySpent: summary.pettySpent,
    netProfit: summary.netProfit,
    marginPct: Math.round(summary.margin * 1000) / 10,
    pettyCash: {
      balance: summary.pettyBalance,
      topups: summary.pettyIn,
      spent: summary.pettyOut,
    },
    pendingOrders: summary.pendingOrders,
    accounts: FINANCE_ACCOUNTS.map((id) => ({
      name: ACCOUNT_META[id].name[lang],
      inflow: summary.accounts[id].inflow,
      outflow: summary.accounts[id].outflow,
      net: summary.accounts[id].net,
    })),
    incomeByCategory: summary.incomeByCategory.map((c) => ({
      name: c.name[lang],
      amount: c.amount,
    })),
    expenseByCategory: summary.expenseByCategory.slice(0, 10).map((c) => ({
      name: c.name[lang],
      amount: c.amount,
      count: c.count,
    })),
    topDishes: summary.topDishes.map((d) => ({
      name: d.name[lang],
      qty: d.qty,
      revenue: d.revenue,
    })),
    recentExpenses,
  };
}

/** Admin-only: sends the Firebase ID token; the server verifies it before calling a model. */
export async function askFinanceAi(
  question: string,
  lang: Lang,
  context: ReturnType<typeof buildFinanceAiContext>,
  history: FinanceHistoryTurn[] = [],
): Promise<FinanceAiReply> {
  const user = (await loadAuth()).currentUser;
  if (!user) throw new Error("unauthorized");
  const token = await user.getIdToken();
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 26_000);
  try {
    const res = await fetch("/api/ai", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        accept: "application/json",
        authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        mode: "finance",
        q: question,
        lang,
        history: history.slice(-4).map((h) => ({ q: h.q.slice(0, 300), text: h.a.slice(0, 900) })),
        context,
      }),
      signal: controller.signal,
    });
    if (res.status === 401 || res.status === 403) throw new Error("unauthorized");
    if (res.status === 429) throw new Error("rate_limited");
    if (!res.ok) throw new Error(`finance ${res.status}`);
    const data: unknown = await res.json();
    if (!isObj(data) || data.ok !== true) throw new Error("finance unavailable");
    const text = typeof data.text === "string" ? data.text.trim().slice(0, 1800) : "";
    if (!text) throw new Error("finance empty reply");
    return { text, source: data.source === "agnes" ? "agnes" : "inception" };
  } finally {
    clearTimeout(timer);
  }
}
