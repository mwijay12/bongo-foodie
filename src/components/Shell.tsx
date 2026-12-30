import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { NavLink, Outlet, ScrollRestoration, useLocation } from "react-router";
import { anyDish, plateOf } from "../data/menu";
import { useCopy } from "../i18n/copy";
import { calm, holdScroll, loadGsap, settleScroll, useNow } from "../lib/motion";
import { useInstall } from "../lib/pwa";
import { CONTACT, whatsapp } from "../lib/shop";
import { clock, darTime, isOpen, phaseOf } from "../lib/time";
import { useAdmin, useCart, useMe, useToast } from "../store";
import { Wordmark } from "./Logo";
import { A, Title } from "./ui";

/* Icons are built from the logo's own parts: circles and towers. */
const I = ({ children }: { children: ReactNode }) => <svg viewBox="0 0 24 24" className="ico" aria-hidden="true">{children}</svg>;
const icons = {
  home: <I><path d="M3 21V12h4v9M9 21V5h5v16M16 21v-8h5v8" /><circle cx="11.5" cy="2.200" r="1.200" className="f" /></I>,
  menu: <I><circle cx="14.5" cy="12" r="7" /><circle cx="14.5" cy="12" r="2.500" className="f" /><path d="M3 3v5M5.200 3v5M4.100 8v13" /></I>,
  chef: <I><path d="M6 21v-8.500a4.500 4.500 0 1 1 2-8.300 4.500 4.500 0 0 1 8 0 4.500 4.500 0 1 1 2 8.300V21ZM6 17.500h12" /></I>,
  orders: <I><path d="M12 22v-8" /><circle cx="12" cy="8.500" r="5.500" /><circle cx="12" cy="8.500" r="1.800" className="f" /></I>,
  cart: <I><path d="M2.500 9h19l-2.500 12H5Z M7.500 9 10 3M16.500 9 14 3" /></I>,
  me: <I><circle cx="12" cy="7.800" r="4.200" /><path d="M4 21c0-4.300 3.600-6.600 8-6.600s8 2.300 8 6.600" /></I>,
  install: <I><path d="M12 3v11m0 0 4.500-4.500M12 14 7.500 9.500" /><path d="M4.500 16.500v2.500A1.500 1.500 0 0 0 6 20.500h12a1.500 1.500 0 0 0 1.500-1.500v-2.500" /></I>,
};

function Status() {
  const { t, lang } = useCopy();
  useAdmin((s) => s.settings);
  useNow(20_000);
  const now = darTime(), open = isOpen(now);
  return (
    <p className="status" data-open={open}>
      <i aria-hidden="true" />
      <span>{clock(now, lang)}</span>
      <span className="status-k">{open ? t.nav.open : t.nav.shut}</span>
    </p>
  );
}

function Nav() {
  const { t, lang } = useCopy();
  const patch = useMe((s) => s.patch), count = useCart((s) => s.lines.reduce((n, l) => n + l.qty, 0));
  const { available: canInstall, prompt: install } = useInstall();
  const [open, setOpen] = useState(false);
  const panel = useRef<HTMLDivElement>(null), button = useRef<HTMLButtonElement>(null);
  const { pathname } = useLocation();
  useEffect(() => setOpen(false), [pathname]);
  useNow(60_000);

  useEffect(() => {
    if (!open) return;
    holdScroll(true);
    document.documentElement.classList.add("held");
    const el = panel.current!;
    if (!calm()) void loadGsap().then((gsap) => { if (el.isConnected) gsap.fromTo(el.querySelectorAll("li"), { yPercent: 70, autoAlpha: 0 }, { yPercent: 0, autoAlpha: 1, duration: 0.55, stagger: 0.045, delay: 0.12, ease: "power3.out" }); });
    el.querySelector("a")?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        button.current?.focus();
      } else if (e.key === "Tab") {
        const f = [button.current!, ...el.querySelectorAll<HTMLElement>("a, button")];
        const i = f.indexOf(document.activeElement as HTMLElement);
        e.preventDefault();
        f[(i + (e.shiftKey ? -1 : 1) + f.length) % f.length].focus();
      }
    };
    const wide = window.matchMedia("(min-width: 900px)"), onWide = () => wide.matches && setOpen(false);
    window.addEventListener("keydown", onKey);
    wide.addEventListener("change", onWide);
    return () => {
      holdScroll(false);
      document.documentElement.classList.remove("held");
      window.removeEventListener("keydown", onKey);
      wide.removeEventListener("change", onWide);
    };
  }, [open]);

  const flip = () => patch({ lang: lang === "sw" ? "en" : "sw" });
  const main = [["/menyu", t.nav.menu], ["/mpishi", t.nav.chef], ["/dar", t.nav.dar], ["/msaada", t.nav.help]];
  const more = [["/menyu", t.nav.menu], ["/dar", t.nav.dar], ["/app", t.nav.app], ["/msaada", t.nav.help], ["/akaunti", t.nav.me]];
  return (
    <header className="nav">
      <button type="button" className="skip" onClick={() => document.getElementById("kurasa")?.focus()}>{t.nav.skip}</button>
      <A to="/" className="nav-logo" aria-label={t.nav.home}><Wordmark phase={phaseOf(darTime())} /></A>
      <nav className="nav-main" aria-label={t.nav.label}>
        {main.map(([to, label]) => <NavLink key={to} to={to} viewTransition>{label}</NavLink>)}
      </nav>
      <Status />
      <div className="nav-end">
        {canInstall && (
          <button type="button" className="nav-install" onClick={() => void install()} aria-label={t.app.installBtn} title={t.app.installBtn}>{icons.install}</button>
        )}
        <button type="button" className="lang" onClick={flip} aria-label={`SW EN — ${t.nav.lang}`}>
          <span aria-hidden="true" data-on={lang === "sw"}>SW</span>{" "}<span aria-hidden="true" data-on={lang === "en"}>EN</span>
        </button>
        <NavLink to="/oda" className="nav-text" viewTransition>{t.nav.orders}</NavLink>
        <NavLink to="/akaunti" className="nav-text" viewTransition>{t.nav.me}</NavLink>
        <A to="/kikapu" className="nav-cart" data-cart><span>{t.nav.cart}</span><b data-empty={!count}>{count}</b></A>
        <button ref={button} type="button" className="nav-more" aria-expanded={open} aria-controls="zaidi" onClick={() => setOpen((v) => !v)}>{open ? t.nav.close : t.nav.more}</button>
      </div>
      <div id="zaidi" ref={panel} className="panel" data-open={open} inert={!open} data-lenis-prevent>
        <ul>{more.map(([to, label]) => <li key={to}><A to={to} className="dsp">{label}</A></li>)}</ul>
        <button type="button" className="link" onClick={flip}>{t.nav.lang}</button>
      </div>
    </header>
  );
}

function Tabs() {
  const { t } = useCopy();
  const count = useCart((s) => s.lines.reduce((n, l) => n + l.qty, 0));
  const tabs = [["/", t.nav.homeShort, icons.home], ["/menyu", t.nav.menu, icons.menu], ["/mpishi", t.nav.chef, icons.chef], ["/oda", t.nav.orders, icons.orders], ["/kikapu", t.nav.cart, icons.cart], ["/akaunti", t.nav.me, icons.me]] as const;
  return (
    <nav className="tabs" aria-label={t.nav.label}>
      {tabs.map(([to, label, icon]) => (
        <NavLink key={to} to={to} end={to === "/"} viewTransition {...(to === "/kikapu" ? { "data-cart": true } : {})}>
          {icon}
          <span>{label}</span>
          {to === "/kikapu" && count > 0 && <b>{count}</b>}
        </NavLink>
      ))}
    </nav>
  );
}

function ToastBar() {
  const { t } = useCopy();
  useAdmin((s) => s.menuRev);
  const { toast, hide } = useToast();
  const { pathname } = useLocation();
  const pic = toast?.dishId ? anyDish(toast.dishId) : undefined;
  useEffect(() => {
    if (!toast) return;
    const id = window.setTimeout(hide, toast.action ? 6000 : 3600);
    return () => window.clearTimeout(id);
  }, [toast, hide]);
  return (
    <div className="toast" role="status" aria-live="polite" data-on={!!toast}>
      {toast && (
        <div key={toast.id}>
          {pic && <img src={plateOf(pic)} alt="" />}
          <span>{toast.text}</span>
          {toast.action ? <button type="button" className="link" onClick={() => { toast.action!.run(); hide(); }}>{toast.action.label}</button> : toast.dishId && pathname !== "/kikapu" ? <A to="/kikapu" className="link" onClick={hide}>{t.cart.view}</A> : null}
        </div>
      )}
    </div>
  );
}

function Footer() {
  const { t, lang } = useCopy();
  useAdmin((s) => s.settings);
  useAdmin((s) => s.menuRev);
  return (
    <footer className="foot">
      <Title text={`jiji ${t.foot.rest}`} className="foot-word" plates={["kuku-chapati", "pilau", "samaki", "nyama", "mishkaki", "chipsi-mayai"]} />
      <div className="foot-grid">
        <div>
          <h3>{t.foot.kitchen}</h3>
          <p>{CONTACT.kitchen},<br />Dar es Salaam</p>
          <p>{t.help.hoursV}</p>
        </div>
        <div>
          <h3>{t.foot.talk}</h3>
          <ul>
            <li><a href={whatsapp("Habari BongoFoodie, ")} target="_blank" rel="noopener noreferrer">WhatsApp</a></li>
            <li><a href={`tel:${CONTACT.phone}`}>{CONTACT.phoneLabel}</a></li>
            <li><a href={`mailto:${CONTACT.email}`}>{CONTACT.email}</a></li>
          </ul>
        </div>
        <div>
          <h3>{t.foot.pages}</h3>
          <ul>
            {[["/menyu", t.nav.menu], ["/mpishi", t.nav.chef], ["/dar", t.nav.dar], ["/app", t.nav.app], ["/msaada", t.nav.help], ["/akaunti", t.nav.me]].map(([to, l]) => <li key={to}><A to={to}>{l}</A></li>)}
          </ul>
        </div>
      </div>
      <div className="foot-end">
        <Wordmark />
        <small>{t.foot.map}</small>
        <a href="/admin">{lang === "sw" ? "Jiko" : "Kitchen"}</a>
        <a href="https://github.com/mwijay12/bongofoodie" target="_blank" rel="noopener noreferrer">{t.foot.code}</a>
      </div>
    </footer>
  );
}

export default function Shell() {
  const { lang } = useCopy();
  const { pathname } = useLocation();
  const main = useRef<HTMLElement>(null), first = useRef(true);

  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);
  useNow(60_000);
  const phase = phaseOf(darTime());
  useEffect(() => {
    document.documentElement.dataset.phase = phase;
  }, [phase]);

  // New page: the browser restores or resets the scroll, then focus follows the reader
  useLayoutEffect(() => {
    settleScroll();
    if (first.current) first.current = false;
    else main.current?.focus({ preventScroll: true });
  }, [pathname]);

  return (
    <>
      <Nav />
      <main id="kurasa" ref={main} tabIndex={-1}><Outlet /></main>
      {!["/kikapu", "/malipo", "/mpishi"].includes(pathname) && !pathname.startsWith("/oda/") && <Footer />}
      <Tabs />
      <ToastBar />
      <ScrollRestoration getKey={(l) => l.key} />
    </>
  );
}
