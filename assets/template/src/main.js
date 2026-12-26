// Engine: renderer, isometric camera, lights driven by time/weather, wall cutaway, UI and movable furniture.
// Usually you only edit room.yaml (measurements, routine, location) and room.js (geometry); this file reads
// everything from buildRoom().
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { RectAreaLightUniformsLib } from 'three/addons/lights/RectAreaLightUniformsLib.js';
import { buildRoom, CUT } from './room.js';
import { CONFIG } from './config.js';
import { STR } from './i18n.js';
import { computeAmbience, fetchWeather, localHours, inRange, PRESETS, describeWeather } from './env.js';
import { SkyFX } from './skyfx.js';
import { icon } from './icons.js';

const params = new URLSearchParams(location.search);
const lowQuality = matchMedia('(pointer: coarse)').matches || params.has('low');
if (params.get('ui') === '0') document.body.classList.add('no-ui');

// ---------- renderer / scene ----------
const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: params.has('capture') });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.setSize(innerWidth, innerHeight);
renderer.setClearColor(0x000000, 0);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
document.getElementById('scene').appendChild(renderer.domElement);
RectAreaLightUniformsLib.init();

const scene = new THREE.Scene();
const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;

const room = buildRoom({ lowQuality });
scene.add(room.root);
const { w: RW, d: RD, h: RH } = room.size; // outer footprint and height, metres
const diag = Math.hypot(RW, RD);

// soft contact shadow under the floating diorama
{
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  const gr = g.createRadialGradient(64, 64, 10, 64, 64, 64);
  gr.addColorStop(0, 'rgba(0,0,0,0.55)');
  gr.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = gr;
  g.fillRect(0, 0, 128, 128);
  const blob = new THREE.Mesh(
    new THREE.PlaneGeometry(RW * 1.4, RD * 1.75),
    new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false, opacity: 0.5 }),
  );
  blob.rotation.x = -Math.PI / 2;
  blob.position.y = -0.4;
  scene.add(blob);
}

// ---------- camera & controls ----------
const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 100);
const controls = new OrbitControls(camera, renderer.domElement);
controls.target.set(0, RH * 0.33, 0);
controls.enableDamping = true;
controls.dampingFactor = 0.08;
controls.enablePan = false;
controls.minZoom = 0.7;
controls.maxZoom = 3.5;
controls.minPolarAngle = 0.35;
controls.maxPolarAngle = 1.3;
controls.rotateSpeed = 0.7;

const HOME = { theta: 0.62, phi: 0.98, zoom: 1 };
const spherical = new THREE.Spherical(20, HOME.phi, HOME.theta + (+params.get('view') || 0) * (Math.PI / 2));
camera.position.setFromSpherical(spherical).add(controls.target);
camera.lookAt(controls.target);

function frame() {
  const a = innerWidth / innerHeight;
  const h = Math.max(diag * 1.12, (diag * 1.16) / a);
  const lift = a < 0.8 ? 0.03 * h : 0; // leave room for the info card on phones
  camera.left = (-h * a) / 2;
  camera.right = (h * a) / 2;
  camera.top = h / 2 + lift;
  camera.bottom = -h / 2 + lift;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
  sky.resize();
}

let camTween = null;
function tweenCamera({ dTheta = 0, theta, phi, zoom }) {
  const s = new THREE.Spherical().setFromVector3(camera.position.clone().sub(controls.target));
  camTween = {
    t: 0,
    from: { theta: s.theta, phi: s.phi, zoom: camera.zoom },
    to: {
      theta: theta !== undefined ? s.theta + Math.atan2(Math.sin(theta - s.theta), Math.cos(theta - s.theta)) : s.theta + dTheta,
      phi: phi ?? s.phi,
      zoom: THREE.MathUtils.clamp(zoom ?? camera.zoom, controls.minZoom, controls.maxZoom),
    },
  };
}
function stepCamera(dt) {
  if (!camTween) return;
  camTween.t = Math.min(1, camTween.t + dt / 0.7);
  const k = camTween.t < 0.5 ? 4 * camTween.t ** 3 : 1 - (-2 * camTween.t + 2) ** 3 / 2;
  const { from, to } = camTween;
  const s = new THREE.Spherical(20, from.phi + (to.phi - from.phi) * k, from.theta + (to.theta - from.theta) * k);
  camera.position.setFromSpherical(s).add(controls.target);
  camera.zoom = from.zoom + (to.zoom - from.zoom) * k;
  camera.updateProjectionMatrix();
  camera.lookAt(controls.target);
  if (camTween.t >= 1) camTween = null;
}
controls.addEventListener('start', () => (camTween = null));

// ---------- lights ----------
const hemi = new THREE.HemisphereLight('#ffffff', '#8a7766', 0.4);
scene.add(hemi);

const sun = new THREE.DirectionalLight('#ffffff', 0);
const shadowSpan = Math.max(RW, RD) / 2 + 1;
sun.castShadow = true;
sun.shadow.mapSize.setScalar(lowQuality ? 1024 : 2048);
Object.assign(sun.shadow.camera, { left: -shadowSpan, right: shadowSpan, top: shadowSpan, bottom: -shadowSpan, near: 1, far: 30 });
sun.shadow.bias = -0.0004;
sun.shadow.normalBias = 0.02;
sun.shadow.radius = 4;
sun.target.position.set(0, RH * 0.23, 0);
scene.add(sun, sun.target);

// room-defined lamps (ceiling, bedside, screens…); see room.js → lights
const lamps = room.lights.map((spec) => {
  const light = new THREE.PointLight(spec.color ?? '#ffe4c4', 0, spec.distance ?? 0, spec.decay ?? 2);
  light.position.copy(spec.position);
  if (spec.castShadow) {
    light.shadow.mapSize.setScalar(lowQuality ? 512 : 1024);
    light.shadow.bias = -0.002;
    light.shadow.radius = 6;
  }
  (spec.parent ?? room.root).add(light);
  return { spec, light, level: 0 };
});

// one soft area light per window, plus its animated roller blind
const windows = room.windows.map((w) => {
  const light = new THREE.RectAreaLight('#dfe9f6', 0, w.width, w.height);
  light.position.copy(room.toWorld(w.center));
  light.lookAt(light.position.clone().add(w.inward).add(new THREE.Vector3(0, -0.15, 0)));
  scene.add(light);
  return { ...w, light };
});

// ---------- ambience state ----------
const sky = new SkyFX(document.getElementById('sky'));
frame();
addEventListener('resize', frame);

let weather = null;
const forced = params.get('weather');
async function refreshWeather() {
  if (forced && PRESETS[forced]) {
    weather = { ...PRESETS[forced] };
    return;
  }
  try {
    weather = await fetchWeather();
  } catch (e) {
    console.warn('Weather unavailable', e);
    weather ??= { ...PRESETS.clear, cloudCover: 30, offline: true };
  }
}
refreshWeather();
setInterval(refreshWeather, CONFIG.weatherRefreshMinutes * 60000);

// time: live, or a preview set with the slider / ?t=HH:MM
let previewMinutes = null;
if (params.get('t')) {
  const [hh, mm = 0] = params.get('t').split(':').map(Number);
  previewMinutes = hh * 60 + mm;
}
function currentDate() {
  const now = new Date();
  if (previewMinutes === null) return now;
  const nowMin = localHours(now) * 60;
  return new Date(now.getTime() + (previewMinutes - nowMin) * 60000);
}

const cur = {
  sun: 0, hemi: 0.3, env: 0.3, win: 0, blind: 0, exposure: 1,
  sunColor: new THREE.Color(), skyTop: new THREE.Color('#9fc3e6'), skyBottom: new THREE.Color('#e9eef2'),
  hemiSky: new THREE.Color(), winColor: new THREE.Color(), sunDir: new THREE.Vector3(0, 1, 0),
};
let firstFrame = true;
let amb = null;

function applyAmbience(dt) {
  amb = computeAmbience(currentDate(), weather, room.lights);
  const k = firstFrame ? 1 : Math.min(1, dt * 2.2);
  const kl = firstFrame ? 1 : Math.min(1, dt * 6); // light switches: snappier
  const L = (key, v, kk = k) => (cur[key] += (v - cur[key]) * kk);
  L('sun', amb.sunIntensity);
  L('hemi', amb.hemiIntensity);
  L('env', amb.envIntensity);
  L('win', amb.windowLight);
  L('blind', amb.blind, Math.min(1, dt * 0.8) + (firstFrame ? 1 : 0));
  L('exposure', 1.0 + 0.3 * (1 - amb.daylight));
  cur.sunColor.lerp(amb.sunColor, k);
  cur.skyTop.lerp(amb.skyTop, k);
  cur.skyBottom.lerp(amb.skyBottom, k);
  cur.hemiSky.lerp(amb.hemiSky, k);
  cur.winColor.lerp(amb.windowColor, k);
  cur.sunDir.lerp(amb.sunDir, k).normalize();
  firstFrame = false;

  sun.intensity = cur.sun;
  sun.color.copy(cur.sunColor);
  sun.position.copy(sun.target.position).addScaledVector(cur.sunDir, 12);
  sun.castShadow = cur.sun > 0.01;
  hemi.intensity = cur.hemi;
  hemi.color.copy(cur.hemiSky);

  const t = performance.now() / 1000;
  let envBoost = 0;
  for (const l of lamps) {
    const { spec } = l;
    l.level += ((amb.lights[spec.id] ?? 0) - l.level) * kl;
    const flicker = spec.flicker ? 0.75 + 0.25 * Math.sin(t * 3.1) * Math.sin(t * 7.7 + 1) : 1;
    l.light.intensity = l.level * spec.intensity * flicker;
    l.light.castShadow = !!spec.castShadow && l.level > 0.02;
    for (const [mat, scale] of spec.emissive ?? []) mat.emissiveIntensity = l.level * scale * flicker;
    envBoost += l.level * (spec.envBoost ?? 0);
  }
  scene.environmentIntensity = cur.env + envBoost;

  for (const w of windows) {
    w.light.intensity = cur.win * (w.strength ?? 1);
    w.light.color.copy(cur.winColor);
    if (w.blind) {
      w.blind.scale.y = Math.max(0.001, cur.blind);
      w.blind.visible = cur.blind > 0.01;
    }
  }
  renderer.toneMappingExposure = cur.exposure;

  const rs = document.documentElement.style;
  rs.setProperty('--sky-top', `#${cur.skyTop.getHexString()}`);
  rs.setProperty('--sky-bottom', `#${cur.skyBottom.getHexString()}`);
  sky.set({ kind: amb.weatherKind, night: 1 - amb.daylight, overcast: amb.overcast });
}

// ---------- walls facing the camera fold down ----------
const camDir = new THREE.Vector2();
function updateCutaway(dt) {
  camDir.set(camera.position.x - controls.target.x, camera.position.z - controls.target.z).normalize();
  for (const s of Object.values(room.sides)) {
    s.target = s.normal.dot(camDir) > 0.2 ? 1 : 0;
    s.cut += (s.target - s.cut) * (firstFrame ? 1 : Math.min(1, dt * 7));
    s.walls.scale.y = 1 - s.cut * (1 - CUT);
    s.decor.visible = s.cut < 0.5;
  }
}

// ---------- UI ----------
const $ = (id) => document.getElementById(id);
document.documentElement.lang = CONFIG.lang;
document.title = CONFIG.title;
$('title').textContent = CONFIG.title;
$('wtext').textContent = STR.loadingWeather;
$('hint').textContent = STR.hint;
$('toolbar').setAttribute('aria-label', STR.controls);
$('scrub').setAttribute('aria-label', STR.timeOfDay);
for (const [id, ic, tip] of [
  ['rotL', 'rotL', STR.rotL], ['rotR', 'rotR', STR.rotR], ['zoomOut', 'minus', STR.zoomOut],
  ['zoomIn', 'plus', STR.zoomIn], ['home', 'home', STR.home], ['resetFurniture', 'sofa', STR.reset],
]) {
  $(id).innerHTML = icon(ic);
  $(id).title = tip;
}
if (!Object.keys(room.movables).length) $('resetFurniture').hidden = true;
$('live').title = STR.back;
$('rotL').onclick = () => tweenCamera({ dTheta: -Math.PI / 2 });
$('rotR').onclick = () => tweenCamera({ dTheta: Math.PI / 2 });
$('zoomIn').onclick = () => tweenCamera({ zoom: camera.zoom * 1.3 });
$('zoomOut').onclick = () => tweenCamera({ zoom: camera.zoom / 1.3 });
$('home').onclick = () => tweenCamera({ theta: HOME.theta, phi: HOME.phi, zoom: HOME.zoom });
addEventListener('keydown', (e) => {
  if (e.key === 'ArrowLeft' || e.key === 'q') $('rotL').click();
  if (e.key === 'ArrowRight' || e.key === 'e') $('rotR').click();
  if (e.key === '+' || e.key === '=') $('zoomIn').click();
  if (e.key === '-') $('zoomOut').click();
});

const scrub = $('scrub');
scrub.addEventListener('input', () => {
  previewMinutes = +scrub.value;
  syncLive();
});
$('live').onclick = () => {
  previewMinutes = null;
  syncLive();
};
function syncLive() {
  $('live').classList.toggle('on', previewMinutes === null);
  $('liveLabel').textContent = previewMinutes === null ? STR.live : STR.back;
}
syncLive();

const timeFmt = new Intl.DateTimeFormat(STR.locale, { hour: '2-digit', minute: '2-digit', timeZone: CONFIG.location.timeZone });
const dateFmt = new Intl.DateTimeFormat(STR.locale, { weekday: 'long', day: 'numeric', month: 'long', timeZone: CONFIG.location.timeZone });
let lastUi = '';
function updateUi() {
  const d = currentDate();
  const key = `${timeFmt.format(d)}|${amb?.status}|${weather?.code}|${amb?.night}`;
  if (previewMinutes === null && document.activeElement !== scrub) scrub.value = Math.floor(localHours(d) * 60);
  if (key === lastUi || !amb) return;
  lastUi = key;
  $('time').textContent = timeFmt.format(d);
  const dateText = dateFmt.format(d);
  $('date').textContent = dateText.charAt(0).toUpperCase() + dateText.slice(1);
  document.body.classList.toggle('night', amb.night);
  document.querySelector('meta[name=theme-color]').content = `#${cur.skyTop.getHexString()}`;
  if (weather) {
    const w = describeWeather(weather.code);
    let ic = w.kind;
    if (amb.night && (ic === 'clear' || ic === 'partly')) ic = 'moon';
    $('wicon').innerHTML = icon(ic, 18);
    $('wtext').textContent = `${Math.round(weather.temperature)}° · ${w.text} · ${CONFIG.location.name}${weather.offline ? ` (${STR.offline})` : ''}`;
  }
  $('stext').textContent = `${amb.phase} · ${amb.status}`;
  $('sdot').classList.toggle('on', amb.anyLight);
}

// ---------- movable furniture ----------
// Positions are stored in the room's local metres: { x, z, r } per movable.
const STORE = `${CONFIG.storageKey}.layout`;
const SPOTS_STORE = `${CONFIG.storageKey}.spots`;
const movables = room.movables;
const movableList = Object.values(movables);
const raycaster = new THREE.Raycaster();
const pointer = new THREE.Vector2();
const floorPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
const tmpBox = new THREE.Box3();
const toLocal = room.root.position.clone().negate();
const hint = $('hint');
let drag = null;
let selected = null;

const pose = (o) => ({ x: o.position.x, z: o.position.z, r: o.rotation.y });
const setPose = (o, p) => {
  o.position.x = p.x;
  o.position.z = p.z;
  o.rotation.y = p.r;
};
const homeLayout = Object.fromEntries(Object.entries(movables).map(([k, o]) => [k, pose(o)]));
const readStore = (key) => {
  try {
    return JSON.parse(localStorage.getItem(key) || '{}');
  } catch {
    return {};
  }
};
function applyLayout(layout) {
  for (const [k, v] of Object.entries(layout)) if (movables[k] && !schedules[k]) setPose(movables[k], v);
}

const localBox = (o, box = new THREE.Box3()) => {
  o.updateWorldMatrix(true, true); // include the room's own offset, even before the first render
  return box.setFromObject(o).translate(toLocal);
};
const staticBoxes = [...room.obstacles.map((o) => localBox(o)), ...room.fixedBoxes].map((b) => b.expandByScalar(-0.005));

// One box per visible mesh, so movables with an overhang (a TV screen above a small base, a footrest
// under it) can sit as close to each other as the real pieces do.
const partBoxes = (o) => {
  o.updateWorldMatrix(true, true);
  const out = [];
  o.traverse((m) => {
    if (m.isMesh && m.visible) out.push(new THREE.Box3().setFromObject(m).translate(toLocal).expandByScalar(-0.005));
  });
  return out;
};

function fits(obj) {
  const b = localBox(obj, tmpBox);
  const r = room.interior;
  if (b.min.x < r.min.x || b.max.x > r.max.x || b.min.z < r.min.z || b.max.z > r.max.z) return false;
  if (staticBoxes.some((s) => s.intersectsBox(b))) return false;
  const others = movableList.filter((o) => o !== obj && localBox(o).expandByScalar(-0.005).intersectsBox(b));
  if (!others.length) return true;
  const mine = partBoxes(obj);
  return others.every((o) => partBoxes(o).every((p) => !mine.some((q) => q.intersectsBox(p))));
}

// keeps the rotation and moves the piece to the nearest free spot
function nudgeToFit(obj, maxD = 0.6) {
  const p0 = obj.position.clone();
  for (let d = 0; d <= maxD; d += 0.05) {
    const steps = d === 0 ? 1 : 12;
    for (let i = 0; i < steps; i++) {
      const a = (i / steps) * Math.PI * 2;
      obj.position.set(p0.x + Math.cos(a) * d, p0.y, p0.z + Math.sin(a) * d);
      if (fits(obj)) return true;
    }
  }
  obj.position.copy(p0);
  return false;
}

// Scheduled movables (room.schedules) roll between named spots by time of day and remember
// one user-adjusted pose per spot. Everything else keeps a single saved pose.
const schedules = {};
function loadSchedules() {
  const saved = readStore(SPOTS_STORE);
  for (const [k, s] of Object.entries(room.schedules ?? {})) {
    const adjusted = { ...(saved[k] ?? {}) }; // only the spots the user has moved by hand
    schedules[k] = { ...s, spots: { ...structuredClone(s.spots), ...adjusted }, adjusted, now: null, goal: null };
  }
}
loadSchedules();
const spotFor = (s) => {
  const h = localHours(currentDate());
  return s.slots.find((slot) => inRange(h, slot.from, slot.to))?.spot ?? s.default;
};
function placeAt(obj, p) {
  setPose(obj, p);
  if (!fits(obj)) nudgeToFit(obj, 1);
}
function updateSchedules(dt) {
  for (const [k, s] of Object.entries(schedules)) {
    const obj = movables[k];
    const spot = spotFor(s);
    if (spot !== s.now) {
      const first = s.now === null;
      s.now = spot;
      s.goal = { ...s.spots[spot] };
      if (first) {
        placeAt(obj, s.goal);
        s.goal = null;
      }
    }
    if (!s.goal || drag?.obj === obj) continue;
    const kk = Math.min(1, dt * 2);
    const dr = ((((s.goal.r - obj.rotation.y + Math.PI) % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2)) - Math.PI;
    obj.position.x += (s.goal.x - obj.position.x) * kk;
    obj.position.z += (s.goal.z - obj.position.z) * kk;
    obj.rotation.y += dr * kk;
    if (Math.hypot(s.goal.x - obj.position.x, s.goal.z - obj.position.z) < 0.002 && Math.abs(dr) < 0.002) {
      placeAt(obj, s.goal);
      s.goal = null;
    }
  }
}

// Only poses the user actually moved are stored. Everything else keeps following the defaults in
// room.js, so improving a default position later reaches users who never touched that piece.
let savedLayout = readStore(STORE);
function saveLayout(moved) {
  const k = moved && keyOf(moved);
  if (!k) return;
  const s = schedules[k];
  if (!s) {
    savedLayout[k] = pose(moved);
    localStorage.setItem(STORE, JSON.stringify(savedLayout));
  } else if (s.now && !s.goal) {
    s.spots[s.now] = s.adjusted[s.now] = pose(moved);
    const spots = Object.fromEntries(Object.entries(schedules).map(([kk, ss]) => [kk, ss.adjusted]));
    localStorage.setItem(SPOTS_STORE, JSON.stringify(spots));
  }
}

applyLayout(savedLayout);
// a layout saved by an older version of the room may now overlap something: put it back home
for (const [k, o] of Object.entries(movables)) {
  if (schedules[k] || fits(o)) continue;
  setPose(o, homeLayout[k]);
  delete savedLayout[k];
}
updateSchedules(0);

function setPointer(e) {
  const r = renderer.domElement.getBoundingClientRect();
  pointer.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
  raycaster.setFromCamera(pointer, camera);
}
function pick(e) {
  setPointer(e);
  const hit = raycaster.intersectObjects(movableList, true)[0];
  let o = hit?.object;
  while (o && !movableList.includes(o)) o = o.parent;
  return o || null;
}
function floorPoint(e) {
  setPointer(e);
  const p = raycaster.ray.intersectPlane(floorPlane, new THREE.Vector3());
  return p && p.add(toLocal);
}
const keyOf = (obj) => Object.keys(movables).find((k) => movables[k] === obj);
const stopSchedule = (obj) => {
  const s = schedules[keyOf(obj)];
  if (s) s.goal = null;
};

const canvas = renderer.domElement;
canvas.addEventListener(
  'pointerdown',
  (e) => {
    const obj = pick(e);
    if (!obj) return;
    const p = floorPoint(e);
    if (!p) return;
    e.stopImmediatePropagation(); // don't let OrbitControls start a rotation
    controls.enabled = false;
    selected = obj;
    stopSchedule(obj);
    drag = { obj, id: e.pointerId, dx: obj.position.x - p.x, dz: obj.position.z - p.z };
    try {
      canvas.setPointerCapture(e.pointerId);
    } catch {}
    canvas.style.cursor = 'grabbing';
  },
  { capture: true },
);
canvas.addEventListener('pointermove', (e) => {
  if (drag && e.pointerId === drag.id) {
    const p = floorPoint(e);
    if (!p) return;
    const { obj } = drag;
    const prev = obj.position.clone();
    // try the full move, then each axis alone so it slides along walls
    for (const [x, z] of [[p.x + drag.dx, p.z + drag.dz], [p.x + drag.dx, prev.z], [prev.x, p.z + drag.dz]]) {
      obj.position.set(x, prev.y, z);
      if (fits(obj)) return;
    }
    obj.position.copy(prev);
    return;
  }
  if (e.pointerType === 'mouse') {
    const over = !!pick(e);
    canvas.style.cursor = over ? 'grab' : '';
    hint.classList.toggle('show', over);
  }
});
const endDrag = (e) => {
  if (!drag || e.pointerId !== drag.id) return;
  const moved = drag.obj;
  drag = null;
  controls.enabled = true;
  canvas.style.cursor = '';
  saveLayout(moved);
  hint.classList.add('show');
  clearTimeout(endDrag.t);
  endDrag.t = setTimeout(() => hint.classList.remove('show'), 2500);
};
canvas.addEventListener('pointerup', endDrag);
canvas.addEventListener('pointercancel', endDrag);

function rotateSelected(obj = selected) {
  if (!obj) return;
  stopSchedule(obj);
  const prevR = obj.rotation.y;
  const prevP = obj.position.clone();
  obj.rotation.y = prevR + Math.PI / 4;
  if (nudgeToFit(obj)) return saveLayout(obj);
  obj.rotation.y = prevR;
  obj.position.copy(prevP);
}
canvas.addEventListener('dblclick', (e) => {
  const obj = pick(e);
  if (obj) {
    selected = obj;
    rotateSelected(obj);
  }
});
addEventListener('keydown', (e) => {
  if (e.key === 'r' || e.key === 'R') rotateSelected();
});
$('resetFurniture').onclick = () => {
  localStorage.removeItem(STORE);
  localStorage.removeItem(SPOTS_STORE);
  savedLayout = {};
  applyLayout(homeLayout);
  loadSchedules();
  updateSchedules(0);
  hint.classList.remove('show');
};

// ---------- loop ----------
const timer = new THREE.Timer();
function tick(time) {
  timer.update(time);
  const dt = Math.min(timer.getDelta(), 0.1);
  stepCamera(dt);
  controls.update();
  updateCutaway(dt);
  applyAmbience(dt);
  updateSchedules(dt);
  updateUi();
  sky.draw(timer.getElapsed(), dt);
  renderer.render(scene, camera);
}
renderer.setAnimationLoop(tick);
requestAnimationFrame(() => renderer.domElement.classList.add('ready'));

// debugging / screenshot hook (see the skill's references/verification.md)
window.diorama = { scene, camera, controls, room, cur, lamps, schedules, get ambience() { return amb; }, setWeather: (w) => (weather = w) };
