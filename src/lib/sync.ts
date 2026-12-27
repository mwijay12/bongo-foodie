import type { Unsubscribe } from "firebase/firestore";
import { useCart, useOrders } from "../store";
import { useAdmin, type Role } from "../store/admin";
import { reportError } from "../store/toast";
import { watchAuth } from "./auth";
import { fetchContact, watchFinanceEntries, watchImages, watchMenu, watchOrderList, watchShop } from "./cloud";

let started = false;
let stopOrders: Unsubscribe | null = null;
let stopFinance: Unsubscribe | null = null;
const fetchingContacts = new Set<string>();
let lastReport = 0;

const isStaff = (role: Role | null): boolean => role !== null;

/** Keeps a broken connection from stacking the same message again and again. */
function fail(e: unknown) {
  console.error(e);
  if (Date.now() - lastReport < 15000) return;
  lastReport = Date.now();
  reportError(e);
}

/** Only the kitchen and riders may read the order book; contacts are fetched one by one alongside it. */
function watchStaff(role: Role | null) {
  stopOrders?.();
  stopOrders = null;
  fetchingContacts.clear();
  if (!isStaff(role)) {
    useOrders.getState().resetCloud();
    return;
  }
  stopOrders = watchOrderList((list) => {
    useOrders.getState().setCloudOrders(list);
    for (const o of list) {
      if (o.id in useOrders.getState().contacts || fetchingContacts.has(o.id)) continue;
      fetchingContacts.add(o.id);
      fetchContact(o.id)
        .then((c) => {
          fetchingContacts.delete(o.id);
          if (isStaff(useAdmin.getState().role)) useOrders.getState().setContact(o.id, c);
        })
        .catch((e) => {
          fetchingContacts.delete(o.id);
          if (isStaff(useAdmin.getState().role)) useOrders.getState().setContact(o.id, null);
          console.error(e);
        });
    }
  }, fail);
}

/** The ledger is admin-only. If the Firestore rules have not been deployed yet, keep the UI quiet. */
function failFinance(e: unknown) {
  const code = (e as { code?: string } | null)?.code;
  if (code === "permission-denied") {
    console.warn("Finance ledger is not readable for this session. Deploy the admin Firestore rules.");
    return;
  }
  fail(e);
}

function watchFinance(role: Role | null) {
  stopFinance?.();
  stopFinance = null;
  if (role !== "admin") {
    useAdmin.getState().resetFinance();
    return;
  }
  stopFinance = watchFinanceEntries((entries) => {
    if (useAdmin.getState().role === "admin") useAdmin.getState().applyRemoteFinance(entries);
  }, failFinance);
}

/** Opens the live connections to the shop's database: settings, menu, photos and the staff order book. */
export function startSync() {
  if (started) return;
  started = true;

  watchShop((s) => useAdmin.getState().applyRemoteShop(s), fail);
  watchMenu((m) => {
    useAdmin.getState().applyRemoteMenu(m);
    useCart.getState().prune();
  }, fail);
  watchImages((images) => {
    useAdmin.getState().applyRemoteImages(images);
    useCart.getState().prune();
  }, fail);

  watchStaff(useAdmin.getState().role);
  watchFinance(useAdmin.getState().role);
  useAdmin.subscribe((s, prev) => {
    if (s.role !== prev.role) {
      watchStaff(s.role);
      watchFinance(s.role);
    }
  });
  watchAuth((user) => useAdmin.getState().applyUser(user?.email ?? null));
}
