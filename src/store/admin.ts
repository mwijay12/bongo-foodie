import { create } from "zustand";
import { persist } from "zustand/middleware";
import { cleanMenu, setMenuData, type Dish } from "../data/menu";
import { signOutGoogle } from "../lib/auth";
import {
  createFinanceEntry as createCloudFinance,
  deleteDishImage,
  resetCloud as resetCloudData,
  saveDishImage,
  saveMenu,
  saveShop,
  voidFinanceEntry as voidCloudFinance,
  type MenuDoc,
} from "../lib/cloud";
import {
  newFinanceId,
  normalizeFinanceEntry,
  sortedEntries,
  type FinanceEntry,
  type FinanceInput,
} from "../lib/finance";
import { clearSession } from "../lib/session";
import { applySettings, DEFAULT_SETTINGS, fullSettings, settings, type Settings } from "../lib/settings";
import { syncShopSettings } from "../lib/shop";
import { staffRole, type Role } from "../lib/staff";
import { syncTime } from "../lib/time";
import { reportError } from "./toast";

export type { Role };
export const ROLE_LABEL: Record<Role, { sw: string; en: string }> = {
  admin: { sw: "Msimamizi", en: "Admin" },
  cook: { sw: "Mpishi", en: "Cook" },
  driver: { sw: "Dereva", en: "Driver" },
  waiter: { sw: "Mhudumu", en: "Waiter" },
};

type SavedAdmin = Pick<AdminState, "overrides" | "custom" | "hidden" | "settings" | "disabledAreas">;

interface AdminState {
  role: Role | null;
  /** The Gmail account that signed in, staff or not, so the gate can explain a refusal. */
  email: string | null;
  /** False until Firebase Auth has said who is signed in. */
  authChecked: boolean;
  overrides: Record<string, Partial<Dish>>;
  custom: Dish[];
  hidden: string[];
  settings: Settings;
  disabledAreas: string[];
  /** Replacement photos by dish id. Kept out of local storage; the cloud is the only copy. */
  images: Record<string, string>;
  /** Bumped whenever the menu the customer sees changes, so screens can redraw. */
  menuRev: number;
  /** Admin-only ledger, held in memory and never in local storage. */
  financeEntries: FinanceEntry[];
  financeSynced: boolean;
  applyUser: (email: string | null) => void;
  logout: () => void;
  setOverride: (id: string, patch: Partial<Dish>) => void;
  addDish: (d: Dish) => void;
  removeDish: (id: string) => void;
  setDishImage: (id: string, image: string | undefined) => void;
  toggleHidden: (id: string) => void;
  saveSettings: (patch: Partial<Settings>) => void;
  toggleArea: (id: string) => void;
  resetAll: () => void;
  applyRemoteShop: (s: Settings) => void;
  applyRemoteMenu: (m: MenuDoc) => void;
  applyRemoteImages: (images: Record<string, string>) => void;
  applyRemoteFinance: (entries: FinanceEntry[]) => void;
  addFinance: (input: FinanceInput) => FinanceEntry | null;
  voidFinance: (id: string, reason: string) => boolean;
  resetFinance: () => void;
}

const cleanPatch = (p: Partial<Dish>): Partial<Dish> => {
  const out = { ...p };
  delete out.image;
  return out;
};
const cleanDish = (d: Dish): Dish => {
  const out = { ...d };
  delete out.image;
  return out;
};

/** Pushes the current menu and photos into every screen. */
const reapply = (s: Pick<AdminState, "overrides" | "custom" | "hidden" | "settings" | "images">) => {
  applySettings(s.settings);
  syncShopSettings();
  syncTime();
  setMenuData(s.overrides, s.custom, s.hidden, s.images);
};

const pushMenu = (s: Pick<AdminState, "overrides" | "custom" | "hidden" | "disabledAreas">) => {
  void saveMenu({ overrides: s.overrides, custom: s.custom, hidden: s.hidden, disabledAreas: s.disabledAreas }).catch(reportError);
};

export const useAdmin = create<AdminState>()(
  persist(
    (set, get) => ({
      role: null,
      email: null,
      authChecked: false,
      overrides: {},
      custom: [],
      hidden: [],
      settings: fullSettings(),
      disabledAreas: [],
      images: {},
      menuRev: 0,
      financeEntries: [],
      financeSynced: false,
      applyUser: (email) => {
        const clean = email?.trim().toLowerCase() || null;
        const role = staffRole(clean);
        set({
          email: clean,
          role,
          authChecked: true,
          ...(role !== "admin" ? { financeEntries: [], financeSynced: false } : {}),
        });
      },
      logout: () => {
        clearSession();
        set({ role: null, email: null, financeEntries: [], financeSynced: false });
        void signOutGoogle().catch(reportError);
      },
      setOverride: (id, patch) =>
        set((s) => {
          const overrides = { ...s.overrides, [id]: { ...s.overrides[id], ...cleanPatch(patch), id } };
          reapply({ ...s, overrides });
          pushMenu({ ...s, overrides });
          return { overrides, menuRev: s.menuRev + 1 };
        }),
      addDish: (d) =>
        set((s) => {
          const dishToSave = cleanDish(d);
          const custom = [...s.custom.filter((x) => x.id !== dishToSave.id), dishToSave];
          reapply({ ...s, custom });
          pushMenu({ ...s, custom });
          return { custom, menuRev: s.menuRev + 1 };
        }),
      removeDish: (id) =>
        set((s) => {
          const custom = s.custom.filter((x) => x.id !== id);
          const hidden = s.hidden.filter((x) => x !== id);
          const images = { ...s.images };
          const hadImage = id in images;
          delete images[id];
          reapply({ ...s, custom, hidden, images });
          pushMenu({ ...s, custom, hidden });
          if (hadImage) void deleteDishImage(id).catch(reportError);
          return { custom, hidden, images, menuRev: s.menuRev + 1 };
        }),
      setDishImage: (id, image) =>
        set((s) => {
          const images = { ...s.images };
          if (image) images[id] = image;
          else delete images[id];
          reapply({ ...s, images });
          void (image ? saveDishImage(id, image) : deleteDishImage(id)).catch(reportError);
          return { images, menuRev: s.menuRev + 1 };
        }),
      toggleHidden: (id) =>
        set((s) => {
          const hidden = s.hidden.includes(id) ? s.hidden.filter((x) => x !== id) : [...s.hidden, id];
          reapply({ ...s, hidden });
          pushMenu({ ...s, hidden });
          return { hidden, menuRev: s.menuRev + 1 };
        }),
      saveSettings: (patch) =>
        set((s) => {
          const next = fullSettings({ ...s.settings, ...patch, tills: { ...s.settings.tills, ...(patch.tills ?? {}) } });
          applySettings(next);
          syncShopSettings();
          syncTime();
          void saveShop(next).catch(reportError);
          return { settings: next };
        }),
      toggleArea: (id) =>
        set((s) => ({ disabledAreas: s.disabledAreas.includes(id) ? s.disabledAreas.filter((x) => x !== id) : [...s.disabledAreas, id] })),
      resetAll: () =>
        set((s) => {
          const next = { overrides: {}, custom: [], hidden: [], settings: fullSettings(), disabledAreas: [], images: {} };
          reapply(next);
          void resetCloudData().catch(reportError);
          return { ...next, menuRev: s.menuRev + 1 };
        }),
      applyRemoteShop: (next) => {
        applySettings(next);
        syncShopSettings();
        syncTime();
        set({ settings: next });
      },
      applyRemoteMenu: (m) =>
        set((s) => {
          const next = { overrides: m.overrides, custom: m.custom, hidden: m.hidden, disabledAreas: m.disabledAreas };
          reapply({ ...s, ...next });
          return { ...next, menuRev: s.menuRev + 1 };
        }),
      applyRemoteImages: (images) =>
        set((s) => {
          reapply({ ...s, images });
          return { images, menuRev: s.menuRev + 1 };
        }),
      applyRemoteFinance: (entries) => set({ financeEntries: sortedEntries(entries), financeSynced: true }),
      resetFinance: () => set({ financeEntries: [], financeSynced: false }),
      addFinance: (input) => {
        const s = get();
        if (s.role !== "admin" || !s.email) return null;
        const now = Date.now();
        const entry = normalizeFinanceEntry(
          {
            id: newFinanceId(now),
            at: input.at,
            kind: input.kind,
            amount: input.amount,
            category: input.category,
            account: input.account,
            method: input.method,
            note: input.note,
            ref: input.ref,
            createdBy: s.email,
            createdAt: now,
            voidedAt: null,
            voidedBy: "",
            voidReason: "",
          },
          undefined,
        );
        if (!entry) return null;
        set((state) => ({
          financeEntries: sortedEntries([entry, ...state.financeEntries.filter((e) => e.id !== entry.id)]),
        }));
        void createCloudFinance(entry).catch((err) => {
          set((state) => ({ financeEntries: state.financeEntries.filter((e) => e.id !== entry.id) }));
          reportError(err);
        });
        return entry;
      },
      voidFinance: (id, reason) => {
        const s = get();
        if (s.role !== "admin" || !s.email) return false;
        const target = s.financeEntries.find((e) => e.id === id);
        const cleanReason = reason.trim().replace(/\s+/g, " ").slice(0, 160);
        if (!target || target.voidedAt !== null || cleanReason.length < 3) return false;
        const at = Date.now();
        const patch = { voidedAt: at, voidedBy: s.email, voidReason: cleanReason };
        set((state) => ({
          financeEntries: state.financeEntries.map((e) => (e.id === id ? { ...e, ...patch } : e)),
        }));
        void voidCloudFinance(id, s.email, cleanReason, at).catch((err) => {
          set((state) => ({
            financeEntries: state.financeEntries.map((e) =>
              e.id === id ? { ...e, voidedAt: target.voidedAt, voidedBy: target.voidedBy, voidReason: target.voidReason } : e,
            ),
          }));
          reportError(err);
        });
        return true;
      },
    }),
    {
      name: "bongofoodie-admin",
      version: 2,
      partialize: (s): SavedAdmin => ({
        overrides: s.overrides,
        custom: s.custom,
        hidden: s.hidden,
        settings: s.settings,
        disabledAreas: s.disabledAreas,
      }),
      migrate: (persisted, version): SavedAdmin =>
        version < 2
          ? { overrides: {}, custom: [], hidden: [], settings: fullSettings(), disabledAreas: [] }
          : (persisted as SavedAdmin),
      merge: (raw, now): AdminState => {
        const r = (raw ?? {}) as Partial<SavedAdmin>;
        const { overrides, custom } = cleanMenu(r.overrides, r.custom);
        const strings = (v: unknown) => (Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : []);
        return {
          ...now,
          overrides,
          custom,
          hidden: strings(r.hidden),
          settings: fullSettings(r.settings ?? {}),
          disabledAreas: strings(r.disabledAreas),
        };
      },
      onRehydrateStorage: () => (state) => {
        if (state) reapply(state);
      },
    },
  ),
);

/** Compresses an upload into a WebP data URL for preview, then the server sends it to Cloudinary. */
export async function shrinkImage(file: File): Promise<string> {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error("image"));
      el.src = url;
    });
    let edge = 1600;
    for (let i = 0; i < 6; i++) {
      const scale = Math.min(1, edge / Math.max(img.width, img.height));
      const c = document.createElement("canvas");
      c.width = Math.max(1, Math.round(img.width * scale));
      c.height = Math.max(1, Math.round(img.height * scale));
      c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height);
      const out = c.toDataURL("image/webp", i < 2 ? 0.86 : 0.82);
      if (!out.startsWith("data:image/")) throw new Error("image");
      if (out.length <= 1800000) return out;
      edge = Math.round(edge * 0.82);
    }
    throw new Error("image");
  } finally {
    URL.revokeObjectURL(url);
  }
}

export { DEFAULT_SETTINGS, settings };
