// Build Your Own Universe: planet terrain (elevation + materials you paint on).
import * as THREE from "/create/vendor/three.module.js";
import { mergeVertices } from "/create/vendor/BufferGeometryUtils.js";

export const AMP = 0.09; // how tall mountains are, compared to the planet's size

// Every material has a home height: painting it pulls the ground toward that height.
export const MATS = [
  { name: "Deep Ocean", icon: "🌊", color: 0x0a2a5e, h: -0.6 },
  { name: "Shallow Water", icon: "💧", color: 0x2a76c4, h: -0.12 },
  { name: "Sand", icon: "🏖️", color: 0xe6d293, h: 0.03 },
  { name: "Grass", icon: "🌱", color: 0x4fae4a, h: 0.1 },
  { name: "Forest", icon: "🌲", color: 0x1e6a2c, h: 0.2 },
  { name: "Desert", icon: "🏜️", color: 0xd9a35b, h: 0.12 },
  { name: "Swamp", icon: "🐸", color: 0x56632b, h: 0.02 },
  { name: "Mountain", icon: "⛰️", color: 0x7d7368, h: 0.6 },
  { name: "Snow", icon: "🏔️", color: 0xf3f7ff, h: 0.85 },
  { name: "Ice", icon: "🧊", color: 0xbfe6ff, h: 0.06 },
  { name: "Lava", icon: "🌋", color: 0xff5a1a, h: 0.04, glow: 0.9 },
  { name: "Volcanic Rock", icon: "🪨", color: 0x3b302c, h: 0.3 },
  { name: "Moon Dust", icon: "🌑", color: 0x9a9a96, h: 0.05 },
  { name: "Crystal", icon: "💎", color: 0xb36bff, h: 0.45, glow: 0.35 },
  { name: "Alien Grass", icon: "👾", color: 0x2fd3b5, h: 0.1 },
];
export const GAS = 255;
const MCOL = MATS.map((m) => new THREE.Color(m.color));
export const HUMAN_OK = new Set([2, 3, 4, 5, 6]);

export const KINDS = [
  { id: "earth", name: "Earth-like", icon: "🌍" },
  { id: "ocean", name: "Ocean World", icon: "🌊" },
  { id: "jungle", name: "Jungle", icon: "🌴" },
  { id: "desert", name: "Desert", icon: "🏜️" },
  { id: "ice", name: "Ice World", icon: "🧊" },
  { id: "lava", name: "Lava World", icon: "🌋" },
  { id: "alien", name: "Alien World", icon: "👽" },
  { id: "barren", name: "Rocky Moon", icon: "🌑" },
  { id: "gas", name: "Gas Giant", icon: "🪐" },
  { id: "blank", name: "Blank (paint it yourself)", icon: "🎨" },
];

// ---------------- noise ----------------
function hash(x, y, z, s) {
  let h = (Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(z, 1442695041) + Math.imul(s, 982451653)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177); h ^= h >>> 16;
  return (h >>> 0) / 4294967295;
}
const fade = (t) => t * t * (3 - 2 * t);
function vnoise(x, y, z, s) {
  const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z);
  const u = fade(x - xi), v = fade(y - yi), w = fade(z - zi);
  const l = (a, b, t) => a + (b - a) * t;
  return l(
    l(l(hash(xi, yi, zi, s), hash(xi + 1, yi, zi, s), u), l(hash(xi, yi + 1, zi, s), hash(xi + 1, yi + 1, zi, s), u), v),
    l(l(hash(xi, yi, zi + 1, s), hash(xi + 1, yi, zi + 1, s), u), l(hash(xi, yi + 1, zi + 1, s), hash(xi + 1, yi + 1, zi + 1, s), u), v), w);
}
export function fbm(x, y, z, s, oct = 5) {
  let a = 0.5, f = 1, sum = 0, norm = 0;
  for (let o = 0; o < oct; o++) { sum += a * vnoise(x * f, y * f, z * f, s + o * 17); norm += a; a *= 0.5; f *= 2.03; }
  return sum / norm;
}
export function rng(seed) { let s = seed >>> 0 || 1; return () => { s = Math.imul(s ^ (s >>> 15), 2246822519) + 0x9e3779b9 | 0; s ^= s >>> 13; return (s >>> 0) / 4294967295; }; }

// ---------------- sphere template (shared per detail level) ----------------
const templates = {};
export function template(detail) {
  if (templates[detail]) return templates[detail];
  let g = new THREE.IcosahedronGeometry(1, detail);
  g.deleteAttribute("normal"); g.deleteAttribute("uv");
  g = mergeVertices(g, 1e-5);
  const pos = g.attributes.position.array, n = pos.length / 3;
  const dirs = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { const x = pos[i * 3], y = pos[i * 3 + 1], z = pos[i * 3 + 2], l = Math.hypot(x, y, z); dirs[i * 3] = x / l; dirs[i * 3 + 1] = y / l; dirs[i * 3 + 2] = z / l; }
  const index = g.index.array;
  const sets = Array.from({ length: n }, () => new Set());
  for (let t = 0; t < index.length; t += 3) { const a = index[t], b = index[t + 1], c = index[t + 2]; sets[a].add(b).add(c); sets[b].add(a).add(c); sets[c].add(a).add(b); }
  const nbStart = new Int32Array(n + 1); let tot = 0;
  for (let i = 0; i < n; i++) { nbStart[i] = tot; tot += sets[i].size; }
  nbStart[n] = tot;
  const nb = new Int32Array(tot);
  for (let i = 0; i < n; i++) { let k = nbStart[i]; for (const j of sets[i]) nb[k++] = j; }
  const shade = new Float32Array(n);
  for (let i = 0; i < n; i++) shade[i] = 0.9 + 0.2 * fbm(dirs[i * 3] * 9, dirs[i * 3 + 1] * 9, dirs[i * 3 + 2] * 9, 7, 2);
  return (templates[detail] = { n, dirs, index: new Uint32Array(index), nbStart, nb, shade });
}

// ---------------- materials ----------------
export const TERRAIN_MAT = new THREE.MeshLambertMaterial({ vertexColors: true });
TERRAIN_MAT.onBeforeCompile = (s) => {
  s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nattribute float glow; varying float vGlow;")
    .replace("#include <begin_vertex>", "#include <begin_vertex>\nvGlow = glow;");
  s.fragmentShader = s.fragmentShader.replace("#include <common>", "#include <common>\nvarying float vGlow;")
    .replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\ntotalEmissiveRadiance += vColor.rgb * vGlow;");
};
const WATER_GEO = new THREE.SphereGeometry(1, 48, 32);

// ---------------- the planet ----------------
export class Planet {
  constructor({ detail, seed = 1, kind = "earth", h = null, m = null, waterColor = 0x2c7fd6 }) {
    const T = (this.T = template(detail));
    this.detail = detail; this.seed = seed; this.kind = kind;
    this.h = h || new Float32Array(T.n);
    this.m = m || new Uint8Array(T.n);
    this.gasCol = null;
    if (!h) this.generate(kind);
    if (kind === "gas") this.makeGasColors();
    const geo = (this.geo = new THREE.BufferGeometry());
    geo.setIndex(new THREE.BufferAttribute(T.index, 1));
    geo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(T.n * 3), 3));
    geo.setAttribute("color", new THREE.BufferAttribute(new Float32Array(T.n * 3), 3));
    geo.setAttribute("glow", new THREE.BufferAttribute(new Float32Array(T.n), 1));
    this.mesh = new THREE.Mesh(geo, TERRAIN_MAT);
    this.waterMat = new THREE.MeshPhongMaterial({ color: waterColor, transparent: true, opacity: 0.8, shininess: 90, specular: 0x666666 });
    this.water = new THREE.Mesh(WATER_GEO, this.waterMat);
    this.version = 0;
    this.refresh();
  }

  generate(kind) {
    const { n, dirs } = this.T, h = this.h, m = this.m, s = this.seed;
    const r = rng(s * 7 + 3);
    const ox = r() * 100, oy = r() * 100, oz = r() * 100;
    for (let i = 0; i < n; i++) {
      const x = dirs[i * 3], y = dirs[i * 3 + 1], z = dirs[i * 3 + 2];
      const nn = (fbm(x * 1.7 + ox, y * 1.7 + oy, z * 1.7 + oz, s) - 0.5) * 3;
      const wet = fbm(x * 3 + oz, y * 3 + ox, z * 3 + oy, s + 99);
      const lat = Math.abs(y);
      let hh = 0, mm = 3;
      switch (kind) {
        case "earth": case "jungle": {
          hh = nn * 1.4 - (kind === "jungle" ? 0.0 : 0.08);
          if (hh < -0.3) mm = 0; else if (hh < 0) mm = 1; else if (hh < 0.05) mm = kind === "jungle" ? 6 : 2;
          else if (hh < 0.45) mm = kind === "jungle" ? (wet > 0.42 ? 4 : 3) : (wet > 0.56 ? 4 : wet < 0.38 ? 5 : 3);
          else if (hh < 0.72) mm = 7; else mm = 8;
          if (lat > 0.88 - nn * 0.1) { mm = hh < 0 ? 9 : 8; hh = Math.max(hh, 0.05); }
          break;
        }
        case "ocean": hh = nn * 1.3 - 0.5; mm = hh < -0.3 ? 0 : hh < 0 ? 1 : hh < 0.06 ? 2 : hh < 0.4 ? 3 : 7; break;
        case "desert": hh = Math.max(0.02, nn * 0.9 + 0.15); mm = hh > 0.55 ? 7 : wet > 0.58 ? 2 : 5; if (hh < 0.04 && wet > 0.6) { hh = -0.1; mm = 1; } break;
        case "ice": hh = nn * 1.1; if (hh < 0) { mm = 9; hh = 0.04 + hh * 0.05; } else mm = hh > 0.5 ? 8 : hh > 0.3 ? 7 : wet > 0.5 ? 9 : 8; break;
        case "lava": hh = nn * 1.2; if (hh < 0) { mm = 10; hh = 0.03; } else mm = hh > 0.45 ? 7 : 11; break;
        case "alien": hh = nn * 1.3 - 0.05; mm = hh < -0.25 ? 0 : hh < 0 ? 1 : hh < 0.4 ? (wet > 0.55 ? 13 : 14) : hh < 0.7 ? 11 : 13; break;
        case "barren": hh = nn * 0.6 + 0.12; mm = hh > 0.45 ? 7 : 12; break;
        case "gas": hh = 0; mm = GAS; break;
        default: hh = -0.12; mm = 1; // blank: a shallow sea to paint land onto
      }
      h[i] = hh; m[i] = mm;
    }
    if (kind === "barren") for (let k = 0; k < 22; k++) { const d = new THREE.Vector3(r() * 2 - 1, r() * 2 - 1, r() * 2 - 1).normalize(); this.crater(d, 0.08 + r() * 0.22, null); }
  }

  makeGasColors() {
    const { n, dirs } = this.T, r = rng(this.seed * 13 + 5);
    const pal = [[0xd9b38c, 0x8a5a3a], [0x9fd3e6, 0x3a6fa8], [0xe6c37a, 0xb5653a], [0xd6a8e6, 0x6a3a8a], [0xbfe6c0, 0x3a8a6a]][Math.floor(r() * 5)];
    const a = new THREE.Color(pal[0]), b = new THREE.Color(pal[1]), c = new THREE.Color();
    this.gasCol = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      const x = dirs[i * 3], y = dirs[i * 3 + 1], z = dirs[i * 3 + 2];
      const t = 0.5 + 0.5 * Math.sin(y * 14 + (fbm(x * 2, y * 6, z * 2, this.seed) - 0.5) * 6);
      c.copy(a).lerp(b, t);
      this.gasCol[i * 3] = c.r; this.gasCol[i * 3 + 1] = c.g; this.gasCol[i * 3 + 2] = c.b;
    }
  }

  refresh() {
    const { n, dirs, shade } = this.T, h = this.h, m = this.m;
    const p = this.geo.attributes.position.array, col = this.geo.attributes.color.array, gl = this.geo.attributes.glow.array;
    for (let i = 0; i < n; i++) {
      const r = 1 + h[i] * AMP, i3 = i * 3;
      p[i3] = dirs[i3] * r; p[i3 + 1] = dirs[i3 + 1] * r; p[i3 + 2] = dirs[i3 + 2] * r;
      if (m[i] === GAS) { col[i3] = this.gasCol ? this.gasCol[i3] : 0.8; col[i3 + 1] = this.gasCol ? this.gasCol[i3 + 1] : 0.7; col[i3 + 2] = this.gasCol ? this.gasCol[i3 + 2] : 0.6; gl[i] = 0; continue; }
      const mc = MCOL[m[i]] || MCOL[3];
      let s = shade[i] * (h[i] < 0 ? 0.75 : 1) * (1 + Math.max(-0.15, Math.min(0.2, (h[i] - MATS[m[i]].h) * 0.6)));
      col[i3] = mc.r * s; col[i3 + 1] = mc.g * s; col[i3 + 2] = mc.b * s;
      gl[i] = MATS[m[i]].glow || 0;
    }
    this.geo.attributes.position.needsUpdate = true;
    this.geo.attributes.color.needsUpdate = true;
    this.geo.attributes.glow.needsUpdate = true;
    this.geo.computeVertexNormals();
    this.geo.computeBoundingSphere();
    this.version++;
  }

  // Paint with a brush. dir = unit vector in the planet's own space, rad = brush size in radians.
  brush(dir, rad, tool, mat, strength, dt) {
    const { n, dirs, nbStart, nb } = this.T, h = this.h, m = this.m;
    const cosR = Math.cos(rad);
    const k = Math.min(1, strength * dt * 6);
    let changed = false;
    for (let i = 0; i < n; i++) {
      const d = dirs[i * 3] * dir.x + dirs[i * 3 + 1] * dir.y + dirs[i * 3 + 2] * dir.z;
      if (d < cosR) continue;
      const t = (d - cosR) / (1 - cosR), w = t * t * (3 - 2 * t);
      changed = true;
      if (tool === "paint" || tool === "color") {
        if (w > 0.25) m[i] = mat;
        if (tool === "paint") h[i] += (MATS[mat].h + (h[i] - MATS[mat].h) * 0.0 - h[i]) * w * k;
      } else if (tool === "raise") h[i] += w * k * 0.5;
      else if (tool === "lower") h[i] -= w * k * 0.5;
      else if (tool === "smooth") {
        let s = 0, c = 0; for (let j = nbStart[i]; j < nbStart[i + 1]; j++) { s += h[nb[j]]; c++; }
        if (c) h[i] += (s / c - h[i]) * w * Math.min(1, k * 2);
      }
      h[i] = Math.max(-1, Math.min(1.3, h[i]));
      if (m[i] === GAS && (tool === "raise" || tool === "lower")) m[i] = h[i] < 0 ? 1 : 12;
    }
    return changed;
  }

  // A meteor hit: a bowl with a rim. mat = what the floor turns into (null keeps it).
  crater(dir, rad, mat) {
    const { n, dirs } = this.T, h = this.h, m = this.m;
    const cosR = Math.cos(rad * 1.4);
    for (let i = 0; i < n; i++) {
      const d = dirs[i * 3] * dir.x + dirs[i * 3 + 1] * dir.y + dirs[i * 3 + 2] * dir.z;
      if (d < cosR) continue;
      const a = Math.acos(Math.min(1, d)) / rad; // 0 = center, 1 = rim
      if (a < 1) { h[i] -= (1 - a * a) * 0.35; if (mat != null && a < 0.7) m[i] = mat; }
      else h[i] += (1.4 - a) * 0.25;
      h[i] = Math.max(-1, Math.min(1.3, h[i]));
      if (m[i] === GAS) m[i] = 11;
    }
  }

  hasWater() { for (let i = 0; i < this.T.n; i++) if (this.h[i] < 0 && this.m[i] !== GAS) return true; return false; }

  serialize() {
    const q = new Int8Array(this.T.n);
    for (let i = 0; i < this.T.n; i++) q[i] = Math.max(-127, Math.min(127, Math.round(this.h[i] * 97)));
    return { detail: this.detail, seed: this.seed, kind: this.kind, h: b64(new Uint8Array(q.buffer)), m: b64(this.m), water: this.waterMat.color.getHex() };
  }
  static from(o) {
    const T = template(o.detail);
    const q = new Int8Array(unb64(o.h).buffer), h = new Float32Array(T.n);
    for (let i = 0; i < T.n; i++) h[i] = (q[i] || 0) / 97;
    const m = unb64(o.m);
    return new Planet({ detail: o.detail, seed: o.seed, kind: o.kind, h, m: m.length === T.n ? m : new Uint8Array(T.n).fill(3), waterColor: o.water });
  }
}

function b64(u8) { let s = ""; for (let i = 0; i < u8.length; i += 8192) s += String.fromCharCode.apply(null, u8.subarray(i, i + 8192)); return btoa(s); }
function unb64(s) { const b = atob(s), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return u; }
