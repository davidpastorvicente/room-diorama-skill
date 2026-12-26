# Engine architecture

```
index.html      import map (three, js-yaml → ./vendor), UI skeleton (info card, toolbar, hint), loads src/main.js
style.css       glass cards, day/night theme (body.night), mobile layout (≤640px), ?ui=0 hides UI
serve.py        no-cache threaded static server (+ prints LAN URL)
vendor/         three.module.js, three.core.js, addons/, js-yaml.mjs (downloaded by scripts/scaffold.py)
room.yaml       every measurement, title, language, location and routine: the single source of truth
src/config.js   loads room.yaml → DATA (as written, cm) and CONFIG (engine settings); hours("HH:MM")
src/i18n.js     UI strings per language
src/room.js     buildRoom(): geometry + declarations (the only big file you write)
src/textures.js procedural canvas textures
src/env.js      sun ephemeris, Open-Meteo weather, computeAmbience()
src/skyfx.js    2-D canvas behind WebGL: stars / rain / snow / lightning
src/icons.js    inline SVG icons
src/main.js     renderer, camera, lights, cutaway, UI, drag & drop, schedules, render loop
```

## The `buildRoom()` contract

`main.js` expects `buildRoom({ lowQuality })` to return:

| Key | Type | Purpose |
|---|---|---|
| `root` | Group | Everything; positioned so the room is centred at the origin |
| `sides` | `{N,S,W,E: {walls, decor, normal: Vector2, cut, target}}` | Cutaway groups |
| `materials` | object | For debugging/tweaks |
| `toWorld(v)` | fn | Room-local metres → world |
| `size` | `{w, d, h}` m | Outer footprint and height (camera framing, shadows) |
| `lights` | array | Lamp specs (see lighting.md) |
| `windows` | array | Window specs (see lighting.md) |
| `movables` | `{key: Group}` | Draggable furniture (may be `{}`; the reset button hides itself) |
| `schedules` | object | Optional time-of-day spots for movables |
| `obstacles` | Group[] | Static furniture for collisions |
| `fixedBoxes` | Box3[] | Extra blockers (room-local m) |
| `interior` | Box3 | Allowed area for movables (room-local m) |

Also export `CUT` (folded wall height fraction).

`buildRoom()` takes its numbers from `DATA` (imported as `D`), never from literals: sizes and positions come from `room.yaml`, and everything derived from them is calculated in `room.js`. `config.js` uses top-level `await` to load the file, so every module that imports it waits until it's ready. A YAML syntax error stops the page; check the console after editing the file.

## Render loop order

`stepCamera → controls.update → updateCutaway → applyAmbience → updateSchedules → updateUi → sky.draw → render`.

## Debug hook

`window.diorama = { scene, camera, controls, room, cur, lamps, schedules, ambience, setWeather(w) }` — used for screenshots and quick experiments in the console.

## URL parameters

| Param | Effect |
|---|---|
| `?t=HH:MM` | Preview a time of day (the slider does the same) |
| `?weather=clear\|cloudy\|rain\|snow\|storm\|fog` | Force weather |
| `?view=0..3` | Start rotated by quarters |
| `?ui=0` | Hide the UI (clean screenshots) |
| `?low` | Force low quality (phones get it automatically) |
| `?capture` | `preserveDrawingBuffer` for canvas grabs |

## Extending

- More languages: copy a block in `i18n.js`.
- Multiple rooms / a whole flat: the same approach scales — one `buildRoom` with more walls, or several room groups placed side by side; the cutaway works per side of the outer envelope, so interior partitions need their own handling (e.g. scale interior walls down whenever the camera is above a threshold).
- Characters, tasks, interactive objects (click a lamp to toggle it): raycast against a list of clickable meshes like `pick()` does for movables, and store manual overrides that win over the routine until the next schedule change.
- Keep the no-build, vendored setup unless the user asks for a bundler: it opens anywhere, including phones on the LAN.
