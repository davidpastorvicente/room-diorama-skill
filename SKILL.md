---
name: room-diorama
description: Build an interactive isometric 3D miniature ("diorama") of a real room in Three.js from whatever the user has — floor plans (JSON, SVG, PDF, image, hand measurements), photos, or a description — with orthographic rotate/zoom camera, walls that fold away, live clock, local weather, sun/moon day-night lighting, lamps on a daily routine, roller blinds and draggable furniture, working on desktop and mobile. Use this skill whenever the user wants to recreate, model, rebuild or "make a 3D version / maqueta / miniatura" of their bedroom, flat, office, studio or any interior, wants an isometric room viewer or cozy room scene in the browser, or keeps refining such a room from photos ("the bed is wider", "move the shelf", "add the switch") — even if they don't say Three.js or diorama.
---

# Room diorama

Turn a real interior into a polished, interactive isometric miniature that runs as a static web page: a floating cut-away room on a sky gradient, lit by the real sun for the room's location and time, with live weather, lamps that switch on following a routine, and furniture the user can drag around.

The bundled template already contains the whole engine (renderer, camera, lighting, weather, UI, cutaway, drag & drop, schedules). For a new room you write two files from the user's sources: **`room.yaml`**, with every measurement, the routine and the location, and **`src/room.js`**, the geometry built from those values. Most of the effort is in getting the room *right*: measurements, proportions and details that match the photos. Users notice everything.

## Workflow

### 1. Gather sources and ask what's missing

Read `references/sources.md` first. It explains how to pull measurements out of plans, photos, product pages and manuals, how to map photo directions onto the model's axes, and which measuring conventions to agree with the user.

Before writing geometry, make sure you know (ask in one batch, using the question tool, for anything the sources don't settle):
- **Footprint and openings**: wall lengths, thickness, ceiling height, doors and windows (position, width, height, sill), pillars, niches, built-ins.
- **Orientation**: which way the window faces (compass). Drives where the sun comes in (`location.plan_north` in `room.yaml`). If unknown, assume and say so.
- **Location / time zone** for sun and weather (city is enough; look up lat/lon).
- **UI language and title** (reply and label in the user's language).
- **What to include or leave out**: clutter, clothes, cables, personal items. Default to the clean, recognisable version. Users often want clutter removed, not reproduced.
- **Which furniture should be movable** and whether anything changes with the time of day (blind position, a TV that's rolled out in the evening, lamps…).

Every measurement goes into **`room.yaml`**, the single source of truth. Each value is written once and marked (no marker = confirmed, 📐 = from the plan, ⬜ = estimated). Refine it group by group with the user. See `references/sources.md`.

### 2. Scaffold the project

```bash
python3 <skill>/scripts/scaffold.py ~/Desktop/<project> --title "<Room title>" --lang <en|es> \
  --city "<City>" --lat <lat> --lon <lon> --tz <IANA/Zone> --north <deg>
cd ~/Desktop/<project> && python3 serve.py        # background; http://localhost:8765 (+ LAN URL for phones)
```

The project needs no build step: three.js is downloaded into `vendor/` and loaded through an import map. It already runs with a sample bedroom. Open it once to confirm the setup works before replacing the room.

Project layout (details in `references/architecture.md`):
| File | What it is | Edit? |
|---|---|---|
| `room.yaml` | Every measurement, plus title, language, location, `plan_north` and the routine (wake/sleep, blind, light and TV hours) | **Yes, the user reads and edits it** |
| `src/room.js` | Geometry, materials, lights, windows, movables, schedules, all built from `room.yaml` | **Yes, this is the room** |
| `src/config.js` | Loads `room.yaml`: exports `DATA` (the file as written) and `CONFIG` (what the engine needs) | Only for new engine settings |
| `src/textures.js` | Procedural canvas textures (floors, fabrics, wood, duvet, posters…) | Add/tune textures as needed |
| `src/i18n.js` | UI strings (en, es) | Add a language if needed |
| `src/main.js`, `env.js`, `skyfx.js`, `style.css`, `index.html` | Engine and UI | Rarely |

### 3. Model the room

Read `references/modeling.md` before writing `room.js`. It covers coordinate conventions, the helpers (`box`, `cyl`, `soften`, `wall`, `skirting`, `onWall`, `wallSwitch`, `socket`, `picture`), how to build each kind of element (walls with openings, windows and blinds, doors, built-ins, beds, shelves, sofas, TVs, fittings), materials and a table of standard real-world dimensions.

**No measurement is typed into `room.js`.** Read each one from `room.yaml` (`D.bed.width`) and calculate everything that follows from them: centres, far edges, gaps, compartment heights, the spot where a movable stands. When a value changes, everything that depends on it moves with it. Small modelling details that nobody measures, such as bevels, seams or how far a knob stands out, can stay as constants in the code.

Build in this order, checking with screenshots between stages:
1. Shell: footprint, walls with openings, floor, skirting. Get the proportions right before adding anything else.
2. Windows, doors, built-ins (they define the room).
3. Large furniture, then smaller pieces, then wall fittings and decor.
4. Lights, windows list, movables, schedules (the returned object; see `references/lighting.md` and `references/interaction.md`).

Rules that come from real user corrections, and why they matter:
- **Measure from the plan, size from references in the photos.** If a plan is missing a size, compare against known things in the photo (door 203–210 cm, switch plate 8.6 cm, socket ~30 cm high, pillar widths). A bed that's "a bit narrow" relative to a pillar is the first thing the user sees.
- **Copy the real structure, not a generic version.** Staggered shelves, corner joints, where a board stops against a divider, how many knobs a hook rail has, where a switch sits: all of these get noticed. When a board meets an upright in an L, end it *at* the upright. Don't let it run past.
- **Simplify contents, not structure.** Objects on shelves can be simple shapes, but the frame holding them must be exact.
- **Write down the photo↔axis mapping in a comment** at the top of `room.js`, e.g. "photo 3 looks west, so photo-left = +Z". Most left/right mistakes come from skipping this.
- **Keep tall built-ins against a wall in that side's `walls` group** so they fold down with the wall. Otherwise they block the view.
- **Measure the way the user measures**: to the wall face (not the skirting), to the door casing, heights from the floor unless they say otherwise. For a footprint "A × B", state which you took as width. Swapped dimensions are the most common correction.
- **When the user names a product, look it up** (IKEA, Amazon, manuals). Exact sizes, pattern and colour beat estimates.
- **Soft one-piece things must look like one piece.** Upholstery that is one cushion in reality (back + headrest, seat + recliner footrest) and a bedspread over the pillow need custom geometry, not stacked boxes. Folds are dips in the surface, not dark lines. See `references/modeling.md`.
- **Close every outside corner** of the skirting, and check joints wherever two parts meet.
- **Use the user's vocabulary** for rooms, walls and objects, in replies and in code comments.

### 4. Verify visually, every stage

Read `references/verification.md`. It covers taking screenshots through the Chrome DevTools MCP (or another browser tool), framing close-ups with `window.diorama`, URL test parameters (`?t=HH:MM`, `?weather=`, `?view=0..3`, `?ui=0`), checking the console, and common pitfalls such as stale module caches, a blank render in a background tab, or furniture loaded from an old saved layout.

Look at your screenshot next to the user's photo and compare proportions, positions and colours. Fix what's off before you report back. Check a day view and a night view, and at least two rotations.

### 5. Report and iterate

Tell the user plainly what changed and give the URL, including the LAN URL for a phone. Mention any assumptions, such as a guessed orientation or estimated sizes, and invite corrections. Users usually refine by sending photo crops with short notes ("this is a corner, the shelf doesn't continue", "lower this switch"). Each round:
- Corrected or new measurements go into `room.yaml`. Remove the ⬜ marker once the user measures a value. Geometry changes go into `room.js`: find the element by grepping the comment names. Anything that depends on it, such as a light position tied to a lamp or a collision box tied to a piece of furniture, should already be derived from the same values. If it isn't, derive it now.
- Re-screenshot a close-up of that area.
- If the request is ambiguous ("move it to the right" — whose right?), decide from the photo's viewpoint and say which way you read it.

When the user asks for behaviour, not geometry, the engine already supports these:
- Lights on a schedule or only after dark → `lights` entries in `room.js`, with their hours in `routine` in `room.yaml`.
- Blind level by day or night → `routine.blind_lowered_pct` in `room.yaml`.
- Furniture that moves at certain hours → `schedules` in `room.js`, with the hours and the spots' measurements in `room.yaml`.
- Furniture that must not be dragged through something → `obstacles` / `fixedBoxes` in `room.js`.

## Reference files

- `references/sources.md`: reading floor plans (rect lists, SVG, images, PDFs), photos (viewpoint, axis mapping, measuring by proportion), product pages and manuals, measuring conventions, the `room.yaml` measurements file, which questions to ask.
- `references/modeling.md`: conventions, helpers, recipes for every common element (including one-piece upholstery, draped bedspreads and extruded trims), materials and textures, standard dimensions.
- `references/lighting.md`: sun/moon, weather, the `lights` and `windows` specs, routine and blinds, tuning brightness, orientation.
- `references/interaction.md`: movables, collisions, saved layouts and migrating them, time-of-day schedules, camera and controls.
- `references/architecture.md`: how the engine fits together, what `buildRoom()` must return, and how to extend the UI or add features.
- `references/verification.md`: server, screenshots, camera framing snippets, test parameters, pitfalls.
