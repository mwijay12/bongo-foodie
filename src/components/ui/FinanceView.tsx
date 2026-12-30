import { useEffect, useMemo, useState, type CSSProperties, type FormEvent, type ReactNode } from "react";
import { motion } from "motion/react";
import {
  AlertTriangle, ArrowDownRight, Banknote, BarChart3, Bot, Check, ChevronLeft, ChevronRight,
  CircleDollarSign, Coins, Download, Landmark, PiggyBank, Plus, Printer, Receipt, RefreshCw,
  Search, Send, Sparkles, TrendingDown, TrendingUp, X,
} from "lucide-react";
import { tsh, type Lang } from "../../data/menu";
import { useCopy } from "../../i18n/copy";
import {
  ACCOUNT_META, accountsFor, categoriesFor, categoryLabel, DAR_OFFSET,
  darDateKey, darDayStart, DAY_MS, defaultAccount, defaultMethod, FINANCE_ACCOUNTS, FINANCE_KINDS,
  financeCsv, formatDarDate, formatDarDateTime, fromDarInput, KIND_META, MAX_FINANCE_AMOUNT,
  METHOD_META, methodsFor, PRESET_META, RANGE_PRESETS, rangeFor, rangeLabel, summarizeFinance,
  toDarInput, type FinanceAccount, type FinanceEntry, type FinanceInput, type FinanceKind,
  type FinanceMethod, type FinanceSummary, type RangePreset,
} from "../../lib/finance";
import { askFinanceAi, buildFinanceAiContext, type FinanceHistoryTurn } from "../../lib/ai";
import { fetchDeliveredOrders } from "../../lib/cloud";
import { buildFinanceReportHtml, buildVoucherHtml } from "../../lib/financeReport";
import type { Order } from "../../lib/shop";
import { useOrders } from "../../store";
import { useAdmin } from "../../store/admin";
import { say } from "../../store/toast";

const EASE: [number, number, number, number] = [0.22, 1, 0.36, 1];
const LEDGER_PAGE = 12;
const clamp01 = (n: number) => Math.max(0, Math.min(1, Number.isFinite(n) ? n : 0));

const ACC_ICONS: Record<FinanceAccount, typeof Banknote> = {
  cash: Banknote,
  lipa: CircleDollarSign,
  bank: Landmark,
  petty: PiggyBank,
};

function StatCard({
  icon, label, value, hint, tone, pct, index,
}: {
  icon: ReactNode;
  label: string;
  value: string;
  hint: string;
  tone: "green" | "amber" | "red" | "ink" | "blue";
  pct: number;
  index: number;
}) {
  return (
    <motion.div
      className="bfa-fin-stat"
      data-tone={tone}
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, delay: index * 0.05, ease: EASE }}
    >
      <div className="bfa-fin-stat-top">
        <span className="bfa-fin-ico" aria-hidden="true">{icon}</span>
        <span className="bfa-fin-stat-label">{label}</span>
      </div>
      <b className="bfa-fin-stat-val">{value}</b>
      <small>{hint}</small>
      <span className="bfa-fin-meter" aria-hidden="true">
        <motion.i
          initial={{ width: 0 }}
          animate={{ width: `${Math.round(clamp01(pct) * 100)}%` }}
          transition={{ duration: 0.7, delay: 0.2 + index * 0.05, ease: EASE }}
        />
      </span>
    </motion.div>
  );
}

function openPrint(html: string, blockedMessage: string) {
  const w = window.open("", "_blank", "width=980,height=880");
  if (w) {
    w.document.open();
    w.document.write(html);
    w.document.close();
    w.focus();
    return;
  }
  const frame = document.createElement("iframe");
  frame.setAttribute("aria-hidden", "true");
  frame.tabIndex = -1;
  frame.style.cssText = "position:fixed;right:0;bottom:0;width:0;height:0;border:0;visibility:hidden";
  frame.onload = () => {
    try {
      frame.contentWindow?.focus();
      frame.contentWindow?.print();
    } catch {
      /* the browser may still show its print dialog */
    }
    setTimeout(() => frame.remove(), 60_000);
  };
  frame.srcdoc = html;
  document.body.appendChild(frame);
  say(blockedMessage, blockedMessage);
}

export function FinanceView({ now }: { now: number }) {
  const raw = useCopy().lang;
  const lang: Lang = raw === "sw" ? "sw" : "en";
  const sw = lang === "sw";
  const L = (swText: string, enText: string) => (sw ? swText : enText);

  const entries = useAdmin((s) => s.financeEntries);
  const financeSynced = useAdmin((s) => s.financeSynced);
  const addFinance = useAdmin((s) => s.addFinance);
  const voidFinance = useAdmin((s) => s.voidFinance);
  const localOrders = useOrders((s) => s.orders);

  const [preset, setPreset] = useState<RangePreset>("30d");
  const [cloudOrders, setCloudOrders] = useState<Order[]>([]);
  const [fetchingOrders, setFetchingOrders] = useState(false);
  const [ordersFailed, setOrdersFailed] = useState(false);
  const [refreshTick, setRefreshTick] = useState(0);

  const today = darDayStart(now);
  const range = useMemo(() => rangeFor(preset, today + 1000), [preset, today]);

  useEffect(() => {
    let alive = true;
    setFetchingOrders(true);
    setOrdersFailed(false);
    fetchDeliveredOrders(range.from, range.to)
      .then((list) => {
        if (!alive) return;
        setCloudOrders(list);
        setFetchingOrders(false);
      })
      .catch(() => {
        if (!alive) return;
        setOrdersFailed(true);
        setFetchingOrders(false);
      });
    return () => {
      alive = false;
    };
  }, [range.from, range.to, refreshTick]);

  const mergedOrders = useMemo(() => {
    const map = new Map<string, Order>();
    for (const o of localOrders) map.set(o.id, o);
    for (const o of cloudOrders) map.set(o.id, o);
    return [...map.values()];
  }, [localOrders, cloudOrders]);

  const summary: FinanceSummary = useMemo(
    () => summarizeFinance({ orders: mergedOrders, entries, from: range.from, to: range.to, now: Date.now() }),
    [mergedOrders, entries, range.from, range.to],
  );

  const periodLabel = rangeLabel(range, lang);
  const langPeriodLabel = PRESET_META[preset][lang];
  const pendingNote = summary.pendingOrders === 1
    ? L("Oda 1 bado haijafika; haijahesabiwa kama mauzo.", "1 pending order is not counted as sales until marked received.")
    : summary.pendingOrders > 1
      ? L(`Oda ${summary.pendingOrders} bado hazijafika; hazijahesabiwa kama mauzo.`, `${summary.pendingOrders} pending orders are not counted as sales until marked received.`)
      : "";

  /* ----- new ledger entry form ----- */
  const [kind, setKind] = useState<FinanceKind>("expense");
  const [amount, setAmount] = useState("");
  const [category, setCategory] = useState(categoriesFor("expense")[0].id);
  const [account, setAccount] = useState<FinanceAccount>("cash");
  const [method, setMethod] = useState<FinanceMethod>("cash");
  const [atInput, setAtInput] = useState(() => toDarInput(Date.now()));
  const [note, setNote] = useState("");
  const [ref, setRef] = useState("");
  const [formError, setFormError] = useState<string | null>(null);

  const switchKind = (next: FinanceKind) => {
    const nextAccount = defaultAccount(next);
    setKind(next);
    setAccount(nextAccount);
    setMethod(defaultMethod(next, nextAccount));
    setCategory(categoriesFor(next)[0].id);
    setFormError(null);
  };

  const switchAccount = (next: FinanceAccount) => {
    setAccount(next);
    const allowed = methodsFor(kind, next);
    if (!allowed.includes(method)) setMethod(defaultMethod(kind, next));
  };

  const submitEntry = (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);
    const num = Math.round(Number(amount));
    if (!Number.isFinite(num) || num <= 0) {
      setFormError(L("Weka kiasi kikubwa kuliko sifuri.", "Enter an amount greater than zero."));
      return;
    }
    if (num > MAX_FINANCE_AMOUNT) {
      setFormError(L("Kiasi ni kikubwa kupita kikomo.", "That amount is above the limit."));
      return;
    }
    const allowedCats = categoriesFor(kind).map((c) => c.id);
    if (!allowedCats.includes(category)) {
      setFormError(L("Chagua kategoria sahihi.", "Choose a valid category."));
      return;
    }
    const allowedAccounts = accountsFor(kind);
    if (!allowedAccounts.includes(account)) {
      setFormError(L("Chagua akaunti sahihi.", "Choose a valid account."));
      return;
    }
    const allowedMethods = methodsFor(kind, account);
    const finalMethod = allowedMethods.includes(method) ? method : defaultMethod(kind, account);
    const at = fromDarInput(atInput) ?? Date.now();
    const input: FinanceInput = {
      kind,
      amount: num,
      category,
      account: kind === "petty_spend" ? "petty" : account,
      method: finalMethod,
      at,
      note: note.replace(/\s+/g, " ").trim(),
      ref: ref.replace(/\s+/g, " ").trim(),
    };
    const saved = addFinance(input);
    if (!saved) {
      setFormError(L("Rekodi haikuhifadhiwa. Hakikisha umeingia kama msimamizi.", "The record was not saved. Check that you are signed in as an admin."));
      return;
    }
    setAmount("");
    setNote("");
    setRef("");
    setAtInput(toDarInput(Date.now()));
    say(
      kind === "petty_topup" ? "Fedha zimehamishiwa petty cash." : "Rekodi ya fedha imehifadhiwa.",
      kind === "petty_topup" ? "Money moved into petty cash." : "Finance record saved.",
    );
  };

  /* ----- ledger browsing and void ----- */
  const [search, setSearch] = useState("");
  const [kindFilter, setKindFilter] = useState<"all" | FinanceKind>("all");
  const [page, setPage] = useState(1);
  const [voidId, setVoidId] = useState<string | null>(null);
  const [voidReason, setVoidReason] = useState("");
  const [voidError, setVoidError] = useState<string | null>(null);

  const filteredEntries = useMemo(() => {
    const q = search.trim().toLowerCase();
    return entries.filter((e) => {
      if (kindFilter !== "all" && e.kind !== kindFilter) return false;
      if (!q) return true;
      const hay = [
        categoryLabel(e.kind, e.category, "sw"),
        categoryLabel(e.kind, e.category, "en"),
        e.note,
        e.ref,
        e.id,
        e.createdBy,
        String(e.amount),
        ACCOUNT_META[e.account].name.sw,
        ACCOUNT_META[e.account].name.en,
        METHOD_META[e.method].sw,
        METHOD_META[e.method].en,
      ].join(" ").toLowerCase();
      return hay.includes(q);
    });
  }, [entries, kindFilter, search]);

  const pageCount = Math.max(1, Math.ceil(filteredEntries.length / LEDGER_PAGE));
  const safePage = Math.min(page, pageCount);
  const pageRows = filteredEntries.slice((safePage - 1) * LEDGER_PAGE, safePage * LEDGER_PAGE);

  const startVoid = (id: string) => {
    setVoidId(id);
    setVoidReason("");
    setVoidError(null);
  };

  const confirmVoid = (id: string) => {
    const ok = voidFinance(id, voidReason);
    if (!ok) {
      setVoidError(L("Andika sababu (herufi 3+) kwanza.", "Write a reason (3+ characters) first."));
      return;
    }
    setVoidId(null);
    setVoidReason("");
    setVoidError(null);
    say("Rekodi imeghairiwa; haitahesabiwa tena.", "Entry voided; it is no longer counted.");
  };

  /* ----- AI analyst ----- */
  const [aiQ, setAiQ] = useState("");
  const [aiTurns, setAiTurns] = useState<FinanceHistoryTurn[]>([]);
  const [aiBusy, setAiBusy] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);

  useEffect(() => {
    setAiTurns([]);
    setAiError(null);
  }, [preset, entries.length, summary.totalIncome, summary.expenses, summary.deliveredSales, summary.orderCount]);

  const ask = async (prompt?: string) => {
    const q = (prompt ?? aiQ).trim();
    if (!q || aiBusy || q.length > 300) return;
    setAiBusy(true);
    setAiError(null);
    try {
      const ctx = buildFinanceAiContext(summary, entries, lang, langPeriodLabel);
      const reply = await askFinanceAi(q, lang, ctx, aiTurns);
      setAiTurns((prev) => [...prev, { q, a: reply.text }].slice(-4));
      setAiQ("");
    } catch (e) {
      const msg = e instanceof Error ? e.message : "";
      if (msg === "unauthorized") setAiError(L("Kipindi kimeisha au akaunti hii si ya msimamizi. Ingia tena.", "Your session expired or this account is not an admin. Sign in again."));
      else if (msg === "rate_limited") setAiError(L("Umeuliza mara nyingi mno. Subiri kidogo.", "Too many questions in a minute. Wait a moment."));
      else if (e instanceof DOMException && e.name === "AbortError") setAiError(L("Muda wa kujibu umeisha. Jaribu tena.", "The reply timed out. Try again."));
      else setAiError(L("Mchambuzi wa AI hajajibu sasa. Angalia mtandao na ujaribu tena.", "The AI analyst did not answer. Check your connection and try again."));
    } finally {
      setAiBusy(false);
    }
  };

  const latestAi = aiTurns.length ? aiTurns[aiTurns.length - 1].a : "";

  const suggestions = sw
    ? [
        "Eleza faida na hasara ya kipindi hiki kwa ufupi.",
        "Matumizi makubwa ni yapi, na nipunguze vipi?",
        "Angalia petty cash na oda zinazosubiri kufika.",
        "Nipe mambo matatu ya kufanya leo.",
      ]
    : [
        "Explain this period's profit and loss in plain language.",
        "What are the biggest expenses and how can I reduce them?",
        "Check petty cash and pending orders.",
        "Give me three actions to take today.",
      ];

  /* ----- exports ----- */
  const printReport = () => {
    const html = buildFinanceReportHtml({ summary, entries, lang, preset, presetLabel: langPeriodLabel, aiNote: latestAi });
    openPrint(html, L("Ruhusu popup ili kuandika ripoti. Jaribu tena.", "Allow popups to open the report. Try again."));
  };

  const printVoucher = (entry: FinanceEntry) => {
    openPrint(buildVoucherHtml(entry, lang), L("Ruhusu popup ili kuandika stakabadhi. Jaribu tena.", "Allow popups to print the voucher. Try again."));
  };

  const csvIsFiltered = kindFilter !== "all" || search.trim().length > 0;
  const downloadCsv = () => {
    const csv = financeCsv(filteredEntries, lang, csvIsFiltered ? undefined : summary);
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `bongofoodie-fedha-${darDateKey(range.from)}-${darDateKey(range.to - DAY_MS)}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    say("CSV imepakuliwa.", "CSV downloaded.");
  };

  /* ----- chart scales ----- */
  const maxDaily = Math.max(1, ...summary.daily.map((d) => Math.max(d.sales + d.otherIncome, d.expenses)));
  const labelEvery = summary.daily.length <= 10 ? 1 : summary.daily.length <= 20 ? 2 : 5;
  const maxPnl = Math.max(1, summary.totalIncome, summary.expenses);
  const maxFlow = Math.max(1, ...FINANCE_ACCOUNTS.map((id) => Math.max(summary.accounts[id].inflow, summary.accounts[id].outflow)));
  const maxCat = Math.max(1, ...summary.expenseByCategory.map((c) => c.amount));
  const maxDish = Math.max(1, ...summary.topDishes.map((d) => d.revenue || d.qty));
  const sellingPositive = summary.netProfit >= 0;

  const pnlRows: { label: string; amount: number; tone: "in" | "out"; strong?: boolean }[] = [
    { label: L("Mauzo ya oda zilizofika", "Delivered order sales"), amount: summary.deliveredSales, tone: "in" },
    { label: L("Mapato mengine", "Other income"), amount: summary.otherIncome, tone: "in" },
    { label: L("Jumla ya mapato", "Total income"), amount: summary.totalIncome, tone: "in", strong: true },
    { label: L("Jumla ya matumizi", "Total expenses"), amount: summary.expenses, tone: "out" },
    { label: L("Faida halisi", "Net profit"), amount: summary.netProfit, tone: summary.netProfit >= 0 ? "in" : "out", strong: true },
  ];

  return (
    <div className="bfa-fin" data-testid="finance-view">
      <div className="bfa-fin-head">
        <div>
          <span className="bfa-fin-kicker"><Sparkles size={14} aria-hidden="true" /> {L("Fedha na uchambuzi", "Finance & analytics")}</span>
          <h2>{L("Fedha za biashara", "Business finance")}</h2>
          <p>{L("Mauzo ya oda zilizofika, fedha taslimu, Lipa, benki na petty cash — kwenye mfumo mmoja.", "Delivered order sales, cash, Lipa, bank and petty cash — in one place.")}</p>
        </div>
        <div className="bfa-fin-ranges" role="tablist" aria-label={L("Kipindi cha ripoti", "Report period")}>
          {RANGE_PRESETS.map((p) => (
            <button
              key={p}
              type="button"
              role="tab"
              aria-selected={preset === p}
              aria-pressed={preset === p}
              data-active={preset === p}
              onClick={() => setPreset(p)}
            >
              {PRESET_META[p][lang]}
            </button>
          ))}
        </div>
      </div>

      <div className="bfa-fin-toolbar">
        <div className="bfa-fin-toolbar-info">
          <span className="bfa-fin-period"><Receipt size={14} aria-hidden="true" /> <b>{periodLabel}</b></span>
          <span className="bfa-fin-sync" data-ok={financeSynced} data-failed={ordersFailed}>
            <i aria-hidden="true" /> {financeSynced ? L("Wingu limeunganishwa", "Cloud connected") : L("Kifaa hiki pekee", "This device only")}
            {ordersFailed ? ` · ${L("oda za zamani hazipatikani", "older orders unavailable")}` : ""}
          </span>
        </div>
        <div className="bfa-fin-actions">
          <button type="button" className="bfa-fin-btn ghost" onClick={() => setRefreshTick((n) => n + 1)} disabled={fetchingOrders}>
            <RefreshCw size={15} aria-hidden="true" className={fetchingOrders ? "bfa-fin-spin" : undefined} /> {L("Sasisha", "Refresh")}
          </button>
          <button type="button" className="bfa-fin-btn ghost" onClick={printReport}>
            <Printer size={15} aria-hidden="true" /> {L("Ripoti / PDF", "Report / PDF")}
          </button>
          <button type="button" className="bfa-fin-btn ghost" onClick={downloadCsv}>
            <Download size={15} aria-hidden="true" /> CSV
          </button>
        </div>
      </div>

      <motion.section
        className="bfa-fin-hero"
        data-tone={sellingPositive ? "profit" : "loss"}
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.45, ease: EASE }}
      >
        <div className="bfa-fin-hero-main">
          <span>{L("Faida halisi", "Net profit")} · {langPeriodLabel}</span>
          <strong data-testid="fin-net">{tsh(summary.netProfit)}</strong>
          <p>{sellingPositive ? L("Kipindi hiki kinazalisha faida baada ya matumizi yote.", "This period is profitable after all expenses.") : L("Matumizi yamezidi mapato kwenye kipindi hiki.", "Expenses are above income in this period.")}</p>
          <div className="bfa-fin-margin">
            <div className="bfa-fin-margin-top"><span>{L("Margin ya faida", "Profit margin")}</span><b>{summary.totalIncome > 0 ? `${(summary.margin * 100).toFixed(1)}%` : "—"}</b></div>
            <span className="bfa-fin-margin-track" aria-hidden="true">
              <motion.i initial={{ width: 0 }} animate={{ width: `${Math.round(clamp01(summary.margin) * 100)}%` }} transition={{ duration: 0.9, delay: 0.2, ease: EASE }} />
            </span>
          </div>
        </div>
        <div className="bfa-fin-hero-side">
          <div><small>{L("Jumla ya mapato", "Total income")}</small><b>{tsh(summary.totalIncome)}</b></div>
          <div><small>{L("Jumla ya matumizi", "Total expenses")}</small><b>{tsh(summary.expenses)}</b></div>
          <div><small>{L("Salio la petty cash", "Petty cash balance")}</small><b>{tsh(summary.pettyBalance)}</b></div>
          <div><small>{L("Oda zilizofika", "Delivered orders")}</small><b>{summary.orderCount} · {summary.itemsSold} {L("vipande", "items")}</b></div>
        </div>
      </motion.section>

      <div className="bfa-fin-stats">
        <StatCard
          icon={<Receipt size={18} />}
          label={L("Mauzo ya oda", "Delivered sales")}
          value={tsh(summary.deliveredSales)}
          hint={L(`${summary.orderCount} oda · wastani ${tsh(summary.avgTicket)}`, `${summary.orderCount} orders · avg ${tsh(summary.avgTicket)}`)}
          tone="green"
          pct={summary.totalIncome > 0 ? summary.deliveredSales / summary.totalIncome : 0}
          index={0}
        />
        <StatCard
          icon={<Coins size={18} />}
          label={L("Mapato mengine", "Other income")}
          value={tsh(summary.otherIncome)}
          hint={L("Catering, jumla na mapato ya ziada", "Catering, wholesale & extra income")}
          tone="blue"
          pct={summary.totalIncome > 0 ? summary.otherIncome / summary.totalIncome : 0}
          index={1}
        />
        <StatCard
          icon={<ArrowDownRight size={18} />}
          label={L("Matumizi", "Expenses")}
          value={tsh(summary.expenses)}
          hint={L(`Petty cash: ${tsh(summary.pettySpent)}`, `Petty cash: ${tsh(summary.pettySpent)}`)}
          tone="red"
          pct={summary.totalIncome > 0 ? summary.expenses / summary.totalIncome : summary.expenses > 0 ? 1 : 0}
          index={2}
        />
        <StatCard
          icon={<PiggyBank size={18} />}
          label={L("Petty cash", "Petty cash")}
          value={tsh(summary.pettyBalance)}
          hint={L(`+${tsh(summary.pettyIn)} kuingizwa · -${tsh(summary.pettyOut)} kutumika`, `+${tsh(summary.pettyIn)} in · -${tsh(summary.pettyOut)} out`)}
          tone="amber"
          pct={summary.pettyIn > 0 ? summary.pettyBalance / summary.pettyIn : summary.pettyBalance > 0 ? 1 : 0}
          index={3}
        />
      </div>

      <div className="bfa-fin-grid">
        <motion.section
          className="bfa-card bfa-fin-card bfa-fin-chart"
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, delay: 0.08, ease: EASE }}
        >
          <div className="bfa-fin-card-head">
            <div>
              <span className="bfa-fin-kicker"><BarChart3 size={14} aria-hidden="true" /> {L("Mwenendo wa siku", "Daily trend")}</span>
              <h3>{L("Mapato dhidi ya matumizi", "Income vs expenses")}</h3>
            </div>
            <div className="bfa-fin-legend">
              <span><i className="in" aria-hidden="true" /> {L("Mapato", "Income")}</span>
              <span><i className="out" aria-hidden="true" /> {L("Matumizi", "Expenses")}</span>
            </div>
          </div>
          <div
            className="bfa-fin-bars"
            role="img"
            aria-label={L("Chati ya mapato na matumizi kwa siku", "Daily income and expenses chart")}
            style={{ "--cols": summary.daily.length } as CSSProperties}
          >
            {summary.daily.map((d, i) => {
              const income = d.sales + d.otherIncome;
              const incH = income > 0 ? Math.max(4, Math.round((income / maxDaily) * 100)) : 0;
              const expH = d.expenses > 0 ? Math.max(4, Math.round((d.expenses / maxDaily) * 100)) : 0;
              const showLabel = i === 0 || i === summary.daily.length - 1 || i % labelEvery === 0;
              return (
                <div
                  className="bfa-fin-day"
                  key={d.from}
                  title={`${formatDarDate(d.from, lang, false)} · +${tsh(income)} · -${tsh(d.expenses)} · ${d.orders} ${L("oda", "orders")}`}
                >
                  <div className="bfa-fin-col">
                    <motion.span
                      className="bfa-fin-bar in"
                      data-zero={incH === 0}
                      initial={{ height: 0 }}
                      animate={{ height: `${incH}%` }}
                      transition={{ duration: 0.55, delay: 0.02 * i, ease: EASE }}
                    />
                    <motion.span
                      className="bfa-fin-bar out"
                      data-zero={expH === 0}
                      initial={{ height: 0 }}
                      animate={{ height: `${expH}%` }}
                      transition={{ duration: 0.55, delay: 0.02 * i + 0.06, ease: EASE }}
                    />
                  </div>
                  <small>{showLabel ? String(new Date(d.from + DAR_OFFSET).getUTCDate()).padStart(2, "0") : ""}</small>
                </div>
              );
            })}
          </div>
          <p className="bfa-fin-foot">
            {L(`Siku ${summary.daily.length} · mapato ni mauzo ya oda zilizofika pamoja na mapato mengine`, `${summary.daily.length} days · income is delivered order sales plus other income`)}
          </p>
        </motion.section>

        <motion.section
          className="bfa-card bfa-fin-card bfa-fin-pnl"
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, delay: 0.14, ease: EASE }}
        >
          <div className="bfa-fin-card-head">
            <div>
              <span className="bfa-fin-kicker">{sellingPositive ? <TrendingUp size={14} aria-hidden="true" /> : <TrendingDown size={14} aria-hidden="true" />} {L("Faida na hasara", "Profit & loss")}</span>
              <h3>{L("Muhtasari wa kipindi", "Period summary")}</h3>
            </div>
            <span className="bfa-fin-chip">{summary.totalIncome > 0 ? `${(summary.margin * 100).toFixed(1)}%` : "—"}</span>
          </div>
          <div className="bfa-fin-pnl-rows">
            {pnlRows.map((row, i) => (
              <div className="bfa-fin-pnl-row" key={row.label} data-strong={row.strong || undefined} data-tone={row.tone}>
                <div className="bfa-fin-pnl-line">
                  <span>{row.label}</span>
                  <b>{row.amount < 0 ? "" : row.tone === "out" ? "-" : ""}{tsh(Math.abs(row.amount))}</b>
                </div>
                <span className="bfa-fin-meter" aria-hidden="true">
                  <motion.i
                    initial={{ width: 0 }}
                    animate={{ width: `${Math.max(2, Math.round(clamp01(Math.abs(row.amount) / maxPnl) * 100))}%` }}
                    transition={{ duration: 0.65, delay: 0.18 + i * 0.04, ease: EASE }}
                  />
                </span>
              </div>
            ))}
          </div>
          <div className="bfa-fin-split">
            <span><i className="dot cash" aria-hidden="true" /> {L("Cash", "Cash")} <b>{tsh(summary.salesCash)}</b></span>
            <span><i className="dot lipa" aria-hidden="true" /> {L("Lipa", "Lipa")} <b>{tsh(summary.salesLipa)}</b></span>
          </div>
        </motion.section>

        <motion.section
          className="bfa-card bfa-fin-card bfa-fin-accounts"
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, delay: 0.18, ease: EASE }}
        >
          <div className="bfa-fin-card-head">
            <div>
              <span className="bfa-fin-kicker"><Landmark size={14} aria-hidden="true" /> {L("Akaunti", "Accounts")}</span>
              <h3>{L("Pesa ilipoingia na kutoka", "Money in and out")}</h3>
            </div>
          </div>
          <div className="bfa-fin-accounts-grid">
            {FINANCE_ACCOUNTS.map((id) => {
              const flow = summary.accounts[id];
              const Icon = ACC_ICONS[id];
              return (
                <div className="bfa-fin-acc" data-account={id} key={id}>
                  <div className="bfa-fin-acc-head">
                    <span><Icon size={15} aria-hidden="true" /> {ACCOUNT_META[id].name[lang]}</span>
                    <b className={flow.net < 0 ? "neg" : undefined}>{tsh(flow.net)}</b>
                  </div>
                  <div className="bfa-fin-flowrow">
                    <small>{L("In", "In")}</small>
                    <span className="bfa-fin-meter" aria-hidden="true"><motion.i className="in" initial={{ width: 0 }} animate={{ width: `${Math.round(clamp01(flow.inflow / maxFlow) * 100)}%` }} transition={{ duration: 0.6, delay: 0.2, ease: EASE }} /></span>
                    <b>{tsh(flow.inflow)}</b>
                  </div>
                  <div className="bfa-fin-flowrow">
                    <small>{L("Out", "Out")}</small>
                    <span className="bfa-fin-meter" aria-hidden="true"><motion.i className="out" initial={{ width: 0 }} animate={{ width: `${Math.round(clamp01(flow.outflow / maxFlow) * 100)}%` }} transition={{ duration: 0.6, delay: 0.26, ease: EASE }} /></span>
                    <b>{tsh(flow.outflow)}</b>
                  </div>
                </div>
              );
            })}
          </div>
          <p className="bfa-fin-foot">
            {L("Petty cash: fedha zilizoingizwa kutoka akaunti nyingine haziihesabiwi kama mapato; matumizi yake yanahesabiwa.", "Petty cash: top-ups from other accounts are not income; spending from it is an expense.")}
          </p>
        </motion.section>

        <motion.section
          className="bfa-card bfa-fin-card bfa-fin-expenses"
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, delay: 0.22, ease: EASE }}
        >
          <div className="bfa-fin-card-head">
            <div>
              <span className="bfa-fin-kicker"><ArrowDownRight size={14} aria-hidden="true" /> {L("Matumizi", "Expenses")}</span>
              <h3>{L("Yanakwenda wapi?", "Where it goes")}</h3>
            </div>
            <span className="bfa-fin-chip">{tsh(summary.expenses)}</span>
          </div>
          {summary.expenseByCategory.length ? (
            <div className="bfa-fin-cats">
              {summary.expenseByCategory.slice(0, 8).map((c, i) => (
                <div className="bfa-fin-cat" key={c.id}>
                  <div className="bfa-fin-cat-top">
                    <span>{c.name[lang]}</span>
                    <b>{tsh(c.amount)}</b>
                  </div>
                  <span className="bfa-fin-meter" aria-hidden="true">
                    <motion.i initial={{ width: 0 }} animate={{ width: `${Math.max(3, Math.round(clamp01(c.amount / maxCat) * 100))}%` }} transition={{ duration: 0.65, delay: 0.18 + i * 0.04, ease: EASE }} />
                  </span>
                  <small>{c.count} {L("rekodi", "entries")} · {summary.expenses > 0 ? ((c.amount / summary.expenses) * 100).toFixed(1) : "0.0"}% {L("ya matumizi", "of expenses")}</small>
                </div>
              ))}
            </div>
          ) : (
            <div className="bfa-fin-empty"><Coins size={22} aria-hidden="true" /><p>{L("Hakuna matumizi kwenye kipindi hiki.", "No expenses in this period.")}</p></div>
          )}
        </motion.section>

        <motion.section
          className="bfa-card bfa-fin-card bfa-fin-dishes"
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, delay: 0.26, ease: EASE }}
        >
          <div className="bfa-fin-card-head">
            <div>
              <span className="bfa-fin-kicker"><Receipt size={14} aria-hidden="true" /> {L("Vyakula", "Dishes")}</span>
              <h3>{L("Vinavyoongoza", "Top sellers")}</h3>
            </div>
          </div>
          {summary.topDishes.length ? (
            <div className="bfa-fin-dishes-list">
              {summary.topDishes.map((d, i) => (
                <div className="bfa-fin-dish" key={d.id}>
                  <span className="bfa-fin-rank">{i + 1}</span>
                  <div className="bfa-fin-dish-main">
                    <span><b>{d.name[lang]}</b><small>{d.qty} {L("vipande", "items")}</small></span>
                    <div className="bfa-fin-dish-bar">
                      <motion.i
                        initial={{ width: 0 }}
                        animate={{ width: `${Math.max(4, Math.round(clamp01((d.revenue || d.qty) / maxDish) * 100))}%` }}
                        transition={{ duration: 0.6, delay: 0.18 + i * 0.05, ease: EASE }}
                      />
                    </div>
                  </div>
                  <b className="bfa-fin-dish-val">{d.revenue > 0 ? tsh(d.revenue) : "—"}</b>
                </div>
              ))}
            </div>
          ) : (
            <div className="bfa-fin-empty"><Receipt size={22} aria-hidden="true" /><p>{L("Hakuna oda zilizofika kwenye kipindi hiki.", "No delivered orders in this period.")}</p></div>
          )}
          {pendingNote && (
            <p className="bfa-fin-alert"><AlertTriangle size={14} aria-hidden="true" /> {pendingNote}</p>
          )}
        </motion.section>

        <motion.section
          className="bfa-card bfa-fin-card bfa-fin-ai"
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, delay: 0.3, ease: EASE }}
        >
          <div className="bfa-fin-card-head">
            <div>
              <span className="bfa-fin-kicker"><Bot size={14} aria-hidden="true" /> {L("Mchambuzi wa AI", "AI analyst")}</span>
              <h3>{L("Uliza kuhusu fedha zako", "Ask about your numbers")}</h3>
            </div>
            <span className="bfa-fin-chip"><Sparkles size={12} aria-hidden="true" /> {L("Msimamizi pekee", "Admin only")}</span>
          </div>
          <p className="bfa-fin-ai-intro">
            {L("AI inasoma muhtasari wa kipindi hiki (bila majina au namba za wateja) na kukupa muhtasari na mapendekezo.", "The analyst reads this period's summary (no customer names or phone numbers) and gives you a briefing and practical suggestions.")}
          </p>
          <div className="bfa-fin-chips">
            {suggestions.map((s) => (
              <button type="button" key={s} onClick={() => void ask(s)} disabled={aiBusy}>{s}</button>
            ))}
          </div>
          {aiTurns.length > 0 && (
            <div className="bfa-fin-ai-log" aria-live="polite" data-testid="fin-ai-log">
              {aiTurns.slice(-2).map((turn, i) => (
                <div className="bfa-fin-ai-turn" key={`${aiTurns.length}-${i}`}>
                  <small>{L("Wewe", "You")}: {turn.q}</small>
                  <p>{turn.a}</p>
                </div>
              ))}
            </div>
          )}
          {aiError && <p className="bfa-fin-error" role="alert"><AlertTriangle size={14} aria-hidden="true" /> {aiError}</p>}
          <form className="bfa-fin-ask" onSubmit={(e) => { e.preventDefault(); void ask(); }}>
            <label className="bfa-fin-sr" htmlFor="fin-ai-q">{L("Swali kuhusu fedha", "Question about the numbers")}</label>
            <input
              id="fin-ai-q"
              className="bfa-fin-input"
              type="text"
              value={aiQ}
              onChange={(e) => setAiQ(e.target.value)}
              maxLength={300}
              disabled={aiBusy}
              placeholder={L("Mfano: kwa nini faida imepungua?", "e.g. Why did profit drop?")}
            />
            <button className="bfa-fin-btn dark" type="submit" disabled={aiBusy || !aiQ.trim()}>
              {aiBusy ? <RefreshCw size={15} className="bfa-fin-spin" aria-hidden="true" /> : <Send size={15} aria-hidden="true" />}
              {aiBusy ? L("Inachambua...", "Analysing...") : L("Uliza", "Ask")}
            </button>
          </form>
          {aiTurns.length > 0 && (
            <div className="bfa-fin-ai-foot">
              <small>{L(`Jibu la mwisho litaingizwa kwenye ripoti unayochapisha.`, "The latest answer is included in the report you print.")}</small>
              <button type="button" className="bfa-fin-link" onClick={() => { setAiTurns([]); setAiError(null); }}>
                <X size={13} aria-hidden="true" /> {L("Futa mazungumzo", "Clear chat")}
              </button>
            </div>
          )}
        </motion.section>
      </div>

      <motion.section
        className="bfa-card bfa-fin-card bfa-fin-ledger"
        initial={{ opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4, delay: 0.34, ease: EASE }}
      >
        <div className="bfa-fin-ledger-head">
          <div>
            <span className="bfa-fin-kicker"><Receipt size={14} aria-hidden="true" /> {L("Daftari la fedha", "Finance ledger")}</span>
            <h3>{L("Rekodi za fedha", "Money records")} <em data-testid="fin-ledger-count">{entries.length}</em></h3>
          </div>
          <div className="bfa-fin-ledger-tools">
            <label className="bfa-fin-search">
              <Search size={15} aria-hidden="true" />
              <span className="bfa-fin-sr">{L("Tafuta rekodi", "Search records")}</span>
              <input
                type="search"
                value={search}
                onChange={(e) => { setSearch(e.target.value); setPage(1); }}
                placeholder={L("Tafuta kategoria, kumbukumbu, maelezo...", "Search category, reference, note...")}
              />
            </label>
            <label className="bfa-fin-select-wrap">
              <span className="bfa-fin-sr">{L("Chuja kwa aina", "Filter by kind")}</span>
              <select
                className="bfa-fin-input"
                value={kindFilter}
                onChange={(e) => { setKindFilter(e.target.value as "all" | FinanceKind); setPage(1); }}
              >
                <option value="all">{L("Aina zote", "All kinds")}</option>
                {FINANCE_KINDS.map((k) => <option value={k} key={k}>{KIND_META[k].name[lang]}</option>)}
              </select>
            </label>
          </div>
        </div>

        <div className="bfa-fin-entry-grid">
          <form className="bfa-fin-form" onSubmit={submitEntry} noValidate>
            <div className="bfa-fin-form-head">
              <h4><Plus size={16} aria-hidden="true" /> {L("Rekodi mpya", "New record")}</h4>
              <p>{KIND_META[kind].hint[lang]}</p>
            </div>
            <div className="bfa-fin-kinds" role="group" aria-label={L("Aina ya rekodi", "Record kind")}>
              {FINANCE_KINDS.map((k) => (
                <button
                  type="button"
                  key={k}
                  data-kind={k}
                  data-active={kind === k}
                  aria-pressed={kind === k}
                  className="bfa-fin-kind"
                  onClick={() => switchKind(k)}
                >
                  {KIND_META[k].name[lang]}
                </button>
              ))}
            </div>
            <div className="bfa-fin-fields">
              <label className="bfa-fin-field">
                <span>{L("Kiasi", "Amount")}</span>
                <div className="bfa-fin-money">
                  <i>TSh</i>
                  <input
                    className="bfa-fin-input"
                    type="number"
                    inputMode="numeric"
                    min={1}
                    step={1}
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    placeholder="0"
                    aria-invalid={formError ? true : undefined}
                  />
                </div>
              </label>
              <label className="bfa-fin-field">
                <span>{L("Kategoria", "Category")}</span>
                <select className="bfa-fin-input" value={category} onChange={(e) => setCategory(e.target.value)}>
                  {categoriesFor(kind).map((c) => <option key={c.id} value={c.id}>{c.name[lang]}</option>)}
                </select>
              </label>
              <label className="bfa-fin-field">
                <span>{kind === "petty_topup" ? L("Kutoka akaunti", "From account") : L("Akaunti", "Account")}</span>
                <select
                  className="bfa-fin-input"
                  value={account}
                  disabled={kind === "petty_spend"}
                  onChange={(e) => switchAccount(e.target.value as FinanceAccount)}
                >
                  {accountsFor(kind).map((a) => <option key={a} value={a}>{ACCOUNT_META[a].name[lang]}</option>)}
                </select>
              </label>
              <label className="bfa-fin-field">
                <span>{L("Njia ya malipo", "Payment method")}</span>
                <select className="bfa-fin-input" value={method} onChange={(e) => setMethod(e.target.value as FinanceMethod)}>
                  {methodsFor(kind, account).map((m) => <option key={m} value={m}>{METHOD_META[m][lang]}</option>)}
                </select>
              </label>
              <label className="bfa-fin-field">
                <span>{L("Tarehe na saa", "Date & time")}</span>
                <input className="bfa-fin-input" type="datetime-local" value={atInput} onChange={(e) => setAtInput(e.target.value)} />
              </label>
              <label className="bfa-fin-field">
                <span>{L("Kumbukumbu", "Reference")}</span>
                <input className="bfa-fin-input" type="text" maxLength={48} value={ref} onChange={(e) => setRef(e.target.value)} placeholder={L("Namba ya risiti", "Receipt number")} />
              </label>
              <label className="bfa-fin-field bfa-fin-wide">
                <span>{L("Maelezo", "Note")}</span>
                <input className="bfa-fin-input" type="text" maxLength={240} value={note} onChange={(e) => setNote(e.target.value)} placeholder={L("Mfano: unga na nyanya sokoni", "e.g. flour and tomatoes at the market")} />
              </label>
            </div>
            {formError && <p className="bfa-fin-error" role="alert"><AlertTriangle size={14} aria-hidden="true" /> {formError}</p>}
            <button className="bfa-fin-btn dark bfa-fin-save" type="submit">
              <Plus size={16} aria-hidden="true" /> {L("Hifadhi rekodi", "Save record")}
            </button>
          </form>

          <div className="bfa-fin-ledger-list" data-testid="fin-ledger-list">
            {pageRows.length ? pageRows.map((e) => {
              const signed = e.kind === "income" ? 1 : e.kind === "petty_topup" ? 0 : -1;
              return (
                <article className="bfa-fin-row" data-kind={e.kind} data-void={!!e.voidedAt} key={e.id}>
                  <div className="bfa-fin-row-head">
                    <div className="bfa-fin-row-main">
                      <div className="bfa-fin-row-top">
                        <span className="bfa-fin-badge" data-kind={e.kind}>{KIND_META[e.kind].name[lang]}</span>
                        <b>{categoryLabel(e.kind, e.category, lang)}</b>
                        <span className={`bfa-fin-amount ${signed > 0 ? "pos" : signed < 0 ? "neg" : "move"}`}>
                          {signed > 0 ? "+" : signed < 0 ? "-" : ""}{tsh(e.amount)}
                        </span>
                      </div>
                      <div className="bfa-fin-row-meta">
                        <span>{formatDarDateTime(e.at, lang)}</span>
                        <span>{e.kind === "petty_topup" ? `${ACCOUNT_META[e.account].name[lang]} → ${ACCOUNT_META.petty.name[lang]}` : ACCOUNT_META[e.account].name[lang]}</span>
                        <span>{METHOD_META[e.method][lang]}</span>
                        {e.ref && <span>#{e.ref}</span>}
                      </div>
                      {e.note && <p className="bfa-fin-row-note">{e.note}</p>}
                      {e.voidedAt !== null && (
                        <p className="bfa-fin-void-note">
                          {L("Imeghairiwa", "Voided")} · {formatDarDateTime(e.voidedAt, lang)} · {e.voidReason}
                        </p>
                      )}
                    </div>
                    <div className="bfa-fin-row-actions">
                      <button
                        type="button"
                        className="bfa-fin-mini"
                        onClick={() => printVoucher(e)}
                        aria-label={L("Chapisha stakabadhi", "Print voucher")}
                        title={L("Chapisha stakabadhi", "Print voucher")}
                      >
                        <Printer size={14} aria-hidden="true" />
                      </button>
                      {e.voidedAt === null && voidId !== e.id && (
                        <button
                          type="button"
                          className="bfa-fin-mini danger"
                          onClick={() => startVoid(e.id)}
                          aria-label={L("Ghairi rekodi", "Void entry")}
                          title={L("Ghairi rekodi (haiondolewi)", "Void entry (kept for audit)")}
                        >
                          <X size={14} aria-hidden="true" />
                        </button>
                      )}
                    </div>
                  </div>
                  {voidId === e.id && (
                    <div className="bfa-fin-void">
                      <label className="bfa-fin-sr" htmlFor={`void-${e.id}`}>{L("Sababu ya kughairi", "Reason for voiding")}</label>
                      <input
                        id={`void-${e.id}`}
                        className="bfa-fin-input"
                        type="text"
                        autoFocus
                        maxLength={160}
                        value={voidReason}
                        onChange={(ev) => { setVoidReason(ev.target.value); setVoidError(null); }}
                        placeholder={L("Kwa nini unaghairi? (herufi 3+)", "Why void it? (3+ characters)")}
                      />
                      <button type="button" className="bfa-fin-btn danger" onClick={() => confirmVoid(e.id)}>
                        <Check size={14} aria-hidden="true" /> {L("Ghairi", "Void")}
                      </button>
                      <button type="button" className="bfa-fin-btn ghost" onClick={() => { setVoidId(null); setVoidError(null); }}>
                        {L("Acha", "Cancel")}
                      </button>
                      {voidError && <span className="bfa-fin-error" role="alert">{voidError}</span>}
                    </div>
                  )}
                </article>
              );
            }) : (
              <div className="bfa-fin-empty bfa-fin-empty-list">
                <Receipt size={26} aria-hidden="true" />
                <p>{entries.length ? L("Hakuna rekodi inayolingana na utafutaji huu.", "No records match this search.") : L("Bado hakuna rekodi za fedha. Ongeza ya kwanza kwenye fomu.", "No finance records yet. Add the first one in the form.")}</p>
              </div>
            )}
          </div>
        </div>

        {pageCount > 1 && (
          <div className="bfa-fin-pages">
            <button type="button" className="bfa-fin-btn ghost" onClick={() => setPage(Math.max(1, safePage - 1))} disabled={safePage <= 1} aria-label={L("Ukurasa uliopita", "Previous page")}>
              <ChevronLeft size={15} aria-hidden="true" /> {L("Nyuma", "Prev")}
            </button>
            <span>
              {L("Ukurasa", "Page")} <b>{safePage}</b> / {pageCount} · {(safePage - 1) * LEDGER_PAGE + 1}–{Math.min(filteredEntries.length, safePage * LEDGER_PAGE)} {L("ya", "of")} {filteredEntries.length}
            </span>
            <button type="button" className="bfa-fin-btn ghost" onClick={() => setPage(Math.min(pageCount, safePage + 1))} disabled={safePage >= pageCount} aria-label={L("Ukurasa unaofuata", "Next page")}>
              {L("Mbele", "Next")} <ChevronRight size={15} aria-hidden="true" />
            </button>
          </div>
        )}
      </motion.section>
    </div>
  );
}
