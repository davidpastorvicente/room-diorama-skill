// SAMPLE ROOM — replace the geometry below with the real room; keep the helpers and the returned shape.
//
// Every measurement comes from room.yaml (D): no sizes or positions are typed in here. Only derived values
// (centres, gaps, the far edge of something) are calculated, plus small modelling details that nobody
// measures (bevels, seams, how far a knob stands out).
//
// Units: everything is authored in centimetres and converted with cm(); 1 three.js unit = 1 m.
// Local origin: inner corner of the west and north walls. X → east, Z → south, Y up.
// (Write down here how photo directions map to these axes, e.g. "photo 3 looks west: photo-left = +Z".)
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import * as T from './textures.js';
import { DATA as D, hours } from './config.js';

const cm = (v) => v / 100;
export const H = D.room.ceiling;
export const CUT = 0.13; // fraction of wall height kept when a wall folds down for the camera

// Main room lines (cm, local)
const XE = D.room.width; // east wall
const ZS = D.room.depth; // south wall
const WT = D.room.walls; // wall thickness

// Footprint (cm, local): outer extents including wall thickness, and the clear interior.
export const ROOM = {
  x0: -WT.west, x1: XE + WT.east, z0: -WT.north, z1: ZS + WT.south,
  inner: { x0: 0, x1: XE, z0: 0, z1: ZS },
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
  const R = D.routine;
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
  const SK = D.skirting.thickness;
  const skirting = (side, x0, x1, z0, z1, h = D.skirting.height) =>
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
  // switch and socket plates centred at (x, y), `s` across
  const wallSwitch = (g, x, y, s = 8.6) => {
    g.add(box(x - s / 2, x + s / 2, y - s / 2, y + s / 2, 0, 1, M.white, { r: 0.4 }));
    g.add(box(x - 2.8, x + 2.8, y - 2.8, y + 2.8, 1, 1.7, rocker, { r: 0.3 }));
    g.add(box(x - 2.8, x + 2.8, y - 0.12, y + 0.12, 1.6, 1.75, seam, { cast: false }));
  };
  const socket = (g, x, y, s = 8.6) => {
    g.add(box(x - s / 2, x + s / 2, y - s / 2, y + s / 2, 0, 1, M.white, { r: 0.4 }));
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
  wall('N', ROOM.x0, ROOM.x1, 0, H, ROOM.z0, 0);
  skirting('N', 0, XE, 0, SK);
  {
    const so = D.socket;
    onWall('N', so.from_west + so.size / 2, 0, (g) => socket(g, 0, so.from_floor + so.size / 2, so.size));
  }

  // ---------- S: wall with a framed poster ----------
  wall('S', ROOM.x0, ROOM.x1, 0, H, ZS, ROOM.z1);
  skirting('S', 0, XE, ZS - SK, ZS);
  {
    const po = D.poster;
    onWall('S', po.from_west + po.width / 2, ZS, (g) =>
      picture(g, 0, po.from_floor + po.height / 2, po.width, po.height, T.posterTexture({ lines: ['SAMPLE'] })));
  }

  // ---------- W: façade with a window ----------
  const WI = D.window;
  const wz0 = WI.from_north; // opening, plaster to plaster
  const wz1 = wz0 + WI.width;
  const wy0 = WI.from_floor;
  const wy1 = wy0 + WI.height;
  wall('W', ROOM.x0, 0, 0, H, 0, wz0);
  wall('W', ROOM.x0, 0, 0, H, wz1, ZS);
  wall('W', ROOM.x0, 0, 0, wy0, wz0, wz1);
  wall('W', ROOM.x0, 0, wy1, H, wz0, wz1);
  skirting('W', 0, SK, 0, ZS);
  const wd = sides.W.decor;
  {
    const fr = WI.frame;
    const [fx0, fx1] = [-WI.reveal - 6, -WI.reveal]; // frame, 6 deep
    const wzm = (wz0 + wz1) / 2;
    wd.add(box(fx0, fx1, wy0, wy0 + fr, wz0, wz1, M.frame)); // frame: bottom, top, sides
    wd.add(box(fx0, fx1, wy1 - fr, wy1, wz0, wz1, M.frame));
    wd.add(box(fx0, fx1, wy0 + fr, wy1 - fr, wz0, wz0 + fr, M.frame));
    wd.add(box(fx0, fx1, wy0 + fr, wy1 - fr, wz1 - fr, wz1, M.frame));
    wd.add(box(fx0, fx1, wy0 + fr, wy1 - fr, wzm - 2, wzm + 2, M.frame)); // mullion between the two leaves
    wd.add(box(fx0 + 2.5, fx0 + 3.5, wy0 + fr, wy1 - fr, wz0 + fr, wz1 - fr, M.glass, { cast: false, receive: false }));
    const SI = WI.inner_sill;
    wd.add(box(fx1, SI.protrudes, wy0 - SI.thickness, wy0, wz0 - SI.overhang, wz1 + SI.overhang, M.white, { r: 0.5 }));
  }
  // exterior roller blind: a pivot at the top of the opening, scaled in Y by the ambience (0 up → 1 down)
  const blindPivot = new THREE.Group();
  blindPivot.position.set(cm(-WI.reveal - 11), cm(wy1), cm((wz0 + wz1) / 2));
  const blind = new THREE.Mesh(new THREE.PlaneGeometry(cm(WI.width), cm(WI.height)), M.blind);
  blind.rotation.y = Math.PI / 2;
  blind.position.y = -cm(WI.height) / 2;
  blindPivot.add(blind);
  wd.add(blindPivot);
  {
    const ph = D.photo;
    onWall('W', ZS - ph.from_south - ph.width / 2, 0, (g) =>
      picture(g, 0, ph.from_floor + ph.height / 2, ph.width, ph.height, T.photoTexture(3)));
  }

  // ---------- E: entrance door ----------
  const DO = D.door;
  const dz0 = DO.from_north; // opening
  const dz1 = dz0 + DO.width;
  const ca = DO.casing;
  const cx0 = XE - ca.protrudes;
  wall('E', XE, ROOM.x1, 0, H, ROOM.z0, dz0);
  wall('E', XE, ROOM.x1, 0, H, dz1, ROOM.z1);
  wall('E', XE, ROOM.x1, DO.height, H, dz0, dz1);
  root.add(box(XE, ROOM.x1, -0.2, 0.2, dz0, dz1, M.floor)); // threshold
  skirting('E', XE - SK, XE, 0, dz0 - ca.width);
  skirting('E', XE - SK, XE, dz1 + ca.width, ZS);
  const ed = sides.E.decor;
  ed.add(box(cx0, XE, 0, DO.height + ca.width, dz0 - ca.width, dz0, M.white)); // casing
  ed.add(box(cx0, XE, 0, DO.height + ca.width, dz1, dz1 + ca.width, M.white));
  ed.add(box(cx0, XE, DO.height, DO.height + ca.width, dz0, dz1, M.white));
  ed.add(box(XE + 2, XE + 2 + DO.leaf_thickness, 0, DO.height - 1, dz0 + 0.5, dz1 - 0.5, M.whiteGloss)); // closed leaf
  {
    const HA = DO.handle; // lever: rose + handle
    const [hy, hz] = [HA.centre_from_floor, dz1 - HA.from_edge];
    ed.add(box(XE - 0.5, XE + 2, hy - 2, hy + 2, hz - 2, hz + 2, M.steel, { r: 0.5 }));
    ed.add(box(XE - 2.5, XE - 0.5, hy - 1, hy + 1, hz + 2 - HA.length, hz + 2, M.steel, { r: 0.6 }));
  }
  {
    const sw = D.switch;
    onWall('E', dz1 + ca.width + sw.from_casing + sw.size / 2, XE, (g) => wallSwitch(g, 0, sw.from_floor + sw.size / 2, sw.size));
  }

  // ---------- bed against the north wall ----------
  const BE = D.bed;
  const bx0 = BE.from_west;
  const bx1 = bx0 + BE.width;
  const bxm = (bx0 + bx1) / 2;
  const hb = BE.headboard;
  const bz0 = hb.thickness; // the base starts at the headboard
  const bz1 = bz0 + BE.length;
  const top = BE.base_height + BE.mattress_height;
  const bed = new THREE.Group();
  bed.add(box(bxm - hb.width / 2, bxm + hb.width / 2, 0, hb.height, 0, hb.thickness, M.fabric, { r: 3 })); // upholstered headboard
  bed.add(box(bx0, bx1, 0, BE.base_height, bz0, bz1, M.white, { r: 1 }));
  bed.add(box(bx0 + 1, bx1 - 1, 0, 3, bz0 + 1, bz1 - 1, M.black, { cast: false })); // recessed kick
  bed.add(box(bx0 + 1, bx1 - 1, BE.base_height, top, bz0 + 1, bz1 - 1, M.sheet, { r: 5 })); // mattress
  bed.add(soften(box(bx0 - 2, bx1 + 2, BE.base_height - 10, top + 7, bz0 + 37, bz1 + 2, M.duvet, { r: 6 }), cm(0.9), 4, 7));
  const pw = (BE.width - 20) / 2; // two pillows
  bed.add(soften(box(bx0 + 6, bx0 + 6 + pw, top, top + 14, bz0 + 4, bz0 + 36, M.duvet, { r: 6 }), cm(0.6), 2, 6));
  bed.add(soften(box(bx1 - 6 - pw, bx1 - 6, top, top + 14, bz0 + 4, bz0 + 36, M.duvet, { r: 6 }), cm(0.6), 3, 6));
  furniture.add(bed);

  // ---------- bedside table with lamp ----------
  const NS = D.nightstand;
  const nx0 = bxm + hb.width / 2 + NS.from_headboard;
  const nx1 = nx0 + NS.width;
  const [nz0, nz1] = [2, 2 + NS.depth]; // just clear of the wall
  const nightstand = new THREE.Group();
  nightstand.add(box(nx0, nx1, 0, NS.height - 2, nz0, nz1, M.white, { r: 0.8 }));
  nightstand.add(box(nx0, nx1, NS.height - 2, NS.height, nz0, nz1, M.wood, { r: 0.5 }));
  nightstand.add(box(nx0 + 1, nx1 - 1, NS.height / 2 - 1, NS.height / 2 - 0.6, nz1 - 0.1, nz1 + 0.1, M.black, { cast: false })); // drawer gap
  const LA = D.lamp;
  const [lx, lz] = [(nx0 + nx1) / 2, (nz0 + nz1) / 2];
  const shadeY = NS.height + LA.height - LA.shade.height; // where the shade starts
  nightstand.add(cyl(3, shadeY - NS.height + 2, M.white, lx, NS.height, lz));
  const shade = cyl(LA.shade.diameter / 2, LA.shade.height, M.lampShade, lx, shadeY, lz, 32);
  shade.castShadow = false;
  nightstand.add(shade);
  furniture.add(nightstand);

  // ---------- wardrobe in the south-east corner ----------
  const WA = D.wardrobe;
  const ax0 = XE - WA.depth;
  const az0 = ZS - WA.width;
  const wardrobe = new THREE.Group();
  wardrobe.add(box(ax0, XE, 0, WA.height, az0, ZS, M.whiteGloss));
  const doorW = WA.width / WA.doors;
  for (let i = 1; i < WA.doors; i++) {
    const z = az0 + i * doorW;
    wardrobe.add(box(ax0 - 0.2, ax0, 4, WA.height - 4, z - 0.2, z + 0.2, M.black, { cast: false }));
  }
  // a pair of handles where each pair of doors meets
  const HD = WA.handles;
  for (let i = 1; i < WA.doors; i += 2) {
    const z = az0 + i * doorW;
    for (const hz of [z - HD.from_meeting_edge, z + HD.from_meeting_edge]) {
      wardrobe.add(box(ax0 - 2.5, ax0, HD.centre_from_floor - HD.length / 2, HD.centre_from_floor + HD.length / 2, hz - 0.6, hz + 0.6, M.steel, { r: 0.5 }));
    }
  }
  // Tall built-ins standing against a wall go in that side's `walls` group so they fold down with it
  // (otherwise they hide the room when that wall faces the camera). Still listed in obstacles.
  sides.E.walls.add(wardrobe);
  proxies.add(box(ax0, XE, 0, WA.height, az0, ZS, shadowOnly, { receive: false })); // keeps its shadow when folded
  wall('E', ax0, XE, WA.height, H, az0, ZS); // bulkhead above it: part of the wall, so it folds with it

  // ---------- desk in the south-west corner ----------
  const DE = D.desk;
  const kx0 = DE.from_west;
  const kx1 = kx0 + DE.depth;
  const kz1 = ZS - DE.from_south;
  const kz0 = kz1 - DE.width;
  const desk = new THREE.Group();
  desk.add(box(kx0, kx1, DE.height - DE.top_thickness, DE.height, kz0, kz1, M.wood, { r: 0.5 }));
  for (const x of [kx0 + 4, kx1 - 4]) {
    for (const z of [kz0 + 4, kz1 - 4]) desk.add(box(x - 2, x + 2, 0, DE.height - DE.top_thickness, z - 2, z + 2, M.black));
  }
  const kzm = (kz0 + kz1) / 2;
  desk.add(box(kx0 + 10, kx0 + 40, DE.height, DE.height + 2, kzm - 17.5, kzm + 17.5, M.black, { r: 0.6 })); // laptop
  furniture.add(desk);

  // ---------- plant ----------
  const PL = D.plant;
  const pr = PL.pot.diameter / 2;
  const [px, pz] = [ax0 - PL.from_wardrobe - pr, ZS - PL.from_south - pr];
  const plant = new THREE.Group();
  plant.add(cyl(pr, PL.pot.height, M.pot, px, 0, pz));
  for (const [dx, dy, dz, s] of [[0, 22, 0, 18], [-8, 40, 5, 13], [9, 36, -6, 12], [2, 54, 2, 9]]) {
    const leaf = new THREE.Mesh(new THREE.IcosahedronGeometry(cm(s), 1), M.leaf);
    leaf.position.set(cm(px + dx), cm(PL.pot.height + dy), cm(pz + dz));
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
    chair.position.set(cm(kx1 + D.chair.from_desk + 23), 0, cm(kzm)); // 23: half the seat
    chair.rotation.y = Math.PI; // facing the desk (-X)
  }
  furniture.add(chair);

  // ---------- movable + scheduled: TV on a rolling stand (screen faces local -X) ----------
  const TV = D.tv;
  const [sd, sw] = [TV.stand.depth / 2, TV.stand.width / 2];
  const sc = TV.screen;
  const screenY = sc.from_floor + sc.height / 2;
  const tv = new THREE.Group();
  tv.name = 'tv';
  {
    tv.add(box(-sd, sd, 2, 5, -sw, sw, M.white, { r: 1 }));
    for (const x of [-sd + 4, sd - 4]) {
      for (const z of [-sw + 4, sw - 4]) {
        const w = new THREE.Mesh(new THREE.CylinderGeometry(cm(2), cm(2), cm(1.5), 12), M.black);
        w.rotation.x = Math.PI / 2;
        w.position.set(cm(x), cm(2), cm(z));
        tv.add(w);
      }
    }
    tv.add(box(-3, 4, 5, sc.from_floor + 11, -4.5, 4.5, M.white, { r: 1.5 }));
    tv.add(box(1, 6, sc.from_floor + 3, sc.from_floor + 35, -12, 12, M.white));
    tv.add(box(-6, 1, sc.from_floor, sc.from_floor + sc.height, -sc.width / 2, sc.width / 2, M.black, { r: 0.8 }));
    const screen = new THREE.Mesh(new THREE.PlaneGeometry(cm(sc.width - 2), cm(sc.height - 2)), M.screen);
    screen.rotation.y = -Math.PI / 2;
    screen.position.set(cm(-6.05), cm(screenY), 0);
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
    // (default: routine wake → sleep in room.yaml); whenDark: only when it's dark inside.
    // emissive: [material, intensity] pairs that glow with the light. envBoost: extra ambient fill.
    lights: [
      { id: 'ceiling', label: 'Ceiling light', position: new THREE.Vector3(cm(D.ceiling_light.from_west), cm(H - D.ceiling_light.drop), cm(D.ceiling_light.from_north)), color: '#ffe4c4', intensity: 9, castShadow: true, envBoost: 0.12, to: hours(R.ceiling_light_until), whenDark: true },
      { id: 'bedside', label: 'Lamp', position: new THREE.Vector3(cm(lx), cm(shadeY + LA.shade.height / 2), cm(lz)), color: '#ffb35c', intensity: 1.6, distance: 3.5, from: hours(R.lamp_from), emissive: [[M.lampShade, 1.6]] },
      { id: 'tv', label: 'TV', parent: tv, position: new THREE.Vector3(-0.2, cm(screenY), 0), color: '#7c9cff', intensity: 0.7, distance: 3, from: hours(R.tv_from), to: hours(R.tv_to), flicker: true, emissive: [[M.screen, 0.9]] },
    ],

    // Windows: centre of the glass (room-local m), inward direction, glass size (m) and optional blind pivot.
    windows: [
      { center: new THREE.Vector3(cm(-4), cm((wy0 + wy1) / 2), cm((wz0 + wz1) / 2)), inward: new THREE.Vector3(1, 0, 0), width: cm(WI.width - 2 * WI.frame), height: cm(WI.height - 2 * WI.frame), blind: blindPivot },
    ],

    // Furniture the user can drag/rotate. Poses are room-local metres; r = rotation.y.
    movables: { chair, tv },
    // Optional: movables that roll between named spots by time of day (local hours, [from, to)).
    schedules: {
      tv: {
        default: 'parked',
        spots: {
          // against the north wall, screen to +Z
          parked: { x: cm(TV.parked.from_west + sw), z: cm(TV.parked.from_north + sd), r: Math.PI / 2 },
          // in front of the bed, facing it (screen to -Z)
          watch: { x: cm(bxm), z: cm(ZS - TV.watching.from_south - sd), r: -Math.PI / 2 },
        },
        slots: [{ spot: 'watch', from: hours(R.tv_from), to: hours(R.tv_to) }],
      },
    },
    // What movables may not overlap: fixed furniture groups, plus raw boxes (room-local metres)
    // for things that aren't meshes in `furniture` (pillars, radiators, niches…).
    obstacles: [bed, nightstand, wardrobe, desk, plant],
    fixedBoxes: [],
    interior: new THREE.Box3(new THREE.Vector3(cm(inner.x0), -1, cm(inner.z0)), new THREE.Vector3(cm(inner.x1), cm(H), cm(inner.z1))),
  };
}
