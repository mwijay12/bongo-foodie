import raw from "./areas.json";

export interface Area {
  id: string;
  name: string;
  district: string;
  /** Road distance from the kitchen in Kijitonyama, measured by OSRM on OpenStreetMap roads */
  km: number;
  x: number;
  z: number;
  /** Delta-encoded route, in units of 10 metres */
  route: string;
}

export const AREAS = (raw as Area[]).slice().sort((a, b) => a.name.localeCompare(b.name));
export const DISTRICTS = ["Kinondoni", "Ubungo", "Ilala", "Temeke", "Kigamboni"];
export const area = (id: string | null | undefined) => AREAS.find((a) => a.id === id);

/** Kitchen, kilometres from the city centre */
export const KITCHEN = { x: -4.6, z: -4.35 };

/** Motorbike pace through Dar traffic, about 23 km/h, plus handover. An estimate, and always labelled as one. */
export const rideMinutes = (km: number) => Math.round(4 + km * 2.6);

/** Route as x, z pairs in kilometres */
export function routeOf(a: Area) {
  const d = a.route.split(" ").map(Number);
  const out = new Float32Array(d.length);
  let x = 0, z = 0;
  for (let i = 0; i < d.length; i += 2) {
    x += d[i];
    z += d[i + 1];
    out[i] = x / 100;
    out[i + 1] = z / 100;
  }
  return out;
}
