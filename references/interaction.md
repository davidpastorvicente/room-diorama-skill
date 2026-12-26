# Interaction: camera, movable furniture, schedules

## Camera and controls (main.js)

- `OrthographicCamera` on a sphere of radius 20 around a target at ~⅓ room height; frustum sized from the room's diagonal and the viewport aspect so the whole diorama fits on phones (portrait) and desktops.
- `OrbitControls`: rotate + zoom (0.7–3.5), no pan, polar angle 0.35–1.3 so you never look from below. Damping on.
- Toolbar: rotate ±90° (eased tween), zoom ±, home view, reset furniture, time scrubber (preview any minute of the day) and Live button. Keyboard: ←/→ or q/e rotate, +/− zoom, R rotate selected furniture.
- Default view: `HOME = { theta: 0.62, phi: 0.98 }`. Choose the room's "hero" angle by picking which two walls are cut at load; `?view=1..3` rotates by quarters for testing.

## Movable furniture

Declare in `room.js`:
```js
movables: { chair, tv },          // groups whose origin is the centre of their footprint, on the floor
obstacles: [bed, desk, wardrobe], // static groups they can't overlap (their bounding boxes)
fixedBoxes: [new THREE.Box3(min, max)], // extra blockers in room-local metres (pillars, radiators…)
interior: new THREE.Box3(...),    // where movables may be (room-local metres)
```
Behaviour: pointer-drag on the floor plane (slides along walls by trying full move, then each axis), double-click / R rotates 45° and nudges to the nearest free spot. Collisions use the whole bounding box against static obstacles and **per-mesh boxes between movables** (shrunk 5 mm so touching is allowed), so overhangs can overlap like the real pieces. Only the pieces the user actually dragged are saved to `localStorage` (`<storageKey>.layout`); the toolbar's sofa button restores defaults. Picking a movable disables orbit while dragging. A hint pill explains the gesture.

Notes:
- Bounding boxes are axis-aligned, so a piece rotated 45° occupies more space than it looks. That's acceptable; mention it if the user tries to fit something tight.
- Static obstacle boxes are computed once at load **after** `updateWorldMatrix(true, true)` — otherwise the room's centring offset is missing and collisions are wrong (furniture could be dragged into the bed).
- **Saved layouts go stale** when you change geometry. On load, any saved pose that no longer `fits()` is reset to its default. Keep this: users otherwise report "I can put the chair inside the bed" after an edit.
- **Store only what the user moved.** If every save wrote every piece's pose, the defaults would be frozen in the browser after the first drag of anything, and later fixes to default positions in `room.js` would never show. `saveLayout(moved)` records just that piece (or just that spot of a scheduled piece).
- Default poses: square to the walls unless the user says otherwise.
- Only make things movable that the user would move (chairs, armchairs, TV stands, small tables, plants). Beds, wardrobes and shelves stay static.

## Time-of-day schedules

For furniture that lives in different places at different hours (a TV rolled in front of the bed in the evening, a chair pulled to the desk in work hours):
```js
schedules: {
  tv: {
    default: 'parked',
    spots: {
      // measured to the edge of the stand (room.yaml); sd/sw = half its depth/width
      parked: { x: cm(TV.parked.from_west + sw), z: cm(TV.parked.from_north + sd), r: Math.PI / 2 },
      watch:  { x: cm(bxm), z: cm(ZS - TV.watching.from_south - sd), r: -Math.PI / 2 },
    },
    slots: [{ spot: 'watch', from: hours(R.tv_from), to: hours(R.tv_to) }], // local hours, [from, to), can wrap midnight
  },
},
```
- The key must also be in `movables`. When the slot changes it rolls smoothly to the new spot (and nudges if something is in the way). On load it snaps.
- The user can still drag/rotate it; the adjusted pose is remembered **per spot** (`<storageKey>.spots`), so "move the TV a bit left at night" doesn't change its daytime place. Only spots the user adjusted are stored.
- Spots usually come as measurements ("N cm from the wardrobe, centred on the bed", "against the skirting, N cm from the door"). Write the measurement in `room.yaml` and convert it in `room.js` with the piece's real footprint and its rotation: the edge of the base, not its origin, is what's measured.
- Reset restores all spots. Lights parented to the object (TV glow) follow it.
- Rotation reminder: with `rotation.y = θ`, a local direction (x, z) becomes (x cosθ + z sinθ, −x sinθ + z cosθ). E.g. a screen facing local −X faces +Z at θ = +π/2 and −Z at θ = −π/2.

## Adding other time-driven behaviour

Follow the same pattern: compute the target from `localHours(currentDate())` each frame, ease towards it in `tick`, and let user interaction pause it (`goal = null`). Use `currentDate()` (not `new Date()`) so the time scrubber and `?t=` preview it.
