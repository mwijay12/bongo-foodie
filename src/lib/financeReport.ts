import {
  ACCOUNT_META,
  categoryLabel,
  DAY_MS,
  FINANCE_ACCOUNTS,
  formatDarDate,
  formatDarDateTime,
  KIND_META,
  METHOD_META,
  PRESET_META,
  type FinanceAccount,
  type FinanceEntry,
  type FinanceSummary,
  type RangePreset,
} from "./finance";

type Lang = "sw" | "en";

const esc = (v: unknown): string =>
  String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c] ?? c);

const money = (n: number): string => `TSh ${n < 0 ? "-" : ""}${Math.round(Math.abs(n)).toLocaleString("en-US")}`;
const pct = (n: number): string => `${(n * 100).toFixed(1)}%`;

const REPORT_CSS = `
  *{box-sizing:border-box}
  html,body{margin:0;padding:0;background:#eef0ec;color:#17201b;font-family:"Segoe UI",Arial,Helvetica,sans-serif;-webkit-print-color-adjust:exact;print-color-adjust:exact}
  .tools{position:sticky;top:0;z-index:5;display:flex;gap:10px;justify-content:center;padding:12px;background:#17201b}
  .tools button{border:0;border-radius:999px;padding:10px 22px;font-weight:700;font-size:14px;cursor:pointer;background:#ffd54a;color:#17201b}
  .tools button.ghost{background:transparent;color:#fff;border:1px solid rgba(255,255,255,.35)}
  .page{max-width:940px;margin:22px auto;background:#fff;border-radius:18px;padding:34px 38px;box-shadow:0 18px 60px rgba(23,32,27,.13)}
  .brand{display:flex;justify-content:space-between;gap:20px;align-items:flex-start;border-bottom:3px solid #17201b;padding-bottom:16px}
  .logo{font-size:23px;font-weight:900;letter-spacing:.14em;line-height:1}
  .logo small{display:block;font-size:9px;letter-spacing:.28em;font-weight:700;color:#657069;margin-top:6px}
  .doc-title{text-align:right}
  .doc-title h1{font-size:22px;margin:0 0 5px;text-transform:uppercase;letter-spacing:.06em}
  .doc-title p{margin:2px 0;font-size:11px;color:#657069}
  .hero{margin-top:22px;border-radius:16px;padding:22px 24px;background:#17201b;color:#fff;display:flex;justify-content:space-between;gap:20px;align-items:center}
  .hero small{display:block;font-size:10px;letter-spacing:.16em;text-transform:uppercase;color:#b8c5bb;font-weight:700}
  .hero strong{display:block;font-size:34px;margin-top:5px;letter-spacing:-.02em}
  .hero .side{text-align:right;font-size:12px;line-height:1.7;color:#d8e2da}
  .hero .profit-pos strong{color:#7ee2b0}.hero .profit-neg strong{color:#ff8f7d}
  .kpis{display:grid;grid-template-columns:repeat(4,1fr);gap:10px;margin-top:14px}
  .kpi{border:1px solid #dde4de;border-radius:12px;padding:12px 13px;background:#f8faf7}
  .kpi span{display:block;font-size:9px;letter-spacing:.1em;text-transform:uppercase;color:#6a756d;font-weight:800}
  .kpi b{display:block;font-size:16px;margin-top:4px;letter-spacing:-.01em}
  .kpi small{display:block;color:#68746c;font-size:10px;margin-top:3px}
  h2{font-size:13px;text-transform:uppercase;letter-spacing:.09em;margin:26px 0 10px;color:#17201b}
  table{width:100%;border-collapse:collapse;font-size:11.5px}
  th{text-align:left;font-size:9px;text-transform:uppercase;letter-spacing:.08em;color:#657069;border-bottom:2px solid #17201b;padding:7px 6px}
  td{padding:7px 6px;border-bottom:1px solid #e3e8e3;vertical-align:top}
  td.num,th.num{text-align:right;white-space:nowrap;font-variant-numeric:tabular-nums}
  tr.total td{font-weight:800;border-top:2px solid #17201b;border-bottom:0}
  .bar{height:6px;border-radius:99px;background:#e8ece8;overflow:hidden;min-width:70px}
  .bar i{display:block;height:100%;border-radius:99px;background:#17201b}
  .two{display:grid;grid-template-columns:1fr 1fr;gap:20px}
  .note{border-left:4px solid #d5a10b;background:#fbf6e3;padding:13px 15px;border-radius:0 10px 10px 0;font-size:12px;line-height:1.55;white-space:pre-wrap}
  .muted{color:#657069}.small{font-size:10px}
  .badge{display:inline-block;border-radius:99px;padding:2px 8px;font-size:9px;font-weight:800;text-transform:uppercase;letter-spacing:.05em;background:#e8efe9;color:#24452f}
  .badge.expense{background:#ffede9;color:#9e2d18}.badge.petty{background:#fff3dc;color:#7d5100}.badge.void{background:#ececec;color:#666;text-decoration:line-through}
  .sign{display:grid;grid-template-columns:1fr 1fr;gap:40px;margin-top:34px}
  .sign div{border-top:1px solid #17201b;padding-top:7px;font-size:10px;color:#657069}
  .footer{margin-top:26px;border-top:1px solid #dde4de;padding-top:12px;display:flex;justify-content:space-between;gap:16px;color:#748078;font-size:9.5px}
  .voucher{max-width:660px}
  .voucher .amount{margin-top:20px;border:2px dashed #17201b;border-radius:14px;padding:18px;text-align:center}
  .voucher .amount span{display:block;font-size:9px;letter-spacing:.16em;text-transform:uppercase;color:#657069;font-weight:800}
  .voucher .amount strong{display:block;font-size:31px;margin-top:5px}
  .voucher .meta{display:grid;grid-template-columns:1fr 1fr;gap:0 24px;margin-top:16px}
  .voucher .meta div{padding:9px 0;border-bottom:1px solid #e3e8e3}
  .voucher .meta span{display:block;font-size:9px;letter-spacing:.1em;text-transform:uppercase;color:#657069;font-weight:800}
  .voucher .meta b{display:block;font-size:12.5px;margin-top:3px;font-weight:650}
  @media(max-width:700px){.page{margin:0;border-radius:0;padding:22px 18px}.kpis{grid-template-columns:1fr 1fr}.two{grid-template-columns:1fr}.hero{flex-direction:column;align-items:flex-start}.hero .side{text-align:left}}
  @media print{
    html,body{background:#fff}
    .tools{display:none!important}
    .page{box-shadow:none;border-radius:0;margin:0;max-width:none;padding:0}
    h2{break-after:avoid}
    table,.kpi,.hero,.note,.sign{break-inside:avoid}
    tr{break-inside:avoid}
  }
`;

function doc(title: string, body: string, closeLabel: string): string {
  return `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(title)}</title><style>${REPORT_CSS}</style></head><body>
    <div class="tools"><button onclick="window.print()">${esc(closeLabel)}</button><button class="ghost" onclick="window.close()">✕</button></div>
    ${body}
  </body></html>`;
}

function brand(lang: Lang, title: string, sub: string, meta: string[]): string {
  const sw = lang === "sw";
  return `<div class="brand">
    <div class="logo">BONGOFOODIE<small>${sw ? "JIKO LA DAR ES SALAAM" : "DAR ES SALAAM KITCHEN"}</small></div>
    <div class="doc-title"><h1>${esc(title)}</h1><p>${esc(sub)}</p>${meta.map((m) => `<p>${esc(m)}</p>`).join("")}</div>
  </div>`;
}

function kindBadge(entry: FinanceEntry, lang: Lang): string {
  const cls = entry.kind === "income" ? "" : entry.kind === "expense" ? " expense" : " petty";
  return `<span class="badge${cls}${entry.voidedAt ? " void" : ""}">${esc(KIND_META[entry.kind].name[lang])}</span>`;
}

function flowText(entry: FinanceEntry, lang: Lang): string {
  if (entry.kind === "petty_topup") return `${ACCOUNT_META[entry.account].name[lang]} → ${ACCOUNT_META.petty.name[lang]}`;
  return ACCOUNT_META[entry.account].name[lang];
}

function signBlock(lang: Lang): string {
  const sw = lang === "sw";
  return `<div class="sign"><div>${sw ? "Imeandaliwa na / Msimamizi" : "Prepared by / Admin"}</div><div>${sw ? "Imepokelewa na / Mkaguzi" : "Received by / Reviewer"}</div></div>`;
}

export interface ReportOptions {
  summary: FinanceSummary;
  entries: FinanceEntry[];
  lang: Lang;
  preset: RangePreset;
  presetLabel?: string;
  aiNote?: string;
}

export function buildFinanceReportHtml({ summary, entries, lang, preset, presetLabel, aiNote }: ReportOptions): string {
  const sw = lang === "sw";
  const t = (a: string, b: string) => (sw ? a : b);
  const periodText = `${formatDarDate(summary.from, lang)} – ${formatDarDate(summary.to - DAY_MS, lang)}`;
  const active = entries.filter((e) => e.at >= summary.from && e.at < summary.to).sort((a, b) => a.at - b.at);
  const periodEntries = active;
  const salesLabel = t("Mauzo ya oda zilizofika", "Delivered order sales");
  const expenseTotal = summary.expenses;
  const maxExpense = Math.max(1, ...summary.expenseByCategory.map((c) => c.amount));
  const netPct = summary.margin;
  const heroClass = summary.netProfit >= 0 ? "profit-pos" : "profit-neg";
  const title = t("Ripoti ya Fedha", "Finance Report");
  const subtitle = `${presetLabel ?? PRESET_META[preset][lang]} · ${periodText}`;

  const kpi = (label: string, value: string, small = "") =>
    `<div class="kpi"><span>${esc(label)}</span><b>${esc(value)}</b>${small ? `<small>${esc(small)}</small>` : ""}</div>`;

  const kpis = `<div class="kpis">
    ${kpi(salesLabel, money(summary.deliveredSales), t(`${summary.orderCount} oda · wastani ${money(summary.avgTicket)}`, `${summary.orderCount} orders · avg ${money(summary.avgTicket)}`))}
    ${kpi(t("Mapato mengine", "Other income"), money(summary.otherIncome), t("Catering, jumla na mengine", "Catering, wholesale & others"))}
    ${kpi(t("Jumla ya mapato", "Total income"), money(summary.totalIncome), "")}
    ${kpi(t("Matumizi", "Expenses"), money(summary.expenses), t(`Petty: ${money(summary.pettySpent)}`, `Petty: ${money(summary.pettySpent)}`))}
    ${kpi(t("Faida halisi", "Net profit"), money(summary.netProfit), t(`Margin ${pct(netPct)}`, `Margin ${pct(netPct)}`))}
    ${kpi(t("Salio la petty cash", "Petty cash balance"), money(summary.pettyBalance), t(`+${money(summary.pettyIn)} / -${money(summary.pettyOut)}`, `+${money(summary.pettyIn)} / -${money(summary.pettyOut)}`))}
    ${kpi(t("Oda zinasubiri kufika", "Orders awaiting delivery"), String(summary.pendingOrders), t("Hazijahesabiwa kama mauzo bado", "Not counted as sales yet"))}
  </div>`;

  const pnl = `<table>
    <thead><tr><th>${esc(t("Kipengele", "Line"))}</th><th class="num">${esc(t("Kiasi", "Amount"))}</th><th class="num">${esc(t("% ya mapato", "% of income"))}</th></tr></thead>
    <tbody>
      <tr><td>${esc(salesLabel)}</td><td class="num">${esc(money(summary.deliveredSales))}</td><td class="num">${summary.totalIncome ? pct(summary.deliveredSales / summary.totalIncome) : "—"}</td></tr>
      <tr><td>${esc(t("Mauzo ya cash", "Cash sales"))}</td><td class="num">${esc(money(summary.salesCash))}</td><td class="num"></td></tr>
      <tr><td>${esc(t("Mauzo ya Lipa", "Lipa sales"))}</td><td class="num">${esc(money(summary.salesLipa))}</td><td class="num"></td></tr>
      <tr><td>${esc(t("Mapato mengine", "Other income"))}</td><td class="num">${esc(money(summary.otherIncome))}</td><td class="num"></td></tr>
      <tr class="total"><td>${esc(t("Jumla ya mapato", "Total income"))}</td><td class="num">${esc(money(summary.totalIncome))}</td><td class="num">100%</td></tr>
      <tr><td>${esc(t("Matumizi ya kawaida", "Direct expenses"))}</td><td class="num">-${esc(money(summary.directExpenses).replace("TSh ", "TSh "))}</td><td class="num"></td></tr>
      <tr><td>${esc(t("Matumizi ya petty cash", "Petty cash spending"))}</td><td class="num">-${esc(money(summary.pettySpent).replace("TSh ", "TSh "))}</td><td class="num"></td></tr>
      <tr><td><b>${esc(t("Jumla ya matumizi", "Total expenses"))}</b></td><td class="num"><b>-${esc(money(expenseTotal))}</b></td><td class="num">${summary.totalIncome ? pct(expenseTotal / summary.totalIncome) : "—"}</td></tr>
      <tr class="total"><td>${esc(t("Faida halisi", "Net profit"))}</td><td class="num">${esc(money(summary.netProfit))}</td><td class="num">${pct(netPct)}</td></tr>
    </tbody>
  </table>`;

  const accountRows = FINANCE_ACCOUNTS.map((id: FinanceAccount) => {
    const a = summary.accounts[id];
    return `<tr><td><b>${esc(ACCOUNT_META[id].name[lang])}</b></td><td class="num">${esc(money(a.inflow))}</td><td class="num">-${esc(money(a.outflow))}</td><td class="num"><b>${esc(money(a.net))}</b></td></tr>`;
  }).join("");
  const accountsTable = `<table>
    <thead><tr><th>${esc(t("Akaunti", "Account"))}</th><th class="num">${esc(t("Fedha zilizoingia", "Money in"))}</th><th class="num">${esc(t("Fedha zilizotoka", "Money out"))}</th><th class="num">${esc(t("Salio la kipindi", "Period net"))}</th></tr></thead>
    <tbody>${accountRows}</tbody>
  </table>
  <p class="muted small">${esc(t("Salio la petty cash ni la jumla tangu mwanzo, si la kipindi pekee. Uhamishaji wa petty hauingii kama mapato wala matumizi.", "Petty cash balance is all-time, not just this period. Petty top-ups count as neither income nor an expense."))}</p>`;

  const expenseBars = summary.expenseByCategory.length
    ? summary.expenseByCategory
        .map((c) => {
          const width = Math.max(2, Math.round((c.amount / maxExpense) * 100));
          return `<tr><td>${esc(c.name[lang])}</td><td class="num">${c.count}</td><td class="num">${esc(money(c.amount))}</td><td style="width:32%"><div class="bar"><i style="width:${width}%"></i></div></td></tr>`;
        })
        .join("")
    : `<tr><td colspan="4" class="muted">${esc(t("Hakuna matumizi kwenye kipindi hiki.", "No expenses in this period."))}</td></tr>`;
  const expenseTable = `<table>
    <thead><tr><th>${esc(t("Kategoria", "Category"))}</th><th class="num">${esc(t("Idadi", "Count"))}</th><th class="num">${esc(t("Kiasi", "Amount"))}</th><th>${esc(t("Sehemu", "Share"))}</th></tr></thead>
    <tbody>${expenseBars}</tbody>
  </table>`;

  const dayRows = summary.daily
    .filter((d) => d.sales || d.otherIncome || d.expenses)
    .map((d) => `<tr><td>${esc(formatDarDate(d.from, lang, false))}</td><td class="num">${d.orders}</td><td class="num">${esc(money(d.sales))}</td><td class="num">${esc(money(d.otherIncome))}</td><td class="num">-${esc(money(d.expenses))}</td><td class="num"><b>${esc(money(d.net))}</b></td></tr>`)
    .join("");
  const dailyTable = dayRows
    ? `<table><thead><tr><th>${esc(t("Siku", "Day"))}</th><th class="num">${esc(t("Oda", "Orders"))}</th><th class="num">${esc(t("Mauzo", "Sales"))}</th><th class="num">${esc(t("Mapato mengine", "Other income"))}</th><th class="num">${esc(t("Matumizi", "Expenses"))}</th><th class="num">${esc(t("Halisi", "Net"))}</th></tr></thead><tbody>${dayRows}</tbody></table>`
    : `<p class="muted small">${esc(t("Hakuna mienendo ya siku kwenye kipindi hiki.", "No daily activity in this period."))}</p>`;

  const dishRows = summary.topDishes.length
    ? summary.topDishes
        .map((d, i) => `<tr><td>${i + 1}</td><td>${esc(d.name[lang])}</td><td class="num">${d.qty}</td><td class="num">${d.revenue ? esc(money(d.revenue)) : "—"}</td></tr>`)
        .join("")
    : `<tr><td colspan="4" class="muted">${esc(t("Hakuna oda zilizofika kwenye kipindi hiki.", "No delivered orders in this period."))}</td></tr>`;
  const dishTable = `<table><thead><tr><th>#</th><th>${esc(t("Chakula", "Dish"))}</th><th class="num">${esc(t("Idadi", "Qty"))}</th><th class="num">${esc(t("Thamani", "Value"))}</th></tr></thead><tbody>${dishRows}</tbody></table>`;

  const ledgerRows = periodEntries.length
    ? periodEntries
        .map((e) => `<tr>
          <td style="white-space:nowrap">${esc(formatDarDateTime(e.at, lang))}</td>
          <td>${kindBadge(e, lang)}</td>
          <td>${esc(categoryLabel(e.kind, e.category, lang))}</td>
          <td>${esc(flowText(e, lang))}</td>
          <td>${esc(e.ref || "—")}${e.note ? `<div class="muted small">${esc(e.note)}</div>` : ""}${e.voidedAt ? `<div class="muted small">${esc(t("Imeghairiwa", "Voided"))}: ${esc(e.voidReason)}</div>` : ""}</td>
          <td class="num">${esc(money(e.kind === "expense" || e.kind === "petty_spend" ? -e.amount : e.amount))}</td>
        </tr>`)
        .join("")
    : `<tr><td colspan="6" class="muted">${esc(t("Hakuna rekodi za fedha kwenye kipindi hiki.", "No ledger entries in this period."))}</td></tr>`;
  const ledger = `<table>
    <thead><tr><th>${esc(t("Tarehe", "Date"))}</th><th>${esc(t("Aina", "Kind"))}</th><th>${esc(t("Kategoria", "Category"))}</th><th>${esc(t("Akaunti", "Account"))}</th><th>${esc(t("Maelezo", "Details"))}</th><th class="num">${esc(t("Kiasi", "Amount"))}</th></tr></thead>
    <tbody>${ledgerRows}</tbody>
  </table>`;

  const aiBlock = aiNote?.trim()
    ? `<h2>${esc(t("Maoni ya mchambuzi wa AI", "AI analyst note"))}</h2><div class="note">${esc(aiNote.trim())}</div><p class="muted small">${esc(t("Maoni ya AI yanatokana na muhtasari wa kipindi hiki. Hakiki kabla ya maamuzi ya fedha.", "AI notes are based on this period's summary. Review them before making financial decisions."))}</p>`
    : "";

  const body = `<div class="page">
    ${brand(lang, title, subtitle, [t(`Imetengenezwa: ${formatDarDateTime(summary.generatedAt, lang)}`, `Generated: ${formatDarDateTime(summary.generatedAt, lang)}`)])}
    <div class="hero ${heroClass}">
      <div><small>${esc(t("Faida halisi ya kipindi", "Net profit for the period"))}</small><strong>${esc(money(summary.netProfit))}</strong></div>
      <div class="side">${esc(t("Margin", "Margin"))}: <b>${pct(netPct)}</b><br>${esc(t("Mapato", "Income"))}: ${esc(money(summary.totalIncome))}<br>${esc(t("Matumizi", "Expenses"))}: ${esc(money(summary.expenses))}<br>${esc(t("Rekodi hai", "Active entries"))}: ${summary.activeEntries}</div>
    </div>
    ${kpis}
    <h2>${esc(t("Faida na hasara", "Profit & loss"))}</h2>
    ${pnl}
    <div class="two">
      <div><h2>${esc(t("Mtiririko wa akaunti", "Account flows"))}</h2>${accountsTable}</div>
      <div><h2>${esc(t("Matumizi kwa kategoria", "Expenses by category"))}</h2>${expenseTable}</div>
    </div>
    <h2>${esc(t("Mwenendo wa siku", "Daily activity"))}</h2>
    ${dailyTable}
    <h2>${esc(t("Vyakula vinavyoongoza", "Top dishes"))}</h2>
    ${dishTable}
    ${aiBlock}
    <h2>${esc(t("Daftari la fedha", "Finance ledger"))}</h2>
    ${ledger}
    ${signBlock(lang)}
    <div class="footer"><span>BongoFoodie · ${esc(t("Ripoti ya ndani ya biashara", "Internal business report"))}</span><span>${esc(t("Kipindi", "Period"))}: ${esc(periodText)}</span></div>
  </div>`;
  return doc(`${title} — BongoFoodie`, body, t("Chapisha / Hifadhi PDF", "Print / Save as PDF"));
}

export function buildVoucherHtml(entry: FinanceEntry, lang: Lang): string {
  const sw = lang === "sw";
  const t = (a: string, b: string) => (sw ? a : b);
  const title = entry.kind === "income" ? t("Stakabadhi ya Mapato", "Income Voucher") : entry.kind === "petty_topup" ? t("Stakabadhi ya Uhamishaji", "Transfer Voucher") : t("Stakabadhi ya Matumizi", "Expense Voucher");
  const signed = entry.amount > 0 ? (entry.kind === "income" || entry.kind === "petty_topup" ? 1 : -1) : 1;
  const voided = entry.voidedAt !== null;
  const body = `<div class="page voucher">
    ${brand(lang, title, `${t("Namba", "No.")} ${entry.id}`, [formatDarDateTime(entry.at, lang), voided ? t("HALI: IMEGAIRIWA", "STATUS: VOIDED") : t("HALI: HALI", "STATUS: ACTIVE")])}
    <div class="amount"><span>${esc(t("Kiasi", "Amount"))}</span><strong style="${signed < 0 ? "color:#9e2d18" : "color:#14653f"}">${esc(money(signed * entry.amount))}</strong></div>
    <div class="meta">
      <div><span>${esc(t("Aina", "Kind"))}</span><b>${esc(KIND_META[entry.kind].name[lang])}</b></div>
      <div><span>${esc(t("Kategoria", "Category"))}</span><b>${esc(categoryLabel(entry.kind, entry.category, lang))}</b></div>
      <div><span>${esc(t("Akaunti", "Account"))}</span><b>${esc(flowText(entry, lang))}</b></div>
      <div><span>${esc(t("Njia ya malipo", "Payment method"))}</span><b>${esc(METHOD_META[entry.method][lang])}</b></div>
      <div><span>${esc(t("Kumbukumbu", "Reference"))}</span><b>${esc(entry.ref || "—")}</b></div>
      <div><span>${esc(t("Tarehe ya tukio", "Entry date"))}</span><b>${esc(formatDarDateTime(entry.at, lang))}</b></div>
    </div>
    <h2>${esc(t("Maelezo", "Description"))}</h2>
    <p style="font-size:12.5px;line-height:1.6;min-height:42px">${esc(entry.note || t("Hakuna maelezo ya ziada.", "No additional description."))}</p>
    <h2>${esc(t("Usajili", "Record"))}</h2>
    <table><tbody>
      <tr><td>${esc(t("Aliingiza", "Recorded by"))}</td><td class="num">${esc(entry.createdBy)}</td></tr>
      <tr><td>${esc(t("Muda wa kurekodi", "Recorded at"))}</td><td class="num">${esc(formatDarDateTime(entry.createdAt, lang))}</td></tr>
      ${voided ? `<tr><td>${esc(t("Imeghairiwa na", "Voided by"))}</td><td class="num">${esc(entry.voidedBy)}</td></tr><tr><td>${esc(t("Muda wa kughairi", "Voided at"))}</td><td class="num">${esc(formatDarDateTime(entry.voidedAt ?? entry.createdAt, lang))}</td></tr><tr><td>${esc(t("Sababu ya kughairi", "Void reason"))}</td><td class="num">${esc(entry.voidReason)}</td></tr>` : ""}
    </tbody></table>
    ${voided ? `<p class="note" style="margin-top:18px">${esc(t("Stakabadhi hii imeghairiwa. Haijumuishwi kwenye hesabu za sasa.", "This voucher has been voided and is excluded from current totals."))}</p>` : ""}
    ${signBlock(lang)}
    <div class="footer"><span>BongoFoodie · ${esc(t("Stakabadhi ya fedha", "Finance voucher"))}</span><span>${esc(entry.id)}</span></div>
  </div>`;
  return doc(`${title} ${entry.id} — BongoFoodie`, body, t("Chapisha stakabadhi", "Print voucher"));
}
