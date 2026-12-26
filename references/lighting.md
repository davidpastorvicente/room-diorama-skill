# Lighting, time and weather

All of this is already implemented in `env.js` + `main.js`; a new room only declares its `lights` and `windows` in `room.js` and sets `location` and `routine` in `room.yaml`.

## How the ambience works

Every frame `computeAmbience(date, weather, room.lights)` returns targets; `main.js` eases towards them (sky ~0.5 s, light switches faster, blinds slowly).

- **Sun**: `sunPosition(date, lat, lon)` (low-precision ephemeris) → elevation/azimuth. Direction in room space uses `azimuth - CONFIG.planNorth`, where `planNorth` is the compass bearing of the plan's −Z. A `DirectionalLight` with shadows; colour from a Kelvin ramp (warm at low elevation); intensity reduced by clouds and by the blind (`open = 1 - blind`).
- **Moon**: at night a faint bluish directional light from a fixed direction.
- **Daylight factor** `daylight = smooth(-7°, 6°, elevation)` drives sky colours, hemisphere and environment intensity, tone-mapping exposure (slightly higher at night), UI theme (`body.night`).
- **Weather**: Open-Meteo current conditions (no API key), refreshed every 15 min; WMO code → kind (`clear/partly/cloudy/fog/rain/snow/storm`) → overcast factor, sky tint, and `SkyFX` 2-D effects behind the canvas (stars on clear nights, rain, snow, lightning flashes). Offline fallback = clear-ish preset. `?weather=<preset>` forces one.
- **Window light**: one `RectAreaLight` per `windows[]` entry, pointing inward and slightly down, colour shifting to golden at low sun, intensity × (1 − 0.92 × blind).
- **Phase / status text** (Morning, Midday… / "Ceiling light · TV on") is shown in the info card; labels come from `lights[].label` and `i18n.js`.

## Declaring lamps (`room.lights`)

```js
const CL = D.ceiling_light; // positions and hours come from room.yaml
lights: [
  { id: 'ceiling', label: 'Ceiling light', position: V(cm(CL.from_west), cm(H - CL.drop), cm(CL.from_north)), color: '#ffe4c4',
    intensity: 9, castShadow: true, envBoost: 0.12, to: hours(R.ceiling_light_until), whenDark: true },
  { id: 'bedside', label: 'Lamp', position: V(cm(lx), cm(shadeY + LA.shade.height / 2), cm(lz)), color: '#ffb35c',
    intensity: 1.6, distance: 3.5, from: hours(R.lamp_from), emissive: [[M.lampShade, 1.6]] },
  { id: 'tv', label: 'TV', parent: tv, position: V(-0.2, cm(screenY), 0), color: '#7c9cff',
    intensity: 0.7, distance: 3, from: hours(R.tv_from), to: hours(R.tv_to), flicker: true, emissive: [[M.screen, 0.9]] },
]
```
- `label` is shown in the status text: write it in the UI language (`language` in `room.yaml`).
- `position` is room-local metres, or local to `parent` if given (use a parent for lights on movable furniture so they follow it).
- On while the local hour is in `[from, to)` — wraps past midnight (`from: 23, to: 0.5`). Defaults: `from = routine.wake`, `to = routine.sleep`. `whenDark: true` → only when it's dark inside (night, or heavy overcast with low sun).
- `emissive`: `[material, intensity]` pairs that glow with the light (lamp shades, screens, LED strips).
- `flicker`: TV-like modulation. `envBoost`: adds ambient fill (use for the main ceiling light so the whole room brightens, not just a hotspot).
- Typical intensities (physically based, decay 2): ceiling 6–12 with castShadow; table/bedside lamp 1–2.5, distance 3–4; screen glow 0.5–1; LED strip 0.5–1 per point.
- Translate the user's routine literally into `room.yaml`: "the TV is on from 22 to 00" → `tv_from: "22:00"`, `tv_to: "24:00"`. If a movable's schedule and its light describe the same habit, read both from the same keys so they stay in sync.

## Declaring windows (`room.windows`)

```js
windows: [{ center: V(cm(-4), cm((wy0 + wy1) / 2), cm((wz0 + wz1) / 2)), inward: V(1, 0, 0),
  width: cm(WI.width - 2 * WI.frame), height: cm(WI.height - 2 * WI.frame), blind: blindPivot, strength: 1 }]
```
`center` = middle of the glass just inside it (room-local m), `inward` = unit vector into the room, `width/height` of the glass in m, optional `blind` pivot and `strength` multiplier (e.g. 0.6 for a small or north-facing window).

## Routine and blinds (`room.yaml`)

```yaml
routine:
  wake: "08:00"
  sleep: "00:30"
  blind_lowered_pct: { night: 100, day: 0 }
  lamp_from: "23:00"
```
`config.js` turns these into `CONFIG.routine` (`wake`, `sleep` in decimal hours; `blind` as a 0–1 fraction lowered). Users often want something like "down at night, ~80% up by day" → `{ night: 100, day: 20 }`. Hours for individual lights and schedules (`lamp_from`, `tv_from`…) also go here; `room.js` reads them with `hours(R.lamp_from)`. The blind is down when the sun is below −1°. For more complex rules (half down at siesta, down while sleeping) edit the `blind` line in `computeAmbience`.

## Orientation

`location.plan_north` in `room.yaml` (`CONFIG.planNorth` in code) decides where sunlight lands, which users recognise immediately ("the sun comes in the afternoon"). Find it from: the user, a map of the address (the façade the window is on), or the plan's north arrow. If unknown, choose one, state it, and ask. Test with `?t=` at morning and late afternoon and check the sun patch moves as expected.

## Tuning the look

- Day too flat → raise sun intensity factor (4.2) or lower hemi; too contrasty → raise `envIntensity` base.
- Night too dark to see the room → raise night exposure (`1.0 + 0.3 * (1 - daylight)`) or the moon (0.35); too bright → lower them. The room should read clearly at night with only the lamps on.
- Colours look washed: ACES tone mapping desaturates; push material colours slightly.
- Always compare a day screenshot, a night screenshot and an overcast/rain one.
