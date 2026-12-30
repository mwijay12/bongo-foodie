import { useRef, useState } from "react";
import CityMap from "../components/City";
import InstallCard from "../components/Install";
import { Mark } from "../components/Logo";
import { KitchenAccount } from "../components/StaffAccess";
import { Btn, BtnLink, BtnOut, Field, Title, Tower } from "../components/ui";
import { AREAS, area, DISTRICTS, rideMinutes } from "../data/areas";
import { anyDish } from "../data/menu";
import { useCopy } from "../i18n/copy";
import { CONTACT, normalizeEmail, normalizePhone, whatsapp } from "../lib/shop";
import { clockAt } from "../lib/time";
import { useAdmin, useCart, useMe, useOrders, useToast } from "../store";
import { AreaSelect } from "./Home";
import { usePage } from "./page";

const photo = (id: number, w = 1400) => `https://images.pexels.com/photos/${id}/pexels-photo-${id}.jpeg?auto=compress&cs=tinysrgb&w=${w}`;

export function DarPage() {
  const { t } = useCopy(), d = t.dar;
  usePage(`${t.nav.dar} | BongoFoodie`, true);
  const saved = useMe((s) => s.areaId), patch = useMe((s) => s.patch), off = useAdmin((s) => s.disabledAreas);
  return (
    <article className="dar">
      <header className="dar-top">
        <img src={photo(18806088, 1900)} alt={d.photos[0]} width={1900} height={1069} />
        <div><Title as="h1" text={d.title} instant /><p>{d.lead}</p></div>
        <small>{d.photo}</small>
      </header>
      <section className="dar-kitchen">
        <Title text={d.kitchen} />
        <p>{d.kitchenBody}</p>
        <figure><img src={photo(30380875)} alt={d.photos[2]} loading="lazy" width={1400} height={787} /><figcaption>{d.photos[2]}. {d.photo}</figcaption></figure>
      </section>
      <section className="dar-areas">
        <div className="dar-areas-map"><CityMap areaId={saved || "masaki"} pad={{ top: 0.08 }} /></div>
        <div className="dar-areas-list">
          <Title text={d.areas} />
          <p>{d.areasBody}</p>
          {DISTRICTS.map((x) => (
            <section key={x}>
              <h3>{x}</h3>
              <ul>
                {AREAS.filter((a) => a.district === x && !off.includes(a.id)).sort((a, b) => a.km - b.km).map((a) => (
                  <li key={a.id}>
                    <button type="button" aria-pressed={saved === a.id} onClick={() => patch({ areaId: saved === a.id ? "" : a.id })}>
                      <span>{a.name}{saved === a.id && <em>{d.chosen}</em>}</span><span>{t.map.km(a.km)}</span><span>{t.dish.minutes(rideMinutes(a.km))}</span>
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          ))}
          <p className="fine">{t.map.note}</p>
        </div>
      </section>
      <section className="dar-city">
        <figure><img src={photo(18218728)} alt={d.photos[1]} loading="lazy" width={1400} height={1025} /><figcaption>{d.photos[1]}. {d.photo}</figcaption></figure>
        <div><Title text={d.city} /><p>{d.cityBody}</p><BtnLink to="/">{t.lost.back}</BtnLink></div>
      </section>
    </article>
  );
}

const RELEASE = "https://github.com/mwijay12/bongofoodie/releases";
export function AppPage() {
  const { t } = useCopy(), a = t.app;
  usePage(`${t.nav.app} | BongoFoodie`, true);
  return (
    <section className="app">
      <div>
        <Title as="h1" text={a.title} plates={["samaki", "pilau", "nyama", "chipsi-mayai", "mishkaki"]} instant />
        <p>{a.lead}</p>
        <div className="row">
          <a className="btn btn-sun" href={`${RELEASE}/download/showcase-v3/app-release.apk`} download>{a.get}</a>
          <span><b>{a.size}</b><br />{a.needs}</span>
        </div>
        <a className="link" href={`${RELEASE}/tag/showcase-v3`} target="_blank" rel="noopener noreferrer">{a.notes}</a>
      </div>
      <Mark className="app-mark" title={a.alt} />
      <InstallCard />
      <div className="app-how">
        <h2>{a.how}</h2>
        <ol>{a.steps.map((s) => <li key={s}>{s}</li>)}</ol>
      </div>
    </section>
  );
}

export function HelpPage() {
  const { t, lang } = useCopy(), h = t.help;
  usePage(`${t.nav.help} | BongoFoodie`, true);
  useAdmin((s) => s.settings);
  const orders = useOrders((s) => s.mine);
  const [about, setAbout] = useState(""), [msg, setMsg] = useState(""), [tried, setTried] = useState(false), box = useRef<HTMLTextAreaElement>(null);
  const bad = tried && !msg.trim();
  return (
    <section className="help">
      <header><Title as="h1" text={h.title} instant /><p>{h.lead}</p></header>
      <div className="help-grid">
        <div className="faq">{h.faq.map(([q, a], i) => <details key={q} open={i === 0} name="faq"><summary>{q}</summary><p>{a}</p></details>)}</div>
        <div className="talk">
          <h2 className="dsp">{h.talk}</h2>
          <p>{h.hoursV}</p>
          <ul>
            <li><a href={`tel:${CONTACT.phone}`}><span>{h.call}</span><b>{CONTACT.phoneLabel}</b></a></li>
            <li><a href={`mailto:${CONTACT.email}`}><span>{h.mail}</span><b>{CONTACT.email}</b></a></li>
          </ul>
          {orders.length > 0 && (
            <Field id="oda-gani" label={h.about}>
              <select id="oda-gani" value={about} onChange={(e) => setAbout(e.target.value)}>
                <option value="">{h.noOrder}</option>
                {orders.map((o) => <option key={o.id} value={o.id}>{o.id}, {clockAt(o.createdAt, lang)}</option>)}
              </select>
            </Field>
          )}
          <Field id="ujumbe" label={h.msg} error={bad ? h.need : null}><textarea ref={box} id="ujumbe" rows={4} maxLength={600} value={msg} onChange={(e) => setMsg(e.target.value)} aria-invalid={bad || undefined} aria-describedby={bad ? "ujumbe-err" : undefined} /></Field>
          <BtnOut
            tone="sun"
            href={whatsapp(`${about ? `Kuhusu oda ${about}: ` : "Habari BongoFoodie. "}${msg.trim()}`)}
            onClick={(e) => {
              setTried(true);
              if (msg.trim()) return;
              e.preventDefault();
              box.current?.focus();
            }}
          >{h.go}</BtnOut>
        </div>
      </div>
    </section>
  );
}

export function AccountPage() {
  const { t } = useCopy(), m = t.me, c = t.checkout;
  usePage(`${m.title} | BongoFoodie`, true);
  useAdmin((s) => s.menuRev);
  const me = useMe(), show = useToast((s) => s.show), clear = useCart((s) => s.clear), dropAll = useOrders((s) => s.dropAll);
  const favs = me.favourites.flatMap((id) => { const d = anyDish(id); return d ? [d] : []; });
  const [name, setName] = useState(me.name), [phone, setPhone] = useState(me.phone), [email, setEmail] = useState(me.email), [tried, setTried] = useState(false), [sure, setSure] = useState(false);
  const bad = tried && phone.trim() !== "" && !normalizePhone(phone);
  const badEmail = tried && email.trim() !== "" && !normalizeEmail(email);
  return (
    <section className="me">
      <header><Title as="h1" text={m.title} instant /><p>{m.lead}</p></header>
      <KitchenAccount />
      <div className="me-grid">
        <form
          noValidate
          onSubmit={(e) => {
            e.preventDefault();
            setTried(true);
            const n = phone.trim() ? normalizePhone(phone) : "";
            const em = email.trim() ? normalizeEmail(email) : "";
            if (n === null) return document.getElementById("me-simu")?.focus();
            if (em === null) return document.getElementById("me-email")?.focus();
            me.patch({ name: name.trim(), phone: n, email: em });
            show({ text: m.saved });
          }}
        >
          <Field id="me-jina" label={c.name}><input id="me-jina" value={name} maxLength={100} autoComplete="name" onChange={(e) => setName(e.target.value)} /></Field>
          <Field id="me-simu" label={c.phone} error={bad ? c.errors.phone : null}><input id="me-simu" type="tel" value={phone} placeholder={c.phoneHint} maxLength={20} autoComplete="tel" onChange={(e) => setPhone(e.target.value)} aria-invalid={bad || undefined} aria-describedby={bad ? "me-simu-err" : undefined} /></Field>
          <Field id="me-email" label={c.email} hint={c.emailHint} error={badEmail ? c.errors.email : null}><input id="me-email" type="email" inputMode="email" value={email} placeholder={c.emailPlaceholder} maxLength={120} autoComplete="email" onChange={(e) => setEmail(e.target.value)} aria-invalid={badEmail || undefined} aria-describedby={badEmail ? "me-email-err" : undefined} /></Field>
          <Field id="me-mtaa" label={t.map.pick} hint={area(me.areaId) ? t.map.km(area(me.areaId)!.km) : undefined}><AreaSelect id="me-mtaa" value={me.areaId} onChange={(id) => me.patch({ areaId: id })} /></Field>
          <Field id="me-lugha" label={m.lang}>
            <select id="me-lugha" value={me.lang} onChange={(e) => me.patch({ lang: e.target.value === "en" ? "en" : "sw" })}><option value="sw">Kiswahili</option><option value="en">English</option></select>
          </Field>
          <Btn type="submit">{m.save}</Btn>
        </form>
        <div>
          <h2 className="dsp">{m.favs}</h2>
          {favs.length ? <ul className="skyline skyline-short">{favs.map((d) => <li key={d.id}><Tower d={d} short /></li>)}</ul> : <p>{m.noFavs}</p>}
        </div>
      </div>
      <div className="wipe">
        {sure ? (
          <>
            <p>{m.wipeBody}</p>
            <Btn tone="ink" onClick={() => { me.forget(); clear(); dropAll(); setName(""); setPhone(""); setEmail(""); setSure(false); show({ text: m.wiped }); }}>{m.wipeYes}</Btn>
            <button type="button" className="link" onClick={() => setSure(false)}>{m.wipeNo}</button>
          </>
        ) : <button type="button" className="link" onClick={() => setSure(true)}>{m.wipe}</button>}
      </div>
    </section>
  );
}
