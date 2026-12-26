/** Branch settings. Defaults follow supabase/schema.sql; the admin page can change them. */
export interface Settings {
  deliveryFee: number;
  promoCode: string;
  promoOff: number;
  openHour: number;
  closeHour: number;
  phone: string;
  phoneLabel: string;
  whatsapp: string;
  email: string;
  kitchen: string;
  tills: { mpesa: string; tigo: string; airtel: string; halo: string };
}

export const DEFAULT_SETTINGS: Settings = {
  deliveryFee: 3000,
  promoCode: "KARIBU2000",
  promoOff: 2000,
  openHour: 8,
  closeHour: 22,
  phone: "+255790942616",
  phoneLabel: "+255 790 942 616",
  whatsapp: "255790942616",
  email: "info@tanzaniareach.com",
  kitchen: "Kijitonyama, Kinondoni",
  tills: { mpesa: "556677", tigo: "223344", airtel: "889900", halo: "112233" },
};

/** A complete settings object: anything missing or left undefined falls back to the defaults. */
export function fullSettings(p: Partial<Settings> = {}): Settings {
  return {
    deliveryFee: p.deliveryFee ?? DEFAULT_SETTINGS.deliveryFee,
    promoCode: p.promoCode ?? DEFAULT_SETTINGS.promoCode,
    promoOff: p.promoOff ?? DEFAULT_SETTINGS.promoOff,
    openHour: p.openHour ?? DEFAULT_SETTINGS.openHour,
    closeHour: p.closeHour ?? DEFAULT_SETTINGS.closeHour,
    phone: p.phone ?? DEFAULT_SETTINGS.phone,
    phoneLabel: p.phoneLabel ?? DEFAULT_SETTINGS.phoneLabel,
    whatsapp: p.whatsapp ?? DEFAULT_SETTINGS.whatsapp,
    email: p.email ?? DEFAULT_SETTINGS.email,
    kitchen: p.kitchen ?? DEFAULT_SETTINGS.kitchen,
    tills: { ...DEFAULT_SETTINGS.tills, ...(p.tills ?? {}) },
  };
}

let current: Settings = { ...DEFAULT_SETTINGS, tills: { ...DEFAULT_SETTINGS.tills } };
export const settings = () => current;
export function applySettings(patch: Partial<Settings>) {
  current = fullSettings(patch);
}
