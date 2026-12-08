// Build Your Own Universe: the universe, the camera, the menus and saving.
import * as THREE from "/create/vendor/three.module.js";
import { OrbitControls } from "/create/vendor/OrbitControls.js";
import { Planet, MATS, KINDS, rng, GAS, HUMAN_OK } from "./planet.js";
import { Civ, AGES, yearOf, fmtYear, fmtPop } from "./civ.js";

const $ = (id) => document.getElementById(id);
const SAVE = "gv_universe_v1", DEVKEY = "gv_universe_dev";
const params = new URLSearchParams(location.search);
const THUMB = params.has("thumb");

// ---------------- quality per device ----------------
const QUALITY = {
  phone: { dpr: Math.min(devicePixelRatio || 1, 1.25), aa: false, detail: 24, moonDetail: 14, stars: 1800, belt: 110, maxS: 110, lights: 2, neb: 6 },
  pc: { dpr: Math.min(devicePixelRatio || 1, 2), aa: true, detail: 44, moonDetail: 24, stars: 5000, belt: 320, maxS: 320, lights: 4, neb: 10 },
};
let dev = null, Q = null;
let renderer, scene, camera, controls, clock, ambient;
const raycaster = new THREE.Raycaster();
const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
const tmpV = new THREE.Vector3(), tmpV2 = new THREE.Vector3();

// ---------------- shared textures ----------------
function canvasTex(size, draw) { const c = document.createElement("canvas"); c.width = c.height = size; draw(c.getContext("2d"), size); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; }
const GLOW = canvasTex(128, (x, s) => { const g = x.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2); g.addColorStop(0, "rgba(255,255,255,1)"); g.addColorStop(0.25, "rgba(255,255,255,.55)"); g.addColorStop(1, "rgba(255,255,255,0)"); x.fillStyle = g; x.fillRect(0, 0, s, s); });
const RINGTEX = canvasTex(128, (x, s) => { x.strokeStyle = "rgba(255,255,255,.95)"; x.lineWidth = 6; x.beginPath(); x.arc(s / 2, s / 2, s / 2 - 6, 0, 7); x.stroke(); });
const CLOUD = canvasTex(256, (x, s) => { const r = rng(5); for (let i = 0; i < 26; i++) { const cx = s / 2 + (r() - 0.5) * s * 0.5, cy = s / 2 + (r() - 0.5) * s * 0.5, rr = s * (0.12 + r() * 0.25); const g = x.createRadialGradient(cx, cy, 0, cx, cy, rr); g.addColorStop(0, "rgba(255,255,255,.22)"); g.addColorStop(1, "rgba(255,255,255,0)"); x.fillStyle = g; x.fillRect(0, 0, s, s); } });
const DISK = canvasTex(256, (x, s) => { const g = x.createRadialGradient(s / 2, s / 2, s * 0.17, s / 2, s / 2, s / 2); g.addColorStop(0, "rgba(255,255,255,1)"); g.addColorStop(0.15, "rgba(255,200,120,1)"); g.addColorStop(0.45, "rgba(255,110,40,.75)"); g.addColorStop(1, "rgba(120,20,60,0)"); x.fillStyle = g; x.fillRect(0, 0, s, s); });
function bandTex(seed) { return canvasTex(256, (x, s) => { const r = rng(seed); for (let i = 0; i < s / 2; i += 2) { const a = r() < 0.15 ? 0 : 0.25 + r() * 0.7; x.strokeStyle = `rgba(255,255,255,${a})`; x.lineWidth = 2.2; x.beginPath(); x.arc(s / 2, s / 2, i, 0, 7); x.stroke(); } }); }
const sprite = (tex, color, size, op = 1, additive = true) => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, color, transparent: true, opacity: op, depthWrite: false, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending })); s.scale.setScalar(size); return s; };

// ---------------- the universe ----------------
let bodies = [], byId = new Map(), nextId = 1, sel = null, speed = 1, frameNo = 0, dirty = false;
const PROXY_GEO = new THREE.SphereGeometry(1, 10, 8);
const PROXY_MAT = new THREE.MeshBasicMaterial();
const SYL = ["ka", "ze", "lo", "ri", "va", "no", "tu", "mi", "xo", "ra", "en", "ul", "ta", "phi", "or", "sa", "qui", "dra", "bel", "ion", "ny", "ae", "gor", "lux"];
function newName(type) { const r = Math.random; let s = ""; for (let i = 0, n = 2 + (r() < 0.4); i < n; i++) s += SYL[Math.floor(r() * SYL.length)]; s = s[0].toUpperCase() + s.slice(1); if (type === "sun") s += r() < 0.5 ? " Prime" : ""; if (type === "comet") s = "Comet " + s; if (type === "blackhole") s = "The " + s + " Void"; if (type === "nebula") s = s + " Nebula"; if (type === "belt") s = s + " Belt"; if (type === "ufo") s = "Saucer " + s; if (type === "station") s = s + " Station"; return s; }

function wpos(b) {
  if (b._f === frameNo) return b._wp;
  b._f = frameNo; const out = b._wp || (b._wp = new THREE.Vector3());
  if (b.held) { out.copy(b.held); return out; }
  const p = b.parent != null ? byId.get(b.parent) : null;
  if (b.parent != null && !p) { b.parent = null; }
  if (!p) out.copy(b.pos);
  else {
    const pp = wpos(p);
    if (b.type === "belt") out.copy(pp);
    else if (b.type === "comet") { const r = b.a * (1 - b.e * b.e) / (1 + b.e * Math.cos(b.th)), A = b.th + b.w; out.set(pp.x + Math.cos(A) * r, pp.y + Math.sin(A) * r * b.inc, pp.z + Math.sin(A) * r); }
    else out.set(pp.x + Math.cos(b.ang) * b.r, pp.y + Math.sin(b.ang) * b.r * b.inc, pp.z + Math.sin(b.ang) * b.r);
  }
  return out;
}
const isStar = (b) => b.type === "sun" || b.type === "blackhole";
const kOf = (p) => (p.type === "planet" ? 7 * Math.sqrt(p.size / 2.5) : 26 * Math.sqrt(Math.max(0.5, p.size) / 6));
function nearestStar(pt, skip) {
  let best = null, bd = Infinity;
  for (const b of bodies) if (isStar(b) && b !== skip) { const d = wpos(b).distanceTo(pt); if (d < bd) { bd = d; best = b; } }
  return best;
}
function descendsFrom(b, anc) { let p = b; for (let i = 0; i < 20 && p; i++) { if (p.parent === anc.id) return true; p = byId.get(p.parent); } return false; }

function baseBody(type, o) {
  const b = {
    id: o.id ?? nextId++, type, name: o.name || newName(type), parent: o.parent ?? null, r: o.r ?? 0, ang: o.ang ?? Math.random() * 6.28,
    inc: o.inc ?? (Math.random() - 0.5) * 0.08, speedMul: o.speedMul ?? 1, pos: new THREE.Vector3().fromArray(o.pos || [0, 0, 0]),
    size: o.size ?? 1, color: o.color ?? 0xffffff, root: new THREE.Group(),
  };
  nextId = Math.max(nextId, b.id + 1);
  b.proxy = new THREE.Mesh(PROXY_GEO, PROXY_MAT); b.proxy.visible = false; b.proxy.userData.body = b;
  b.root.add(b.proxy);
  scene.add(b.root);
  bodies.push(b); byId.set(b.id, b);
  dirty = true;
  return b;
}

// ---- suns ----
const SUNS = [
  { id: "yellow", name: "Yellow Star", icon: "🌞", color: 0xffd36b, size: 6, note: "Like our Sun" },
  { id: "orange", name: "Orange Star", icon: "🟠", color: 0xffa040, size: 5, note: "Calm and warm" },
  { id: "red", name: "Red Dwarf", icon: "🔴", color: 0xff5a3a, size: 3.5, note: "Small and dim" },
  { id: "blue", name: "Blue Giant", icon: "🔵", color: 0x8ab8ff, size: 11, note: "Huge and super bright" },
  { id: "white", name: "White Dwarf", icon: "⚪", color: 0xf4f6ff, size: 2.2, note: "Tiny but hot" },
];
const SUN_COLORS = [0xffd36b, 0xffa040, 0xff5a3a, 0xf4f6ff, 0x8ab8ff, 0xff7ad9, 0x7dffb0];
function makeSun(o) {
  const b = baseBody("sun", o);
  b.bright = o.bright ?? 1;
  b.core = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 24), new THREE.MeshBasicMaterial({ color: 0xffffff }));
  b.g1 = sprite(GLOW, b.color, 1, 0.95); b.g2 = sprite(GLOW, b.color, 1, 0.35);
  b.root.add(b.core, b.g1, b.g2);
  styleSun(b); updateLights();
  return b;
}
function styleSun(b) {
  const c = new THREE.Color(b.color);
  b.core.material.color.copy(c).lerp(new THREE.Color(0xffffff), 0.45);
  b.core.scale.setScalar(b.size);
  b.g1.material.color.copy(c); b.g1.scale.setScalar(b.size * 4.2);
  b.g2.material.color.copy(c); b.g2.scale.setScalar(b.size * 11 * Math.min(1.6, b.bright));
  if (b.light) { b.light.color.copy(c).lerp(new THREE.Color(0xffffff), 0.35); b.light.intensity = 2.6 * b.bright; }
}
function updateLights() {
  const suns = bodies.filter((b) => b.type === "sun");
  suns.forEach((b, i) => {
    const want = i < Q.lights;
    if (want && !b.light) { b.light = new THREE.PointLight(0xffffff, 2.6, 0, 0); b.root.add(b.light); styleSun(b); }
    if (!want && b.light) { b.light.removeFromParent(); b.light.dispose(); b.light = null; }
  });
  ambient.intensity = suns.length ? 0.16 : 0.55;
}

// ---- black holes ----
function makeBlackHole(o) {
  const b = baseBody("blackhole", { size: 4, ...o });
  b.core = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 24), new THREE.MeshBasicMaterial({ color: 0x000000 }));
  b.disk = new THREE.Mesh(new THREE.RingGeometry(1.25, 4.2, 96, 1), new THREE.MeshBasicMaterial({ map: DISK, transparent: true, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending }));
  b.disk.rotation.x = -Math.PI / 2 + 0.35;
  b.halo = sprite(GLOW, 0xff8a40, 1, 0.3);
  b.ring = sprite(RINGTEX, 0xffd0a0, 1, 0.8);
  b.root.add(b.core, b.disk, b.halo, b.ring);
  styleHole(b);
  return b;
}
function styleHole(b) { b.core.scale.setScalar(b.size); b.disk.scale.setScalar(b.size); b.halo.scale.setScalar(b.size * 9); b.ring.scale.setScalar(b.size * 2.3); }

// ---- planets & moons ----
const WATER_COLORS = [0x2c7fd6, 0x1fb5a8, 0x3a9a4a, 0xff4fa3, 0x7a4fd8, 0xc0303a, 0xe0e8ff];
const ATMO_COLORS = [0x6fb7ff, 0xffa060, 0x7dffb0, 0xc08bff, 0xff7ad9, 0xffffff];
const RING_COLORS = [0xd8c09a, 0xbfe6ff, 0xc9a0ff, 0xff9a6a, 0x9a9a9a];
function makePlanet(o) {
  const b = baseBody("planet", { size: 2.5, ...o });
  b.isMoon = !!o.isMoon; b.kind = o.kind || "earth";
  const detail = o.planet?.detail ?? (b.isMoon ? Q.moonDetail : Q.detail);
  b.planet = o.planet ? Planet.from(o.planet) : new Planet({ detail, seed: (Math.random() * 1e6) | 0, kind: b.kind, waterColor: o.water ?? (b.kind === "alien" ? 0xff4fa3 : b.kind === "lava" ? 0xc0303a : 0x2c7fd6) });
  b.tilt = new THREE.Group(); b.tilt.rotation.z = o.tiltZ ?? (Math.random() - 0.5) * 0.7;
  b.spin = new THREE.Group();
  b.root.add(b.tilt); b.tilt.add(b.spin);
  b.spin.add(b.planet.mesh);
  if (b.kind !== "gas") b.spin.add(b.planet.water);
  b.spinSpeed = o.spinSpeed ?? 0.25;
  b.atmoColor = o.atmo !== undefined ? o.atmo : (b.kind === "barren" || b.isMoon ? null : b.kind === "gas" ? null : b.kind === "lava" ? 0xffa060 : b.kind === "alien" ? 0xc08bff : 0x6fb7ff);
  b.atmo = sprite(GLOW, 0xffffff, 1, 0.5); b.root.add(b.atmo);
  b.ringColor = o.ringColor ?? null; b.ringSeed = o.ringSeed ?? ((Math.random() * 1e6) | 0);
  stylePlanet(b);
  if (o.civ) b.civ = new Civ(b, o.civ.species, { ...o.civ, maxS: Q.maxS });
  return b;
}
function stylePlanet(b) {
  b.tilt.scale.setScalar(b.size);
  b.atmo.visible = b.atmoColor != null;
  if (b.atmoColor != null) { b.atmo.material.color.set(b.atmoColor); b.atmo.scale.setScalar(b.size * 2.9); }
  if (b.ringColor != null && !b.rings) {
    b.rings = new THREE.Mesh(new THREE.RingGeometry(1.35, 2.35, 96, 1), new THREE.MeshLambertMaterial({ map: bandTex(b.ringSeed), transparent: true, side: THREE.DoubleSide, depthWrite: false }));
    b.rings.rotation.x = -Math.PI / 2; b.tilt.add(b.rings);
  }
  if (b.rings) { b.rings.visible = b.ringColor != null; if (b.ringColor != null) b.rings.material.color.set(b.ringColor); }
}

// ---- comets ----
function makeComet(o) {
  const b = baseBody("comet", { size: 0.5, ...o });
  b.a = o.a ?? 40; b.e = o.e ?? 0.6; b.w = o.w ?? 0; b.th = o.th ?? Math.PI;
  b.nucleus = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 1), new THREE.MeshLambertMaterial({ color: 0xd8e8f0, emissive: 0x223040 }));
  b.coma = sprite(GLOW, 0xbfe8ff, 1, 0.8);
  b.root.add(b.nucleus, b.coma);
  const N = 46, geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(N * 3), 3));
  const col = new Float32Array(N * 3);
  for (let i = 0; i < N; i++) { const k = 1 - i / N; col[i * 3] = 0.6 * k; col[i * 3 + 1] = 0.85 * k; col[i * 3 + 2] = 1 * k; }
  geo.setAttribute("color", new THREE.BufferAttribute(col, 3));
  b.tail = new THREE.Points(geo, new THREE.PointsMaterial({ size: 1, map: GLOW, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  b.tail.frustumCulled = false; scene.add(b.tail);
  styleComet(b);
  return b;
}
function styleComet(b) { b.nucleus.scale.setScalar(b.size); b.coma.scale.setScalar(b.size * 6); b.tail.material.size = b.size * 3.2; }

// ---- asteroid belts ----
const BELT_COLORS = [0x8a7f72, 0xbfe6ff, 0xd9b04a, 0x8a4f3a];
function makeBelt(o) {
  const b = baseBody("belt", { size: 0.35, color: 0x8a7f72, ...o });
  b.proxy.geometry = new THREE.TorusGeometry(1, 0.06, 6, 48); b.proxy.rotation.x = Math.PI / 2;
  b.seed = o.seed ?? ((Math.random() * 1e6) | 0);
  buildBelt(b);
  return b;
}
function buildBelt(b) {
  if (b.inst) { b.inst.removeFromParent(); b.inst.dispose(); }
  const r = rng(b.seed), N = Q.belt;
  b.inst = new THREE.InstancedMesh(ROCK_GEO, new THREE.MeshLambertMaterial({ color: b.color }), N);
  const M = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), p = new THREE.Vector3(), s = new THREE.Vector3();
  for (let i = 0; i < N; i++) {
    const a = r() * 6.283, rad = b.r * (1 + (r() - 0.5) * 0.22);
    p.set(Math.cos(a) * rad, (r() - 0.5) * b.r * 0.03, Math.sin(a) * rad);
    e.set(r() * 6, r() * 6, r() * 6); q.setFromEuler(e);
    const k = b.size * (0.3 + r() * r() * 1.6); s.set(k, k * (0.6 + r() * 0.5), k);
    M.compose(p, q, s); b.inst.setMatrixAt(i, M);
  }
  b.inst.computeBoundingSphere();
  b.root.add(b.inst);
  b.proxy.scale.setScalar(b.r);
}
const ROCK_GEO = new THREE.IcosahedronGeometry(1, 0);

// ---- nebulas ----
const NEB_COLORS = [0xb36bff, 0xff6ad5, 0x5aa8ff, 0x5affb0, 0xffa04a, 0xff5a5a];
function makeNebula(o) {
  const b = baseBody("nebula", { size: 70, color: 0xb36bff, ...o });
  b.seed = o.seed ?? ((Math.random() * 1e6) | 0);
  b.clouds = new THREE.Group(); b.root.add(b.clouds);
  styleNebula(b);
  return b;
}
function styleNebula(b) {
  b.clouds.clear();
  const r = rng(b.seed), base = new THREE.Color(b.color);
  for (let i = 0; i < Q.neb; i++) {
    const c = base.clone().offsetHSL((r() - 0.5) * 0.12, 0, (r() - 0.5) * 0.15);
    const s = sprite(CLOUD, c, b.size * (0.5 + r() * 0.7), 0.4 + r() * 0.3);
    s.position.set((r() - 0.5) * b.size, (r() - 0.5) * b.size * 0.4, (r() - 0.5) * b.size);
    s.material.rotation = r() * 6;
    b.clouds.add(s);
  }
  const star = sprite(GLOW, 0xffffff, b.size * 0.15, 0.9); b.clouds.add(star);
}

// ---- UFOs ----
function makeUFO(o) {
  const b = baseBody("ufo", { size: 0.8, color: 0x7dff9a, ...o });
  const g = new THREE.Group();
  const hull = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 10), new THREE.MeshLambertMaterial({ color: 0xb8c0cc })); hull.scale.set(1, 0.25, 1);
  const dome = new THREE.Mesh(new THREE.SphereGeometry(0.45, 14, 8, 0, 6.3, 0, Math.PI / 2), new THREE.MeshBasicMaterial({ color: b.color, transparent: true, opacity: 0.8 })); dome.position.y = 0.15;
  const beam = sprite(GLOW, b.color, 1.8, 0.7); beam.position.y = -0.3;
  g.add(hull, dome, beam); b.root.add(g); b.ship = g; b.dome = dome; b.beam = beam;
  b.root.scale.setScalar(b.size);
  b.goal = null; b.wait = 0;
  return b;
}

// ---- space stations ----
function makeStation(o) {
  const b = baseBody("station", { size: 0.5, ...o });
  const g = new THREE.Group(), m = new THREE.MeshLambertMaterial({ color: 0xd6dde8 });
  const ring = new THREE.Mesh(new THREE.TorusGeometry(1, 0.16, 8, 28), m); ring.rotation.x = Math.PI / 2;
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 1.4, 10), m);
  const pan = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.03, 0.6), new THREE.MeshLambertMaterial({ color: 0x2a4f9a, emissive: 0x0a1430 })); pan.position.y = 0.75;
  const lamp = sprite(GLOW, 0xff4a4a, 0.6, 0.9); lamp.position.y = 0.8;
  g.add(ring, hub, pan, lamp); b.root.add(g); b.ship = g;
  b.root.scale.setScalar(b.size);
  return b;
}

const MAKERS = { sun: makeSun, blackhole: makeBlackHole, planet: makePlanet, comet: makeComet, belt: makeBelt, nebula: makeNebula, ufo: makeUFO, station: makeStation };

function removeBody(b, quiet) {
  for (const c of bodies.slice()) if (c.parent === b.id) {
    if (c.isMoon || c.type === "station" || c.type === "belt") removeBody(c, true);
    else { c.pos.copy(wpos(c)); c.parent = null; }
  }
  if (b.civ) { b.civ.dispose(); b.civ = null; }
  b.root.removeFromParent(); b.tail?.removeFromParent();
  bodies = bodies.filter((x) => x !== b); byId.delete(b.id);
  if (sel === b) select(null);
  if (b.type === "sun") updateLights();
  dirty = true;
  if (!quiet) toast("🗑️ Removed " + b.name);
}

// ---------------- effects: rockets, starships, meteors, flashes ----------------
const fx = [];
const ROCKET_GEO = new THREE.ConeGeometry(0.3, 1.2, 6); ROCKET_GEO.rotateX(Math.PI / 2);
const ROCKET_MAT = new THREE.MeshLambertMaterial({ color: 0xf0f0f0, emissive: 0x303030 });
function spawnRocket(civ, i) {
  const b = civ.body, d = b.planet.T.dirs;
  const local = new THREE.Vector3(d[i * 3], d[i * 3 + 1], d[i * 3 + 2]);
  const start = b.planet.mesh.localToWorld(local.clone().multiplyScalar(1.02));
  const dir = start.clone().sub(wpos(b)).normalize();
  const g = new THREE.Group();
  const m = new THREE.Mesh(ROCKET_GEO, ROCKET_MAT); const fl = sprite(GLOW, 0xffa040, 1.4, 0.9); fl.position.z = -0.9;
  g.add(m, fl); g.scale.setScalar(b.size * 0.03); g.position.copy(start); g.lookAt(start.clone().add(dir));
  scene.add(g);
  fx.push({ kind: "rocket", obj: g, dir, v: b.size * 0.05, life: 4, body: b });
}
function spawnStarship(civ) {
  const from = civ.body;
  const options = bodies.filter((p) => p.type === "planet" && p !== from && !p.civ && habitableCount(p, civ.species) > 8);
  if (!options.length) return;
  options.sort((a, c) => wpos(a).distanceTo(wpos(from)) - wpos(c).distanceTo(wpos(from)));
  const to = options[Math.floor(Math.random() * Math.min(3, options.length))];
  const g = new THREE.Group();
  const hull = new THREE.Mesh(ROCKET_GEO, new THREE.MeshLambertMaterial({ color: civ.alien ? 0x9affc0 : 0xcfe6ff, emissive: 0x203040 }));
  const tr = sprite(GLOW, civ.alien ? 0x7dff9a : 0x7cc4ff, 2.4, 0.9); tr.position.z = -1;
  g.add(hull, tr); g.scale.setScalar(Math.max(0.5, from.size * 0.15)); g.position.copy(wpos(from));
  scene.add(g);
  fx.push({ kind: "ship", obj: g, to, species: civ.species, from: from.name, t: 0, life: 40 });
  toast(`🚀 A starship leaves ${from.name}`, `It's flying to ${to.name} to start a new colony.`);
}
function habitableCount(p, species) {
  const P = p.planet; let c = 0;
  for (let i = 0; i < P.T.n; i += 3) { const m = P.m[i], h = P.h[i]; if (m === GAS) continue; if (species === "alien" ? h > 0 && m !== 10 : h >= 0 && HUMAN_OK.has(m)) c++; }
  return c;
}
function meteorStrike(b) {
  const dir = new THREE.Vector3(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).normalize();
  const g = new THREE.Group();
  const rock = new THREE.Mesh(ROCK_GEO, new THREE.MeshLambertMaterial({ color: 0x5a4a40, emissive: 0x402010 }));
  const fire = sprite(GLOW, 0xff7a30, 3, 1);
  g.add(rock, fire); g.scale.setScalar(b.size * 0.12); scene.add(g);
  fx.push({ kind: "meteor", obj: g, body: b, dir, t: 0 });
  toast("☄️ Incoming meteor!", "Heading for " + b.name);
}
function flash(pos, color, size, life = 1) { const s = sprite(GLOW, color, size, 1); s.position.copy(pos); scene.add(s); fx.push({ kind: "flash", obj: s, life, max: life, size }); }
function supernova(b) {
  toast("💥 SUPERNOVA!", `${b.name} exploded and collapsed into a black hole!`);
  flash(wpos(b).clone(), 0xffffff, b.size * 40, 2.5);
  for (const p of bodies) if (p.type === "planet" && (p.parent === b.id || descendsFrom(p, b))) {
    if (p.civ) { toast("💀 " + p.name, "Everyone there was wiped out by the blast."); p.civ.dispose(); p.civ = null; }
    const P = p.planet; for (let i = 0; i < P.T.n; i++) if (P.m[i] !== GAS && P.h[i] >= 0) P.m[i] = P.h[i] > 0.4 ? 11 : 5;
    P.refresh();
  }
  const o = { id: b.id, name: b.name.replace(/ Prime$/, "") + " Remnant", pos: wpos(b).toArray(), parent: b.parent, size: Math.max(2, b.size * 0.6) };
  const wasSel = sel === b;
  b.root.removeFromParent(); bodies = bodies.filter((x) => x !== b); byId.delete(b.id); updateLights();
  const h = makeBlackHole(o);
  if (wasSel) select(h);
}

function updateFx(rdt, sdt) {
  for (let i = fx.length - 1; i >= 0; i--) {
    const f = fx[i];
    if (f.kind === "rocket") { f.v += f.body.size * 0.25 * rdt; f.obj.position.addScaledVector(f.dir, f.v * rdt * 10); f.life -= rdt; }
    else if (f.kind === "ship") {
      if (!byId.has(f.to.id)) { f.life = 0; }
      else {
        const tgt = wpos(f.to), d = tgt.clone().sub(f.obj.position), L = d.length();
        const sp = Math.max(8, L * 0.6) * Math.max(1, speed * 0.25);
        if (L < f.to.size * 1.2) {
          f.life = 0;
          if (!f.to.civ && byId.has(f.to.id)) {
            const c = new Civ(f.to, f.species, { t: 8, pop: 5e4, maxS: Q.maxS });
            if (c.settle.length) { f.to.civ = c; toast(`🛬 Colony founded on ${f.to.name}!`, `${f.species === "alien" ? "Aliens" : "People"} from ${f.from} landed and started a new home.`); if (sel === f.to) showPanel(); }
            else c.dispose();
          }
        } else { f.obj.lookAt(tgt); f.obj.position.addScaledVector(d.normalize(), Math.min(L, sp * rdt)); f.life -= rdt; }
      }
    } else if (f.kind === "meteor") {
      if (!byId.has(f.body.id)) { f.life = 0; f.obj.removeFromParent(); fx.splice(i, 1); continue; }
      f.t += rdt / 1.6;
      const center = wpos(f.body), k = Math.min(1, f.t);
      const startDist = f.body.size * 9, endDist = f.body.size;
      const worldDir = f.dir.clone().applyQuaternion(f.body.planet.mesh.getWorldQuaternion(new THREE.Quaternion()));
      f.obj.position.copy(center).addScaledVector(worldDir, startDist + (endDist - startDist) * k * k);
      if (k >= 1) {
        f.life = 0;
        f.body.planet.crater(f.dir, 0.2, 10); f.body.planet.refresh();
        if (f.body.civ) f.body.civ.impact(f.dir, 0.2);
        flash(f.obj.position.clone(), 0xffb060, f.body.size * 3, 1.2);
        toast("💥 Impact on " + f.body.name, f.body.civ ? "Cities near the crater were destroyed." : "It left a giant lava crater.");
      } else f.life = 1;
    } else if (f.kind === "flash") { f.life -= rdt; const k = Math.max(0, f.life / f.max); f.obj.material.opacity = k; f.obj.scale.setScalar(f.size * (1.6 - k * 0.6)); }
    if (f.life <= 0) { f.obj.removeFromParent(); fx.splice(i, 1); }
  }
}

const civCtx = {
  newAge(c, a) {
    const A = AGES[a], who = c.alien ? "The aliens on " + c.body.name : c.body.name;
    toast(`${c.alien ? "👽" : A.icon} ${who}: ${A.name}!`, A.desc);
    if (sel === c.body) showPanel();
  },
  rocket: (c, i) => spawnRocket(c, i),
  starship: (c) => spawnStarship(c),
};

// ---------------- toasts & hints ----------------
function toast(title, text) {
  const box = $("toasts"); const t = document.createElement("div"); t.className = "toast";
  const b = document.createElement("b"); b.textContent = title; t.appendChild(b);
  if (text) { const s = document.createElement("span"); s.textContent = text; t.appendChild(s); }
  box.prepend(t);
  while (box.children.length > (dev === "phone" ? 2 : 4)) box.lastChild.remove();
  setTimeout(() => { t.classList.add("out"); setTimeout(() => t.remove(), 700); }, 5200);
}
function updateHint() {
  let h = "";
  const suns = bodies.some(isStar), planets = bodies.some((b) => b.type === "planet"), life = bodies.some((b) => b.civ);
  if (placing) h = "";
  else if (editing) h = dev === "phone" ? "Pick a material, then drag on the planet to paint it. Tap ✋ to look around." : "Pick a material, then drag on the planet to paint it. Right-drag to turn the planet.";
  else if (!bodies.length) h = "Your universe is empty! Tap ☀️ Sun below, then tap in space to put it there.";
  else if (!suns) h = "Add a ☀️ Sun so your planets have something to orbit.";
  else if (!planets) h = "Now add a 🪐 Planet. Put it near your sun and it will orbit around it!";
  else if (!life) h = "Tap a planet to pick it. Then 🖌️ paint its surface, or press 🧍 Add People!";
  document.body.classList.toggle("side", !!sel || !!editing);
  $("hint").textContent = h;
  $("hint").classList.toggle("hidden", !h || (dev === "phone" && (sel || editing)));
}

// ---------------- selecting ----------------
const selMark = sprite(RINGTEX, 0x7cc4ff, 1, 0.55, false);
selMark.visible = false;
let follow = null, followPrev = new THREE.Vector3(), fly = null;
function select(b, doFocus) {
  sel = b;
  selMark.visible = !!b && b.type !== "belt";
  if (!b) { follow = null; fly = null; $("panel").classList.add("hidden"); updateHint(); return; }
  if (doFocus) focus(b);
  showPanel(); updateHint();
}
function focus(b, dist) {
  follow = b;
  const d = dist ?? (b.type === "belt" ? b.r * 2.2 : b.type === "nebula" ? b.size * 2.2 : Math.max(b.size * (b.type === "sun" ? 5 : 5.5), 4));
  fly = { t: 0, fromT: controls.target.clone(), off: camera.position.clone().sub(controls.target), toDist: d };
}

// ---------------- panel ----------------
function el(tag, cls, text) { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
function btn(label, fn, cls) { const b = el("button", cls); b.innerHTML = label; b.addEventListener("click", fn); return b; }
function slider(label, min, max, step, get, set, fmt = (v) => v) {
  const w = el("div"); const lab = el("div", "lab"); const a = el("span", null, label), v = el("span", null, fmt(get()));
  lab.append(a, v); const r = el("input"); r.type = "range"; r.min = min; r.max = max; r.step = step; r.value = get();
  r.addEventListener("input", () => { set(+r.value); v.textContent = fmt(+r.value); dirty = true; });
  w.append(lab, r); return w;
}
function swatches(colors, get, set, allowNone) {
  const w = el("div", "sw");
  const draw = () => { w.innerHTML = ""; if (allowNone) { const n = btn("✕", () => { set(null); draw(); }); n.title = "None"; n.style.background = "#222"; if (get() == null) n.classList.add("on"); w.appendChild(n); }
    for (const c of colors) { const b = btn("", () => { set(c); draw(); dirty = true; }); b.style.background = "#" + c.toString(16).padStart(6, "0"); if (get() === c) b.classList.add("on"); w.appendChild(b); } };
  draw(); return w;
}
function sec(title, ...kids) { const s = el("div", "sec"); if (title) s.appendChild(el("h4", null, title)); s.append(...kids); return s; }
const ICON = { sun: "☀️", blackhole: "🕳️", planet: "🪐", comet: "☄️", belt: "🪨", nebula: "🌌", ufo: "🛸", station: "🛰️" };
const TYPE_NAME = { sun: "Star", blackhole: "Black Hole", planet: "Planet", comet: "Comet", belt: "Asteroid Belt", nebula: "Nebula", ufo: "UFO", station: "Space Station" };

function showPanel() {
  const b = sel; if (!b) return;
  const P = $("panel"), body = $("panelBody");
  P.classList.remove("hidden");
  body.innerHTML = "";
  const head = el("div", "ph");
  head.append(el("span", null, ICON[b.type]), el("b", null, b.name), btn("✕", () => select(null), "ib"));
  body.appendChild(head);
  const kind = b.type === "planet" ? (b.isMoon ? "Moon" : "Planet") + " · " + (KINDS.find((k) => k.id === b.kind)?.name || "") : TYPE_NAME[b.type];
  body.appendChild(el("div", "desc", kind));
  const name = el("input"); name.type = "text"; name.value = b.name; name.maxLength = 28;
  name.addEventListener("input", () => { b.name = name.value || "Unnamed"; head.querySelector("b").textContent = b.name; dirty = true; });
  body.appendChild(name);
  const acts = el("div", "row");
  acts.append(btn("🎯 Go to", () => focus(b)), btn("✋ Move", () => startMove(b)), btn("🗑️ Delete", () => removeBody(b), "danger"));
  body.appendChild(acts);

  if (b.type === "planet") {
    body.appendChild(sec("Surface",
      btn("🖌️ Edit Surface (paint &amp; sculpt)", () => enterEdit(b), "big on"),
      el("div", "desc", "Paint water, land, mountains, lava and more. Every material has real height.")));
    body.appendChild(sec("Life", civBox(b)));
    const moonRow = el("div", "row");
    if (!b.isMoon) moonRow.append(btn("🌙 Add Moon", () => addMoon(b)), btn("🛰️ Add Station", () => addStation(b)));
    moonRow.append(btn("☄️ Meteor Strike", () => meteorStrike(b)));
    body.appendChild(sec("Add stuff", moonRow));
    body.appendChild(sec("Look",
      slider("Size", 0.4, b.isMoon ? 3 : 9, 0.1, () => b.size, (v) => { b.size = v; stylePlanet(b); }),
      el("div", "lab", "Water color"), swatches(WATER_COLORS, () => b.planet.waterMat.color.getHex(), (c) => b.planet.waterMat.color.set(c)),
      el("div", "lab", "Air glow"), swatches(ATMO_COLORS, () => b.atmoColor, (c) => { b.atmoColor = c; stylePlanet(b); }, true),
      ...(b.isMoon ? [] : [el("div", "lab", "Rings"), swatches(RING_COLORS, () => b.ringColor, (c) => { b.ringColor = c; stylePlanet(b); }, true)])));
    body.appendChild(sec("Motion",
      slider("Orbit speed", 0, 4, 0.05, () => b.speedMul, (v) => (b.speedMul = v), (v) => (+v).toFixed(2) + "×"),
      slider("Spin speed", 0, 3, 0.05, () => b.spinSpeed, (v) => (b.spinSpeed = v), (v) => (+v).toFixed(2)),
      slider("Tilt", -1.2, 1.2, 0.02, () => b.tilt.rotation.z, (v) => (b.tilt.rotation.z = v), (v) => Math.round(v * 57.3) + "°")));
  } else if (b.type === "sun") {
    body.appendChild(sec("Look",
      slider("Size", 1, 25, 0.1, () => b.size, (v) => { b.size = v; styleSun(b); }),
      slider("Brightness", 0.2, 2.5, 0.05, () => b.bright, (v) => { b.bright = v; styleSun(b); }, (v) => (+v).toFixed(2) + "×"),
      el("div", "lab", "Color"), swatches(SUN_COLORS, () => b.color, (c) => { b.color = c; styleSun(b); })));
    body.appendChild(sec("Danger zone", btn("💥 Supernova!", () => supernova(b), "danger"), el("div", "desc", "Blows up the star. It turns into a black hole and scorches every world around it.")));
  } else if (b.type === "blackhole") {
    body.appendChild(sec("Look", slider("Size", 1, 20, 0.1, () => b.size, (v) => { b.size = v; styleHole(b); })));
    body.appendChild(el("div", "desc", "Planets and comets can orbit black holes too. Drop one near it!"));
  } else if (b.type === "comet") {
    body.appendChild(sec("Look", slider("Size", 0.2, 3, 0.05, () => b.size, (v) => { b.size = v; styleComet(b); })));
    body.appendChild(sec("Orbit",
      slider("Speed", 0, 4, 0.05, () => b.speedMul, (v) => (b.speedMul = v), (v) => (+v).toFixed(2) + "×"),
      slider("Stretch", 0, 0.92, 0.01, () => b.e, (v) => (b.e = v), (v) => Math.round(v * 100) + "%")));
  } else if (b.type === "belt") {
    body.appendChild(sec("Look",
      slider("Distance", 5, 400, 1, () => b.r, (v) => { b.r = v; buildBelt(b); }),
      slider("Rock size", 0.1, 3, 0.05, () => b.size, (v) => { b.size = v; buildBelt(b); }),
      el("div", "lab", "Color"), swatches(BELT_COLORS, () => b.color, (c) => { b.color = c; b.inst.material.color.set(c); })));
  } else if (b.type === "nebula") {
    body.appendChild(sec("Look",
      slider("Size", 10, 400, 1, () => b.size, (v) => { b.size = v; styleNebula(b); }),
      el("div", "lab", "Color"), swatches(NEB_COLORS, () => b.color, (c) => { b.color = c; styleNebula(b); }),
      btn("🔀 New shape", () => { b.seed = (Math.random() * 1e6) | 0; styleNebula(b); dirty = true; })));
  } else if (b.type === "ufo") {
    body.appendChild(sec("Look", slider("Size", 0.2, 6, 0.05, () => b.size, (v) => { b.size = v; b.root.scale.setScalar(v); }),
      el("div", "lab", "Glow"), swatches([0x7dff9a, 0xff5ad5, 0x5ac8ff, 0xffd35a], () => b.color, (c) => { b.color = c; b.dome.material.color.set(c); b.beam.material.color.set(c); })));
    body.appendChild(el("div", "desc", "UFOs zoom around visiting your planets on their own."));
  } else if (b.type === "station") {
    body.appendChild(sec("Look", slider("Size", 0.1, 3, 0.05, () => b.size, (v) => { b.size = v; b.root.scale.setScalar(v); })));
  }
}

function civBox(b) {
  const w = el("div"); w.id = "civBox";
  fillCiv(b, w);
  return w;
}
function fillCiv(b, w) {
  w.innerHTML = "";
  const c = b.civ;
  if (!c) {
    const r = el("div", "row");
    r.append(btn("🧍 Add People", () => addLife(b, "human")), btn("👽 Add Aliens", () => addLife(b, "alien")));
    w.append(r, el("div", "desc", "People need land with grass, forest, sand, desert or swamp. Aliens can live almost anywhere."));
    return;
  }
  const A = AGES[c.age];
  w.appendChild(el("div", "agebig", (c.alien ? "👽 " : A.icon + " ") + A.name));
  w.appendChild(el("div", "desc", A.desc));
  const st = el("div", "stat");
  st.append(el("i", null, "Who"), el("span", null, c.alien ? "Aliens" : "Humans"),
    el("i", null, "Year"), el("span", null, fmtYear(yearOf(c.t))),
    el("i", null, "Population"), el("span", null, fmtPop(c.pop)),
    el("i", null, "Towns"), el("span", null, String(c.settle.length)));
  w.appendChild(st);
  if (c.age < 9) {
    w.appendChild(el("div", "lab", "Next: " + AGES[c.age + 1].icon + " " + AGES[c.age + 1].name));
    const bar = el("div", "bar"), f = el("div"); f.style.width = Math.round((c.t - c.age) * 100) + "%"; bar.appendChild(f); w.appendChild(bar);
  }
  w.appendChild(btn("💀 Remove life", () => { c.dispose(); b.civ = null; toast("💀 Life on " + b.name + " is gone."); fillCiv(b, w); dirty = true; }, "danger"));
}

function addLife(b, species) {
  if (b.kind === "gas" && habitableCount(b, species) === 0) return toast("Nobody can live on a gas giant!", "Pick a rocky planet, or paint some land on this one first.");
  const c = new Civ(b, species, { maxS: Q.maxS });
  if (!c.settle.length) { c.dispose(); return toast(species === "alien" ? "No land for aliens!" : "No good land for people!", species === "alien" ? "Paint some land above the water first." : "Paint some grass, forest, sand, desert or swamp above the water first."); }
  b.civ = c; dirty = true;
  toast(species === "alien" ? "👽 Aliens appeared on " + b.name + "!" : "🧍 The first people appear on " + b.name + "!", "Speed up time (top right) to watch them grow through the ages.");
  showPanel(); updateHint();
}
function addMoon(p, kind, quiet) {
  const n = bodies.filter((x) => x.parent === p.id && x.isMoon).length;
  const m = makePlanet({ isMoon: true, kind: kind || (Math.random() < 0.7 ? "barren" : "ice"), parent: p.id, r: p.size * (2.4 + n * 1.3), size: Math.max(0.35, p.size * 0.27), inc: (Math.random() - 0.5) * 0.3 });
  if (!quiet) toast("🌙 New moon: " + m.name, "Tap it to paint it or put life on it.");
  return m;
}
function addStation(p) { const s = makeStation({ parent: p.id, r: p.size * 1.9, size: Math.max(0.2, p.size * 0.12), inc: (Math.random() - 0.5) * 0.5, speedMul: 2.5 }); toast("🛰️ " + s.name + " is now in orbit."); return s; }

// ---------------- adding things (tap in space) ----------------
let placing = null; // {type, opts, label}
const ADD = [
  { type: "sun", icon: "☀️", label: "Sun", pick: () => pickFrom("Pick a star", SUNS.map((s) => ({ icon: s.icon, name: s.name, note: s.note, go: () => startPlace("sun", { color: s.color, size: s.size }, "Tap in space to put your " + s.name) }))) },
  { type: "planet", icon: "🪐", label: "Planet", pick: () => pickFrom("Pick a planet type", KINDS.map((k) => ({ icon: k.icon, name: k.name, go: () => startPlace("planet", { kind: k.id, size: k.id === "gas" ? 5 : 2.5, ringColor: k.id === "gas" && Math.random() < 0.6 ? RING_COLORS[0] : null }, "Tap near a sun to put your planet in orbit") }))) },
  { type: "moon", icon: "🌙", label: "Moon", pick: () => pickFrom("Pick a moon type", KINDS.filter((k) => k.id !== "gas").map((k) => ({ icon: k.icon, name: k.name, go: () => startPlace("moon", { kind: k.id }, "Tap a planet to give it this moon") }))) },
  { type: "comet", icon: "☄️", label: "Comet", pick: () => startPlace("comet", {}, "Tap in space. The comet will swing around the nearest star") },
  { type: "belt", icon: "🪨", label: "Asteroids", pick: () => startPlace("belt", {}, "Tap in space around a star to make an asteroid belt") },
  { type: "blackhole", icon: "🕳️", label: "Black Hole", pick: () => startPlace("blackhole", {}, "Tap in space to put the black hole") },
  { type: "nebula", icon: "🌌", label: "Nebula", pick: () => pickFrom("Pick a nebula color", NEB_COLORS.map((c, i) => ({ icon: ["💜", "🩷", "💙", "💚", "🧡", "❤️"][i], name: ["Purple", "Pink", "Blue", "Green", "Orange", "Red"][i], go: () => startPlace("nebula", { color: c }, "Tap in space to put the nebula") }))) },
  { type: "ufo", icon: "🛸", label: "UFO", pick: () => startPlace("ufo", {}, "Tap in space to drop a UFO") },
  { type: "station", icon: "🛰️", label: "Station", pick: () => startPlace("station", {}, "Tap a planet to put a space station around it") },
];
function buildAddBar() {
  const bar = $("addBar"); bar.innerHTML = "";
  for (const a of ADD) { const b = btn(`<span>${a.icon}</span>${a.label}`, a.pick); bar.appendChild(b); }
}
function pickFrom(title, items) {
  $("pickTitle").textContent = title;
  const body = $("pickBody"); body.className = ""; body.innerHTML = "";
  for (const it of items) { const b = btn(`<span>${it.icon}</span><b>${it.name}</b>${it.note ? `<small>${it.note}</small>` : ""}`, () => { $("picker").classList.add("hidden"); it.go(); }); body.appendChild(b); }
  $("picker").classList.remove("hidden");
}
function startPlace(type, opts, label) {
  placing = { type, opts };
  $("placingText").textContent = label;
  $("placing").classList.remove("hidden"); $("addBar").classList.add("hidden");
  if (dev === "phone") select(null);
  updateHint();
}
function stopPlace() { placing = null; ghost.visible = false; orbitLine.visible = false; $("placing").classList.add("hidden"); if (!editing) $("addBar").classList.remove("hidden"); updateHint(); }
function placeAt(pt, hitBody) {
  const { type, opts } = placing;
  let made = null;
  if (type === "moon" || type === "station") {
    const p = hitBody && hitBody.type === "planet" && !hitBody.isMoon ? hitBody : null;
    if (!p) return toast("Tap a planet!", type === "moon" ? "Moons have to go around a planet." : "Stations have to go around a planet.");
    made = type === "moon" ? addMoon(p, opts.kind) : addStation(p);
  } else if (type === "planet" || type === "comet" || type === "belt") {
    const star = nearestStar(pt);
    if (type === "belt" && !star) return toast("Add a star first!", "Asteroid belts go around a sun or black hole.");
    if (star) {
      const sp = wpos(star), dx = pt.x - sp.x, dz = pt.z - sp.z;
      const dist = Math.max(star.size * 2.2 + 2, Math.hypot(dx, dz)), ang = Math.atan2(dz, dx);
      if (type === "planet") made = makePlanet({ ...opts, parent: star.id, r: dist, ang });
      else if (type === "belt") made = makeBelt({ parent: star.id, r: dist });
      else { const e = 0.6; made = makeComet({ parent: star.id, a: dist / (1 + e), e, w: ang - Math.PI, th: Math.PI }); }
    } else {
      if (type === "planet") made = makePlanet({ ...opts, pos: pt.toArray() });
      else made = makeComet({ pos: pt.toArray() });
    }
  } else made = MAKERS[type]({ ...opts, pos: pt.toArray() });
  if (made) {
    flash(wpos(made).clone(), 0xbfe0ff, Math.max(made.size || 1, 1) * 4, 0.6);
    if (type === "sun" || type === "planet") toast(ICON[made.type] + " " + made.name + " was born!", made.parent != null ? "It's orbiting " + byId.get(made.parent).name + "." : "");
    stopPlace();
    select(made);
  }
}

// ---------------- moving things ----------------
let moving = null;
function startMove(b) { moving = b; $("moving").classList.remove("hidden"); $("addBar").classList.add("hidden"); if (dev === "phone") $("panel").classList.add("mini"); follow = null; fly = null; toast("✋ Move mode", dev === "phone" ? "Drag with one finger to move it. Tap ✓ Done when finished." : "Drag it with the mouse. Click ✓ Done when finished."); }
function stopMove() { if (moving && moving.held) dropHeld(moving); moving = null; $("moving").classList.add("hidden"); $("addBar").classList.remove("hidden"); $("panel").classList.remove("mini"); controls.enabled = true; }
function dropHeld(b) {
  const pt = b.held.clone(); b.held = null;
  if (b.type === "planet" && b.isMoon || b.type === "station") {
    const p = byId.get(b.parent); if (p) { const pp = wpos(p); b.r = Math.max(p.size * 1.6, Math.hypot(pt.x - pp.x, pt.z - pp.z)); b.ang = Math.atan2(pt.z - pp.z, pt.x - pp.x); }
  } else if (b.type === "planet" || b.type === "comet" || b.type === "belt") {
    const star = nearestStar(pt, b);
    if (star && !descendsFrom(star, b)) {
      const sp = wpos(star), dist = Math.max(star.size * 2.2 + 2, Math.hypot(pt.x - sp.x, pt.z - sp.z)), ang = Math.atan2(pt.z - sp.z, pt.x - sp.x);
      b.parent = star.id;
      if (b.type === "comet") { b.a = dist / (1 + b.e); b.w = ang - Math.PI; b.th = Math.PI; }
      else if (b.type === "belt") { b.r = dist; buildBelt(b); }
      else { b.r = dist; b.ang = ang; }
    } else if (b.type !== "belt") { b.parent = null; b.pos.copy(pt); }
  } else { b.parent = null; b.pos.copy(pt); }
  dirty = true;
}

// ---------------- painting planets ----------------
let editing = null, brush = { tool: "paint", mat: 3, size: 0.16, strength: 0.6 }, paintOn = true, painting = false, paintPtr = null;
const brushMark = sprite(RINGTEX, 0xffffff, 1, 0.9, false);
brushMark.material.depthTest = false; brushMark.visible = false;
const TOOLS = [["paint", "🖌️", "Paint"], ["color", "🎨", "Color only"], ["raise", "⬆️", "Raise"], ["lower", "⬇️", "Lower"], ["smooth", "〰️", "Smooth"]];
function enterEdit(b) {
  editing = b; select(b);
  $("panel").classList.add("hidden"); $("addBar").classList.add("hidden");
  focus(b, b.size * (dev === "phone" ? 3.6 : 3.0));
  buildEditBar(); $("editBar").classList.remove("hidden");
  paintOn = true; applyControlsMode();
  if (dev === "phone") $("paintToggle").classList.remove("hidden");
  updateHint();
}
function exitEdit() {
  editing = null; painting = false; brushMark.visible = false;
  $("editBar").classList.add("hidden"); $("paintToggle").classList.add("hidden"); $("addBar").classList.remove("hidden");
  applyControlsMode();
  if (sel) showPanel();
  updateHint(); dirty = true;
}
function applyControlsMode() {
  const paint = editing && paintOn;
  controls.mouseButtons = { LEFT: editing ? -1 : THREE.MOUSE.ROTATE, MIDDLE: THREE.MOUSE.DOLLY, RIGHT: editing ? THREE.MOUSE.ROTATE : THREE.MOUSE.PAN };
  controls.touches = { ONE: paint ? -1 : THREE.TOUCH.ROTATE, TWO: THREE.TOUCH.DOLLY_PAN };
  $("paintToggle").textContent = paintOn ? "🖌️ Painting" : "✋ Looking";
  $("paintToggle").classList.toggle("on", paintOn);
}
function buildEditBar() {
  const w = $("editBar"); w.innerHTML = "";
  const b = editing;
  const head = el("div", "ph"); head.append(el("span", null, "🖌️"), el("b", null, b.name), btn("✓ Done", exitEdit, "on"));
  w.appendChild(head);
  const tools = el("div", "tools");
  for (const [id, ic, nm] of TOOLS) { const t = btn(`<span>${ic}</span>${nm}`, () => { brush.tool = id; buildEditBar(); }); if (brush.tool === id) t.classList.add("on"); tools.appendChild(t); }
  w.appendChild(sec("Tool", tools));
  const mats = el("div", "mats");
  MATS.forEach((m, i) => { const t = btn(`<span>${m.icon}</span>${m.name}`, () => { brush.mat = i; if (brush.tool !== "paint" && brush.tool !== "color") brush.tool = "paint"; buildEditBar(); }); t.style.setProperty("--c", "#" + m.color.toString(16).padStart(6, "0")); if (brush.mat === i) t.classList.add("on"); mats.appendChild(t); });
  w.appendChild(sec("Materials", mats, el("div", "desc", "Water sinks low, mountains and snow stand tall. Paint keeps the height, Color only just changes the look.")));
  w.appendChild(sec("Brush",
    slider("Brush size", 0.03, 0.7, 0.01, () => brush.size, (v) => (brush.size = v), (v) => Math.round(v * 100)),
    slider("Strength", 0.1, 1.5, 0.05, () => brush.strength, (v) => (brush.strength = v), (v) => Math.round(v * 100) + "%")));
  const re = el("div", "row");
  for (const k of KINDS) re.appendChild(btn(k.icon, () => { if (!confirm("Start this planet over as " + k.name + "? Your painting will be replaced.")) return; b.kind = k.id; b.planet.kind = k.id; b.planet.seed = (Math.random() * 1e6) | 0; b.planet.generate(k.id); if (k.id === "gas") b.planet.makeGasColors(); b.planet.refresh(); if (k.id !== "gas" && !b.planet.water.parent) b.spin.add(b.planet.water); if (k.id === "gas") b.planet.water.removeFromParent(); dirty = true; toast("✨ " + b.name + " is now " + k.name); }));
  w.appendChild(sec("Start over as…", re));
}
function paintStep(rdt) {
  if (!editing || !painting || !paintPtr) { brushMark.visible = false; return; }
  setRay(paintPtr.x, paintPtr.y);
  const hit = raycaster.intersectObject(editing.planet.mesh, false)[0];
  if (!hit) { brushMark.visible = false; return; }
  brushMark.visible = true; brushMark.position.copy(hit.point);
  brushMark.scale.setScalar(editing.size * brush.size * 2.1);
  const local = editing.planet.mesh.worldToLocal(hit.point.clone()).normalize();
  if (editing.planet.brush(local, brush.size, brush.tool, brush.mat, brush.strength, Math.min(rdt, 0.05))) { editing.planet.refresh(); dirty = true; }
}

// ---------------- pointer input ----------------
const ptrs = new Map();
let down = null;
function setRay(x, y) { const r = renderer.domElement.getBoundingClientRect(); raycaster.setFromCamera(new THREE.Vector2(((x - r.left) / r.width) * 2 - 1, -((y - r.top) / r.height) * 2 + 1), camera); }
function pickBody(x, y) {
  setRay(x, y);
  const hits = raycaster.intersectObjects(bodies.map((b) => b.proxy), false);
  return hits.length ? hits[0].object.userData.body : null;
}
function planePoint(x, y) { setRay(x, y); const p = new THREE.Vector3(); return raycaster.ray.intersectPlane(plane, p) ? p : controls.target.clone().setY(0); }
function onDown(e) {
  ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (ptrs.size > 1) { painting = false; if (moving?.held) { dropHeld(moving); controls.enabled = true; } return; }
  down = { x: e.clientX, y: e.clientY, t: performance.now(), id: e.pointerId, button: e.button };
  if (editing && paintOn && e.button === 0) {
    setRay(e.clientX, e.clientY);
    if (raycaster.intersectObject(editing.planet.mesh, false).length) { painting = true; paintPtr = { x: e.clientX, y: e.clientY }; }
  }
  if (moving && e.button === 0) { controls.enabled = false; moving.held = planePoint(e.clientX, e.clientY); }
}
function onMove(e) {
  if (ptrs.has(e.pointerId)) ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (painting) paintPtr = { x: e.clientX, y: e.clientY };
  if (moving && moving.held && ptrs.size === 1) moving.held = planePoint(e.clientX, e.clientY);
  if (placing) {
    const pt = planePoint(e.clientX, e.clientY);
    ghost.visible = placing.type !== "moon" && placing.type !== "station"; ghost.position.copy(pt);
    const star = (placing.type === "planet" || placing.type === "comet" || placing.type === "belt") ? nearestStar(pt) : null;
    orbitLine.visible = !!star;
    if (star) { const sp = wpos(star); orbitLine.position.copy(sp); orbitLine.scale.setScalar(Math.hypot(pt.x - sp.x, pt.z - sp.z)); }
  }
  if (editing && !painting && e.pointerType === "mouse") { // show where the brush would land
    setRay(e.clientX, e.clientY);
    const hit = raycaster.intersectObject(editing.planet.mesh, false)[0];
    brushMark.visible = !!hit; if (hit) { brushMark.position.copy(hit.point); brushMark.scale.setScalar(editing.size * brush.size * 2.1); }
  }
}
function onUp(e) {
  ptrs.delete(e.pointerId);
  if (painting && ptrs.size === 0) { painting = false; paintPtr = null; }
  if (moving && moving.held && ptrs.size === 0) { dropHeld(moving); controls.enabled = true; }
  if (!down || down.id !== e.pointerId) return;
  const tap = Math.hypot(e.clientX - down.x, e.clientY - down.y) < 9 && performance.now() - down.t < 450 && down.button === 0;
  down = null;
  if (!tap || moving) return;
  if (placing) { placeAt(planePoint(e.clientX, e.clientY), pickBody(e.clientX, e.clientY)); return; }
  if (editing) return;
  const b = pickBody(e.clientX, e.clientY);
  if (b) select(b, sel === b); // tap again to fly to it
  else if (sel) select(null);
}

// ---------------- scene setup ----------------
let ghost, orbitLine;
function initRenderer() {
  renderer = new THREE.WebGLRenderer({ canvas: $("c"), antialias: Q.aa, powerPreference: "high-performance" });
  renderer.setPixelRatio(Q.dpr); renderer.setSize(innerWidth, innerHeight);
  scene = new THREE.Scene(); scene.background = new THREE.Color(0x020309);
  camera = new THREE.PerspectiveCamera(55, innerWidth / innerHeight, 0.05, 12000);
  camera.position.set(0, 90, 150);
  controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true; controls.dampingFactor = 0.09; controls.screenSpacePanning = true;
  controls.maxDistance = 4000; controls.minDistance = 0.3; controls.zoomSpeed = 1.2; controls.rotateSpeed = dev === "phone" ? 0.7 : 0.9;
  ambient = new THREE.AmbientLight(0x8aa0d0, 0.2); scene.add(ambient);
  // stars
  const N = Q.stars, sp = new Float32Array(N * 3), sc = new Float32Array(N * 3), r = rng(42);
  for (let i = 0; i < N; i++) {
    const u = r() * 2 - 1, a = r() * 6.283, s = Math.sqrt(1 - u * u), d = 5000 + r() * 3000;
    // more stars near a band, like the Milky Way
    const band = r() < 0.45 ? 0.18 : 1, y = u * band;
    sp[i * 3] = Math.cos(a) * s * d; sp[i * 3 + 1] = y * d; sp[i * 3 + 2] = Math.sin(a) * s * d;
    const c = new THREE.Color().setHSL(0.55 + r() * 0.2 - (r() < 0.2 ? 0.45 : 0), 0.5, 0.55 + r() * 0.4);
    sc[i * 3] = c.r; sc[i * 3 + 1] = c.g; sc[i * 3 + 2] = c.b;
  }
  const sg = new THREE.BufferGeometry(); sg.setAttribute("position", new THREE.BufferAttribute(sp, 3)); sg.setAttribute("color", new THREE.BufferAttribute(sc, 3));
  const stars = new THREE.Points(sg, new THREE.PointsMaterial({ size: dev === "phone" ? 1.6 : 1.4, sizeAttenuation: false, vertexColors: true, depthWrite: false }));
  stars.frustumCulled = false; scene.add(stars);
  const far = [[0x5a3aa8, -3000, 800, -4200, 2600], [0x2a5aa8, 3800, -600, 1200, 2200], [0xa83a6a, -1600, -900, 4200, 1800]];
  for (const [c, x, y, z, s] of far) { const f = sprite(CLOUD, c, s, 0.35); f.position.set(x, y, z); scene.add(f); }
  // helpers
  ghost = new THREE.Mesh(new THREE.SphereGeometry(1.5, 16, 12), new THREE.MeshBasicMaterial({ color: 0x7cc4ff, wireframe: true, transparent: true, opacity: 0.6 }));
  ghost.visible = false; scene.add(ghost);
  const circ = []; for (let i = 0; i <= 128; i++) { const a = (i / 128) * 6.283; circ.push(new THREE.Vector3(Math.cos(a), 0, Math.sin(a))); }
  orbitLine = new THREE.Line(new THREE.BufferGeometry().setFromPoints(circ), new THREE.LineBasicMaterial({ color: 0x7cc4ff, transparent: true, opacity: 0.5 }));
  orbitLine.visible = false; scene.add(orbitLine);
  scene.add(selMark, brushMark);
  clock = new THREE.Clock();
  const cv = renderer.domElement;
  cv.addEventListener("pointerdown", onDown); addEventListener("pointermove", onMove); addEventListener("pointerup", onUp); addEventListener("pointercancel", onUp);
  cv.addEventListener("contextmenu", (e) => e.preventDefault());
  addEventListener("resize", () => { renderer.setSize(innerWidth, innerHeight); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); });
  addEventListener("keydown", onKey);
  renderer.setAnimationLoop(loop);
}

// ---------------- the loop ----------------
const orbitLines = new THREE.Group();
let civTimer = 0, saveTimer = 0, viewOff = 0;
function loop() {
  const rdt = Math.min(0.1, clock.getDelta()), sdt = rdt * speed;
  frameNo++;
  for (const b of bodies) {
    if (b.parent != null && !b.held) {
      const p = byId.get(b.parent);
      if (p) {
        if (b.type === "comet") { const den = Math.pow(b.a, 1.5) * Math.pow(1 - b.e * b.e, 1.5); b.th += sdt * b.speedMul * kOf(p) * Math.pow(1 + b.e * Math.cos(b.th), 2) / Math.max(0.01, den); }
        else if (b.type === "belt") b.root.rotation.y -= sdt * kOf(p) / Math.pow(b.r, 1.5);
        else b.ang += sdt * b.speedMul * kOf(p) / Math.pow(Math.max(1, b.r), 1.5);
      }
    }
  }
  const camPos = camera.position;
  for (const b of bodies) {
    const p = wpos(b); b.root.position.copy(p);
    const d = camPos.distanceTo(p);
    if (b.type !== "belt") b.proxy.scale.setScalar(Math.max((b.type === "nebula" ? b.size * 0.4 : b.size * 1.15) / (b.type === "ufo" || b.type === "station" ? b.size : 1), d * 0.025 / (b.type === "ufo" || b.type === "station" ? b.size : 1)));
    if (b.type === "planet") {
      if (b !== editing) b.spin.rotation.y += sdt * b.spinSpeed;
      if (b.civ) {
        const u = b.civ.lightMat.uniforms, star = b.parent != null ? findLitStar(b) : null;
        u.uCenter.value.copy(p); u.uHasSun.value = star ? 1 : 0; if (star) u.uSun.value.copy(wpos(star));
        u.uScale.value = renderer.domElement.height / (2 * Math.tan((camera.fov * Math.PI) / 360));
        if (b.civ.inst) b.civ.inst.visible = d < b.size * 14;
      }
    } else if (b.type === "sun") { const k = 1 + Math.sin(performance.now() * 0.002 + b.id) * 0.03; b.g1.scale.setScalar(b.size * 4.2 * k); }
    else if (b.type === "blackhole") b.disk.rotation.z += rdt * 0.8;
    else if (b.type === "comet") updateTail(b, p);
    else if (b.type === "ufo") updateUFO(b, rdt, sdt);
    else if (b.type === "station") b.ship.rotation.y += rdt * 0.6;
  }
  // life
  civTimer += rdt;
  for (const b of bodies) if (b.civ) {
    let r = null;
    for (let rem = sdt; rem > 1e-6 && !r && b.civ; rem -= 0.25) r = b.civ.update(Math.min(rem, 0.25), civCtx); // small steps so fast-forward stays stable
    if (r === "dead") { toast("💀 Life on " + b.name + " has died out.", "There was nowhere left to live."); b.civ.dispose(); b.civ = null; if (sel === b) showPanel(); }
  }
  if (civTimer > 0.5) { civTimer = 0; if (sel && sel.type === "planet" && !editing) { const w = $("civBox"); if (w && sel.civ) fillCiv(sel, w); } }
  updateFx(rdt, sdt);
  paintStep(rdt);
  // camera follow
  if (fly && follow && byId.has(follow.id)) {
    fly.t = Math.min(1, fly.t + rdt / 0.9);
    const k = 1 - Math.pow(1 - fly.t, 3), p = wpos(follow);
    controls.target.lerpVectors(fly.fromT, p, k);
    const d0 = fly.off.length(), dist = d0 + (fly.toDist - d0) * k;
    camera.position.copy(controls.target).addScaledVector(tmpV.copy(fly.off).normalize(), dist);
    if (fly.t >= 1) { fly = null; followPrev.copy(p); }
  } else if (follow && byId.has(follow.id) && !(moving === follow)) {
    const p = wpos(follow); tmpV.copy(p).sub(followPrev);
    camera.position.add(tmpV); controls.target.add(tmpV); followPrev.copy(p);
  }
  controls.minDistance = follow ? Math.max(0.3, (follow.size || 1) * (follow.type === "planet" ? 1.12 : 1.2)) : 0.3;
  // phone: when a sheet covers the bottom half, slide the picture up so the planet stays in view
  const wantOff = dev === "phone" && (editing || !$("panel").classList.contains("hidden") && !$("panel").classList.contains("mini")) ? innerHeight * 0.22 : 0;
  viewOff += (wantOff - viewOff) * Math.min(1, rdt * 8);
  if (Math.abs(viewOff) > 0.5) camera.setViewOffset(innerWidth, innerHeight, 0, viewOff, innerWidth, innerHeight); else if (camera.view && camera.view.enabled) camera.clearViewOffset();
  controls.update();
  if (sel && sel.type !== "belt") { const p = wpos(sel); selMark.position.copy(p); const d = camPos.distanceTo(p), r = sel.type === "nebula" ? sel.size * 1.2 : (sel.size || 1) * 3; selMark.scale.setScalar(Math.max(r, d * 0.05)); selMark.visible = !editing && d > r * 2.2; }
  renderer.render(scene, camera);
  saveTimer += rdt; if (saveTimer > 8) { saveTimer = 0; if (dirty) save(); }
}
function findLitStar(b) { let p = b; for (let i = 0; i < 8 && p; i++) { if (isStar(p)) return p.type === "sun" ? p : null; p = byId.get(p.parent); } return null; }
function updateTail(b, p) {
  const star = byId.get(b.parent);
  const arr = b.tail.geometry.attributes.position.array, N = arr.length / 3;
  let dir = tmpV2.set(1, 0, 0), len = b.size * 4;
  if (star) { const sp = wpos(star); dir = tmpV2.copy(p).sub(sp); const r = dir.length(); dir.normalize(); len = b.size * Math.min(60, 1400 / Math.max(10, r)); }
  for (let i = 0; i < N; i++) { const k = i / N; arr[i * 3] = p.x + dir.x * len * k + Math.sin(i * 7.1) * k * b.size * 0.6; arr[i * 3 + 1] = p.y + dir.y * len * k + Math.cos(i * 5.3) * k * b.size * 0.6; arr[i * 3 + 2] = p.z + dir.z * len * k + Math.sin(i * 3.7) * k * b.size * 0.6; }
  b.tail.geometry.attributes.position.needsUpdate = true;
  b.nucleus.rotation.y += 0.01;
}
function updateUFO(b, rdt, sdt) {
  b.ship.rotation.y += rdt * 3;
  b.ship.position.y = Math.sin(performance.now() * 0.003 + b.id) * 0.3;
  const others = bodies.filter((x) => x.type === "planet" || x.type === "sun");
  if (!b.goal || !byId.has(b.goal.id)) { b.goal = others.length ? others[Math.floor(Math.random() * others.length)] : null; b.wait = 0; }
  if (!b.goal) return;
  const tgt = wpos(b.goal).clone().add(tmpV.set(0, b.goal.size * 1.6 + 1, 0));
  const d = tgt.sub(b.pos), L = d.length();
  if (L < 1) { b.wait += rdt; b.pos.add(d); if (b.wait > 4) b.goal = null; }
  else b.pos.addScaledVector(d.normalize(), Math.min(L, Math.max(10, L * 0.5) * rdt * Math.max(1, speed * 0.2)));
  b.parent = null;
}

// ---------------- saving ----------------
function serialize() {
  return {
    v: 1, nextId, cam: [...camera.position.toArray(), ...controls.target.toArray()],
    bodies: bodies.map((b) => {
      const o = { id: b.id, type: b.type, name: b.name, parent: b.parent, r: b.r, ang: b.ang, inc: b.inc, speedMul: b.speedMul, pos: b.pos.toArray().map((v) => Math.round(v * 100) / 100), size: b.size, color: b.color };
      if (b.type === "planet") Object.assign(o, { planet: b.planet.serialize(), kind: b.kind, isMoon: b.isMoon, atmo: b.atmoColor, ringColor: b.ringColor, ringSeed: b.ringSeed, spinSpeed: b.spinSpeed, tiltZ: b.tilt.rotation.z, civ: b.civ ? b.civ.serialize() : null });
      if (b.type === "sun") o.bright = b.bright;
      if (b.type === "comet") Object.assign(o, { a: b.a, e: b.e, w: b.w, th: b.th });
      if (b.type === "belt" || b.type === "nebula") o.seed = b.seed;
      return o;
    }),
  };
}
function save() {
  if (THUMB) return;
  try { localStorage.setItem(SAVE, JSON.stringify(serialize())); dirty = false; }
  catch (e) { toast("⚠️ Couldn't save", "Your universe is too big for this browser's storage. Try removing some planets."); dirty = false; }
}
function clearUniverse() {
  for (const b of bodies.slice()) { if (b.civ) b.civ.dispose(); b.root.removeFromParent(); b.tail?.removeFromParent(); }
  for (const f of fx) f.obj.removeFromParent(); fx.length = 0;
  bodies = []; byId.clear(); nextId = 1; select(null); if (ambient) updateLights();
}
function load(data) {
  clearUniverse();
  const list = data.bodies || [];
  list.sort((a, b) => (a.type === "sun" || a.type === "blackhole" ? -1 : 0) - (b.type === "sun" || b.type === "blackhole" ? -1 : 0));
  for (const o of list) { try { MAKERS[o.type]?.(o); } catch (e) { console.warn("skipped", o.type, e); } }
  nextId = Math.max(nextId, data.nextId || 1);
  if (data.cam) { camera.position.fromArray(data.cam, 0); controls.target.fromArray(data.cam, 3); }
  updateLights(); dirty = false; updateHint();
}
function starter() {
  clearUniverse();
  const sun = makeSun({ name: "Sol Prime", color: 0xffd36b, size: 6 });
  makePlanet({ name: "Ember", kind: "lava", parent: sun.id, r: 16, size: 1.3, ang: 2.1 });
  makePlanet({ name: "Dune", kind: "desert", parent: sun.id, r: 23, size: 1.8, ang: 4.0 });
  const terra = makePlanet({ name: "Terra", kind: "earth", parent: sun.id, r: 34, size: 2.6, ang: 0.6 });
  addMoon(terra, "barren", true).name = "Luna";
  makeBelt({ name: "The Rubble Belt", parent: sun.id, r: 47 });
  const titan = makePlanet({ name: "Titan", kind: "gas", parent: sun.id, r: 66, size: 5.2, ang: 3.3, ringColor: RING_COLORS[0] });
  addMoon(titan, "ice", true).name = "Frostbite"; addMoon(titan, "alien", true).name = "Zorb";
  makePlanet({ name: "Glacia", kind: "ice", parent: sun.id, r: 88, size: 2, ang: 5.2 });
  makeComet({ name: "Comet Halo", parent: sun.id, a: 60, e: 0.7, w: 1.2, th: 2.6 });
  makeNebula({ name: "Violet Nebula", color: 0xb36bff, size: 140, pos: [-260, 40, -380] });
  makeBlackHole({ name: "The Hungry Void", size: 5, pos: [320, -10, -260] });
  makeUFO({ pos: [40, 10, 40] });
  camera.position.set(0, 70, 120); controls.target.set(0, 0, 0);
  dirty = true; save(); updateHint();
  return terra;
}

// ---------------- menus ----------------
function onKey(e) {
  if (e.target.tagName === "INPUT") return;
  if (e.key === " ") { setSpeed(speed ? 0 : lastSpeed); e.preventDefault(); }
  else if ((e.key === "Delete" || e.key === "Backspace") && sel && !editing) removeBody(sel);
  else if ((e.key === "f" || e.key === "F") && sel) focus(sel);
  else if (e.key === "Escape") { if (!$("picker").classList.contains("hidden")) $("picker").classList.add("hidden"); else if (placing) stopPlace(); else if (moving) stopMove(); else if (editing) exitEdit(); else select(null); }
}
let lastSpeed = 1;
function setSpeed(s) { if (s) lastSpeed = s; speed = s; document.querySelectorAll("#time button").forEach((b) => b.classList.toggle("on", +b.dataset.sp === s)); }
function showMenu(inGame) {
  const box = $("menuBtns"); box.innerHTML = "";
  const has = !!localStorage.getItem(SAVE);
  const go = (fn) => () => { $("menu").classList.add("hidden"); startGame(); fn(); };
  if (inGame) box.appendChild(btn("▶ Back to my universe", () => $("menu").classList.add("hidden"), "big on"));
  else if (has) box.appendChild(btn("▶ Continue my universe", go(() => { try { load(JSON.parse(localStorage.getItem(SAVE))); } catch (e) { toast("⚠️ Couldn't load your save"); } }), "big on"));
  box.appendChild(btn("✨ New empty universe", () => { if (has && !confirm("Start a brand new empty universe? Your current one will be replaced.")) return; go(() => { clearUniverse(); camera.position.set(0, 90, 150); controls.target.set(0, 0, 0); dirty = true; save(); updateHint(); })(); }, has || inGame ? "big" : "big on"));
  box.appendChild(btn("🪐 Start with a solar system", () => { if (has && !confirm("Start over with a ready-made solar system? Your current universe will be replaced.")) return; go(() => { starter(); toast("🪐 Here's a solar system to start!", "Change anything you want, or add more."); })(); }, "big"));
  if (inGame) box.appendChild(btn("💾 Save now", () => { save(); toast("💾 Saved!"); }));
  box.appendChild(btn("❓ How to play", showHelp));
  box.appendChild(btn(dev === "phone" ? "💻 Switch to Computer / iPad mode" : "📱 Switch to Phone mode", () => { localStorage.setItem(DEVKEY, dev === "phone" ? "pc" : "phone"); if (dirty) save(); location.reload(); }));
  box.appendChild(btn("🏠 Back to GunnerVerse", () => { if (dirty) save(); location.href = "/"; }));
  $("menuNote").textContent = (dev === "phone" ? "📱 Phone mode" : "💻 Computer / iPad mode") + " · Your universe saves on this device automatically.";
  $("menu").classList.remove("hidden");
}
function showHelp() {
  $("pickTitle").textContent = "How to play";
  const b = $("pickBody"); b.className = "text";
  b.innerHTML = `<p><b>Build stuff:</b> pick something from the bar at the bottom (Sun, Planet, Moon, Comet, Asteroids, Black Hole, Nebula, UFO, Station), then tap in space to put it there. Planets near a star orbit around it.</p>
  <p><b>Change stuff:</b> tap anything to open its panel. Rename it, resize it, recolor it, change its speed, add rings, moons and stations, or <b>✋ Move</b> it.</p>
  <p><b>Paint planets:</b> pick a planet and press <b>🖌️ Edit Surface</b>. Choose a material and drag on the planet. Water sinks, mountains and snow rise up. Use Raise, Lower and Smooth to shape the land.</p>
  <p><b>Life:</b> press <b>🧍 Add People</b> or <b>👽 Add Aliens</b> on a planet with land. Speed up time with the buttons at the top. They grow from the Stone Age to farming, pyramids, castles, factories, skyscrapers, rockets, and finally starships that fly to your other planets!</p>
  <p><b>Chaos:</b> hit a planet with a ☄️ meteor, or make a star go 💥 supernova.</p>
  <p><b>${dev === "phone" ? "Phone controls" : "Controls"}:</b> ${dev === "phone" ? "1 finger drag = look around · pinch = zoom · 2 finger drag = slide · tap = pick (tap again to fly there)" : "drag = look around · wheel = zoom · right-drag = slide · click = pick (click again to fly there) · Space = pause · Delete = remove · F = fly to it · Esc = back"}</p>`;
  $("picker").classList.remove("hidden");
}
let started = false;
function startGame() {
  if (started) return; started = true;
  ["top", "addBar"].forEach((id) => $(id).classList.remove("hidden"));
  updateHint();
}
function chooseDevice(d) {
  dev = d; Q = QUALITY[d]; localStorage.setItem(DEVKEY, d);
  document.body.classList.add(d);
  $("device").classList.add("hidden");
  initRenderer(); buildAddBar(); setSpeed(1);
  document.querySelectorAll("#time button").forEach((b) => b.addEventListener("click", () => setSpeed(+b.dataset.sp)));
  $("menuBtn").addEventListener("click", () => showMenu(true));
  $("placeCancel").addEventListener("click", stopPlace);
  $("moveDone").addEventListener("click", stopMove);
  $("pickClose").addEventListener("click", () => $("picker").classList.add("hidden"));
  $("picker").addEventListener("click", (e) => { if (e.target.id === "picker") $("picker").classList.add("hidden"); });
  $("paintToggle").addEventListener("click", () => { paintOn = !paintOn; applyControlsMode(); });
  $("grab").addEventListener("click", () => $("panel").classList.toggle("mini"));
  addEventListener("pagehide", () => { if (dirty) save(); });
  document.addEventListener("visibilitychange", () => { if (document.hidden && dirty) save(); });
  if (THUMB) return thumbShot();
  showMenu(false);
}

// A posed shot for the game's cover picture (?thumb).
function thumbShot() {
  startGame(); ["top", "addBar", "hint", "toasts"].forEach((id) => $(id).classList.add("hidden"));
  const st = document.createElement("style"); st.textContent = "#hint,#toasts,#top,#addBar{display:none!important}"; document.head.appendChild(st);
  const terra = starter();
  const c = new Civ(terra, "human", { maxS: Q.maxS, t: 6.5, pop: 2e9, seed: 7 });
  for (let i = 0; i < 600; i++) c.update(0.25, { newAge() {}, rocket() {}, starship() {} });
  c.t = 7.6; c.age = 7; c.dirty = true; c.rebuild(); terra.civ = c;
  terra.ang = 0.25; terra.spin.rotation.y = 2.2;
  setSpeed(0);
  frameNo++;
  const p = wpos(terra), sp = new THREE.Vector3(0, 0, 0);
  const away = p.clone().sub(sp).normalize();
  const side = new THREE.Vector3(-away.z, 0, away.x);
  controls.target.copy(p).addScaledVector(away, -5).addScaledVector(side, 2);
  camera.position.copy(p).addScaledVector(away, 8.5).addScaledVector(side, -5).add(new THREE.Vector3(0, 2.6, 0));
  window.__T = { THREE, terra, camera, controls, renderer, scene }; window.__thumbReady = true;
}

window.__U = { get bodies() { return bodies; }, select, enterEdit, exitEdit, addLife, setSpeed, meteorStrike, supernova, get sel() { return sel; }, brush, focus };
// ---------------- start ----------------
document.querySelectorAll(".dcard").forEach((b) => b.addEventListener("click", () => chooseDevice(b.dataset.dev)));
const remembered = THUMB ? "pc" : localStorage.getItem(DEVKEY);
if (remembered === "phone" || remembered === "pc") chooseDevice(remembered);
