import { useMemo, useRef, useState } from "react";
import OrderChat from "../components/OrderChat";
import { A, Btn, BtnLink, Field, Title } from "../components/ui";
import { AREAS, DISTRICTS, area } from "../data/areas";
import { ALL, anyDish, CATEGORIES, plateOf, tsh, type Category, type Dish } from "../data/menu";
import { useCopy } from "../i18n/copy";
import { signInWithGoogle } from "../lib/auth";
import type { Contact } from "../lib/cloud";
import { useNow } from "../lib/motion";
import { CONTACT, progressOf, type Order, type Stage } from "../lib/shop";
import { clockAt } from "../lib/time";
import { DEFAULT_SETTINGS, ROLE_LABEL, shrinkImage, useAdmin } from "../store/admin";
import type { Settings } from "../lib/settings";
import { useOrders, useToast } from "../store";
import { usePage } from "./page";

const STAGES: Stage[] = ["saved", "scheduled", "cooking", "road", "received"];
const NEXT: Partial<Record<Stage, Stage>> = { saved: "cooking", scheduled: "cooking", cooking: "road", road: "received" };

function Gate() {
  const { t, lang } = useCopy();
  const email = useAdmin((s) => s.email), role = useAdmin((s) => s.role);
  const checked = useAdmin((s) => s.authChecked), applyUser = useAdmin((s) => s.applyUser), logout = useAdmin((s) => s.logout);
  const [busy, setBusy] = useState(false), [err, setErr] = useState<string | null>(null);
  const sw = lang === "sw";
  const signIn = async () => {
    setBusy(true);
    setErr(null);
    try {
      const user = await signInWithGoogle();
      applyUser(user.email ?? null);
    } catch (e) {
      const code = (e as { code?: string }).code ?? "";
      if (code === "auth/popup-blocked") setErr(sw ? "Kivuka cha kuingia kimezuiwa. Ruhusu popup kisha ujaribu tena." : "The sign-in popup was blocked. Allow popups and try again.");
      else if (code === "auth/unauthorized-domain") setErr(sw ? "Kikoa hiki hakijaruhusiwa kwenye Firebase Auth." : "This domain is not allowed in Firebase Auth.");
      else if (code === "auth/operation-not-allowed") setErr(sw ? "Kuingia kwa Google hakujawashwa kwenye Firebase." : "Google sign-in is not enabled in Firebase.");
      else if (code !== "auth/popup-closed-by-user" && code !== "auth/cancelled-popup-request") {
        console.error(e);
        setErr(sw ? "Kuingia hakukufanikiwa. Jaribu tena." : "Sign-in did not work. Try again.");
      }
    }
    setBusy(false);
  };
  return (
    <section className="gate">
      <Title as="h1" text={sw ? "Jiko linahitaji akaunti" : "The kitchen needs an account"} instant />
      {!checked ? (
        <p>{sw ? "Tunakagua akaunti yako..." : "Checking your account..."}</p>
      ) : email && !role ? (
        <p>{sw ? `Akaunti ${email} haina ruhusa ya kuingia jikoni. Tumia akaunti ya Google inayosimamia jiko.` : `${email} is not allowed into the kitchen. Use the Google account that manages the kitchen.`}</p>
      ) : (
        <p>{sw ? "Ingia kwa akaunti ya Google ya jiko. Wateja hawana haja ya kuingia." : "Sign in with the kitchen's Google account. Customers do not need an account."}</p>
      )}
      {checked && !role && (
        <div className="row">
          <Btn type="button" tone="sun" onClick={signIn} disabled={busy}>{busy ? (sw ? "Inafungua Google..." : "Opening Google...") : email ? (sw ? "Tumia akaunti nyingine" : "Use another account") : sw ? "Endelea na Google" : "Continue with Google"}</Btn>
          {email && <button type="button" className="link" onClick={logout}>{sw ? "Toka" : "Sign out"}</button>}
        </div>
      )}
      {err && <p className="err" role="alert">{err}</p>}
      <BtnLink to="/">{t.lost.back}</BtnLink>
    </section>
  );
}

function Stats({ orders }: { orders: Order[] }) {
  const { lang } = useCopy();
  const now = useNow(30_000);
  const today = orders.filter((o) => new Date(o.createdAt).toDateString() === new Date(now).toDateString());
  const money = today.filter((o) => !o.cancelledAt).reduce((n, o) => n + o.totals.total, 0);
  const live = orders.filter((o) => ["scheduled", "cooking", "road", "due"].includes(progressOf(o, now).stage)).length;
  const top = useMemo(() => {
    const m = new Map<string, number>();
    orders.forEach((o) => o.lines.forEach((l) => m.set(l.id, (m.get(l.id) ?? 0) + l.qty)));
    return [...m.entries()].sort((a, b) => b[1] - a[1]).slice(0, 3);
  }, [orders]);
  const cards = [
    [lang === "sw" ? "Oda za leo" : "Orders today", String(today.length)],
    [lang === "sw" ? "Pesa za leo" : "Money today", tsh(money)],
    [lang === "sw" ? "Zinasubiri" : "In progress", String(live)],
    [lang === "sw" ? "Wastani" : "Average", today.length ? tsh(money / today.length) : tsh(0)],
  ];
  return (
    <div className="stats">
      {cards.map(([k, v]) => <div key={k}><span>{k}</span><b className="dsp">{v}</b></div>)}
      {top.length > 0 && <p className="top">{top.map(([id, n]) => `${n} x ${anyDish(id)?.name[lang] ?? id}`).join(" · ")}</p>}
    </div>
  );
}

function OrderCard({ o, contact }: { o: Order; contact?: Contact }) {
  const { t, lang } = useCopy();
  const now = useNow(10_000), p = progressOf(o, now), mark = useOrders((s) => s.mark), a = area(o.areaId);
  const [chatOpen, setChatOpen] = useState(false);
  const name = o.name || contact?.name || "", phone = o.phone || contact?.phone || "", landmark = o.landmark || contact?.landmark || "";
  const setStatus = (stage: Stage) => {
    if (stage === "received") mark(o.id, "receivedAt");
    else if (stage === "cancelled") mark(o.id, "cancelledAt");
    else if (stage === "cooking" || stage === "road" || stage === "scheduled") mark(o.id, "sentAt");
  };
  return (
    <article className="ocard" data-stage={p.stage}>
      <header>
        <div>
          <h3 className="dsp">{o.id}</h3>
          {(name || phone) && <p>{[name, phone].filter(Boolean).join(", ")}</p>}
          <p>{a?.name}, {a?.district} · {clockAt(o.createdAt, lang)}</p>
        </div>
        <div className="ocard-end">
          <b className="dsp">{tsh(o.totals.total)}</b>
          <span className="stage-tag">{t.order.stage[p.stage]}</span>
        </div>
      </header>
      <ul>
        {o.lines.map((l, i) => (
          <li key={i}><span>{l.qty} x {l.name[lang]}{l.addons.length > 0 && <small>+ {l.addons.map((x) => x[lang]).join(", ")}</small>}{l.note && <small>“{l.note}”</small>}</span><b>{tsh(l.unit * l.qty)}</b></li>
        ))}
      </ul>
      <p className="ocard-meta">{landmark ? `${landmark} · ` : ""}{o.pay === "cash" ? t.checkout.cash : t.checkout.lipa}{o.slot ? `, ${clockAt(o.slot, lang)}` : ""}</p>
      <div className="ocard-do">
        {NEXT[p.stage] && <Btn tone="sun" onClick={() => setStatus(NEXT[p.stage]!)}>{t.order.stage[NEXT[p.stage]!]}</Btn>}
        {p.stage !== "received" && p.stage !== "cancelled" && <button type="button" className="link" onClick={() => setStatus("cancelled")}>{t.order.cancel}</button>}
        <button type="button" className="link" aria-expanded={chatOpen} onClick={() => setChatOpen((v) => !v)}>{chatOpen ? t.chat.hide : t.chat.open}</button>
        <A to={`/oda/${o.id}`} className="link">{t.order.receipt}</A>
      </div>
      {chatOpen && <OrderChat orderId={o.id} side="kitchen" />}
    </article>
  );
}

function OrdersTab() {
  const { t, lang } = useCopy();
  useAdmin((s) => s.menuRev);
  const orders = useOrders((s) => s.orders), contacts = useOrders((s) => s.contacts);
  const [filter, setFilter] = useState("all"), [q, setQ] = useState("");
  const now = useNow(30_000);
  const shown = orders.filter((o) => {
    const stage = progressOf(o, now).stage;
    if (filter !== "all" && stage !== filter) return false;
    const c = contacts[o.id];
    const hay = `${o.id} ${o.name || c?.name || ""} ${o.phone || c?.phone || ""} ${area(o.areaId)?.name ?? ""}`.toLowerCase();
    return hay.includes(q.toLowerCase());
  });
  const exportJson = () => {
    const blob = new Blob([JSON.stringify(orders, null, 2)], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `bongofoodie-orders-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(a.href);
  };
  return (
    <div>
      <Stats orders={orders} />
      <div className="orders-tools">
        <div className="cats" role="group" aria-label={t.order.list}>
          <button type="button" aria-pressed={filter === "all"} onClick={() => setFilter("all")}>{t.menu.all}</button>
          {STAGES.map((s) => <button key={s} type="button" aria-pressed={filter === s} onClick={() => setFilter(s)}>{t.order.stage[s]}</button>)}
        </div>
        <input type="search" value={q} placeholder={lang === "sw" ? "Tafuta namba, jina au mtaa" : "Search number, name or area"} onChange={(e) => setQ(e.target.value)} aria-label={lang === "sw" ? "Tafuta oda" : "Search orders"} />
        <Btn tone="line" onClick={exportJson}>{lang === "sw" ? "Hamisha JSON" : "Export JSON"}</Btn>
      </div>
      {shown.length ? <div className="ocards">{shown.map((o) => <OrderCard key={o.id} o={o} contact={contacts[o.id]} />)}</div> : <p className="fine">{lang === "sw" ? (orders.length ? "Hakuna oda inayolingana." : "Hakuna oda bado. Oda mpya zitaonekana hapa.") : (orders.length ? "No order matches that." : "No orders yet. New ones will appear here.")}</p>}
    </div>
  );
}

const BLANK: Dish = {
  id: "", name: { sw: "", en: "" }, desc: { sw: "", en: "" }, fact: { sw: "", en: "" }, price: 5000, minutes: 15, kcal: 500, protein: 20, spice: 1,
  cat: "choma", meat: null, addons: [], ingredients: { sw: [], en: [] }, allergens: [], sky: "#F58220", when: ["mchana", "jioni"], pairs: [],
};

function DishForm({ d, onClose }: { d: Dish; onClose: () => void }) {
  const { t, lang } = useCopy();
  const setOverride = useAdmin((s) => s.setOverride), addDish = useAdmin((s) => s.addDish), removeDish = useAdmin((s) => s.removeDish);
  const setDishImage = useAdmin((s) => s.setDishImage), custom = useAdmin((s) => s.custom), show = useToast((s) => s.show);
  const isNew = !anyDish(d.id);
  const isCustom = custom.some((c) => c.id === d.id);
  const [v, setV] = useState<Dish>(d);
  const [busy, setBusy] = useState(false);
  const file = useRef<HTMLInputElement>(null);
  const set = (patch: Partial<Dish>) => setV((x) => ({ ...x, ...patch }));
  const save = () => {
    if (!v.name.sw.trim() || !v.name.en.trim()) return;
    const out: Dish = { ...v, price: Math.max(0, Math.round(v.price) || 0), minutes: Math.max(1, Math.round(v.minutes) || 1) };
    if (isNew || isCustom) addDish(out);
    else setOverride(d.id, out);
    if (v.image !== d.image) setDishImage(d.id, v.image);
    show({ text: lang === "sw" ? "Imehifadhiwa" : "Saved", dishId: out.id });
    onClose();
  };
  const photo = async (f: File | undefined) => {
    if (!f) return;
    setBusy(true);
    try {
      set({ image: await shrinkImage(f) });
    } catch {
      show({ text: lang === "sw" ? "Picha haikubaliki" : "That photo did not work" });
    }
    setBusy(false);
  };
  return (
    <form className="dishform" onSubmit={(e) => { e.preventDefault(); save(); }}>
      <div className="dishform-photo">
        {plateOf(v) && <img src={plateOf(v)} alt="" />}
        <input ref={file} type="file" accept="image/*" className="sr-only" onChange={(e) => photo(e.target.files?.[0])} />
        <Btn type="button" tone="line" onClick={() => file.current?.click()}>{busy ? "..." : lang === "sw" ? "Badilisha picha" : "Replace photo"}</Btn>
        {v.image && <button type="button" className="link" onClick={() => set({ image: undefined })}>{lang === "sw" ? "Rudisha ya awali" : "Restore original"}</button>}
      </div>
      <div className="dishform-fields">
        <div className="two">
          <Field id="f-sw" label="Kiswahili"><input id="f-sw" value={v.name.sw} maxLength={60} onChange={(e) => set({ name: { ...v.name, sw: e.target.value } })} /></Field>
          <Field id="f-en" label="English"><input id="f-en" value={v.name.en} maxLength={60} onChange={(e) => set({ name: { ...v.name, en: e.target.value } })} /></Field>
        </div>
        <div className="two">
          <Field id="f-price" label={lang === "sw" ? "Bei (TSh)" : "Price (TSh)"}><input id="f-price" type="number" min={0} step={100} value={v.price} onChange={(e) => set({ price: Number(e.target.value) })} /></Field>
          <Field id="f-min" label={lang === "sw" ? "Dakika jikoni" : "Minutes in the kitchen"}><input id="f-min" type="number" min={1} value={v.minutes} onChange={(e) => set({ minutes: Number(e.target.value) })} /></Field>
        </div>
        <div className="two">
          <Field id="f-cat" label={lang === "sw" ? "Aina" : "Category"}>
            <select id="f-cat" value={v.cat} onChange={(e) => set({ cat: e.target.value as Category })}>{CATEGORIES.map((c) => <option key={c.id} value={c.id}>{c.name[lang]}</option>)}</select>
          </Field>
          <Field id="f-spice" label={t.dish.spice}>
            <select id="f-spice" value={v.spice} onChange={(e) => set({ spice: Number(e.target.value) })}>{[0, 1, 2, 3].map((n) => <option key={n} value={n}>{t.dish.spices[n]}</option>)}</select>
          </Field>
        </div>
        <Field id="f-dsw" label={lang === "sw" ? "Maelezo (Kiswahili)" : "Description (Kiswahili)"}><textarea id="f-dsw" rows={2} maxLength={220} value={v.desc.sw} onChange={(e) => set({ desc: { ...v.desc, sw: e.target.value } })} /></Field>
        <Field id="f-den" label={lang === "sw" ? "Maelezo (English)" : "Description (English)"}><textarea id="f-den" rows={2} maxLength={220} value={v.desc.en} onChange={(e) => set({ desc: { ...v.desc, en: e.target.value } })} /></Field>
        <div className="two">
          <Field id="f-kcal" label="kcal"><input id="f-kcal" type="number" min={0} value={v.kcal} onChange={(e) => set({ kcal: Number(e.target.value) })} /></Field>
          <Field id="f-pro" label={t.dish.protein}><input id="f-pro" type="number" min={0} value={v.protein} onChange={(e) => set({ protein: Number(e.target.value) })} /></Field>
        </div>
        <div className="row">
          <Btn type="submit" tone="sun">{lang === "sw" ? "Hifadhi" : "Save"}</Btn>
          <button type="button" className="link" onClick={onClose}>{lang === "sw" ? "Sitisha" : "Cancel"}</button>
          {isCustom && (
            <button type="button" className="link" onClick={() => { removeDish(d.id); onClose(); }}>{lang === "sw" ? "Futa sahani" : "Delete dish"}</button>
          )}
        </div>
      </div>
    </form>
  );
}

function MenuTab() {
  const { t, lang } = useCopy();
  useAdmin((s) => s.menuRev);
  const toggleHidden = useAdmin((s) => s.toggleHidden), hidden = useAdmin((s) => s.hidden);
  const [editing, setEditing] = useState<Dish | null>(null);
  const [adding, setAdding] = useState(false);
  const fresh = (): Dish => ({ ...BLANK, id: `sahani-${Date.now().toString(36)}`, name: { sw: "Sahani mpya", en: "New dish" }, desc: { sw: "", en: "" }, fact: { sw: "", en: "" } });
  return (
    <div>
      <div className="menu-tools">
        <Btn tone="sun" onClick={() => setAdding(true)}>{lang === "sw" ? "Ongeza sahani" : "Add a dish"}</Btn>
        <p className="fine">{lang === "sw" ? "Mabadiliko yanahifadhiwa kwenye wingu na yanaonekana kwa wateja mara moja." : "Changes are saved to the cloud and appear to customers straight away."}</p>
      </div>
      {adding && <DishForm d={fresh()} onClose={() => setAdding(false)} />}
      <ul className="menulist">
        {ALL.map((d) => (
          <li key={d.id} data-off={hidden.includes(d.id)}>
            <img src={plateOf(d)} alt="" />
            <div>
              <h3 className="dsp">{d.name[lang]}</h3>
              <p>{tsh(d.price)} · {t.dish.minutes(d.minutes)} · {CATEGORIES.find((c) => c.id === d.cat)?.name[lang]}</p>
            </div>
            <div className="row">
              <Btn tone="line" onClick={() => setEditing(d)}>{lang === "sw" ? "Hariri" : "Edit"}</Btn>
              <button type="button" className="link" aria-pressed={hidden.includes(d.id)} onClick={() => toggleHidden(d.id)}>{hidden.includes(d.id) ? (lang === "sw" ? "Onyesha" : "Show") : (lang === "sw" ? "Ficha" : "Hide")}</button>
            </div>
          </li>
        ))}
      </ul>
      {editing && <DishForm d={editing} onClose={() => setEditing(null)} />}
    </div>
  );
}

function SettingsTab() {
  const { t, lang } = useCopy();
  const s = useAdmin((x) => x.settings), save = useAdmin((x) => x.saveSettings), show = useToast((x) => x.show);
  const [v, setV] = useState<Settings>(() => ({ ...DEFAULT_SETTINGS, ...s, tills: { ...DEFAULT_SETTINGS.tills, ...s.tills } }));
  const set = (patch: Partial<Settings>) => setV((x) => ({ ...x, ...patch }));
  const num = (key: "deliveryFee" | "promoOff" | "openHour" | "closeHour") => ({
    value: v[key] ?? "",
    onChange: (e: React.ChangeEvent<HTMLInputElement>) => set({ [key]: e.target.value === "" ? undefined : Number(e.target.value) } as Partial<typeof v>),
  });
  return (
    <form
      className="settings"
      onSubmit={(e) => {
        e.preventDefault();
        save(v);
        show({ text: lang === "sw" ? "Mipangilio imehifadhiwa" : "Settings saved" });
      }}
    >
      <div className="two">
        <Field id="s-fee" label={lang === "sw" ? "Nauli (TSh)" : "Delivery fee (TSh)"}><input id="s-fee" type="number" min={0} step={100} {...num("deliveryFee")} /></Field>
        <Field id="s-promo" label={lang === "sw" ? "Msimbo wa punguzo" : "Promo code"}><input id="s-promo" value={v.promoCode ?? ""} onChange={(e) => set({ promoCode: e.target.value.toUpperCase() })} /></Field>
        <Field id="s-off" label={lang === "sw" ? "Punguzo (TSh)" : "Discount (TSh)"}><input id="s-off" type="number" min={0} step={100} {...num("promoOff")} /></Field>
        <Field id="s-open" label={lang === "sw" ? "Saa ya kufungua" : "Opening hour"}><input id="s-open" type="number" min={0} max={23} {...num("openHour")} /></Field>
        <Field id="s-close" label={lang === "sw" ? "Saa ya kufunga" : "Closing hour"}><input id="s-close" type="number" min={1} max={24} {...num("closeHour")} /></Field>
        <Field id="s-kitchen" label={lang === "sw" ? "Jiko liko wapi" : "Kitchen address"}><input id="s-kitchen" value={v.kitchen ?? ""} onChange={(e) => set({ kitchen: e.target.value })} /></Field>
      </div>
      <div className="two">
        <Field id="s-phone" label={lang === "sw" ? "Simu ya jiko" : "Kitchen phone"}><input id="s-phone" value={v.phoneLabel ?? ""} onChange={(e) => set({ phoneLabel: e.target.value, phone: e.target.value.replace(/[\s()-]/g, "").replace(/^0/, "+255") })} /></Field>
        <Field id="s-wa" label="WhatsApp"><input id="s-wa" value={v.whatsapp ?? ""} onChange={(e) => set({ whatsapp: e.target.value.replace(/\D/g, "") })} /></Field>
        <Field id="s-mail" label={t.help.mail}><input id="s-mail" type="email" value={v.email ?? ""} onChange={(e) => set({ email: e.target.value })} /></Field>
      </div>
      <fieldset>
        <legend>{lang === "sw" ? "Namba za Lipa Namba" : "Lipa Namba till numbers"}</legend>
        <div className="two">
          {(["mpesa", "tigo", "airtel", "halo"] as const).map((k) => (
            <Field key={k} id={`s-${k}`} label={k === "mpesa" ? "M-Pesa" : k === "tigo" ? "Tigo Pesa" : k === "airtel" ? "Airtel Money" : "HaloPesa"}>
              <input id={`s-${k}`} value={v.tills?.[k] ?? ""} onChange={(e) => set({ tills: { ...v.tills, [k]: e.target.value } })} />
            </Field>
          ))}
        </div>
      </fieldset>
      <Btn type="submit" tone="sun">{lang === "sw" ? "Hifadhi mipangilio" : "Save settings"}</Btn>
      <p className="fine">{lang === "sw" ? "Namba hizi ndizo jiko litakazotuma kwenye WhatsApp. Usitumie namba za mfano." : "These are the numbers the kitchen will send on WhatsApp. Do not use the sample ones."}</p>
    </form>
  );
}

function AreasTab() {
  const { t, lang } = useCopy();
  const off = useAdmin((s) => s.disabledAreas), toggle = useAdmin((s) => s.toggleArea);
  return (
    <div>
      <p className="fine">{lang === "sw" ? "Mitaa iliyofichwa haijaonekana kwenye malipo." : "Hidden areas do not appear at checkout."}</p>
      {DISTRICTS.map((x) => (
        <section key={x}>
          <h3>{x}</h3>
          <ul className="arealist">
            {AREAS.filter((a) => a.district === x).map((a) => (
              <li key={a.id}>
                <label>
                  <input type="checkbox" checked={!off.includes(a.id)} onChange={() => toggle(a.id)} />
                  <span>{a.name}</span><span>{t.map.km(a.km)}</span>
                </label>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}

export default function AdminPage() {
  const { t, lang } = useCopy();
  usePage(`${lang === "sw" ? "Jiko" : "Kitchen"} | BongoFoodie`, true);
  const role = useAdmin((s) => s.role), email = useAdmin((s) => s.email), logout = useAdmin((s) => s.logout), resetAll = useAdmin((s) => s.resetAll);
  useAdmin((s) => s.settings);
  const [tab, setTab] = useState<"orders" | "menu" | "settings" | "areas">("orders");
  if (!role) return <Gate />;
  const tabs = [
    ["orders", lang === "sw" ? "Oda" : "Orders"],
    ...(role === "admin" ? ([["menu", lang === "sw" ? "Menyu" : "Menu"], ["settings", lang === "sw" ? "Mipangilio" : "Settings"], ["areas", lang === "sw" ? "Mitaa" : "Areas"]] as const) : []),
  ] as const;
  return (
    <section className="admin">
      <header className="admin-head">
        <div>
          <Title as="h1" text={lang === "sw" ? "Jiko" : "Kitchen"} instant />
          <p>{ROLE_LABEL[role][lang]} · {email ?? CONTACT.kitchen}</p>
        </div>
        <div className="row">
          <BtnLink to="/oda" tone="line">{t.order.list}</BtnLink>
          <Btn tone="line" onClick={logout}>{lang === "sw" ? "Toka" : "Sign out"}</Btn>
        </div>
      </header>
      <div className="cats admin-tabs" role="tablist" aria-label={lang === "sw" ? "Sehemu za jiko" : "Kitchen sections"}>
        {tabs.map(([id, label]) => <button key={id} type="button" role="tab" aria-selected={tab === id} onClick={() => setTab(id)}>{label}</button>)}
      </div>
      {tab === "orders" && <OrdersTab />}
      {tab === "menu" && role === "admin" && <MenuTab />}
      {tab === "settings" && role === "admin" && <SettingsTab />}
      {tab === "areas" && role === "admin" && <AreasTab />}
      {role === "admin" && (
        <div className="wipe">
          <button
            type="button"
            className="link"
            onClick={() => {
              const sure = window.confirm(lang === "sw" ? "Rudisha menyu na mipangilio ya awali? Oda hazitafutwa." : "Restore the original menu and settings? Orders are not deleted.");
              if (sure) resetAll();
            }}
          >{lang === "sw" ? "Rudisha menyu na mipangilio ya awali" : "Restore the original menu and settings"}</button>
        </div>
      )}
    </section>
  );
}
