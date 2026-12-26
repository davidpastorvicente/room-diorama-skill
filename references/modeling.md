# Modeling the room (`src/room.js`)

## Contents
1. Conventions
2. Helpers
3. Shell: walls, openings, floor, cutaway groups
4. Windows, blinds, curtains
5. Doors, niches, soffits, built-ins
6. Furniture recipes
7. Wall fittings and decor
8. Materials and textures
9. Standard dimensions
10. Performance

## 1. Conventions

- **Author in centimetres, convert with `cm()`**. 1 three.js unit = 1 m. All helper arguments are cm.
- **Measurements come from `room.yaml`** (`import { DATA as D } from './config.js'`). Give the main room lines short names at the top (`const XE = D.room.width`) and calculate everything else from them: centres, far edges, the spot a piece stands on. Only unmeasured modelling details (bevels, seams, thicknesses nobody will check) are literals.
- **Room-local origin** = an inner corner of the room (usually where two walls meet at the plan's top-left). `X` → east/right on the plan, `Z` → south/down on the plan, `Y` up. Walls outside the interior have negative or beyond-interior coordinates (e.g. a 25 cm façade at `x -25..0`).
- `ROOM` holds outer extents (incl. walls) and the clear interior. `root` is offset so the room is centred at the world origin; `room.toWorld(v)` converts room-local metres to world.
- Name sides by compass letter as seen on the plan: `N` (−Z wall), `S` (+Z), `W` (−X), `E` (+X), even if the real orientation differs; the real compass is only `CONFIG.planNorth`.
- Use the **extents form** everywhere (`x0, x1, y0, y1, z0, z1`), computed from the measurements (`const bx1 = bx0 + D.bed.width`). Corrections then come down to changing one value ("shelf ends at the divider").
- Comment each element with what it is, in words the user would use ("// shelf 2: from the right side to divider 2 (L corner)"). Later corrections arrive as "that shelf" and you need to grep for it.

## 2. Helpers (already in the template)

| Helper | Use |
|---|---|
| `box(x0,x1,y0,y1,z0,z1, mat, {r, cast, receive})` | Axis-aligned box from extents. `r` = corner radius cm. Rounded edges (0.4–1.5 cm on furniture, 3–9 on upholstery) make a big difference to the look. |
| `cyl(r, h, mat, x, y0, z, seg)` | Vertical cylinder standing on `y0`. Lamps, pots, legs, speakers. |
| `soften(mesh, amp, seed, freq)` | Lumpy top for duvets, pillows, cushions. Use on rounded boxes; `amp` in metres (`cm(0.6–1)`). |
| `wall(side, x0,x1,y0,y1,z0,z1)` | Wall piece: goes into the side's fold group + an invisible full-height shadow proxy. |
| `skirting(side, x0,x1,z0,z1,h)` | Skirting board on a wall face (`skirting` thickness and height in `room.yaml` by default). |
| `onWall(face, u, at, build)` | Group mounted on a wall face; inside `build(g)` use local cm with +X = viewer's right, +Y up, +Z out of the wall (surface at z=0). Lands in that side's `decor` (hidden while the wall is folded). |
| `wallSwitch(g,x,y,s)`, `socket(g,x,y,s)`, `picture(g,x,y,w,h,map)` | Fittings to use inside `onWall`. |

Add your own small helpers for anything repeated (knobs on a rail, drawer fronts, shelf boards). Keep them local to `buildRoom`.

For rotated pieces build a `THREE.Group` around its own origin, then set `position`/`rotation.y` (that's how movables work too).

## 3. Shell

**Walls** are boxes in the side groups. A wall with an opening is several boxes around the hole:
```js
wall('W', -25, 0, 0, H, 0, 110);      // left of the window
wall('W', -25, 0, 0, H, 210, 300);    // right of it
wall('W', -25, 0, 0, 90, 110, 210);   // below the sill
wall('W', -25, 0, 220, H, 110, 210);  // above the head
```
- Corners: let one side own the corner block (e.g. N/S walls run over the W/E thickness) so there are no gaps or z-fighting.
- Pillars, boxed ducts, alcove backs: more `wall()` pieces on the side they belong to. Add a `fixedBoxes` entry for the pillar if furniture could be dragged into it.
- Wall materials: `M.wallMats` puts the dark `cap` colour on the top face, so cut walls read as a clean section.
- **Cutaway**: every frame the side whose `normal` faces the camera scales its `walls` group down to `CUT` (13%) and hides its `decor`. Anything that should disappear with a wall (frames, switches, curtains, window frames) goes in `sides[X].decor`; anything that should fold (tall built-ins against that wall) goes in `sides[X].walls`. Shadow proxies keep sunlight and shadows identical whether walls are cut or not; the ceiling proxy stops the sun from lighting the room through the open top.
- **Skirting at corners**: at inside corners the two runs just butt. At every *outside* corner (pillar, wall return, the edge of a niche) one run must carry on past the wall face by the skirting thickness (1.2 cm), or a notch shows exactly where users look. After building the shell, walk round the room and check each outside corner.
- **Measure to the wall face, not to the skirting**: users measure furniture gaps from the plaster. "Against the skirting" means `wall + skirting thickness`.
- **Floor**: one plane per rectangular patch (L-shaped rooms = several patches); set the texture `repeat` from real size (`size_cm / 120` for the plank texture). Thresholds under doors are small floor-material boxes. Under the room: `slab` + `plinth` give the floating-diorama base.

## 4. Windows, blinds, curtains

- Frame: boxes of the frame material (anthracite aluminium `#2b2d30`, white PVC, wood) at the real depth in the wall (usually set back from the inner face). Glass: thin box with `M.glass` (transparent, `depthWrite: false`), `cast: false` so sunlight passes.
- Sill inside (white/stone box protruding 2–4 cm), roller box above if visible.
- **Roller blind**: a `Group` pivot at the top of the opening, with a plane hanging below it (`position.y = -height/2`). The engine scales the pivot's Y with the blind level (0 up → 1 down) and hides it near 0. Register it in `windows[].blind`. Put the blind between the glass and the outer face if it's exterior.
- **Window light**: register each window in `windows` (centre of glass, inward direction, glass size): a `RectAreaLight` gives soft daylight through it, dimmed by the blind.
- **Curtains**: a `PlaneGeometry` with many segments whose vertices are displaced: a sine across the width for folds, width narrowing at a tie-back height, gathered at the rod. `side: DoubleSide`, slightly transparent for sheers. See the pattern:
```js
const geo = new THREE.PlaneGeometry(1, 1, 40, 40), pos = geo.attributes.position;
for (let i = 0; i < pos.count; i++) {
  const u = pos.getX(i) + 0.5, v = pos.getY(i) + 0.5;          // 0..1
  const y = 4 + v * 244;                                       // cm
  const width = y > tie ? 12 + ((y - tie) / (248 - tie)) * 20 : 12 + ((tie - y) / tie) * 9;
  const z = zc + (u - 0.5) * width;
  const x = x0 + Math.sin(u * Math.PI * 7) * (2 + width * 0.08); // folds
  pos.setXYZ(i, cm(x), cm(y), cm(z));
}
geo.computeVertexNormals();
```

## 5. Doors, niches, soffits, built-ins

- Door: casing boxes on the room side (5 cm wide, 1.5 cm proud), a leaf box set into the opening, lever = small steel rose + handle (handle ~100 cm high, on the side opposite the hinges). Open doors: leaf group rotated around the hinge edge.
- Niches/recesses (door niche, alcove for a shelf): walls stepping back; add soffits/bulkheads above as `wall()` pieces; AC/ventilation grilles as a plane with `grilleTexture()` plus a slightly proud white frame box, centred on the face it belongs to.
- Built-in wardrobes: one body box + thin dark seams for door gaps (0.4 cm) + handles; bulkhead to the ceiling as `wall()`. Put the body in the side's `walls` group so it folds, and list it in `obstacles`.

## 6. Furniture recipes

General: build each piece as a `Group` named after it; put static ones in `furniture` and in `obstacles` (for collisions). Match proportions to photos before details.

- **Bed**: base box (white/wood, `r:1`) + recessed dark kick (3 cm, inset 1 cm) + mattress (`M.sheet`, `r:5`) + duvet `soften(box(..., M.duvet, {r:6}), cm(0.9))` overhanging sides/foot by 2–4 cm and dropping ~30 cm + pillows (separate softened boxes, or covered by the duvet if that's how the bed is made). Headboard: upholstered box `r:3` or panel. Check width against the photo (pillars, windows).
  - Ask whether the bedspread is **tucked in** or **hanging**, and down to what height. A 230 × 250 bedspread on a 135 bed hangs almost to the floor unless it's tucked.
  - When the user wants the duvet and pillow to read as **one soft piece**, a softened box isn't enough. Drape a single `PlaneGeometry`: unfold it as top + rounded edge (quarter circle) + vertical drop on all four sides. Displace the top for the pillow bump and a gentle dome, and give the **UVs in unfolded centimetres / tile size**. This keeps the texture the same scale everywhere, with no stretching on the sides. Keep the side fullness **even down the whole drop** (ease in after the edge, ease out at the bottom; tuck inward if it's tucked). A `sin()` bulge peaking halfway down reads as "only the middle bulges".
  - Match the real fabric pattern from the product page (quilting, waffle, stripes, knit) at its real scale. One texture tile = N real cells.
- **Shelving / bookcases**: model every board as its own box, exactly where it is. For staggered/"zig-zag" units, each horizontal board runs from one side panel to *its* divider and stops there (L corner). Dividers sit on the board below and touch the one above. Use a local `o(y0, y1, z0, z1)` helper with a fixed depth. Then simple shapes for contents (cylinders for jars/speakers/lamps, boxes for books, a textured plane for a photo).
- **Sofas / armchairs**: seat block + seat cushion + back (rotated a few degrees) + headrest + two arms, all `M.fabric` with `r: 5–7`; dark recessed plinth. Origin at footprint centre so it can rotate when dragged.
  - Check which parts are **one upholstered piece** in reality: a back cushion running into the headrest, or a seat cushion that carries on down the front and folds out as the footrest of a recliner. Two stacked boxes always show a joint, so users ask to "join them". Build such parts as a **swept soft tube**: a superellipse cross-section (`|cos|^0.25`, `|sin|^0.25` gives a soft box) placed along a centre line, with rounded end caps. For a recliner the centre line is straight along the seat, then an arc of radius ≈ half the thickness, then the footrest. Animate the arc angle from 90° (hanging) to 0° (flat) and rebuild the positions each frame. That is a few thousand vertices, which is cheap.
  - **Seams and folds**: a dark line box on upholstery looks stuck on. Model a fold as a shallow narrow dip in the geometry (Gaussian, about 2–3 cm deep and 2–3 cm wide), with the fabric slightly fuller on each side of it. Light and shadow then draw the line.
  - Recliner states: verify upright, halfway and fully reclined.
- **Desks/tables**: top board (wood, `r:0.5`) + legs (boxes or cylinders) + a couple of objects.
- **Office chair**: seat + back + post + star base (two crossed thin boxes).
- **TV on a stand**: base plate + wheels + column + mounting plate + panel (`M.black`, `r:0.8`) + screen plane with `M.screen` (emissive, driven by a `lights` entry with `flicker`).
  - Get the panel size from the model number. Online "product dimensions" usually include the feet, so the panel height is a few cm less.
  - Copy what's visible in the photo (base material and outline, column steps, trim rings, bracket parts showing below the panel). Leave out what's hidden behind the panel.
  - Ask how heights are measured. "From the base to the bottom of the TV" is not "from the floor".
- **Lamps**: base cylinder + shade cylinder with `M.lampShade` (emissive driven by its light). The light position sits inside the shade.
- **Plants**: pot cylinder + a few `IcosahedronGeometry` blobs or cones for leaves.
- **Mirror**: thin white/black frame box + plane with `M.mirror`-like material (metalness 1, low roughness, `emissiveMap: T.mirrorTexture()` to fake reflections cheaply). Leaning mirrors: rotate around X by `asin(foot_offset / height)`.
- **Rugs**: thin box 0.5–1 cm with a fabric texture.
- **Soft clutter** (folded throws, clothes): `soften()` boxes — but only if the user wants them.

### Geometry beyond boxes

- **`RoundedBoxGeometry` limits**: the corner radius is clamped to half the smallest dimension. A 1 cm-thick ring around a post with 2 cm corners therefore comes out square-cornered and sticks out. The geometry also has no vertices in the middle of its faces, so it can't be bent or dented. Use instead:
  - `ExtrudeGeometry` of a `Shape` for flat outlined parts: trim rings that hug a rounded post (same corner radius, ~1–2 mm proud), boards with curved or bulging edges, round ceiling plates. Rotate by `-π/2` around X so the extrusion goes up. Top-face UVs are in shape units, so set the texture scale accordingly.
  - Custom `BufferGeometry` for soft or bending parts (sweeps, drapes). After writing the index, check a screenshot: a surface that looks **inside out** (lit from the wrong side, edges visible through it) has reversed winding, so swap two indices per triangle.
- Compute normals after displacing (`computeVertexNormals()`), and bounding volumes if the geometry is rebuilt at runtime.
- **What the camera never sees**: the ceiling isn't drawn in a cut-away diorama, so ceiling lights, smoke detectors and the like need only their position (for light and shadows), not a model. Don't spend questions on their shape.

## 7. Wall fittings and decor

Use `onWall(face, u, at, g => ...)`:
- Switches: `wallSwitch(g, x, y, s)` — plate `s` across (8.6 cm by default) with a rocker and a seam line, centre height from photos (often ~90–110 cm; next to a bed sometimes lower). Keep paired switches at matching heights if they are in reality.
- Sockets: `socket(g, x, y)`.
- Thermostats: white rounded box 7×12×1.6 cm with a small dark display.
- Frames/posters: `picture(g, x, y, w, h, map)` with `posterTexture()` / `photoTexture(seed)`, or a custom canvas texture reproducing the real print (text, skylines, shapes). Collages: list of `[x0, x1, y0, y1]` measured from the photo, frames with slightly varying depth.
- Hook rails / coat racks: board box + knobs (`cyl` rotated to stick out, or small boxes). Count the knobs and match spacing and finish (steel vs white).
- Wreaths, clocks, shelves on brackets: tori/cylinders/boxes.

## 8. Materials and textures

- `MeshStandardMaterial` everywhere; roughness carries most of the look (matte paint 0.9, melamine 0.7, lacquer 0.3, chrome 0.25 + metalness 1).
- Procedural textures in `textures.js` (no image assets): `floorTextures({rgb})`, `tileTextures()`, `woodTexture(base)`, `fabricTextures(rgb)`, `duvetTextures()`, `stripeTexture()`, `blindTexture()`, `grilleTexture()`, `photoTexture(seed)`, `posterTexture({lines})`, `mirrorTexture()`, `cardTexture(text)`. Colour maps use sRGB; bump maps stay linear (`color: false`). Set `repeat` from real sizes so grain/planks have the right scale.
- New texture = new function drawing on a canvas; seed randomness with `rng(seed)` so it is stable between reloads.
- Emissive materials that the engine drives (screens, lamp shades) start with `emissiveIntensity: 0` and are referenced in `lights[].emissive`.

## 9. Standard dimensions (cm) — use when the sources don't say

| Item | Size |
|---|---|
| Ceiling | 250–270 |
| Interior door | leaf 62.5/72.5/82.5 × 203; opening +2–5; handle 100–105 |
| Window sill (bedroom) | 85–110; balcony door sill 0–3 |
| Skirting | 7–10 high, 1–1.5 thick |
| Switch | plate 8–9 sq, centre 90–110 |
| Socket | centre 25–35; over worktops 110 |
| Bed (mattress) | 90/105/135/140/150/160/180 × 190/200; top of mattress 45–60 |
| Bedside table | 40–50 wide, 45–60 high |
| Desk | 72–76 high, 60–80 deep |
| Wardrobe | 55–62 deep, 200–240 high |
| Sofa | seat 42–46, back 80–95, depth 85–100 |
| Armchair / recliner | 75–90 wide, 90–105 high |
| TV 32"/43"/55"/65" | panel ≈ 72×43 / 97×57 / 123×71 / 145×83 |
| Recliner | seat 45–50; extended length 150–170 |
| Bedspread / duvet | 230×250 (135–150 beds), 260×260 (160–180) |
| AC return grille | frame 0.5–2 wide, egg-crate core |
| Bookcase shelf spacing | 25–40; board 1.8–2.5 thick, 25–35 deep |
| Radiator | 60 high, 10 deep, 10–15 off the floor |

## 10. Performance

- Fine for hundreds of meshes. Avoid per-vertex work every frame; geometry is built once.
- Shadows: only the sun and lights marked `castShadow` cast; mobile (`lowQuality`) uses smaller shadow maps automatically.
- Large repeated small objects (books, tiles as meshes) → consider `InstancedMesh` or a texture instead.
