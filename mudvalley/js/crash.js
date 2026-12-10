// MUD VALLEY RP: 💥 crash physics. When a plane slams into the ground (or a missile goes off), the trees close by get
// ripped out of the ground and go FLYING (spinning, tumbling, landing on their sides), and chunks of stuff fly around.
// Knocked-over trees stand back up after a while, once you're far away (so you never see them pop back).
// Used by main.js (plane crashes), city.js (building hits) and jets.js (missiles).
import * as THREE from "/create/vendor/three.module.js";
import { groundAt } from "./terrain.js";
import { treesNear } from "./world.js";

const rnd = (a, b) => a + Math.random() * (b - a);
const M4 = new THREE.Matrix4(), ZERO = new THREE.Matrix4().makeScale(0, 0, 0), P = new THREE.Vector3(), Q = new THREE.Quaternion(), SC = new THREE.Vector3();
const near = [];
const MAX_FLY = 70; // (most trees in the air at once)
const COLORS = new Map(); // (one material per tree shape, colored like the forest)

function matFor(mesh) {
  if (COLORS.has(mesh.geometry)) return COLORS.get(mesh.geometry);
  let col = 0x2f8a3c; if (mesh.instanceColor) { const c = new THREE.Color(); mesh.getColorAt(0, c); col = c.getHex(); }
  const m = new THREE.MeshLambertMaterial({ color: col, flatShading: true, vertexColors: !!mesh.geometry.attributes.color });
  COLORS.set(mesh.geometry, m); return m;
}

export class Crash {
  constructor(scene) { this.scene = scene; this.fly = []; this.down = []; this.chunks = []; this.t = 0; }
  // a big hit at (x, y, z): every tree within r goes flying, harder the closer it is (power ~ 1)
  uproot(x, y, z, r, power = 1) {
    let n = 0;
    for (const t of treesNear(x, z, r, near)) {
      if (t.gone || this.fly.length >= MAX_FLY) continue;
      if (Math.abs((t.y || 0) - y) > r) continue;
      this.launch(t, x, z, r, power); n++;
    }
    return n;
  }
  launch(t, x, z, r, power) {
    t.gone = true;
    const g = new THREE.Group(); g.position.set(t.x, t.y, t.z); t.saved = [];
    for (const [m, i] of t.refs) {
      m.getMatrixAt(i, M4); t.saved.push(M4.clone());
      M4.decompose(P, Q, SC);
      const piece = new THREE.Mesh(m.geometry, matFor(m)); piece.position.set(P.x - t.x, P.y - t.y, P.z - t.z); piece.quaternion.copy(Q); piece.scale.copy(SC); piece.castShadow = true;
      g.add(piece);
      m.setMatrixAt(i, ZERO); m.instanceMatrix.needsUpdate = true;
    }
    if (t.col) { t.colTop = t.col.top; t.col.top = -1e9; } // (you can drive through the hole it left)
    this.scene.add(g);
    const dx = t.x - x, dz = t.z - z, d = Math.hypot(dx, dz) || 1, k = Math.max(0.25, 1 - d / r) * power;
    const sp = rnd(10, 22) * k + 4;
    this.fly.push({ t, g, vx: (dx / d) * sp, vz: (dz / d) * sp, vy: rnd(9, 20) * k + 5, ax: rnd(-4, 4) * k, az: rnd(-4, 4) * k, ay: rnd(-2, 2), life: 0 });
  }
  // little bits flying off (concrete, glass, metal): drawn as small boxes that bounce and then fade
  chunks2(x, y, z, n, color = 0x9a9a9a, speed = 14, size = 0.8) {
    if (!this.box) this.box = new THREE.BoxGeometry(1, 1, 1);
    for (let i = 0; i < n && this.chunks.length < 160; i++) {
      const s = size * rnd(0.4, 1.3), m = new THREE.Mesh(this.box, new THREE.MeshLambertMaterial({ color: new THREE.Color(color).offsetHSL(0, 0, rnd(-0.08, 0.08)) }));
      m.scale.set(s, s * rnd(0.5, 1.2), s); m.position.set(x + rnd(-1, 1), y + rnd(-1, 1), z + rnd(-1, 1)); m.castShadow = true; this.scene.add(m);
      const a = rnd(0, 6.283), up = rnd(0.2, 1);
      this.chunks.push({ m, vx: Math.cos(a) * speed * rnd(0.3, 1), vz: Math.sin(a) * speed * rnd(0.3, 1), vy: speed * up, sx: rnd(-6, 6), sz: rnd(-6, 6), life: 0, max: rnd(5, 9) });
    }
  }
  update(dt, me) {
    this.t += dt;
    for (let i = this.fly.length - 1; i >= 0; i--) {
      const f = this.fly[i], g = f.g; f.life += dt;
      f.vy -= 22 * dt; g.position.x += f.vx * dt; g.position.y += f.vy * dt; g.position.z += f.vz * dt;
      g.rotation.x += f.ax * dt; g.rotation.z += f.az * dt; g.rotation.y += f.ay * dt;
      const gy = groundAt(g.position.x, g.position.z);
      if (g.position.y <= gy && f.vy < 0) {
        g.position.y = gy;
        if (f.vy < -7 && f.life < 6) { f.vy *= -0.3; f.vx *= 0.55; f.vz *= 0.55; f.ax *= 0.5; f.az *= 0.5; } // (a bounce)
        else { // it lands on its side and stays there
          const side = Math.abs(g.rotation.x) > Math.abs(g.rotation.z) ? "x" : "z";
          g.rotation[side] = Math.sign(g.rotation[side] || 1) * Math.PI / 2; g.rotation[side === "x" ? "z" : "x"] *= 0.2;
          this.fly.splice(i, 1); this.down.push({ t: f.t, g, life: 0 });
        }
      }
    }
    // trees lying around stand back up after a while, but only when you're far away
    for (let i = this.down.length - 1; i >= 0; i--) {
      const d = this.down[i]; d.life += dt;
      if (d.life > 70 && (Math.hypot(me.x - d.t.x, me.z - d.t.z) > 160 || d.life > 400)) { this.restore(d.t); this.scene.remove(d.g); this.down.splice(i, 1); }
    }
    for (let i = this.chunks.length - 1; i >= 0; i--) {
      const c = this.chunks[i], m = c.m; c.life += dt;
      c.vy -= 22 * dt; m.position.x += c.vx * dt; m.position.y += c.vy * dt; m.position.z += c.vz * dt; m.rotation.x += c.sx * dt; m.rotation.z += c.sz * dt;
      const gy = groundAt(m.position.x, m.position.z) + m.scale.y / 2;
      if (m.position.y < gy) { m.position.y = gy; c.vy = Math.abs(c.vy) > 4 ? -c.vy * 0.35 : 0; c.vx *= 0.6; c.vz *= 0.6; c.sx *= 0.5; c.sz *= 0.5; }
      if (c.life > c.max) { m.scale.multiplyScalar(0.9); if (m.scale.x < 0.05) { this.scene.remove(m); m.material.dispose(); this.chunks.splice(i, 1); } }
    }
  }
  restore(t) {
    t.refs.forEach(([m, i], k) => { m.setMatrixAt(i, t.saved[k]); m.instanceMatrix.needsUpdate = true; });
    if (t.col) t.col.top = t.colTop; t.gone = false;
  }
  info() { return { flying: this.fly.length, down: this.down.length, chunks: this.chunks.length }; }
}
