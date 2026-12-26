# Reading the sources

The model is only as good as the measurements and your reading of the photos. Spend time here; it saves many correction rounds.

## Floor plans

Whatever the format, extract for the target room (in cm):
- Inner footprint (clear interior), wall thicknesses, ceiling height (default 250–260 cm if unknown — ask).
- Every opening: which wall, offset from a corner, width, height, sill height (windows), head height.
- Pillars, boxed-in ducts, niches, alcoves, steps in the walls, built-in wardrobes, radiators, AC units.
- Door swing side if shown (handle position).

### Structured plans (JSON / data)
Plans are often stored as lists of axis-aligned rectangles per room, e.g.
`"floors": { "bedroom": [[x0, z0, x1, z1], ...] }` with `"units_per_m": 100`. A room made of several rects is an L/T/stepped shape: each rect becomes a floor patch, and the differences between adjacent rects reveal pillars, niches and wall jogs. Walls are usually separate lists (or implied as the gaps between room rects — a 10 cm gap between two rooms is a 10 cm partition). Openings may be in separate `doors` / `windows` arrays with wall id + offset + width.

Translate plan coordinates to room-local ones: pick the room's inner corner as origin (local `X` → plan's x axis, local `Z` → plan's y/down axis) and subtract. Keep the original numbers in comments (`// plan x 513.5 → local 0`) so later corrections can be traced back.

### SVG / DXF
Parse coordinates from the file (paths, rects, lines) rather than eyeballing. Find the scale from a dimension label or a known element (door ≈ 80 cm leaf, 82.5 cm opening).

### Image or PDF plans
Read printed dimensions first. If missing, scale from a known element (standard door, bed, the plan's scale bar) and measure pixel distances. Write down the scale used. For PDFs use the pdf skill tools to extract text/vectors if available.

### No plan
Ask the user for the main wall lengths (a phone measuring app is fine) and estimate everything else from photos with reference objects. Say clearly which sizes are estimates.

## Photos

### Fix the viewpoint first
For each photo, decide **which wall the camera is facing** and therefore which local axis points left/right/away in that photo. Write it as a comment in `room.js`:

```
// Photo views: IMG_1 faces west (balcony): photo-left = +Z (south), photo-right = -Z.
//              IMG_2 faces north: photo-left = -X (west).
```

Then every "move it to the right" or "this goes on the left" from the user can be resolved correctly. Re-check this when the user sends a crop: ask yourself which original photo it comes from.

### Measuring from photos
- Anchor on known sizes in the same plane: doors (203–210 cm high), door leaves (62.5/72.5/82.5 cm), switch plates (8–9 cm square, centre ~100–110 cm high — but check: many homes differ), sockets (centre ~25–35 cm), skirting (7–10 cm), standard mattress widths (90, 105, 135, 140, 150, 160, 180 cm), worktop/desk height 72–75 cm, kitchen counter 90 cm.
- Compare objects with the architecture around them: "the bed's side lines up with the edge of the pillar", "the shelf top is level with the window head". These relationships are what users check.
- Perspective shrinks things further away: compare sizes only between objects at similar depth.
- Count things: knobs on a rail, frames in a collage, shelf levels, door panels, radiator fins. Wrong counts are noticed.

### Materials and colour
Sample colours from well-lit parts of the photos, then nudge for the renderer (ACES tone mapping darkens and desaturates a bit: start slightly lighter). Note finishes: matte wall paint, gloss lacquer, oak melamine, anthracite aluminium, chrome, fabric weave, quilted duvet.

## Product pages and manuals

Users often answer "it's this one" with a link. That is usually better than a tape measure: it gives exact sizes, the pattern and the colour.
- **IKEA and similar shops**: the HTML embeds the measurements as JSON (`"label":"Ancho","text":"60 cm"`). `curl` the page and grep for them instead of reading the whole page.
- **Amazon** often answers 503 to plain fetches. Open it in the browser tool and read `document.body.innerText` for "Dimensiones del producto" / "Product dimensions". The order is usually depth × width × height, and for TVs it **includes the feet**.
- **Assembly manuals (PDF)** list every part with its size and count. Use them for frames, shelves and recliners. Ask where any unexplained part goes instead of guessing.
- Take the **pattern and colour** from the product photos too (waffle weave, quilting, wood tone).

## Measurement conventions (agree them, write them down)

Most correction rounds come from measuring to a different reference than the user did. Settle these early and keep them:
- Distances to a wall are to the **wall face**, not to the skirting. "Against the skirting" means the skirting thickness.
- Doors: to the **casing** (the part that sticks out) unless the user says the leaf.
- Heights: from the floor, unless the user says "from the base / from the seat / from the shelf". Ask when it could be either.
- A footprint given as "A × B": say which you took as width (along the front) and which as depth. Users often give it in the other order. Restate it in your report so a swap is caught at once.
- Positions of objects on shelves: distances from the back, from a side and from posts, with no overlap. "Behind the post" means clear of it, not touching it.

## `room.yaml`: the single source of truth

Every measurement lives in `room.yaml`, at the project root. `room.js` reads the values from there, so there is no separate list to keep in sync with the code. It is also what the user reads to see what's still a guess, and it survives context resets.

- **Write it in the user's language**: comments, notes and the measurement keys. It's their file. The template's header explains the conventions and markers; translate it too. `config.js` reads a few keys by name (`title`, `language`, `storage_key`, `location`, `routine`); if you translate those, update the mapping in `config.js` as well.
- **Group it by area**: location and routine first, then the room, then each wall in the order you walk round the room (say which wall is which at the top), then each piece of furniture and the objects on it.
- **Each value exactly once.** Anything that can be calculated from other values is left out, and `room.js` works it out: a centre, the far edge, a gap, the height of each compartment from the total height and the board thickness. Write down what the user measured, not what you calculated.
- **Keep names consistent**: `from_floor` = from the floor to the bottom edge; `from_<thing>` = from the edge of the object to `<thing>`; `centre_from_<thing>` when the user measured to a centre. Say in a comment when a distance is to a wall rather than to the skirting or casing, or the other way round.
- **Mark every value** in a comment at the end of the line:
  - no marker: confirmed by the user, a product page or a manual;
  - `# 📐` taken from the plan;
  - `# ⬜` estimated from the photos;
  - `# ref` reference only (e.g. a manual's overall size): the model is shaped to it but doesn't read it.
- **Notes go next to the value they explain**, as comments: what it was measured to, a rounding done so the totals add up, a product name.
- Lists of similar things (shelf boards, picture frames in a collage) are YAML lists, so `room.js` can loop over them.

Then go **group by group**: ask for the ⬜ values of one wall or piece together (or one by one if the user prefers), write them into `room.yaml`, remove their markers, screenshot, and move to the next group.

## Questions worth asking (batch them)

- Missing dimensions or ceiling height.
- Which way the window faces (or the address/city and a hint like "morning sun").
- Mattress size or other standard sizes the user may simply know.
- What to omit: clothes on chairs, cables, clutter, personal photos (use abstract textures instead), bedding details.
- Which pieces should be draggable, and any daily routine (when the blind goes down, when lamps/TV are on, where things go at night).
- UI language, title shown in the corner.
- The user's own words for things ("terrace" vs "balcony", their names for each wall). Use them consistently in replies, comments and `room.yaml`.
- For each soft item, how it is in real life: bedspread tucked or hanging, cushions as one piece or separate.

Don't ask what you can measure or reasonably assume; state assumptions in your report instead. Don't ask about things the camera never shows (the shape of a ceiling light, what's inside a closed wardrobe).
