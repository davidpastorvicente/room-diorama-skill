// Time, sun position, live weather and the room's lighting "ambience".
import * as THREE from 'three';
import { CONFIG } from './config.js';
import { STR } from './i18n.js';

const RAD = Math.PI / 180;
const clamp01 = (x) => Math.min(1, Math.max(0, x));
const smooth = (a, b, x) => {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};

// Low-precision solar ephemeris (±0.5°), plenty for lighting.
export function sunPosition(date, lat, lon) {
  const d = date.getTime() / 86400000 - 10957.5;
  const g = (357.529 + 0.98560028 * d) * RAD;
  const q = 280.459 + 0.98564736 * d;
  const L = (q + 1.915 * Math.sin(g) + 0.02 * Math.sin(2 * g)) * RAD;
  const e = (23.439 - 0.00000036 * d) * RAD;
  const ra = Math.atan2(Math.cos(e) * Math.sin(L), Math.cos(L));
  const dec = Math.asin(Math.sin(e) * Math.sin(L));
  const gmst = (((18.697374558 + 24.06570982441908 * d) % 24) + 24) % 24;
  const H = (gmst * 15 + lon) * RAD - ra;
  const phi = lat * RAD;
  const alt = Math.asin(Math.sin(phi) * Math.sin(dec) + Math.cos(phi) * Math.cos(dec) * Math.cos(H));
  const az = Math.atan2(-Math.sin(H), Math.tan(dec) * Math.cos(phi) - Math.sin(phi) * Math.cos(H));
  return { elevation: alt / RAD, azimuth: ((az / RAD) + 360) % 360 };
}

const tzFmt = new Intl.DateTimeFormat('en-GB', {
  timeZone: CONFIG.location.timeZone, hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23',
});
export function localHours(date) {
  const p = Object.fromEntries(tzFmt.formatToParts(date).map((x) => [x.type, x.value]));
  return +p.hour + p.minute / 60 + p.second / 3600;
}

// [from, to) in local hours; wraps past midnight when from > to (e.g. 23 → 0.5).
export const inRange = (h, a, b) => (a <= b ? h >= a && h < b : h >= a || h < b);

// ---------- weather (Open-Meteo, no key needed) ----------
const WMO = [
  [[0], 'clear', 'clear'],
  [[1], 'mainlyClear', 'clear'],
  [[2], 'partly', 'partly'],
  [[3], 'cloudy', 'cloudy'],
  [[45, 48], 'fog', 'fog'],
  [[51, 53, 55, 56, 57], 'drizzle', 'rain'],
  [[61, 63, 65, 66, 67], 'rain', 'rain'],
  [[71, 73, 75, 77], 'snow', 'snow'],
  [[80, 81, 82], 'showers', 'rain'],
  [[85, 86], 'snowShowers', 'snow'],
  [[95, 96, 99], 'storm', 'storm'],
];
export function describeWeather(code) {
  const hit = WMO.find(([codes]) => codes.includes(code));
  return hit ? { text: STR.weather[hit[1]], kind: hit[2] } : { text: '—', kind: 'partly' };
}

// Used by ?weather=<preset> and as the offline fallback.
export const PRESETS = {
  clear: { code: 0, cloudCover: 5, temperature: 14 },
  cloudy: { code: 3, cloudCover: 95, temperature: 11 },
  rain: { code: 63, cloudCover: 100, temperature: 9, precipitation: 2 },
  snow: { code: 73, cloudCover: 100, temperature: -1, precipitation: 1 },
  storm: { code: 95, cloudCover: 100, temperature: 16, precipitation: 6 },
  fog: { code: 45, cloudCover: 90, temperature: 6 },
};

export async function fetchWeather() {
  const { lat, lon, timeZone } = CONFIG.location;
  const url =
    `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}` +
    `&current=temperature_2m,weather_code,cloud_cover,precipitation,is_day` +
    `&forecast_days=1&timezone=${encodeURIComponent(timeZone)}`;
  const res = await fetch(url, { cache: 'no-store' });
  if (!res.ok) throw new Error(`Open-Meteo ${res.status}`);
  const j = await res.json();
  return {
    code: j.current.weather_code,
    cloudCover: j.current.cloud_cover,
    temperature: j.current.temperature_2m,
    precipitation: j.current.precipitation,
    fetchedAt: new Date(),
  };
}

// ---------- ambience ----------
const C = (hex) => new THREE.Color(hex);
const SKY = {
  night: [C('#0a1224'), C('#1b2742')],
  twilight: [C('#2a3963'), C('#d98d72')],
  golden: [C('#88abd3'), C('#f0c79c')],
  day: [C('#9fc3e6'), C('#e9eef2')],
  overcastDay: [C('#aab2bb'), C('#dadde0')],
  overcastNight: [C('#11161e'), C('#222831')],
};
const mix = (a, b, t) => [a[0].clone().lerp(b[0], t), a[1].clone().lerp(b[1], t)];

function kelvin(k) {
  // Tanner Helland approximation → THREE.Color (sRGB)
  const t = k / 100;
  let r, g, b;
  if (t <= 66) {
    r = 255;
    g = 99.47 * Math.log(t) - 161.12;
    b = t <= 19 ? 0 : 138.52 * Math.log(t - 10) - 305.04;
  } else {
    r = 329.7 * Math.pow(t - 60, -0.1332);
    g = 288.12 * Math.pow(t - 60, -0.0755);
    b = 255;
  }
  const c = (v) => Math.min(255, Math.max(0, v)) / 255;
  return new THREE.Color().setRGB(c(r), c(g), c(b), THREE.SRGBColorSpace);
}

/**
 * lightSpecs: room.lights. Each light is on while the local hour is in [from, to) (default: the whole
 * awake period wake → sleep) and, with whenDark, only if it is dark inside.
 */
export function computeAmbience(date, weather, lightSpecs = []) {
  const { lat, lon } = CONFIG.location;
  const R = CONFIG.routine;
  const { elevation, azimuth } = sunPosition(date, lat, lon);
  const h = localHours(date);
  const info = describeWeather(weather?.code ?? 1);
  const cloud = clamp01((weather?.cloudCover ?? 30) / 100);
  const wet = ['rain', 'snow', 'storm', 'fog'].includes(info.kind) ? 1 : 0;
  const overcast = Math.max(cloud, wet * 0.95);

  const daylight = smooth(-7, 6, elevation); // 0 night → 1 day
  const daylightEff = daylight * (1 - 0.5 * overcast);
  const golden = daylight * (1 - smooth(3, 18, elevation));

  const sleeping = inRange(h, R.sleep, R.wake);
  const dark = daylightEff < 0.5 || (overcast > 0.85 && elevation < 12);
  const lights = {};
  const onNames = [];
  for (const s of lightSpecs) {
    const on = inRange(h, s.from ?? R.wake, s.to ?? R.sleep) && (!s.whenDark || dark);
    lights[s.id] = on ? 1 : 0;
    if (on && s.label) onNames.push(s.label);
  }
  const blind = elevation < -1 ? R.blind.night : R.blind.day;
  const open = 1 - blind;

  // direct light: the sun by day, a faint moon by night
  const sunUp = smooth(-1.5, 5, elevation);
  const isMoon = sunUp < 0.02;
  const az = (isMoon ? 245 : azimuth) - CONFIG.planNorth;
  const el = isMoon ? 38 : Math.max(elevation, 1.5);
  const dir = new THREE.Vector3(
    Math.sin(az * RAD) * Math.cos(el * RAD),
    Math.sin(el * RAD),
    -Math.cos(az * RAD) * Math.cos(el * RAD),
  ).normalize();
  const sunIntensity = isMoon
    ? 0.35 * (1 - overcast) * open
    : sunUp * (1 - 0.93 * Math.pow(overcast, 1.4)) * 4.2 * open;
  const sunColor = isMoon ? C('#9db3dc') : kelvin(2300 + 3300 * smooth(0, 28, elevation));

  // sky colours (page background) and diffuse light through the windows
  let sky = mix(SKY.night, SKY.twilight, smooth(-12, -3, elevation));
  sky = mix(sky, SKY.golden, smooth(-3, 4, elevation));
  sky = mix(sky, SKY.day, smooth(4, 20, elevation));
  sky = mix(sky, daylight > 0.5 ? SKY.overcastDay : SKY.overcastNight, overcast * 0.75);

  const windowColor = C('#dfe9f6').lerp(C('#ffd6aa'), golden * 0.7);
  const windowLight = daylightEff * 4.5 * (1 - blind * 0.92);

  const P = STR.phase;
  let phase = P.night;
  if (elevation > -7 && elevation < 4) phase = h < 13 ? P.dawn : P.dusk;
  else if (elevation >= 4) phase = h < 12 ? P.morning : h < 15.5 ? P.midday : P.afternoon;

  let status = onNames.length ? STR.status.on(onNames) : STR.status.off;
  if (sleeping && !onNames.length) status = STR.status.asleep;
  else if (!onNames.length && daylight > 0.5) status = STR.status.natural;

  return {
    hours: h,
    elevation,
    azimuth,
    daylight,
    daylightEff,
    overcast,
    weatherKind: info.kind,
    weatherText: info.text,
    sleeping,
    dark,
    night: daylight < 0.35,
    sunDir: dir,
    sunIntensity,
    sunColor,
    skyTop: sky[0],
    skyBottom: sky[1],
    hemiSky: sky[0].clone().lerp(C('#ffffff'), 0.5),
    hemiIntensity: 0.1 + 0.3 * daylightEff,
    envIntensity: 0.08 + 0.24 * daylightEff,
    windowLight,
    windowColor,
    lights,
    anyLight: onNames.length > 0,
    blind,
    phase,
    status,
  };
}
