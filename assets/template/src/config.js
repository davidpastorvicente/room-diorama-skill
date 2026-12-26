// Loads room.yaml, the single source of truth for the room's measurements, routine and location.
// DATA is the file as written (cm); CONFIG is the part the engine needs, in its own units.
import { load } from 'js-yaml';

const res = await fetch(new URL('../room.yaml', import.meta.url), { cache: 'no-cache' });
if (!res.ok) throw new Error(`room.yaml: ${res.status}`);

/** Everything in room.yaml, as written there. */
export const DATA = load(await res.text());

/** "HH:MM" → local hours with decimals ("22:30" → 22.5; "24:00" → 24). */
export const hours = (hhmm) => {
  const [h, m = 0] = String(hhmm).split(':').map(Number);
  return h + m / 60;
};

const L = DATA.location;
const R = DATA.routine;
export const CONFIG = {
  title: DATA.title,
  lang: DATA.language, // UI language, see i18n.js ('en', 'es'; add more there)
  location: { name: L.name, lat: L.latitude, lon: L.longitude, timeZone: L.time_zone },
  // Compass bearing (degrees, clockwise from north) of the plan's -Z direction ("plan top").
  planNorth: L.plan_north,
  weatherRefreshMinutes: L.weather_refresh_min,
  storageKey: DATA.storage_key, // localStorage prefix for the furniture layout
  routine: {
    wake: hours(R.wake),
    sleep: hours(R.sleep),
    // fraction of each window covered by its roller blind (0 = fully up, 1 = fully down)
    blind: { night: R.blind_lowered_pct.night / 100, day: R.blind_lowered_pct.day / 100 },
  },
};
