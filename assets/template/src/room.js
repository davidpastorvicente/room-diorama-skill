// SAMPLE ROOM — replace the geometry below with the real room; keep the helpers and the returned shape.
//
// Units: everything is authored in centimetres and converted with cm(); 1 three.js unit = 1 m.
// Local origin: inner corner of the west and north walls. X → east, Z → south, Y up.
// (Write down here how photo directions map to these axes, e.g. "photo 3 looks west: photo-left = +Z".)
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import * as T from './textures.js';

const cm = (v) => v / 100;
export const H = 260; // ceiling height
export const CUT = 0.13; // fraction of wall height kept when a wall folds down for the camera

// Footprint (cm, local): outer extents including wall thickness, and the clear interior.
export const ROOM = {
  x0: -25, x1: 390, z0: -10, z1: 310,
  inner: { x0: 0, x1: 380, z0: 0, z1: 300 },
};

const shadowOnly = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false });

function geomBox(w, h, d, r) {
  return r ? new RoundedBoxGeometry(w, h, d, 3, r) : new THREE.BoxGeometry(w, h, d);
}

// Axis-aligned box from its extents in cm. r = corner radius in cm (rounded boxes read much less "CG").
export function box(x0, x1, y0, y1, z0, z1, mat, { r = 0, cast = true, receive = true } = {}) {
  const m = new THREE.Mesh(geomBox(cm(x1 - x0), cm(y1 - y0), cm(z1 - z0), r && cm(r)), mat);
  m.position.set(cm((x0 + x1) / 2), cm((y0 + y1) / 2), cm((z0 + z1) / 2));
  m.castShadow = cast;
  m.receiveShadow = receive;
  return m;
}

// Vertical cylinder standing on y0 (cm).
export function cyl(r, h, mat, x, y0, z, seg = 24) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(cm(r), cm(r), cm(h), seg), mat);
  m.position.set(cm(x), cm(y0 + h / 2), cm(z));
  m.castShadow = m.receiveShadow = true;
  return m;
}

// Gently lumpy top for soft things (duvets, pillows, cushions). Use on rounded boxes.
export function soften(mesh, amp, seed = 1, freq = 9) {
  const pos = mesh.geometry.attributes.position;
  const v = new THREE.Vector3();
  const ph = seed * 1.7;
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    const n =
      Math.sin(v.x * freq + ph) * Math.cos(v.z * freq * 1.3 - ph) +
      0.5 * Math.sin(v.x * freq * 2.3 + v.z * freq * 1.7 + ph * 2);
    const k = v.y > 0 ? 1 : 0.35;
    pos.setY(i, v.y + n * amp * k);
    pos.setX(i, v.x + Math.sin(v.y * freq * 2 + ph) * amp * 0.3);
  }
  mesh.geometry.computeVertexNormals();
  return mesh;
}

export function buildRoom({ lowQuality = false } = {}) {
  const root = new THREE.Group();
  root.name = 'room';
  root.position.set(-cm((ROOM.x0 + ROOM.x1) / 2), 0, -cm((ROOM.z0 + ROOM.z1) / 2)); // centre the diorama

  // ---------- materials (sample colours: match them to the photos) ----------
  const M = {};
  M.wall = new THREE.MeshStandardMaterial({ color: '#efeeea', roughness: 0.92 });
  M.cap = new THREE.MeshStandardMaterial({ color: '#3b3835', roughness: 0.8 }); // cut top of the walls
  M.wallMats = [M.wall, M.wall, M.cap, M.wall, M.wall, M.wall]; // box faces: +x -x +y -y +z -z
  M.white = new THREE.MeshStandardMaterial({ color: '#f4f3f0', roughness: 0.55 });
  M.whiteGloss = new THREE.MeshStandardMaterial({ color: '#f6f6f4', roughness: 0.32 });
  M.frame = new THREE.MeshStandardMaterial({ color: '#2b2d30', roughness: 0.45, metalness: 0.35 }); // window frames
  M.black = new THREE.MeshStandardMaterial({ color: '#141414', roughness: 0.4 });
  M.steel = new THREE.MeshStandardMaterial({ color: '#c9c9c9', roughness: 0.25, metalness: 1 });
  M.glass = new THREE.MeshStandardMaterial({
    color: '#cfe0e6', roughness: 0.05, metalness: 0.2, transparent: true, opacity: 0.18, depthWrite: false,
  });
  const floor = T.floorTextures({ rgb: [150, 118, 88] });
  M.floor = new THREE.MeshStandardMaterial({ map: floor.map, bumpMap: floor.bump, bumpScale: 0.6, roughness: 0.42 });
  M.slab = new THREE.MeshStandardMaterial({ color: '#dcd7cf', roughness: 0.9 });
  M.plinth = new THREE.MeshStandardMaterial({ color: '#3b3835', roughness: 0.7 });
  const duvet = T.duvetTextures();
  duvet.map.repeat.set(4, 3);
  duvet.bump.repeat.set(4, 3);
  M.duvet = new THREE.MeshStandardMaterial({ map: duvet.map, bumpMap: duvet.bump, bumpScale: 2.2, roughness: 0.95 });
  M.sheet = new THREE.MeshStandardMaterial({ map: T.stripeTexture('#c6c2bb'), roughness: 0.95 });
  const fab = T.fabricTextures([92, 104, 118]);
  M.fabric = new THREE.MeshStandardMaterial({ map: fab.map, bumpMap: fab.bump, bumpScale: 0.8, roughness: 0.98 });
  M.wood = new THREE.MeshStandardMaterial({ map: T.woodTexture('#b59a78'), roughness: 0.7 });
  M.blind = new THREE.MeshStandardMaterial({ map: T.blindTexture(), roughness: 0.6, metalness: 0.2 });
  M.screen = new THREE.MeshStandardMaterial({ color: '#0b0c0e', roughness: 0.15, metalness: 0.2, emissive: '#4a6aa8', emissiveIntensity: 0 });
  M.lampShade = new THREE.MeshStandardMaterial({ color: '#f5f3ee', roughness: 0.6, emissive: '#ffcf8a', emissiveIntensity: 0 });
  M.leaf = new THREE.MeshStandardMaterial({ color: '#4f7f3a', roughness: 0.8 });
  M.pot = new THREE.MeshStandardMaterial({ color: '#c9b8a4', roughness: 0.85 });

  // ---------- wall sides: each one folds down when it faces the camera ----------
  // normal = direction from the room centre towards that wall (X, Z).
  const sides = {};
  for (const [key, nx, nz] of [['W', -1, 0], ['E', 1, 0], ['N', 0, -1], ['S', 0, 1]]) {
    const g = new THREE.Group();
    g.name = `side-${key}`;
    const walls = new THREE.Group(); // scaled down in Y by the cutaway
    const decor = new THREE.Group(); // hidden while the wall is cut (frames, switches, windows…)
    g.add(walls, decor);
    root.add(g);
    sides[key] = { group: g, walls, decor, normal: new THREE.Vector2(nx, nz), cut: 0, target: 0 };
  }
  const proxies = new THREE.Group(); // invisible full-height copies that keep casting shadows when walls are cut
  root.add(proxies);
  const furniture = new THREE.Group();
  root.add(furniture);

  const wall = (side, x0, x1, y0, y1, z0, z1, mat = M.wallMats) => {
    const m = box(x0, x1, y0, y1, z0, z1, mat, { cast: false });
    sides[side].walls.add(m);
    proxies.add(box(x0, x1, y0, y1, z0, z1, shadowOnly, { receive: false }));
    return m;
  };
  const skirting = (side, x0, x1, z0, z1, h = 7) =>
    sides[side].walls.add(box(x0, x1, 0, h, z0, z1, M.white, { cast: false }));

  // Things mounted on a wall face. face = which wall; u = position along it (x for N/S, z for W/E);
  // at = coordinate of the wall's inner face. Build children in cm with local +X = viewer's right,
  // +Y up and +Z pointing out of the wall into the room (the wall surface is z = 0).
  const onWall = (face, u, at, build) => {
    const g = new THREE.Group();
    g.rotation.y = { N: 0, S: Math.PI, W: Math.PI / 2, E: -Math.PI / 2 }[face];
    const ns = face === 'N' || face === 'S';
    g.position.set(cm(ns ? u : at), 0, cm(ns ? at : u));
    build(g);
    sides[face].decor.add(g);
    return g;
  };
  const rocker = new THREE.MeshStandardMaterial({ color: '#fbfbf9', roughness: 0.35 });
  const seam = new THREE.MeshStandardMaterial({ color: '#c9c8c3', roughness: 0.6 });
  const wallSwitch = (g, x, y) => {
    g.add(box(x - 4.3, x + 4.3, y - 4.3, y + 4.3, 0, 1, M.white, { r: 0.4 }));
    g.add(box(x - 2.8, x + 2.8, y - 2.8, y + 2.8, 1, 1.7, rocker, { r: 0.3 }));
    g.add(box(x - 2.8, x + 2.8, y - 0.12, y + 0.12, 1.6, 1.75, seam, { cast: false }));
  };
  const socket = (g, x, y) => {
    g.add(box(x - 4.3, x + 4.3, y - 4.3, y + 4.3, 0, 1, M.white, { r: 0.4 }));
    const cup = new THREE.Mesh(new THREE.CylinderGeometry(cm(2.7), cm(2.7), cm(0.4), 24), seam);
    cup.rotation.x = Math.PI / 2;
    cup.position.set(cm(x), cm(y), cm(1.05));
    g.add(cup);
    for (const dx of [-1, 1]) {
      const pin = new THREE.Mesh(new THREE.CylinderGeometry(cm(0.35), cm(0.35), cm(0.2), 8), M.black);
      pin.rotation.x = Math.PI / 2;
      pin.position.set(cm(x + dx), cm(y), cm(1.25));
      g.add(pin);
    }
  };
  // picture frame centred at (x, y): w × h outside, with a white mat and a texture inside
  const picture = (g, x, y, w, h, map, { depth = 2.2, mat = 4 } = {}) => {
    g.add(box(x - w / 2, x + w / 2, y - h / 2, y + h / 2, 0, depth, M.black));
    const mount = new THREE.Mesh(new THREE.PlaneGeometry(cm(w - 2.6), cm(h - 2.6)), M.white);
    mount.position.set(cm(x), cm(y), cm(depth + 0.02));
    const art = new THREE.Mesh(new THREE.PlaneGeometry(cm(w - 2.6 - 2 * mat), cm(h - 2.6 - 2 * mat)), new THREE.MeshStandardMaterial({ map, roughness: 0.4 }));
    art.position.set(cm(x), cm(y), cm(depth + 0.05));
    g.add(mount, art);
  };

  // ---------- floor & base ----------
  const { inner } = ROOM;
  const fw = inner.x1 - inner.x0;
  const fd = inner.z1 - inner.z0;
  const floorMesh = new THREE.Mesh(new THREE.PlaneGeometry(cm(fw), cm(fd)), M.floor);
  floorMesh.rotation.x = -Math.PI / 2;
  floorMesh.position.set(cm(inner.x0 + fw / 2), 0, cm(inner.z0 + fd / 2));
  floorMesh.receiveShadow = true;
  M.floor.map.repeat.set(fw / 120, fd / 120); // the floor canvas covers 120 cm
  M.floor.bumpMap.repeat.copy(M.floor.map.repeat);
  root.add(floorMesh);
  root.add(box(ROOM.x0, ROOM.x1, -14, -0.3, ROOM.z0, ROOM.z1, M.slab, { cast: false }));
  root.add(box(ROOM.x0 - 6, ROOM.x1 + 6, -18, -14, ROOM.z0 - 6, ROOM.z1 + 6, M.plinth, { cast: false, r: 1.5 }));
  // ceiling: shadows only (the camera sees the room open from above)
  proxies.add(box(ROOM.x0, ROOM.x1, H, H + 12, ROOM.z0, ROOM.z1, shadowOnly, { receive: false }));

  // ---------- N: plain wall behind the bed ----------
  wall('N', -25, 390, 0, H, -10, 0);
  skirting('N', 0, 380, 0, 1.2);
  onWall('N', 135, 0, (g) => socket(g, 0, 30));

  // ---------- S: wall with a framed poster ----------
  wall('S', -25, 390, 0, H, 300, 310);
  skirting('S', 0, 380, 298.8, 300);
  onWall('S', 230, 300, (g) => picture(g, 0, 150, 50, 70, T.posterTexture({ lines: ['SAMPLE'] })));

  // ---------- W: façade with a window (opening z 110–210, sill 90, head 220) ----------
  wall('W', -25, 0, 0, H, 0, 110);
  wall('W', -25, 0, 0, H, 210, 300);
  wall('W', -25, 0, 0, 90, 110, 210);
  wall('W', -25, 0, 220, H, 110, 210);
  skirting('W', 0, 1.2, 0, 300);
  const wd = sides.W.decor;
  wd.add(box(-14, -8, 90, 95, 110, 210, M.frame)); // frame: bottom, top, sides
  wd.add(box(-14, -8, 215, 220, 110, 210, M.frame));
  wd.add(box(-14, -8, 95, 215, 110, 115, M.frame));
  wd.add(box(-14, -8, 95, 215, 205, 210, M.frame));
  wd.add(box(-14, -8, 95, 215, 158, 162, M.frame)); // mullion between the two leaves
  wd.add(box(-11.5, -10.5, 95, 215, 115, 205, M.glass, { cast: false, receive: false }));
  wd.add(box(-8, 3, 87, 90, 106, 214, M.white, { r: 0.5 })); // inner sill
  // exterior roller blind: a pivot at the top of the opening, scaled in Y by the ambience (0 up → 1 down)
  const blindPivot = new THREE.Group();
  blindPivot.position.set(cm(-19), cm(220), cm(160));
  const blind = new THREE.Mesh(new THREE.PlaneGeometry(cm(100), cm(130)), M.blind);
  blind.rotation.y = Math.PI / 2;
  blind.position.y = -cm(130) / 2;
  blindPivot.add(blind);
  wd.add(blindPivot);
  onWall('W', 260, 0, (g) => picture(g, 0, 150, 40, 30, T.photoTexture(3)));

  // ---------- E: entrance door (opening z 30–112, height 210) ----------
  wall('E', 380, 390, 0, H, -10, 30);
  wall('E', 380, 390, 0, H, 112, 310);
  wall('E', 380, 390, 210, H, 30, 112);
  root.add(box(380, 390, -0.2, 0.2, 30, 112, M.floor)); // threshold
  skirting('E', 378.8, 380, 0, 25);
  skirting('E', 378.8, 380, 117, 300);
  const ed = sides.E.decor;
  ed.add(box(378.5, 380, 0, 215, 25, 30, M.white)); // casing
  ed.add(box(378.5, 380, 0, 215, 112, 117, M.white));
  ed.add(box(378.5, 380, 210, 215, 30, 112, M.white));
  ed.add(box(382, 386, 0, 209, 30.5, 111.5, M.whiteGloss)); // closed leaf
  ed.add(box(379.5, 382, 99, 103, 100, 104, M.steel, { r: 0.5 })); // lever: rose + handle
  ed.add(box(377.5, 379.5, 100, 102, 92, 104, M.steel, { r: 0.6 }));
  onWall('E', 125, 380, (g) => wallSwitch(g, 0, 105));

  // ---------- bed (140 × 200) against the north wall ----------
  const bed = new THREE.Group();
  bed.add(box(146, 294, 0, 110, 0, 8, M.fabric, { r: 3 })); // upholstered headboard
  bed.add(box(150, 290, 0, 30, 8, 208, M.white, { r: 1 }));
  bed.add(box(151, 289, 0, 3, 9, 207, M.black, { cast: false })); // recessed kick
  bed.add(box(151, 289, 30, 50, 9, 207, M.sheet, { r: 5 })); // mattress
  bed.add(soften(box(148, 292, 20, 57, 45, 210, M.duvet, { r: 6 }), cm(0.9), 4, 7));
  bed.add(soften(box(156, 216, 50, 64, 12, 44, M.duvet, { r: 6 }), cm(0.6), 2, 6)); // pillows
  bed.add(soften(box(224, 284, 50, 64, 12, 44, M.duvet, { r: 6 }), cm(0.6), 3, 6));
  furniture.add(bed);

  // ---------- bedside table with lamp ----------
  const nightstand = new THREE.Group();
  nightstand.add(box(298, 340, 0, 48, 2, 42, M.white, { r: 0.8 }));
  nightstand.add(box(298, 340, 48, 50, 2, 42, M.wood, { r: 0.5 }));
  nightstand.add(box(299, 339, 24, 24.4, 41.9, 42.1, M.black, { cast: false })); // drawer gap
  nightstand.add(cyl(3, 20, M.white, 319, 50, 22));
  const shade = cyl(10, 16, M.lampShade, 319, 68, 22, 32);
  shade.castShadow = false;
  nightstand.add(shade);
  furniture.add(nightstand);

  // ---------- wardrobe along the east wall ----------
  const wardrobe = new THREE.Group();
  wardrobe.add(box(320, 380, 0, 240, 130, 300, M.whiteGloss));
  for (const z of [172.5, 215, 257.5]) wardrobe.add(box(319.8, 320, 4, 236, z - 0.2, z + 0.2, M.black, { cast: false }));
  for (const z of [168, 177, 253, 262]) wardrobe.add(box(317.5, 320, 100, 140, z - 0.6, z + 0.6, M.steel, { r: 0.5 }));
  // Tall built-ins standing against a wall go in that side's `walls` group so they fold down with it
  // (otherwise they hide the room when that wall faces the camera). Still listed in obstacles.
  sides.E.walls.add(wardrobe);
  proxies.add(box(320, 380, 0, 240, 130, 300, shadowOnly, { receive: false })); // keeps its shadow when folded
  wall('E', 320, 380, 240, H, 130, 300); // bulkhead above it: part of the wall, so it folds with it

  // ---------- desk in the south-west corner ----------
  const desk = new THREE.Group();
  desk.add(box(2, 62, 72, 75, 200, 298, M.wood, { r: 0.5 }));
  for (const [x, z] of [[6, 204], [58, 204], [6, 294], [58, 294]]) desk.add(box(x - 2, x + 2, 0, 72, z - 2, z + 2, M.black));
  desk.add(box(12, 42, 75, 77, 230, 265, M.black, { r: 0.6 })); // laptop
  furniture.add(desk);

  // ---------- plant ----------
  const plant = new THREE.Group();
  plant.add(cyl(14, 30, M.pot, 296, 0, 276));
  for (const [dx, dy, dz, s] of [[0, 52, 0, 18], [-8, 70, 5, 13], [9, 66, -6, 12], [2, 84, 2, 9]]) {
    const leaf = new THREE.Mesh(new THREE.IcosahedronGeometry(cm(s), 1), M.leaf);
    leaf.position.set(cm(296 + dx), cm(dy), cm(276 + dz));
    leaf.castShadow = true;
    plant.add(leaf);
  }
  furniture.add(plant);

  // ---------- movable: desk chair (group origin = centre of its footprint, on the floor) ----------
  const chair = new THREE.Group();
  chair.name = 'chair';
  {
    chair.add(box(-23, 23, 44, 51, -22, 22, M.fabric, { r: 3 })); // seat
    chair.add(box(-26, -21, 55, 98, -21, 21, M.fabric, { r: 3 })); // back on -X: faces +X when r = 0
    chair.add(box(-24, -22, 45, 56, -3, 3, M.black));
    chair.add(cyl(2.5, 40, M.steel, 0, 5, 0));
    chair.add(box(-28, 28, 2, 5, -2.5, 2.5, M.black, { r: 1 })); // star base
    chair.add(box(-2.5, 2.5, 2, 5, -28, 28, M.black, { r: 1 }));
    chair.position.set(cm(90), 0, cm(250));
    chair.rotation.y = Math.PI; // facing the desk (-X)
  }
  furniture.add(chair);

  // ---------- movable + scheduled: TV on a rolling stand (screen faces local -X) ----------
  const tv = new THREE.Group();
  tv.name = 'tv';
  {
    tv.add(box(-20, 20, 2, 5, -18, 18, M.white, { r: 1 }));
    for (const [x, z] of [[-16, -14], [16, -14], [-16, 14], [16, 14]]) {
      const w = new THREE.Mesh(new THREE.CylinderGeometry(cm(2), cm(2), cm(1.5), 12), M.black);
      w.rotation.x = Math.PI / 2;
      w.position.set(cm(x), cm(2), cm(z));
      tv.add(w);
    }
    tv.add(box(-3, 4, 5, 108, -4.5, 4.5, M.white, { r: 1.5 }));
    tv.add(box(1, 6, 100, 132, -12, 12, M.white));
    tv.add(box(-6, 1, 97, 146, -40.5, 40.5, M.black, { r: 0.8 }));
    const screen = new THREE.Mesh(new THREE.PlaneGeometry(cm(79), cm(47)), M.screen);
    screen.rotation.y = -Math.PI / 2;
    screen.position.set(cm(-6.05), cm(121.5), 0);
    tv.add(screen);
  }
  furniture.add(tv);

  furniture.traverse((m) => {
    if (!m.isMesh) return;
    m.receiveShadow = true;
    if (m.material !== M.glass && m.material !== M.lampShade) m.castShadow = true;
  });

  return {
    root,
    sides,
    materials: M,
    toWorld: (v) => v.clone().add(root.position),
    size: { w: cm(ROOM.x1 - ROOM.x0), d: cm(ROOM.z1 - ROOM.z0), h: cm(H) },

    // Lamps (room-local metres unless parent is given). On while the hour is in [from, to)
    // (default: wake → sleep from config.js); whenDark: only when it's dark inside.
    // emissive: [material, intensity] pairs that glow with the light. envBoost: extra ambient fill.
    lights: [
      { id: 'ceiling', label: 'Ceiling light', position: new THREE.Vector3(cm(190), cm(248), cm(150)), color: '#ffe4c4', intensity: 9, castShadow: true, envBoost: 0.12, to: 23, whenDark: true },
      { id: 'bedside', label: 'Lamp', position: new THREE.Vector3(cm(319), cm(78), cm(22)), color: '#ffb35c', intensity: 1.6, distance: 3.5, from: 23, emissive: [[M.lampShade, 1.6]] },
      { id: 'tv', label: 'TV', parent: tv, position: new THREE.Vector3(-0.2, 1.21, 0), color: '#7c9cff', intensity: 0.7, distance: 3, from: 22, to: 24, flicker: true, emissive: [[M.screen, 0.9]] },
    ],

    // Windows: centre of the glass (room-local m), inward direction, glass size (m) and optional blind pivot.
    windows: [
      { center: new THREE.Vector3(cm(-4), cm(155), cm(160)), inward: new THREE.Vector3(1, 0, 0), width: 0.95, height: 1.2, blind: blindPivot },
    ],

    // Furniture the user can drag/rotate. Poses are room-local metres; r = rotation.y.
    movables: { chair, tv },
    // Optional: movables that roll between named spots by time of day (local hours, [from, to)).
    schedules: {
      tv: {
        default: 'parked',
        spots: {
          parked: { x: cm(75), z: cm(24), r: Math.PI / 2 }, // against the north wall, screen to +Z
          watch: { x: cm(220), z: cm(266), r: -Math.PI / 2 }, // facing the bed (screen to -Z)
        },
        slots: [{ spot: 'watch', from: 22, to: 24 }],
      },
    },
    // What movables may not overlap: fixed furniture groups, plus raw boxes (room-local metres)
    // for things that aren't meshes in `furniture` (pillars, radiators, niches…).
    obstacles: [bed, nightstand, wardrobe, desk, plant],
    fixedBoxes: [],
    interior: new THREE.Box3(new THREE.Vector3(cm(inner.x0), -1, cm(inner.z0)), new THREE.Vector3(cm(inner.x1), cm(H), cm(inner.z1))),
  };
}
