// MUD VALLEY RP: 🏙️ CRASH CITY (north of Copper Creek). A fenced-in city of tall buildings, with stands full of people
// watching from outside the fence. Everything in here can be smashed:
//   - the towers take damage from crashing rides, planes and missiles: chunks fly off, holes get punched in the walls,
//     they smoke, then burn... and with enough hits they COLLAPSE into a cloud of dust and a pile of rubble.
//     (they get rebuilt a few minutes later, when you're far away)
//   - the park + street trees fly when something big crashes near them (crash.js)
//   - the crowd in the stands jumps up and cheers when something blows up
// The air base on the north side has the runway, YOUR hangar (planes you buy, menus.js), the plane shop and the
// fighter jets (jets.js). Layout: layout.js CITY.
import * as THREE from "/create/vendor/three.module.js";
import { CITY } from "./layout.js";
import { groundAt } from "./terrain.js";
import { addBox, addCircle } from "./colliders.js";
import { addTree } from "./world.js";
import { Batch, sign } from "./build.js";
import { explode } from "./wreck.js";
import { SFX } from "./sfx.js";

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const rnd = (a, b) => a + Math.random() * (b - a);
// the same city for everyone (a seeded random)
function seeded(s) { return () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296); }

// ---------------------------------------------------------------- building looks (wall color, window color, lit windows)
const STYLES = [
  { wall: "#5d7b98", win: "#1f3a58", frame: "#c8d6e4", chunk: 0x6a88a6 }, // blue glass
  { wall: "#d8c7a0", win: "#3a4652", frame: "#efe6cf", chunk: 0xcbb98f }, // sandstone
  { wall: "#43474f", win: "#16181d", frame: "#7a808a", chunk: 0x4a4e56 }, // dark steel
  { wall: "#e9e9e4", win: "#5d7f9a", frame: "#ffffff", chunk: 0xdedede }, // white concrete
  { wall: "#a4503a", win: "#2a2a30", frame: "#d8c0a8", chunk: 0x9a4a36 }, // red brick
  { wall: "#3f8a7a", win: "#0f2c2a", frame: "#bfe8dc", chunk: 0x3f8a7a }, // green glass
];
const FLOOR_H = 3.6, BAY_W = 3.2; // (one window = one floor high, one bay wide)
function windowTex(st, lit) {
  const c = document.createElement("canvas"); c.width = 64; c.height = 64; const g = c.getContext("2d");
  g.fillStyle = lit ? "#000000" : st.wall; g.fillRect(0, 0, 64, 64);
  const r = seeded(st.wall.length * 77 + (lit ? 5 : 1));
  for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) {
    const x = i * 16 + 3, y = j * 16 + 4;
    if (lit) { if (r() < 0.42) { g.fillStyle = r() < 0.5 ? "#ffd889" : "#fff1c4"; g.fillRect(x, y, 10, 9); } }
    else { g.fillStyle = st.frame; g.fillRect(x - 1, y - 1, 12, 11); g.fillStyle = st.win; g.fillRect(x, y, 10, 9); g.fillStyle = "rgba(255,255,255,0.18)"; g.fillRect(x, y, 4, 9); }
  }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; t.magFilter = THREE.NearestFilter;
  return t;
}
// a box with its windows tiled to the real size of each wall (4 bays x 4 floors per texture repeat)
function towerGeo(w, h, d) {
  const g = new THREE.BoxGeometry(w, h, d), uv = g.attributes.uv;
  const faces = [[d, h], [d, h], [0, 0], [0, 0], [w, h], [w, h]]; // (+x, -x, top, bottom, +z, -z)
  for (let f = 0; f < 6; f++) for (let k = 0; k < 4; k++) {
    const i = f * 4 + k, [fw, fh] = faces[f];
    if (!fw) { uv.setXY(i, 0.01, 0.01); continue; } // (the roof: plain wall color)
    uv.setXY(i, uv.getX(i) * fw / (BAY_W * 4), uv.getY(i) * fh / (FLOOR_H * 4));
  }
  g.translate(0, h / 2, 0); return g;
}

export class City {
  // api: { fx, crash, toast, shake(k), me() -> { x, y, z, inCar }, quality() }
  constructor(scene, api) {
    this.scene = scene; this.api = api; this.towers = []; this.t = 0; this.smokeT = 0;
    this.root = new THREE.Group(); scene.add(this.root);
    this.y = CITY.y;
    this.mats = STYLES.map((st) => new THREE.MeshLambertMaterial({ map: windowTex(st, false), emissiveMap: windowTex(st, true), emissive: 0x000000 }));
    this.holeM = new THREE.MeshBasicMaterial({ color: 0x0c0a09 });
    this.burnM = new THREE.MeshBasicMaterial({ color: 0x1c1714, transparent: true, opacity: 0.75, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
    this.fireM = new THREE.MeshBasicMaterial({ color: 0xff8a2a, transparent: true, opacity: 0.9, depthWrite: false, blending: THREE.AdditiveBlending });
    this.box = new THREE.BoxGeometry(1, 1, 1); this.cone = new THREE.ConeGeometry(1, 2.2, 7).translate(0, 1.1, 0);
    this.buildTowers(); this.buildTrees(); this.buildFence(); this.buildStands(); this.buildAirBase(); this.buildPlaza();
  }
  // ------------------------------------------------------------ the towers
  buildTowers() {
    const r = seeded(1977), C = CITY, cx = (C.x0 + C.x1) / 2, cz = (C.zs[0] + C.zs[C.zs.length - 1]) / 2;
    for (let ci = 0; ci < C.xs.length - 1; ci++) for (let ri = 0; ri < C.zs.length - 1; ri++) {
      if (C.parks.some(([a, b]) => a === ci && b === ri) || (C.plaza[0] === ci && C.plaza[1] === ri)) continue;
      const x0 = C.xs[ci] + 8, x1 = C.xs[ci + 1] - 8, z0 = C.zs[ri] + 8, z1 = C.zs[ri + 1] - 8, W = x1 - x0, D = z1 - z0;
      const central = 1 - clamp(Math.hypot((x0 + x1) / 2 - cx, (z0 + z1) / 2 - cz) / 260, 0, 1);
      const kind = r();
      let lots;
      if (kind < 0.28) lots = [[x0, x1, z0, z1]]; // one big tower
      else if (kind < 0.6) { const m = (x0 + x1) / 2; lots = [[x0, m - 3, z0, z1], [m + 3, x1, z0, z1]]; } // two
      else { const mx = (x0 + x1) / 2, mz = (z0 + z1) / 2; lots = [[x0, mx - 3, z0, mz - 3], [mx + 3, x1, z0, mz - 3], [x0, mx - 3, mz + 3, z1], [mx + 3, x1, mz + 3, z1]]; } // four
      for (const [a, b, c, d] of lots) {
        const inset = r() * 3, w = b - a - inset * 2, dd = d - c - inset * 2;
        if (w < 8 || dd < 8) continue;
        const big = lots.length === 1 ? 1.25 : lots.length === 2 ? 1.05 : 0.8;
        const h = Math.round((22 + r() * 55 + central * 70 * r()) * big / FLOOR_H) * FLOOR_H;
        this.addTower((a + b) / 2, (c + d) / 2, w / 2, dd / 2, h, Math.floor(r() * STYLES.length), r());
      }
      void W; void D;
    }
  }
  addTower(x, z, hx, hz, h, style, k) {
    const y0 = this.y, g = new THREE.Group(); g.position.set(x, y0, z); this.root.add(g);
    const body = new THREE.Mesh(towerGeo(hx * 2, h, hz * 2), this.mats[style]); body.castShadow = body.receiveShadow = true; g.add(body);
    // a setback top section + roof stuff on the taller ones
    const parts = [body];
    if (h > 60 && k < 0.6) { const th = Math.round(h * 0.18 / FLOOR_H) * FLOOR_H, top = new THREE.Mesh(towerGeo(hx * 1.3, th, hz * 1.3), this.mats[style]); top.position.y = h; top.castShadow = true; g.add(top); parts.push(top); h += th; }
    const roof = new Batch(); roof.at(0, h, 0);
    roof.box(hx * 2 + 0.6, 0.6, hz * 2 + 0.6, 0, 0, 0, 0x5a5e66); roof.box(3, 2.4, 3, hx * 0.4, 0.6, -hz * 0.3, 0x8a8e96); roof.box(2, 1.6, 4, -hx * 0.4, 0.6, hz * 0.3, 0x9aa0a8);
    if (h > 80) { roof.cyl(0.18, 10, 0, 0.6, 0, 0xc8ccd4, 6); roof.ball(0.35, 0, 10.8, 0, 0xff2a2a, "glow"); }
    for (const m of roof.finish(g)) parts.push(m);
    const col = addBox(x, z, hx, hz, 0, y0 + h); col.real = true;
    const t = { x, z, hx, hz, y0, h, style, g, parts, col, hp: 0, max: Math.round(160 + h * 7), state: "ok", holes: [], fires: [], fallT: 0, downT: 0, tilt: [rnd(-1, 1), rnd(-1, 1)] };
    t.hp = t.max; this.towers.push(t); return t;
  }
  // ------------------------------------------------------------ damage
  towerAt(x, y, z, pad = 1.5) {
    for (const t of this.towers) if (t.state === "ok" && Math.abs(x - t.x) < t.hx + pad && Math.abs(z - t.z) < t.hz + pad && y < t.y0 + t.h + pad && y > t.y0 - 2) return t;
    return null;
  }
  // something hit tower t at (x, y, z) for dmg points (a car ~10-60, a missile ~150, a jet crash ~600+)
  hit(t, dmg, x, y, z, quiet) {
    if (!t || t.state !== "ok" || !(dmg > 0)) return;
    const fx = this.api.fx, st = STYLES[t.style], was = t.hp / t.max;
    t.hp -= dmg;
    // where on the wall: the nearest face
    const lx = clamp(x - t.x, -t.hx, t.hx), lz = clamp(z - t.z, -t.hz, t.hz), hy = clamp(y - t.y0, 1.5, t.h - 1.5);
    const ex = t.hx - Math.abs(lx), ez = t.hz - Math.abs(lz), onX = ex < ez;
    const px = onX ? Math.sign(lx || 1) * (t.hx + 0.05) : lx, pz = onX ? lz : Math.sign(lz || 1) * (t.hz + 0.05);
    const n = Math.round(clamp(dmg / 8, 4, 40));
    this.api.crash.chunks2(t.x + px, t.y0 + hy, t.z + pz, n, st.chunk, 8 + Math.min(16, dmg / 12), clamp(0.4 + dmg / 300, 0.4, 1.6));
    fx.sparks(t.x + px, t.y0 + hy, t.z + pz, 8); fx.dust(t.x + px, t.y0 + hy, t.z + pz, Math.min(12, n), 0x9a948c, 1.6);
    // a hole punched in the wall (a big hit = a big hole), with a black burn mark around it
    if (dmg >= 12 && t.holes.length < 18) {
      const s = clamp(dmg / 25, 1.2, 9), hole = new THREE.Mesh(this.box, this.holeM), burn = new THREE.Mesh(this.box, this.burnM);
      hole.scale.set(onX ? 0.4 : s, s * 0.7, onX ? s : 0.4); burn.scale.set(onX ? 0.2 : s * 1.8, s * 1.4, onX ? s * 1.8 : 0.2);
      for (const m of [hole, burn]) { m.position.set(px, hy, pz); t.g.add(m); }
      t.holes.push(hole, burn);
      if (dmg >= 40 && t.fires.length < 6) { const f = new THREE.Mesh(this.cone, this.fireM); f.position.set(px * 1.02, hy - s * 0.3, pz * 1.02); f.scale.setScalar(s * 0.45); t.g.add(f); t.fires.push(f); }
    }
    if (!quiet) { SFX.crash(clamp(dmg / 20, 2, 14)); if (dmg > 60) SFX.bang(2); }
    this.cheer(t.x, t.z, clamp(dmg / 80, 0.3, 1));
    const now = t.hp / t.max;
    if (now <= 0) this.collapse(t);
    else if (was > 0.5 && now <= 0.5) this.api.toast("🏢 That building is wrecked!", "A few more big hits and it comes DOWN!", "warn", 2600);
  }
  // a big blast at (x, y, z) with radius r (plane crash, missile, collapse): trees fly + nearby towers get hurt
  impact(x, y, z, r, kind = "crash") {
    const power = kind === "missile" ? 0.8 : 1.2;
    this.api.crash.uproot(x, y, z, r, power);
    for (const t of this.towers) {
      if (t.state !== "ok") continue;
      const dx = Math.max(0, Math.abs(x - t.x) - t.hx), dz = Math.max(0, Math.abs(z - t.z) - t.hz), dy = Math.max(0, y - (t.y0 + t.h)), d = Math.hypot(dx, dz, dy);
      if (d > r) continue;
      const k = 1 - d / r, dmg = (kind === "missile" ? 170 : kind === "collapse" ? 70 : 480) * k * k + (kind === "crash" ? 40 : 10);
      this.hit(t, dmg, x, y, z, true);
    }
    this.cheer(x, z, 1);
  }
  collapse(t) {
    if (t.state !== "ok") return;
    t.state = "falling"; t.fallT = 0; t.col.top = t.y0 + 4; // (the rubble pile)
    const me = this.api.me(), d = Math.hypot(me.x - t.x, me.z - t.z);
    this.api.shake(d < 120 ? 1 : d < 300 ? 0.5 : 0.15); SFX.crash(14); SFX.bang(3); setTimeout(() => SFX.crash(12), 400); setTimeout(() => SFX.crash(9), 1100);
    this.api.toast("💥🏢 IT’S COMING DOWN!", "You brought the whole building down!", "good", 3200);
    this.collapses = (this.collapses || 0) + 1;
    this.cheer(t.x, t.z, 1, 8);
  }
  rubble(t) {
    if (t.pile) { t.pile.visible = true; return; }
    const b = new Batch(), r = seeded(Math.round(t.x * 7 + t.z)); b.at(t.x, t.y0, t.z);
    const col = new THREE.Color(STYLES[t.style].chunk);
    for (let i = 0; i < 26; i++) { const s = 1.5 + r() * 5, x = (r() - 0.5) * t.hx * 1.8, z = (r() - 0.5) * t.hz * 1.8, h = 4 * (1 - Math.hypot(x / t.hx, z / t.hz) * 0.5); b.add(this.box.clone(), col.clone().offsetHSL(0, 0, (r() - 0.5) * 0.2).getHex(), x, h * r(), z, r() * 3, r() * 3, r() * 3, "solid", s, s * 0.7, s); }
    b.box(t.hx * 1.9, 1.2, t.hz * 1.9, 0, 0, 0, 0x6a6560);
    const ms = b.finish(this.root); t.pile = new THREE.Group(); for (const m of ms) { this.root.remove(m); t.pile.add(m); } this.root.add(t.pile);
  }
  rebuild(t) {
    t.state = "ok"; t.hp = t.max; t.col.top = t.y0 + t.h; t.g.visible = true; t.g.position.set(t.x, t.y0, t.z); t.g.rotation.set(0, 0, 0);
    for (const m of t.holes) t.g.remove(m); for (const f of t.fires) t.g.remove(f); t.holes = []; t.fires = [];
    if (t.pile) t.pile.visible = false;
  }
  // a driven ride bumping into a tower: damage from how hard it stopped (called every step by main.js)
  rideHit(b, spd0, plane) {
    const spd1 = Math.hypot(b.vx || 0, b.vz || 0), drop = spd0 - spd1;
    if (drop < 7) return;
    const t = this.towerAt(b.x, b.y + 1, b.z, plane ? 6 : 3.2); if (!t) return;
    const dmg = (drop - 5) * (plane ? 4 : 1.6);
    this.hit(t, dmg, b.x, b.y + 1, b.z);
  }
  // ------------------------------------------------------------ trees (they fly when something crashes near them)
  buildTrees() {
    const r = seeded(4242), C = CITY, list = [];
    for (const [ci, ri] of C.parks) { // parks: full of trees
      const x0 = C.xs[ci] + 9, x1 = C.xs[ci + 1] - 9, z0 = C.zs[ri] + 9, z1 = C.zs[ri + 1] - 9;
      for (let i = 0; i < 34; i++) { const x = x0 + r() * (x1 - x0), z = z0 + r() * (z1 - z0); if (Math.abs(x - (x0 + x1) / 2) < 3 || Math.abs(z - (z0 + z1) / 2) < 3) continue; list.push({ x, z, s: 0.8 + r() * 0.6 }); }
    }
    for (let i = 0; i < C.xs.length; i++) for (let z = C.zs[0] + 14; z < C.zs[C.zs.length - 1] - 8; z += 18) if (!C.zs.some((s) => Math.abs(s - z) < 10)) for (const side of [-1, 1]) list.push({ x: C.xs[i] + side * 7.2, z, s: 0.75 + r() * 0.2 });
    for (let x = C.x0 + 12; x < C.x1 - 8; x += 16) list.push({ x, z: C.z1 - 6, s: 0.9 + r() * 0.3 }); // (along the south fence)
    const trunk = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.22, 0.34, 2.6, 6).translate(0, 1.3, 0), new THREE.MeshLambertMaterial({ color: 0xffffff }), list.length);
    const leaf = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1.9, 0).translate(0, 3.6, 0), new THREE.MeshLambertMaterial({ color: 0xffffff, flatShading: true }), list.length);
    const M = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), v = new THREE.Vector3(), sc = new THREE.Vector3(), cl = new THREE.Color();
    list.forEach((t, i) => {
      t.y = groundAt(t.x, t.z); M.compose(v.set(t.x, t.y, t.z), q.setFromAxisAngle(up, r() * 6.28), sc.set(t.s, t.s, t.s));
      trunk.setMatrixAt(i, M); leaf.setMatrixAt(i, M); trunk.setColorAt(i, cl.set(0x7a5232)); leaf.setColorAt(i, cl.set(0x4fae3e).offsetHSL((r() - 0.5) * 0.05, 0, (r() - 0.5) * 0.12));
      t.refs = [[trunk, i], [leaf, i]]; t.col = addCircle(t.x, t.z, 0.45 * t.s, t.y + 6); addTree(t);
    });
    for (const m of [trunk, leaf]) { m.castShadow = m.receiveShadow = true; m.computeBoundingSphere(); this.scene.add(m); }
    this.trees = list;
  }
  // ------------------------------------------------------------ the fence all around (with 2 gates)
  buildFence() {
    const C = CITY, y = this.y, H = 4.2, b = new Batch(), segs = [];
    const gap = (x, z) => C.gates.some((g) => Math.hypot(g.x - x, g.z - z) < 8);
    const sides = [[C.x0, C.z0, C.x1, C.z0], [C.x1, C.z0, C.x1, C.z1], [C.x1, C.z1, C.x0, C.z1], [C.x0, C.z1, C.x0, C.z0]];
    for (const [ax, az, bx, bz] of sides) {
      const L = Math.hypot(bx - ax, bz - az), n = Math.ceil(L / 6), yaw = Math.atan2(bx - ax, bz - az);
      let run = null;
      for (let i = 0; i <= n; i++) {
        const k = i / n, x = ax + (bx - ax) * k, z = az + (bz - az) * k, g = groundAt(x, z);
        if (gap(x, z)) { if (run) { segs.push(run); run = null; } continue; }
        b.at(x, g, z, yaw); b.cyl(0.09, H + 0.3, 0, 0, 0, 0x8a9098, 6);
        if (!run) run = { x0: x, z0: z, y: g, yaw }; run.x1 = x; run.z1 = z;
      }
      if (run) segs.push(run);
    }
    // chain-link panels (a see-through diamond pattern), + a rail on top and the colliders (planes fly over)
    const c = document.createElement("canvas"); c.width = c.height = 32; const g2 = c.getContext("2d"); g2.strokeStyle = "#c9cfd6"; g2.lineWidth = 2;
    g2.beginPath(); g2.moveTo(0, 16); g2.lineTo(16, 0); g2.lineTo(32, 16); g2.lineTo(16, 32); g2.closePath(); g2.stroke();
    const tex = new THREE.CanvasTexture(c); tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    for (const s of segs) {
      const L = Math.hypot(s.x1 - s.x0, s.z1 - s.z0); if (L < 1) continue;
      const t = tex.clone(); t.needsUpdate = true; t.repeat.set(L / 0.9, H / 0.9);
      const m = new THREE.Mesh(new THREE.PlaneGeometry(L, H), new THREE.MeshLambertMaterial({ map: t, transparent: true, alphaTest: 0.3, side: THREE.DoubleSide }));
      m.position.set((s.x0 + s.x1) / 2, s.y + H / 2, (s.z0 + s.z1) / 2); m.rotation.y = s.yaw + Math.PI / 2; this.root.add(m);
      b.at((s.x0 + s.x1) / 2, s.y, (s.z0 + s.z1) / 2, s.yaw); b.box(0.12, 0.12, L, 0, H, 0, 0x8a9098); b.box(0.08, 0.08, L, 0, H * 0.5, 0, 0x8a9098);
      const o = addBox((s.x0 + s.x1) / 2, (s.z0 + s.z1) / 2, 0.25, L / 2, s.yaw, s.y + H); o.real = true;
    }
    // the gates: big arches with the city's name
    for (const gt of C.gates) {
      const g = groundAt(gt.x, gt.z), yaw = gt.z > C.z1 - 2 ? 0 : Math.PI / 2;
      b.at(gt.x, g, gt.z, yaw);
      for (const s of [-1, 1]) { b.box(1.2, 10, 1.2, s * 8, 0, 0, 0x30343c); b.post(s * 8, 0, 0.8, 10); }
      b.box(17.2, 1.8, 1.2, 0, 9, 0, 0x30343c);
      sign(this.root, "CRASH CITY", 14, 1.6, gt.x + Math.sin(yaw) * 0.7, g + 9.9, gt.z + Math.cos(yaw) * 0.7, yaw, { bg: "#ff7a1a", fg: "#1a1a1a" });
      sign(this.root, "CRASH CITY", 14, 1.6, gt.x - Math.sin(yaw) * 0.7, g + 9.9, gt.z - Math.cos(yaw) * 0.7, yaw + Math.PI, { bg: "#ff7a1a", fg: "#1a1a1a" });
    }
    b.finish(this.root);
  }
  // ------------------------------------------------------------ the stands outside the fence + the crowd in them
  buildStands() {
    const C = CITY, r = seeded(99), stands = [];
    const add = (x, z, len, yaw) => stands.push({ x, z, len, yaw });
    // south side (facing north into the city), west + east sides (facing in)
    add(455, C.z1 + 9, 90, Math.PI); add(660, C.z1 + 9, 120, Math.PI); add(770, C.z1 + 9, 60, Math.PI);
    add(C.x0 - 9, -580, 100, -Math.PI / 2); add(C.x0 - 9, -760, 100, -Math.PI / 2);
    add(C.x1 + 9, -560, 110, Math.PI / 2); add(C.x1 + 9, -720, 110, Math.PI / 2);
    const b = new Batch(), people = [];
    for (const s of stands) {
      const g = groundAt(s.x, s.z); b.at(s.x, g, s.z, s.yaw);
      // 5 rows of seats going up and back (the front row is next to the fence)
      for (let row = 0; row < 5; row++) {
        b.box(s.len, 0.5 + row * 0.9, 1.5, 0, 0, -row * 1.5, row % 2 ? 0x9aa0aa : 0x8a9098);
        b.box(s.len, 0.12, 1.2, 0, 0.5 + row * 0.9, -row * 1.5 + 0.15, [0xd0302a, 0x2a6ad8, 0xffd23a, 0x3aa04a, 0xff7a1a][row]);
        for (let i = 0; i < s.len / 1.15; i++) {
          if (r() < 0.22) continue;
          const lx = -s.len / 2 + 0.6 + i * 1.15 + (r() - 0.5) * 0.2, lz = -row * 1.5 + 0.1, w = b.world(lx, lz);
          people.push({ x: w.x, z: w.z, y: g + 0.62 + row * 0.9, yaw: s.yaw, shirt: [0xe0203a, 0x2f8ae0, 0xffd23a, 0x8adf3a, 0xff7a1a, 0xffffff, 0x1a1a1e, 0xff5ad8, 0x6a3ad0, 0x2ac0a0][Math.floor(r() * 10)], skin: [0xf2c9a0, 0xd8a47a, 0xa9744e, 0x6b4428][Math.floor(r() * 4)], ph: r() * 6.28, hype: 0, sx: s.x, sz: s.z });
        }
      }
      b.box(s.len, 3, 0.3, 0, 0, -7.6, 0x6a7078); // (the back wall)
      b.solid(0, -3.5, s.len / 2, 4, 5);
      // a banner on the back
      sign(this.root, "CRASH CITY FANS", 16, 1.8, b.world(0, -7.8).x, g + 4.4, b.world(0, -7.8).z, s.yaw + Math.PI, { bg: "#1a1a22", fg: "#ffd23a" });
    }
    b.finish(this.root);
    // the crowd: bodies, heads + arms, drawn together (instanced) so hundreds of them stay fast
    const N = people.length;
    const body = new THREE.InstancedMesh(new THREE.BoxGeometry(0.55, 0.75, 0.32).translate(0, 0.38, 0), new THREE.MeshLambertMaterial({ color: 0xffffff }), N);
    const head = new THREE.InstancedMesh(new THREE.BoxGeometry(0.32, 0.34, 0.32).translate(0, 0.95, 0), new THREE.MeshLambertMaterial({ color: 0xffffff }), N);
    const arms = new THREE.InstancedMesh(new THREE.BoxGeometry(0.75, 0.14, 0.14), new THREE.MeshLambertMaterial({ color: 0xffffff }), N);
    const cl = new THREE.Color();
    people.forEach((p, i) => { body.setColorAt(i, cl.set(p.shirt)); head.setColorAt(i, cl.set(p.skin)); arms.setColorAt(i, cl.set(p.skin)); });
    for (const m of [body, head, arms]) { m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.castShadow = false; m.frustumCulled = false; this.scene.add(m); }
    this.crowd = { people, body, head, arms, M: new THREE.Matrix4(), q: new THREE.Quaternion(), e: new THREE.Euler(), v: new THREE.Vector3(), s: new THREE.Vector3(1, 1, 1), stands, t: 0 };
    this.drawCrowd(0, true);
  }
  cheer(x, z, k = 1, secs = 4) { if (!this.crowd) return; for (const p of this.crowd.people) { const d = Math.hypot(p.x - x, p.z - z); if (d < 380) p.hype = Math.max(p.hype, secs * k * (1 - d / 420)); } if (k > 0.5 && Math.random() < 0.5) setTimeout(() => SFX.cheer && SFX.cheer(), 250); }
  drawCrowd(dt, all) {
    const C = this.crowd, me = this.api.me(), { M, q, e, v, s } = C; C.t += dt;
    let changed = false;
    C.people.forEach((p, i) => {
      if (p.hype > 0) p.hype -= dt;
      if (!all && (p.hype <= 0 && p.still) ) return;
      if (!all && Math.abs(p.x - me.x) > 260 && Math.abs(p.z - me.z) > 260) return;
      const h = p.hype > 0, bounce = h ? Math.abs(Math.sin(C.t * 9 + p.ph)) * 0.45 : Math.sin(C.t * 1.5 + p.ph) * 0.02;
      e.set(0, p.yaw + (h ? Math.sin(C.t * 4 + p.ph) * 0.3 : 0), 0); q.setFromEuler(e);
      M.compose(v.set(p.x, p.y + bounce, p.z), q, s); C.body.setMatrixAt(i, M); C.head.setMatrixAt(i, M);
      // arms: up over the head (cheering!) or down at the sides
      const ay = h ? 1.35 + Math.sin(C.t * 12 + p.ph) * 0.08 : 0.55;
      e.set(0, p.yaw, h ? Math.sin(C.t * 10 + p.ph) * 0.4 : 0); q.setFromEuler(e); M.compose(v.set(p.x, p.y + bounce + ay, p.z), q, s); C.arms.setMatrixAt(i, M);
      p.still = !h; changed = true;
    });
    if (changed) for (const m of [C.body, C.head, C.arms]) m.instanceMatrix.needsUpdate = true;
  }
  // ------------------------------------------------------------ the air base (runway, apron, hangars, the plane shop)
  buildAirBase() {
    const C = CITY, R = C.runway, A = C.apron, y = this.y, flat = (x0, x1, z0, z1, color, lift) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0, z1 - z0), new THREE.MeshLambertMaterial({ color, polygonOffset: true, polygonOffsetFactor: -1 - lift, polygonOffsetUnits: -1 - lift })); m.rotation.x = -Math.PI / 2; m.position.set((x0 + x1) / 2, y + 0.05 + lift * 0.01, (z0 + z1) / 2); m.receiveShadow = true; this.root.add(m); };
    flat(R.x0, R.x1, R.z0, R.z1, 0x34363b, 0); flat(A.x0, A.x1, A.z0, A.z1, 0x74777c, 0);
    const zc = (R.z0 + R.z1) / 2;
    for (let x = R.x0 + 40; x < R.x1 - 40; x += 26) flat(x, x + 13, zc - 0.4, zc + 0.4, 0xf2f2f0, 2);
    for (const z of [R.z0 + 0.8, R.z1 - 0.8]) flat(R.x0 + 3, R.x1 - 3, z - 0.25, z + 0.25, 0xf2f2f0, 2);
    for (const xa of [R.x0 + 5, R.x1 - 25]) for (let i = 0; i < 6; i++) flat(xa, xa + 20, R.z0 + 2.5 + i * 3.8, R.z0 + 4.3 + i * 3.8, 0xf2f2f0, 2);
    // YOUR hangar (west) + the plane shop (middle) + the Air Patrol hangar (east, where the fighter jets wait)
    this.hangarAt = { x: 470, z: -809, w: 44, d: 22 }; this.shopAt = { x: 560, z: -809, w: 30, d: 20 };
    this.hangar(this.hangarAt, "YOUR HANGAR", 0x8a9099, "#2a6ad8");
    this.hangar(this.shopAt, "SKY HIGH PLANE SHOP", 0xd8dce2, "#e0a020");
    this.hangar({ x: 720, z: -809, w: 50, d: 22 }, "AIR PATROL", 0x4a5a4a, "#3a6a3a");
    // the control tower
    const b = new Batch(); b.at(640, y, -806);
    b.box(5, 22, 5, 0, 0, 0, 0xe4e2dc); b.box(8, 0.6, 8, 0, 22, 0, 0x4a4f57); b.box(7.4, 3.4, 7.4, 0, 22.6, 0, 0x2a4a6a, "glass"); b.box(8.4, 0.7, 8.4, 0, 26, 0, 0x4a4f57); b.ball(0.45, 0, 27.2, 0, 0xff3a2a, "glow");
    b.finish(this.root); const tc = addBox(640, -806, 2.8, 2.8, 0, y + 27); tc.real = true;
  }
  hangar(H, text, roofColor, signBg) {
    const g = new THREE.Group(), y = this.y; g.position.set(H.x, y, H.z); this.root.add(g);
    const lam = (c, o = {}) => new THREE.MeshLambertMaterial({ color: c, ...o }), steel = lam(0xb8bec6), red = lam(0xc8342c);
    const wall = (w, h, d, x, yy, z, m) => { const q = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); q.position.set(x, yy, z); q.castShadow = q.receiveShadow = true; g.add(q); };
    const Hh = 8;
    wall(H.w, Hh, 0.4, 0, Hh / 2, H.d / 2, steel); for (const s of [-1, 1]) wall(0.4, Hh, H.d, s * H.w / 2, Hh / 2, 0, steel);
    const roof = new THREE.Mesh(new THREE.CylinderGeometry(H.w / 2 + 0.3, H.w / 2 + 0.3, H.d + 0.6, 20, 1, true, -Math.PI / 2, Math.PI), lam(roofColor, { side: THREE.DoubleSide }));
    roof.rotation.x = -Math.PI / 2; roof.scale.set(1, 1, 0.3); roof.position.y = Hh; roof.castShadow = true; g.add(roof);
    wall(H.w + 0.6, 1.0, 0.5, 0, Hh + 0.2, -H.d / 2 - 0.1, red);
    wall(H.w - 1, 0.06, H.d - 1, 0, 0.06, 0, lam(0x4a4f57));
    sign(g, text, Math.min(H.w - 4, text.length * 1.3), 2.2, 0, Hh + 2.2, -H.d / 2 - 0.4, Math.PI, { bg: signBg, fg: "#ffffff" });
    for (const o of [addBox(H.x, H.z + H.d / 2, H.w / 2, 0.4, 0, y + 14), ...[-1, 1].map((s) => addBox(H.x + s * H.w / 2, H.z, 0.4, H.d / 2, 0, y + 14))]) o.real = true;
    return g;
  }
  // ------------------------------------------------------------ the Fight Plaza (benches, a fountain, a sign)
  buildPlaza() {
    const C = CITY, [ci, ri] = C.plaza, x = (C.xs[ci] + C.xs[ci + 1]) / 2, z = (C.zs[ri] + C.zs[ri + 1]) / 2, b = new Batch();
    this.plaza = { x, z };
    b.at(x, this.y, z); b.cyl(6, 0.8, 0, 0, 0, 0x9aa0aa, 20); b.cyl(5.4, 0.2, 0, 0.8, 0, 0x4ab0e0, 20); b.cyl(0.6, 3, 0, 0, 0, 0xc8ccd4, 10); b.post(0, 0, 6, 1);
    for (let i = 0; i < 8; i++) { const a = (i / 8) * 6.283; b.box(3, 0.5, 0.8, Math.cos(a) * 14, 0, Math.sin(a) * 14, 0x9a6a3a, "solid", -a); }
    b.finish(this.root);
    sign(this.root, "👊 FIGHT PLAZA 👊", 12, 2, x, this.y + 6, z + 22, 0, { bg: "#ff3a5a", fg: "#ffffff" });
  }
  // ------------------------------------------------------------ every step
  update(dt) {
    this.t += dt; const me = this.api.me(), fx = this.api.fx, dark = this.api.dark ? this.api.dark() : 0;
    for (const m of this.mats) m.emissive.setScalar(dark * 0.9);
    this.smokeT -= dt; const puff = this.smokeT <= 0; if (puff) this.smokeT = 0.12;
    for (const t of this.towers) {
      if (t.state === "ok") {
        if (!puff || Math.abs(me.x - t.x) > 400 || Math.abs(me.z - t.z) > 400) continue;
        const k = t.hp / t.max;
        // smoke from the holes (black + thick when it's badly hurt), fire flickers
        if (k < 0.75 && t.holes.length) for (let j = 0; j < t.holes.length; j += 2) if (Math.random() < (k < 0.4 ? 0.7 : 0.25)) { const h = t.holes[j]; fx.puff(t.x + h.position.x, t.y0 + h.position.y + 1, t.z + h.position.z, rnd(-0.6, 0.6), 2.5 + Math.random() * 2, rnd(-0.6, 0.6), 1.2 + (1 - k) * 2.2, k < 0.4 ? 0x2a2624 : 0x6a6a6a, 3, 2.6); }
        for (const f of t.fires) { const s = f.userData.s || (f.userData.s = f.scale.x); f.scale.set(s * rnd(0.8, 1.1), s * rnd(0.8, 1.4), s * rnd(0.8, 1.1)); }
      } else if (t.state === "falling") {
        // the tower sinks into its own dust cloud, leaning over a bit, while chunks rain down
        t.fallT += dt; const k = clamp(t.fallT / 4.2, 0, 1), e = k * k;
        t.g.position.y = t.y0 - t.h * e; t.g.rotation.x = t.tilt[0] * 0.12 * e; t.g.rotation.z = t.tilt[1] * 0.12 * e;
        t.g.position.x = t.x + Math.sin(this.t * 40) * 0.25 * (1 - k);
        if (Math.random() < 0.6) { const a = rnd(0, 6.283), rr = Math.max(t.hx, t.hz) * rnd(0.8, 1.6); fx.puff(t.x + Math.cos(a) * rr, t.y0 + rnd(0, 6), t.z + Math.sin(a) * rr, Math.cos(a) * 6, rnd(1, 4), Math.sin(a) * 6, rnd(3, 6), 0xb0a898, 3.5, 2.2); }
        if (Math.random() < 0.25) this.api.crash.chunks2(t.x + rnd(-t.hx, t.hx), t.y0 + Math.max(2, t.h * (1 - e)), t.z + rnd(-t.hz, t.hz), 3, STYLES[t.style].chunk, 9, 1.4);
        if (k >= 1) {
          t.state = "down"; t.downT = 0; t.g.visible = false; this.rubble(t);
          this.impact(t.x, t.y0 + 4, t.z, Math.max(t.hx, t.hz) + 16, "collapse");
          for (let i = 0; i < 16; i++) { const a = rnd(0, 6.283); fx.puff(t.x + Math.cos(a) * t.hx, t.y0 + 2, t.z + Math.sin(a) * t.hz, Math.cos(a) * 9, rnd(0.5, 2), Math.sin(a) * 9, rnd(4, 7), 0xb8b0a0, 5, 2.5); }
        }
      } else if (t.state === "down") {
        t.downT += dt;
        if (t.downT > 240 && Math.hypot(me.x - t.x, me.z - t.z) > 260) this.rebuild(t); // (the builders put it back up)
      }
    }
    if (this.crowd && Math.abs(me.x - 600) < 700 && Math.abs(me.z + 680) < 700) this.drawCrowd(dt, false);
  }
  // for the fighter jet's missiles (jets.js): standing towers make good ground targets
  targets() { const out = []; for (const t of this.towers) if (t.state === "ok") out.push({ kind: "tower", ref: t, x: t.x, y: t.y0 + t.h * 0.6, z: t.z, r: Math.max(t.hx, t.hz) }); return out; }
  info() { return { towers: this.towers.length, standing: this.towers.filter((t) => t.state === "ok").length, people: this.crowd ? this.crowd.people.length : 0, trees: this.trees.length, collapses: this.collapses || 0 }; }
}
