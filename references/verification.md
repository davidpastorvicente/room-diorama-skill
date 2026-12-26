# Verifying with screenshots

Never report a geometry change without looking at it. The user compares your result with their photo, so you should do that first.

## Server

```bash
cd <project> && python3 -u serve.py [port]     # run in the background; default 8765
```
`serve.py` sends `Cache-Control: no-cache` and has a large accept queue. Plain `python -m http.server` causes stale ES modules (edits "don't apply") and connection resets when ~20 modules load at once.

`room.yaml` is always fetched with `no-cache`, so a reload is enough after editing it. If modules still look stale in an already-open tab, refetch them inside the page and reload:
```js
async () => { for (const f of ['src/main.js','src/room.js','src/env.js','src/textures.js','src/config.js'])
  await fetch(f, { cache: 'reload' }); location.reload(); }
```

## Taking screenshots (Chrome DevTools MCP, or whatever browser tool is available)

1. Open or select the page and **bring it to the front**. Background tabs throttle `requestAnimationFrame`, which gives blank or stale screenshots.
2. Navigate to a test URL, for example `http://localhost:8765/?t=12:00&weather=clear&ui=0`.
3. Wait for `window.diorama`, then a moment longer for textures and lights to settle (the first frame snaps to the target lighting):
```js
async () => { for (let i = 0; i < 50 && !window.diorama; i++) await new Promise(r => setTimeout(r, 200));
  await new Promise(r => setTimeout(r, 1500)); return !!window.diorama; }
```
4. Take the screenshot to a file in the session temp folder. Files can appear a few seconds later, so wait about 3 s before reading.
5. Check the console messages for errors.
6. **Restore the user's tab afterwards**: navigate back to the plain URL with no `?ui=0`, `?t=` or `?weather=`. A tab left on `?ui=0` looks to the user as if the controls are gone. Better still, do your testing in a separate tab or page and close it when you're done.

## Framing a close-up

The camera orbits `controls.target` at radius 20. To look at a specific element (room-local cm → world):
```js
async () => {
  const d = window.diorama, V = d.camera.position.constructor;
  const tgt = d.room.toWorld(new V(0.15, 1.05, 2.1));      // room-local metres of the element
  d.controls.target.copy(tgt);
  const th = Math.PI / 2 - 0.25, ph = 1.35;                // azimuth (around Y) and polar angle
  d.camera.position.set(tgt.x + 20*Math.sin(ph)*Math.sin(th), tgt.y + 20*Math.cos(ph), tgt.z + 20*Math.sin(ph)*Math.cos(th));
  d.camera.zoom = 3; d.camera.updateProjectionMatrix(); d.camera.lookAt(tgt);
  await new Promise(r => setTimeout(r, 1500)); }
```
- `th` = direction the camera sits in, seen from the target: 0 → camera at +Z looking north (−Z); π/2 → camera at +X looking west; π → looking south; −π/2 → looking east. To reproduce a photo taken facing west, use `th ≈ π/2`.
- `ph` ≈ 1.3–1.45 gives a near-eye-level view (like a photo); ≈ 0.98 is the default isometric angle.
- Walls facing the camera fold automatically. Decor on a folded wall is hidden, so look at that wall from inside the room (camera on the opposite side).
- zoom 2–3.5 for furniture, 3–4 for fittings such as switches or knobs.

## What to check

- Proportions against the photo: widths relative to pillars and windows, heights relative to door heads and sills, gaps between pieces.
- Structure: joints, corners, where boards stop, counts of knobs, frames and shelves.
- Day (`?t=12:00`), night (`?t=23:30`) and one bad-weather view (`?weather=rain`). At least two rotations (`?view=0` and `?view=2`).
- Schedules: test a time inside each slot. Movables: simulate a drag with `PointerEvent`s on the canvas (pointerdown → pointermove × N → pointerup) and confirm the piece can't enter obstacles. Click the reset button afterwards.
- Phone layout: resize the viewport to about 390×844, or open the LAN URL on a phone.
- No console errors.

## Common pitfalls

- **Blank screenshot**: the tab wasn't in front, or the screenshot was taken before the first frame. Select the tab with bringToFront and wait.
- **Edit not visible**: the browser cache. Use `serve.py`, hard-reload, or refetch with `cache: 'reload'`.
- **Furniture in odd places after an edit**: an old saved layout in localStorage. The engine stores only poses the user actually dragged and resets poses that no longer fit, but when testing defaults, clear `<storageKey>.layout` and `<storageKey>.spots`. Never clear the user's own storage silently; tell them about the reset button instead.
- **Animated parts** (recliners, folding pieces, blinds): screenshot the start, the middle and the end. Joints often only show halfway.
- **Inside-out surfaces** on custom geometry: wrong triangle winding (see modeling.md).
- **Scripted edits** that replace text: make sure the search string occurs exactly once. A replace-all on a common line (a shared `box(...)` call) silently edits another object.
- **Things floating or sunk**: compare `y0` with the top of whatever supports the object (mattress height, shelf board top).
- **Z-fighting (flicker)**: coplanar faces. Offset decor by 0.02–0.05 cm from walls and boards.
- **Light through walls**: a missing shadow proxy (use `wall()`, not a bare `box()`, for structure) or a missing ceiling proxy.
