import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router";
import CityMap from "../components/City";
import { PHASE_COLOR } from "../components/Logo";
import OrderChat from "../components/OrderChat";
import { StaffAccess } from "../components/StaffAccess";
import { A, Btn, BtnLink, BtnOut, Dots, Rings, Title } from "../components/ui";
import { area } from "../data/areas";
import { anyDish, dish, plateOf, tsh } from "../data/menu";
import { useCopy } from "../i18n/copy";
import { fetchOrder } from "../lib/cloud";
import { useNow } from "../lib/motion";
import { CONTACT, orderMessage, progressOf, whatsapp, type Order, type Stage } from "../lib/shop";
import { clockAt, PHASES } from "../lib/time";
import { useAdmin, useCart, useOrders, useToast } from "../store";
import Lost from "./Lost";
import { usePage } from "./page";

const STEP: Record<Stage, number> = { saved: -1, scheduled: 0, cooking: 1, road: 2, due: 3, received: 4, cancelled: -1 };

function useReorder() {
  const { t } = useCopy();
  const add = useCart((s) => s.add), show = useToast((s) => s.show), go = useNavigate();
  return (o: Order) => {
    o.lines.filter((l) => dish(l.id)).forEach((l) => add({ id: l.id, qty: l.qty, addons: l.addonIds, note: l.note }));
    show({ text: t.order.reordered, dishId: o.lines[0]?.id });
    go("/kikapu", { viewTransition: true });
  };
}

export function OrdersPage() {
  const { t, lang } = useCopy();
  usePage(`${t.order.list} | BongoFoodie`, true);
  const role = useAdmin((s) => s.role);
  const staff = role === "admin" || role === "waiter";
  useAdmin((s) => s.menuRev);
  const mine = useOrders((s) => s.mine), cloud = useOrders((s) => s.orders);
  const orders = staff ? cloud : mine;
  const now = useNow(15_000), again = useReorder();
  if (!orders.length)
    return (
      <section className="empty">
        <div className="empty-plate" aria-hidden="true" />
        <Title as="h1" text={t.order.none} instant />
        <p>{staff ? t.order.staffNone : t.order.noneBody}</p>
        {!staff && <BtnLink to="/menyu">{t.order.start}</BtnLink>}
        <StaffAccess />
      </section>
    );
  return (
    <section className="orders">
      <Title as="h1" text={t.order.list} instant />
      <StaffAccess />
      <ul>
        {orders.map((o) => {
          const p = progressOf(o, now);
          return (
            <li key={o.id} data-stage={p.stage}>
              <A to={`/oda/${o.id}`}>
                <span className="stack" aria-hidden="true">
                  {[...new Set(o.lines.map((l) => l.id))].flatMap((id) => {
                    const d = anyDish(id);
                    return d ? [<img key={id} src={plateOf(d)} alt="" />] : [];
                  }).slice(0, 3)}
                </span>
                <span className="orders-text"><b className="dsp">{t.order.stage[p.stage]}</b><span>{o.lines.map((l) => `${l.qty} x ${l.name[lang]}`).join(", ")}</span></span>
                <span className="orders-end"><b>{tsh(o.totals.total)}</b><span>{o.id}, {area(o.areaId)?.name}</span></span>
              </A>
              {(p.stage === "received" || p.stage === "cancelled") && <button type="button" className="link" onClick={() => again(o)}>{t.order.again}</button>}
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function Track({ o }: { o: Order }) {
  const { t, lang } = useCopy(), s = t.order;
  useAdmin((s) => s.settings);
  const now = useNow(4_000), p = progressOf(o, now), a = area(o.areaId);
  usePage(`${s.stage[p.stage]}, ${o.id} | BongoFoodie`, true);
  const mark = useOrders((x) => x.mark), show = useToast((x) => x.show), again = useReorder();
  const live = p.stage === "scheduled" || p.stage === "cooking" || p.stage === "road" || p.stage === "due";
  const message = orderMessage(o);
  const who = [o.name, o.phone].filter(Boolean).join(", ");
  const where = [o.landmark, a?.name].filter(Boolean).join(", ");
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(message.replace(/\*/g, ""));
      show({ text: s.copied });
    } catch {
      window.prompt(s.copy, message.replace(/\*/g, ""));
    }
  };
  return (
    <section className="track" data-stage={p.stage}>
      <CityMap areaId={o.areaId} ride={p.stage === "road" ? p.road : p.stage === "due" || p.stage === "received" ? 1 : 0} showRide={p.stage !== "cancelled"} className="track-map" pad={{ top: 0.1, bottom: 0.04 }} />
      <div className="track-panel">
        <p className="track-id">{o.id}. {s.placed(clockAt(o.createdAt, lang))}</p>
        <h1 className="dsp" aria-live="polite"><Dots text={s.stage[p.stage]} /></h1>
        <p>{s.say[p.stage]}</p>
        {live && p.stage !== "due" && <p className="eta"><span>{s.arrive}</span><b className="dsp">{clockAt(p.eta, lang)}</b></p>}
        {p.stage !== "cancelled" && <Rings names={s.steps} active={STEP[p.stage]} label={s.steps.join(", ")} colors={PHASES.map((x) => PHASE_COLOR[x])} />}
        <div className="track-do">
          {p.stage === "saved" && <BtnOut tone="sun" href={whatsapp(message)} onClick={() => mark(o.id, "sentAt")}>{s.send}</BtnOut>}
          {live && <Btn tone={p.stage === "due" || p.stage === "road" ? "sun" : "ink"} onClick={() => mark(o.id, "receivedAt")}>{s.got}</Btn>}
          {(p.stage === "received" || p.stage === "cancelled") && <Btn tone="sun" onClick={() => again(o)}>{s.again}</Btn>}
          {live && <a className="link" href={whatsapp(message)} target="_blank" rel="noopener noreferrer">{s.resend}</a>}
          {live && <a className="link" href={`tel:${CONTACT.phone}`}>{s.call}</a>}
          {p.stage === "saved" && <button type="button" className="link" onClick={() => mark(o.id, "cancelledAt")}>{s.cancel}</button>}
          {(p.stage === "scheduled" || p.stage === "cooking") && <a className="link" href={whatsapp(s.cancelMsg(o.id))} target="_blank" rel="noopener noreferrer" onClick={() => mark(o.id, "cancelledAt")}>{s.cancel}</a>}
        </div>
        {live && <p className="fine">{s.note}</p>}

        <OrderChat orderId={o.id} side="customer" />

        <section className="receipt">
          <h2>{s.receipt}</h2>
          <ul>
            {o.lines.map((l, i) => (
              <li key={i}>
                <span>{l.qty} x {l.name[lang]}{l.addons.length > 0 && <small>+ {l.addons.map((x) => x[lang]).join(", ")}</small>}{l.note && <small>“{l.note}”</small>}</span>
                <b>{tsh(l.unit * l.qty)}</b>
              </li>
            ))}
          </ul>
          <dl className="sums">
            <div><dt>{t.cart.food}</dt><dd>{tsh(o.totals.subtotal)}</dd></div>
            <div><dt>{t.cart.delivery}</dt><dd>{tsh(o.totals.delivery)}</dd></div>
            {o.totals.discount > 0 && <div className="less"><dt>{t.cart.off}</dt><dd>-{tsh(o.totals.discount)}</dd></div>}
            <div className="all"><dt>{t.cart.total}</dt><dd className="dsp">{tsh(o.totals.total)}</dd></div>
          </dl>
          <p>{who && <>{who}<br /></>}{where}<br />{o.pay === "cash" ? t.checkout.cash : t.checkout.lipa}{o.slot ? `, ${clockAt(o.slot, lang)}` : ""}</p>
          <button type="button" className="link" onClick={copy}>{s.copy}</button>
        </section>
      </div>
    </section>
  );
}

export function OrderPage() {
  const { id = "" } = useParams();
  const { t } = useCopy();
  const mine = useOrders((s) => s.mine.find((x) => x.id === id));
  const cloud = useOrders((s) => s.orders.find((x) => x.id === id));
  const contact = useOrders((s) => s.contacts[id]);
  const receive = useOrders((s) => s.receiveOrder);
  const [tried, setTried] = useState(false);
  const o = mine ?? (cloud ? { ...cloud, name: cloud.name || contact?.name || "", phone: cloud.phone || contact?.phone || "", landmark: cloud.landmark || contact?.landmark || "" } : undefined);

  useEffect(() => {
    if (o || tried) return;
    let alive = true;
    fetchOrder(id)
      .then((found) => {
        if (!alive) return;
        if (found) receive(found);
        setTried(true);
      })
      .catch(() => {
        if (alive) setTried(true);
      });
    return () => {
      alive = false;
    };
  }, [id, o, tried, receive]);

  if (!o)
    return tried ? (
      <Lost text={t.order.missing}><BtnLink to="/oda">{t.order.list}</BtnLink></Lost>
    ) : (
      <section className="empty">
        <Title as="h1" text={t.order.loading} instant />
      </section>
    );
  return <Track o={o} />;
}
