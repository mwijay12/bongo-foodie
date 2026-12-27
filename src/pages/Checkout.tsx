import { useMemo, useRef, useState } from "react";
import { Navigate, useNavigate } from "react-router";
import CityMap from "../components/City";
import { StaffAccess } from "../components/StaffAccess";
import { Btn, Field, Title } from "../components/ui";
import { area, rideMinutes } from "../data/areas";
import { dish, tsh } from "../data/menu";
import { useCopy } from "../i18n/copy";
import { useNow } from "../lib/motion";
import { normalizeEmail, normalizePhone, prepMinutes, totals, validLandmark, validName } from "../lib/shop";
import { clockAt, darTime, isOpen, slots } from "../lib/time";
import { useAdmin, useCart, useMe, useOrders } from "../store";
import { Sums } from "./Cart";
import { AreaSelect } from "./Home";
import { usePage } from "./page";

type Key = "area" | "landmark" | "name" | "phone" | "email" | "slot";

export default function Checkout() {
  const { t, lang } = useCopy(), c = t.checkout;
  usePage(`${c.title} | BongoFoodie`, true);
  const go = useNavigate(), form = useRef<HTMLFormElement>(null), leaving = useRef(false);
  useAdmin((s) => s.menuRev);
  useAdmin((s) => s.settings);
  const { lines, promo } = useCart(), me = useMe(), place = useOrders((s) => s.place);
  const now = useNow(30_000), open = isOpen(darTime(now));
  const times = useMemo(() => slots(now), [now]);
  const [name, setName] = useState(me.name), [phone, setPhone] = useState(me.phone), [areaId, setArea] = useState(me.areaId), [landmark, setLandmark] = useState(me.landmark);
  const [emailOn, setEmailOn] = useState(!!me.email), [email, setEmail] = useState(me.email);
  const [later, setLater] = useState(false), [slot, setSlot] = useState(0), [pay, setPay] = useState<"cash" | "lipa">("cash");
  const [tried, setTried] = useState(false);

  if (!lines.length && !leaving.current) return <Navigate to="/kikapu" replace />;
  const timed = later || !open;
  const chosen = times.find((s) => s.at === slot)?.at ?? 0;
  const cleanEmail = emailOn ? normalizeEmail(email) : "";
  const errors: Partial<Record<Key, string>> = {};
  if (!area(areaId)) errors.area = c.errors.area;
  if (!validLandmark(landmark)) errors.landmark = c.errors.landmark;
  if (!validName(name)) errors.name = c.errors.name;
  if (!normalizePhone(phone)) errors.phone = c.errors.phone;
  if (emailOn && !cleanEmail) errors.email = c.errors.email;
  if (timed && !chosen) errors.slot = c.errors.slot;
  const bad = Object.keys(errors).length, e = tried ? errors : {};
  const a = area(areaId), wait = prepMinutes(lines) + (a ? rideMinutes(a.km) : 15);
  const aria = (k: Key, id: string) => ({ "aria-invalid": !!e[k] || undefined, "aria-describedby": e[k] ? `${id}-err` : undefined });

  const submit = (ev: React.FormEvent) => {
    ev.preventDefault();
    setTried(true);
    if (bad) {
      requestAnimationFrame(() => form.current?.querySelector<HTMLElement>("[aria-invalid=true]")?.focus());
      return;
    }
    const clean = { name: name.trim(), phone: normalizePhone(phone)!, email: cleanEmail ?? "", areaId, landmark: landmark.trim() };
    leaving.current = true;
    me.patch(clean);
    const id = place({ ...clean, ...(cleanEmail ? { email: cleanEmail, lang } : {}), slot: timed ? chosen : null, pay });
    if (id) go(`/oda/${id}`, { replace: true, viewTransition: true });
  };

  return (
    <section className="pay">
      <Title as="h1" text={c.title} instant />
      <StaffAccess />
      <form ref={form} className="pay-grid" onSubmit={submit} noValidate>
        <div className="pay-form">
          <section>
            <h2 className="dsp">{c.where}</h2>
            <CityMap areaId={areaId} className="pay-map" pad={{ top: 0.12 }} />
            {a && <p className="pay-km"><b>{t.map.km(a.km)}</b> {t.map.ride(rideMinutes(a.km))}</p>}
            <Field id="mtaa" label={t.map.pick} error={e.area}><AreaSelect id="mtaa" value={areaId} onChange={setArea} bad={!!e.area} /></Field>
            <Field id="mahali" label={c.landmark} hint={c.landmarkHint} error={e.landmark}><input id="mahali" value={landmark} maxLength={300} autoComplete="street-address" onChange={(x) => setLandmark(x.target.value)} {...aria("landmark", "mahali")} /></Field>
          </section>
          <section>
            <h2 className="dsp">{c.who}</h2>
            <div className="two">
              <Field id="jina" label={c.name} error={e.name}><input id="jina" value={name} maxLength={100} autoComplete="name" onChange={(x) => setName(x.target.value)} {...aria("name", "jina")} /></Field>
              <Field id="simu" label={c.phone} error={e.phone}><input id="simu" type="tel" inputMode="tel" value={phone} placeholder={c.phoneHint} maxLength={20} autoComplete="tel" onChange={(x) => setPhone(x.target.value)} {...aria("phone", "simu")} /></Field>
            </div>
            <div className="receipt-opt">
              <label className="check">
                <input type="checkbox" checked={emailOn} onChange={(x) => setEmailOn(x.target.checked)} />
                <span><b>{c.emailToggle}</b><small>{c.emailToggleHint}</small></span>
              </label>
              {emailOn && (
                <Field id="barua" label={c.email} hint={c.emailHint} error={e.email}>
                  <input id="barua" type="email" inputMode="email" value={email} placeholder={c.emailPlaceholder} maxLength={120} autoComplete="email" onChange={(x) => setEmail(x.target.value)} {...aria("email", "barua")} />
                </Field>
              )}
            </div>
          </section>
          <section>
            <h2 className="dsp">{c.when}</h2>
            {!open && <p className="shut">{c.shut}</p>}
            <div className="picks">
              <label data-off={!open}><input type="radio" name="lini" checked={!timed} disabled={!open} onChange={() => setLater(false)} /><i aria-hidden="true" /><span><b>{c.now}</b>{c.nowSub(wait)}</span></label>
              <label><input type="radio" name="lini" checked={timed} onChange={() => setLater(true)} /><i aria-hidden="true" /><span><b>{c.later}</b>{c.laterSub}</span></label>
            </div>
            {timed && (
              <Field id="muda" label={c.slot} error={e.slot}>
                <select id="muda" value={chosen || ""} onChange={(x) => setSlot(Number(x.target.value))} {...aria("slot", "muda")}>
                  <option value="">{c.errors.slot}</option>
                  {[false, true].map((tom) => {
                    const list = times.filter((s) => s.tomorrow === tom);
                    return list.length ? <optgroup key={String(tom)} label={tom ? c.tomorrow : c.today}>{list.map((s) => <option key={s.at} value={s.at}>{tom ? c.tomorrow : c.today}, {clockAt(s.at, lang)}</option>)}</optgroup> : null;
                  })}
                </select>
              </Field>
            )}
          </section>
          <section>
            <h2 className="dsp">{c.pay}</h2>
            <div className="picks">
              <label><input type="radio" name="malipo" checked={pay === "cash"} onChange={() => setPay("cash")} /><i aria-hidden="true" /><span><b>{c.cash}</b>{c.cashSub}</span></label>
              <label><input type="radio" name="malipo" checked={pay === "lipa"} onChange={() => setPay("lipa")} /><i aria-hidden="true" /><span><b>{c.lipa}</b>{c.lipaSub}</span></label>
            </div>
          </section>
        </div>
        <aside className="bill">
          <ul className="mini">{lines.flatMap((l) => { const d = dish(l.id); return d ? [<li key={l.key}><span>{l.qty} x {d.name[lang]}</span></li>] : []; })}</ul>
          <Sums lines={lines} promo={promo} />
          <Btn type="submit" tone="sun">{c.place(tsh(totals(lines, promo).total))}</Btn>
          <p className="fine" role="alert">{tried && bad ? c.fix(bad) : ""}</p>
          <p className="fine">{c.after}</p>
        </aside>
      </form>
    </section>
  );
}
