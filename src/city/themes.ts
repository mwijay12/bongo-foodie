import { Color, Vector3 } from "three";
import type { PhaseId } from "../lib/time";

/** Light and colour of Dar through the day. Sampled from daylight photos of the harbour, then pushed. */
export interface Theme {
  zenith: Color;
  horizon: Color;
  halo: Color;
  sun: Color;
  sunPower: number;
  /** Where the light comes from. East is +x. */
  dir: Vector3;
  hemiSky: Color;
  hemiGround: Color;
  hemiPower: number;
  deep: Color;
  shallow: Color;
  land: Color;
  road: Color;
  letter: Color;
  /** 0 day, 1 windows and street lights on */
  night: number;
  glow: number;
}

const c = (hex: string) => new Color(hex);
const v = (x: number, y: number, z: number) => new Vector3(x, y, z).normalize();

export const THEMES: Record<PhaseId, Theme> = {
  asubuhi: {
    zenith: c("#8ED6DC"), horizon: c("#FFDDB5"), halo: c("#FFF0CE"),
    sun: c("#FFD09A"), sunPower: 3.1, dir: v(0.86, 0.42, 0.3),
    hemiSky: c("#D6EEF2"), hemiGround: c("#D8A989"), hemiPower: 1.5,
    deep: c("#0E9DB5"), shallow: c("#5FD8D0"), land: c("#EFE0BC"), road: c("#FDFBF2"),
    letter: c("#F58220"), night: 0, glow: 0.12,
  },
  mchana: {
    zenith: c("#10AFC6"), horizon: c("#BDEFEA"), halo: c("#57CFD9"),
    sun: c("#FFF4DD"), sunPower: 3.4, dir: v(0.62, 0.95, 0.5),
    hemiSky: c("#E2F7F8"), hemiGround: c("#CDBB93"), hemiPower: 1.45,
    deep: c("#0E9DB5"), shallow: c("#5FD8D0"), land: c("#EDE3C8"), road: c("#FDFBF2"),
    letter: c("#F58220"), night: 0, glow: 0.1,
  },
  jioni: {
    zenith: c("#D93A2B"), horizon: c("#FFBE4A"), halo: c("#FF7A2F"),
    sun: c("#FF9A4D"), sunPower: 2.7, dir: v(0.35, 0.42, 0.9),
    hemiSky: c("#FFB489"), hemiGround: c("#6A3350"), hemiPower: 1.25,
    deep: c("#8A3550"), shallow: c("#F0855A"), land: c("#D89A6A"), road: c("#F5D9B0"),
    letter: c("#5C1D3C"), night: 0.62, glow: 0.12,
  },
  usiku: {
    zenith: c("#07132C"), horizon: c("#1F4673"), halo: c("#16315A"),
    sun: c("#A9CBFF"), sunPower: 1.15, dir: v(0.7, 0.8, 0.35),
    hemiSky: c("#4468A3"), hemiGround: c("#0B1226"), hemiPower: 1.15,
    deep: c("#07142D"), shallow: c("#123A62"), land: c("#1B2F52"), road: c("#54607A"),
    letter: c("#F58220"), night: 1, glow: 0.5,
  },
};

export const cloneTheme = (t: Theme): Theme => {
  const out = { ...t } as Record<string, unknown>;
  for (const k in t) {
    const val = t[k as keyof Theme];
    if (val instanceof Color || val instanceof Vector3) out[k] = val.clone();
  }
  return out as unknown as Theme;
};

export function mixTheme(out: Theme, a: Theme, b: Theme, t: number) {
  for (const k in a) {
    const key = k as keyof Theme;
    const x = a[key], y = b[key];
    if (x instanceof Color) (out[key] as Color).lerpColors(x, y as Color, t);
    else if (x instanceof Vector3) (out[key] as Vector3).lerpVectors(x, y as Vector3, t).normalize();
    else (out as unknown as Record<string, number>)[k] = (x as number) + ((y as number) - (x as number)) * t;
  }
  return out;
}
