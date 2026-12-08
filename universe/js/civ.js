// Build Your Own Universe: people (and aliens) who grow, spread, and climb through the ages.
import * as THREE from "/create/vendor/three.module.js";
import { MATS, HUMAN_OK, GAS, AMP, rng } from "./planet.js";

export const AGES = [
  { name: "Stone Age", icon: "🪨", year: -50000, cap: 2e5, light: 0xff9a3a, lsize: 0.5, desc: "The first people make fire and stone tools." },
  { name: "Farming Age", icon: "🌾", year: -10000, cap: 5e6, light: 0xffb04a, lsize: 0.55, desc: "They learn to farm and build the first villages." },
  { name: "Age of Pyramids", icon: "🔺", year: -3500, cap: 3e7, light: 0xffbe5a, lsize: 0.6, desc: "Great kingdoms rise and build giant pyramids, like ancient Egypt." },
  { name: "Classical Age", icon: "🏛️", year: -800, cap: 1.5e8, light: 0xffc66a, lsize: 0.65, desc: "Big cities with temples, philosophers and empires." },
  { name: "Medieval Age", icon: "🏰", year: 500, cap: 3e8, light: 0xffc66a, lsize: 0.7, desc: "Castles, knights and kingdoms." },
  { name: "Age of Exploration", icon: "⛵", year: 1450, cap: 6e8, light: 0xffd27a, lsize: 0.75, desc: "Ships sail across the oceans to find new lands." },
  { name: "Industrial Age", icon: "🏭", year: 1760, cap: 1.6e9, light: 0xffdc8a, lsize: 0.9, desc: "Factories, trains and steam engines. Cities start glowing at night." },
  { name: "Modern Age", icon: "🏙️", year: 1950, cap: 8e9, light: 0xfff0b0, lsize: 1.05, desc: "Skyscrapers, cars and computers. The night side glows with city lights." },
  { name: "Space Age", icon: "🚀", year: 2030, cap: 1e10, light: 0xfff6d0, lsize: 1.1, desc: "Rockets launch into space and satellites circle the planet!" },
  { name: "Galactic Age", icon: "🌌", year: 2200, cap: 1.4e10, light: 0xd8f4ff, lsize: 1.2, desc: "They build starships and fly off to settle other worlds." },
];
const ALIEN_LIGHT = [0x7dff9a, 0x7dff9a, 0x6dffc0, 0x6dffd8, 0x6df0ff, 0x6de0ff, 0x8ad0ff, 0xa8c0ff, 0xc0b0ff, 0xd8a8ff];
export const yearOf = (t) => { const a = Math.min(9, Math.floor(t)); return a >= 9 ? Math.round(2200 + (t - 9) * 800) : Math.round(AGES[a].year + (AGES[a + 1].year - AGES[a].year) * (t - a)); };
export const fmtYear = (y) => (y < 0 ? `${(-y).toLocaleString()} BC` : `${y} AD`);
export function fmtPop(p) { if (p >= 1e9) return (p / 1e9).toFixed(p >= 1e10 ? 0 : 1) + " billion"; if (p >= 1e6) return (p / 1e6).toFixed(p >= 1e7 ? 0 : 1) + " million"; if (p >= 1e4) return Math.round(p / 1e3) + " thousand"; return Math.round(p).toLocaleString(); }

// ---- buildings: one simple shape per age (base sits at y = 0) ----
function g(geo, y) { geo.translate(0, y, 0); return geo; }
const BLD = [
  { geo: g(new THREE.ConeGeometry(0.5, 0.8, 5), 0.4), color: 0x8a6a46 }, // hut
  { geo: g(new THREE.BoxGeometry(1.6, 0.12, 1.6), 0.06), color: 0xc9b14a }, // farm field
  { geo: g(new THREE.ConeGeometry(0.85, 1.1, 4), 0.55), color: 0xe0c27a }, // pyramid
  { geo: g(new THREE.BoxGeometry(1.1, 0.7, 0.8), 0.35), color: 0xf2efe6 }, // temple
  { geo: g(new THREE.CylinderGeometry(0.4, 0.5, 1.3, 6), 0.65), color: 0x8b8f99 }, // castle tower
  { geo: g(new THREE.SphereGeometry(0.55, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), 0), color: 0xd8b48a }, // domed town
  { geo: g(new THREE.BoxGeometry(1, 0.8, 1), 0.4), color: 0x7a4a3a }, // factory
  { geo: g(new THREE.BoxGeometry(0.4, 2.4, 0.4), 1.2), color: 0x9fb4cc, emissive: 0x302a10 }, // skyscraper
  { geo: g(new THREE.BoxGeometry(0.45, 3, 0.45), 1.5), color: 0xc8d8ea, emissive: 0x403818 }, // taller towers
  { geo: g(new THREE.ConeGeometry(0.3, 3.6, 6), 1.8), color: 0xbfefff, emissive: 0x2a6a80 }, // starship spire
];
// small homes that sit around each town (by age band)
const HOUSE = [
  { geo: g(new THREE.ConeGeometry(0.32, 0.5, 5), 0.25), color: 0x7a5a3a }, // tent / hut
  { geo: g(new THREE.BoxGeometry(0.5, 0.4, 0.5), 0.2), color: 0xd8c8a0 }, // mud-brick house
  { geo: g(new THREE.BoxGeometry(0.55, 0.5, 0.5), 0.25), color: 0xb07050 }, // brick house
  { geo: g(new THREE.BoxGeometry(0.5, 1.1, 0.5), 0.55), color: 0x8aa0b8, emissive: 0x201c10 }, // apartment block
];
const houseOf = (age) => (age <= 0 ? 0 : age <= 3 ? 1 : age <= 6 ? 2 : 3);
const ALIEN_BLD = [
  { geo: g(new THREE.SphereGeometry(0.5, 8, 6, 0, Math.PI * 2, 0, Math.PI / 2), 0), color: 0x6a3a8a, emissive: 0x200a30 },
  { geo: g(new THREE.ConeGeometry(0.35, 1.6, 5), 0.8), color: 0x3fd3a5, emissive: 0x0a3020 },
  { geo: g(new THREE.TorusGeometry(0.45, 0.15, 6, 12), 0.6), color: 0x9a6aff, emissive: 0x200a40 },
];
const bldMats = new Map();
function bldMat(b) { if (!bldMats.has(b)) bldMats.set(b, new THREE.MeshLambertMaterial({ color: b.color, emissive: b.emissive || 0 })); return bldMats.get(b); }

const LIGHT_VS = `attribute float aSize; attribute vec3 aColor; uniform vec3 uSun; uniform vec3 uCenter; uniform float uScale; uniform float uHasSun; varying vec3 vC; varying float vA;
void main(){ vec4 wp = modelMatrix * vec4(position, 1.0); vec3 n = normalize(wp.xyz - uCenter); float day = dot(n, normalize(uSun - wp.xyz));
vA = uHasSun > 0.5 ? mix(1.0, 0.15, smoothstep(-0.12, 0.3, day)) : 1.0; vec4 mv = viewMatrix * wp; gl_Position = projectionMatrix * mv;
gl_PointSize = clamp(aSize * uScale / -mv.z, 1.6, 26.0); vC = aColor; }`;
const LIGHT_FS = `varying vec3 vC; varying float vA; void main(){ float r = length(gl_PointCoord - 0.5); if (r > 0.5) discard; float a = smoothstep(0.5, 0.05, r); gl_FragColor = vec4(vC * 1.3, a * vA); }`;

export class Civ {
  // body = the planet body from main.js (has .planet, .spin, .tilt, .size)
  constructor(body, species, opts = {}) {
    this.body = body; this.species = species;
    this.t = opts.t ?? 0; this.pop = opts.pop ?? 60;
    this.settle = opts.settle ? opts.settle.slice() : [];
    this.r = rng((opts.seed ?? Math.random() * 1e9) | 0);
    this.age = Math.floor(this.t);
    this.habVer = -1; this.hab = []; this.habSet = null;
    this.rocketT = 3; this.shipT = 20; this.rebuildT = 0; this.dirty = true;
    this.maxS = opts.maxS || 300;
    const P = body.planet;
    this.group = new THREE.Group(); body.spin.add(this.group);
    // lights
    this.lightGeo = new THREE.BufferGeometry();
    const N = this.maxS * 4;
    this.lightGeo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(N * 3), 3));
    this.lightGeo.setAttribute("aColor", new THREE.BufferAttribute(new Float32Array(N * 3), 3));
    this.lightGeo.setAttribute("aSize", new THREE.BufferAttribute(new Float32Array(N), 1));
    this.lightGeo.setDrawRange(0, 0);
    this.lightMat = new THREE.ShaderMaterial({ vertexShader: LIGHT_VS, fragmentShader: LIGHT_FS, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      uniforms: { uSun: { value: new THREE.Vector3(1e5, 0, 0) }, uCenter: { value: new THREE.Vector3() }, uScale: { value: 500 }, uHasSun: { value: 0 } } });
    this.lights = new THREE.Points(this.lightGeo, this.lightMat); this.lights.frustumCulled = false;
    this.group.add(this.lights);
    this.inst = null; this.meshes = new Map(); // one InstancedMesh per building shape
    // satellites (Space Age and later)
    this.sats = new THREE.Group(); body.tilt.add(this.sats);
    if (!this.settle.length) this.firstHome();
  }

  get alien() { return this.species === "alien"; }
  ok(i) { const P = this.body.planet, m = P.m[i], h = P.h[i]; if (m === GAS) return false; return this.alien ? h > 0 && m !== 10 : h >= 0 && HUMAN_OK.has(m); }
  refreshHab() {
    const P = this.body.planet; if (this.habVer === P.version) return;
    this.habVer = P.version; this.hab = [];
    for (let i = 0; i < P.T.n; i++) if (this.ok(i)) this.hab.push(i);
    this.habSet = new Set(this.hab);
    const before = this.settle.length;
    this.settle = this.settle.filter((i) => this.habSet.has(i));
    if (this.settle.length !== before) this.dirty = true;
  }
  firstHome(at) {
    this.refreshHab();
    if (!this.hab.length) return false;
    let i = this.hab[Math.floor(this.r() * this.hab.length)];
    if (at) { // nearest good spot to where you tapped
      const d = this.body.planet.T.dirs; let best = -2;
      for (const j of this.hab) { const v = d[j * 3] * at.x + d[j * 3 + 1] * at.y + d[j * 3 + 2] * at.z; if (v > best) { best = v; i = j; } }
    }
    this.settle = [i]; this.dirty = true; return true;
  }
  capacity() {
    const P = this.body.planet, frac = this.hab.length / P.T.n;
    return Math.max(80, AGES[Math.min(9, this.age)].cap * frac * 2.5 * Math.pow(this.body.size / 2.5, 2));
  }

  // dt = game seconds. ctx gives the hooks back to the game (toasts, rockets, starships).
  update(dt, ctx) {
    this.refreshHab();
    if (!this.hab.length || this.pop < 4 || !this.settle.length) return "dead";
    const cap = this.capacity();
    this.pop += 0.35 * this.pop * (1 - this.pop / cap) * dt;
    if (this.pop > cap * 1.05) this.pop -= (this.pop - cap) * 0.3 * dt;
    const pf = Math.min(1.6, Math.max(0.25, Math.log10(Math.max(10, this.pop)) / 5));
    this.t += dt * 0.022 * pf * (this.pop / cap > 0.3 ? 1 : 0.6);
    const a = Math.min(9, Math.floor(this.t));
    if (a !== this.age) { this.age = a; this.dirty = true; ctx.newAge(this, a); }
    // spread out
    const want = Math.min(this.maxS, Math.floor(this.hab.length * 0.6), Math.max(1, Math.round(Math.pow(this.pop, 0.36) / 2.2)));
    if (this.settle.length < want) { for (let k = 0; k < 3 && this.settle.length < want; k++) this.grow(); }
    else if (this.settle.length > want + 2) { this.settle.splice(Math.floor(this.r() * this.settle.length), 1); this.dirty = true; }
    // space stuff
    if (this.age >= 8) {
      this.rocketT -= dt;
      if (this.rocketT <= 0) { this.rocketT = 2 + this.r() * 4; ctx.rocket(this, this.settle[Math.floor(this.r() * this.settle.length)]); }
      const ns = Math.min(12, 3 + Math.floor((this.t - 8) * 8));
      while (this.sats.children.length < ns) this.addSat();
    }
    if (this.age >= 9) { this.shipT -= dt; if (this.shipT <= 0) { this.shipT = 18 + this.r() * 14; ctx.starship(this); } }
    for (const s of this.sats.children) s.rotation.y += dt * s.userData.w;
    this.rebuildT -= dt;
    if (this.dirty && this.rebuildT <= 0) this.rebuild();
    return null;
  }

  grow() {
    const P = this.body.planet, { nbStart, nb, n } = P.T;
    const have = new Set(); for (const c of this.body.civs || [this]) for (const i of c.settle) have.add(i); // other species' towns are taken too
    // Explorers (Age of Exploration and later) sometimes sail to a whole new continent.
    if (this.age >= 5 && this.r() < 0.18) { const i = this.hab[Math.floor(this.r() * this.hab.length)]; if (!have.has(i)) { this.settle.push(i); this.dirty = true; return; } }
    for (let tries = 0; tries < 12; tries++) {
      let i = this.settle[Math.floor(this.r() * this.settle.length)];
      const steps = 2 + Math.floor(this.r() * 6);
      for (let s = 0; s < steps; s++) { const c = nbStart[i + 1] - nbStart[i]; i = nb[nbStart[i] + Math.floor(this.r() * c)]; }
      if (this.habSet.has(i) && !have.has(i)) { this.settle.push(i); this.dirty = true; return; }
    }
    // Explorers (Age of Exploration and later) can sail to other continents.
    if (this.age >= 5) { const i = this.hab[Math.floor(this.r() * this.hab.length)]; if (!have.has(i)) { this.settle.push(i); this.dirty = true; } }
  }

  addSat() {
    const piv = new THREE.Group();
    piv.rotation.set(this.r() * Math.PI, 0, this.r() * Math.PI);
    piv.userData.w = 0.6 + this.r() * 1.4;
    const s = new THREE.Mesh(SAT_GEO, SAT_MAT); s.position.x = 1.35 + this.r() * 0.5; s.scale.setScalar(0.012);
    piv.add(s); this.sats.add(piv);
  }

  mesh(key, b, n) {
    let m = this.meshes.get(key);
    if (!m || m.userData.n < n) {
      if (m) { this.group.remove(m); m.dispose(); }
      m = new THREE.InstancedMesh(b.geo, bldMat(b), n); m.userData.n = n; m.frustumCulled = false;
      this.meshes.set(key, m); this.group.add(m);
    }
    m.userData.used = 0; return m;
  }
  setVisible(v) { for (const m of this.meshes.values()) m.visible = v; }
  rebuild() {
    this.dirty = false; this.rebuildT = 0.3;
    const P = this.body.planet, d = P.T.dirs, h = P.h, age = this.age;
    const list = this.alien ? ALIEN_BLD : BLD;
    const mainKind = this.alien ? Math.min(2, Math.floor(age / 3.4)) : age;
    for (const m of this.meshes.values()) m.userData.used = 0;
    const get = (key, b, n) => { const m = this.meshes.get(key); if (m && m.userData.n >= n) return m; const nm = this.mesh(key, b, n); return nm; };
    const M = new THREE.Matrix4(), q = new THREE.Quaternion(), q2 = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), v = new THREE.Vector3(), w = new THREE.Vector3(), t1 = new THREE.Vector3(), t2 = new THREE.Vector3(), sc = new THREE.Vector3();
    const base = 0.0075 * (this.alien ? 1.1 : 1);
    const pos = this.lightGeo.attributes.position.array, col = this.lightGeo.attributes.aColor.array, siz = this.lightGeo.attributes.aSize.array;
    const lc = new THREE.Color(this.alien ? ALIEN_LIGHT[age] : AGES[age].light);
    const per = age >= 7 ? 4 : age >= 6 ? 2 : 1;
    const ls = AGES[age].lsize * 0.026 * this.body.size;
    const N = this.maxS;
    let L = 0;
    const rr = rng(this.settle.length * 31 + age);
    this.settle.forEach((i) => {
      const r0 = 1 + Math.max(0, h[i]) * AMP;
      v.set(d[i * 3], d[i * 3 + 1], d[i * 3 + 2]);
      const hash = ((i * 2654435761) >>> 0) / 4294967296;
      // most towns show today's buildings; some keep an old landmark (a pyramid, temple or castle) from the past
      let kind = mainKind;
      if (!this.alien && age >= 3 && hash < 0.16) kind = 2 + Math.floor(hash / 0.16 * Math.min(3, age - 2));
      const b = list[kind];
      const s = base * (0.8 + ((i * 7919) % 100) / 250) * (kind === 2 && kind !== age ? 1.5 : 1);
      const sy = !this.alien && kind >= 7 ? 0.6 + ((i * 31) % 10) / 14 : 1;
      q.setFromUnitVectors(up, v); q2.setFromAxisAngle(up, (i * 2.399) % 6.283); q.multiply(q2);
      sc.set(s, s * sy, s); M.compose(w.copy(v).multiplyScalar(r0 * 0.998), q, sc);
      const m = get("b" + kind, b, N); if (m.userData.used < m.userData.n) m.setMatrixAt(m.userData.used++, M);
      // little homes around the town
      t1.set(Math.abs(v.y) < 0.9 ? 0 : 1, Math.abs(v.y) < 0.9 ? 1 : 0, 0).cross(v).normalize(); t2.copy(v).cross(t1);
      const nh = this.alien ? 2 : 1 + Math.min(3, Math.floor(age / 2));
      const hb = this.alien ? ALIEN_BLD[0] : HOUSE[houseOf(age)];
      const hm = get(this.alien ? "ah" : "h" + houseOf(age), hb, N * 4);
      for (let k = 0; k < nh && hm.userData.used < hm.userData.n; k++) {
        const ang = hash * 40 + k * 2.1, rad = 0.006 + 0.004 * ((k * 0.37 + hash) % 1);
        const dir = t1.clone().multiplyScalar(Math.cos(ang) * rad).addScaledVector(t2, Math.sin(ang) * rad).add(v).normalize();
        q.setFromUnitVectors(up, dir); q2.setFromAxisAngle(up, ang); q.multiply(q2);
        const hs = base * (0.55 + 0.2 * ((k * 13 + i) % 5) / 5);
        sc.set(hs, hs * (age >= 7 && !this.alien ? 0.7 + ((k + i) % 4) * 0.3 : 1), hs);
        M.compose(w.copy(dir).multiplyScalar(r0 * 0.998), q, sc);
        hm.setMatrixAt(hm.userData.used++, M);
      }
      for (let j = 0; j < per && L < this.maxS * 4; j++, L++) {
        const jx = j ? (rr() - 0.5) * 0.06 : 0, jy = j ? (rr() - 0.5) * 0.06 : 0, jz = j ? (rr() - 0.5) * 0.06 : 0;
        const x = v.x + jx, y = v.y + jy, z = v.z + jz, l = Math.hypot(x, y, z), rl = (r0 + 0.006) / l;
        pos[L * 3] = x * rl; pos[L * 3 + 1] = y * rl; pos[L * 3 + 2] = z * rl;
        col[L * 3] = lc.r; col[L * 3 + 1] = lc.g; col[L * 3 + 2] = lc.b;
        siz[L] = ls * (j ? 0.7 : 1);
      }
    });
    for (const m of this.meshes.values()) { m.count = m.userData.used; m.instanceMatrix.needsUpdate = true; }
    this.lightGeo.setDrawRange(0, L);
    this.lightGeo.attributes.position.needsUpdate = true;
    this.lightGeo.attributes.aColor.needsUpdate = true;
    this.lightGeo.attributes.aSize.needsUpdate = true;
  }

  // the town with the most neighbors: the best place to look at what they built
  bigCity() {
    const d = this.body.planet.T.dirs, S = this.settle; let best = S[0], bn = -1;
    for (let a = 0; a < S.length; a += Math.max(1, Math.floor(S.length / 80))) {
      const i = S[a]; let n = 0;
      for (const j of S) if (d[i * 3] * d[j * 3] + d[i * 3 + 1] * d[j * 3 + 1] + d[i * 3 + 2] * d[j * 3 + 2] > 0.992) n++;
      if (n > bn) { bn = n; best = i; }
    }
    return best;
  }

  // a meteor hit: settlements near the impact are wiped out
  impact(dir, rad) {
    const d = this.body.planet.T.dirs, c = Math.cos(rad * 1.6);
    const before = this.settle.length;
    this.settle = this.settle.filter((i) => d[i * 3] * dir.x + d[i * 3 + 1] * dir.y + d[i * 3 + 2] * dir.z < c);
    const lost = before ? 1 - this.settle.length / before : 0;
    this.pop *= Math.max(0.15, 1 - lost - 0.15);
    this.dirty = true;
  }

  dispose() {
    this.group.removeFromParent(); this.sats.removeFromParent();
    for (const m of this.meshes.values()) m.dispose();
    this.lightGeo.dispose(); this.lightMat.dispose();
  }
  serialize() { return { species: this.species, t: this.t, pop: this.pop, settle: this.settle }; }
}
const SAT_GEO = new THREE.BoxGeometry(1, 0.4, 2.2);
const SAT_MAT = new THREE.MeshBasicMaterial({ color: 0xd8e4f0 });
