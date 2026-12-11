// THE TINKER: the villain. A tall wind-up caretaker made of brass and string, with a cracked porcelain face, a bowler
// hat and a big winding key turning in his back. The model is built here from simple shapes (original design).
// TinkerBrain is his AI; only the lobby's host runs it and sends where he is to everyone else.
import * as THREE from "/create/vendor/three.module.js";
import { CELL } from "./maps.js";

const std = (c, o) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.7, ...(o || {}) });

export function makeTinker() {
  const g = new THREE.Group();
  const coat = std("#1f2a22"), trim = std("#c9a227", { metalness: 0.75, roughness: 0.3 }), pants = std("#18161a"), porcelain = std("#e9e2d6", { roughness: 0.35 });
  const brass = std("#b08a2a", { metalness: 0.8, roughness: 0.3 }), boot = std("#120c08");
  const M = (geo, m, x, y, z, parent) => { const me = new THREE.Mesh(geo, m); me.position.set(x, y, z); (parent || g).add(me); return me; };
  const pivot = (x, y, z, parent) => { const p = new THREE.Group(); p.position.set(x, y, z); (parent || g).add(p); return p; };
  const body = pivot(0, 0, 0);
  // legs (long + thin, with brass knee joints)
  const legL = pivot(-0.17, 1.35, 0, body), legR = pivot(0.17, 1.35, 0, body);
  for (const L of [legL, legR]) {
    M(new THREE.CylinderGeometry(0.075, 0.06, 0.7, 8), pants, 0, -0.35, 0, L);
    M(new THREE.SphereGeometry(0.08, 8, 6), brass, 0, -0.7, 0, L);
    M(new THREE.CylinderGeometry(0.06, 0.05, 0.6, 8), pants, 0, -1.0, 0, L);
    M(new THREE.BoxGeometry(0.16, 0.1, 0.34), boot, 0, -1.3, 0.07, L);
  }
  // the long coat + body
  M(new THREE.CylinderGeometry(0.26, 0.36, 1.05, 10), coat, 0, 1.55, 0, body);
  M(new THREE.CylinderGeometry(0.3, 0.26, 0.3, 10), coat, 0, 2.15, 0, body);
  for (let i = 0; i < 4; i++) M(new THREE.SphereGeometry(0.035, 6, 4), trim, 0, 1.3 + i * 0.2, 0.3 - i * 0.012, body);
  M(new THREE.BoxGeometry(0.62, 0.05, 0.05), trim, 0, 1.25, 0.25, body).rotation.x = -0.15;
  // the winding key in his back
  const key = pivot(0, 1.85, -0.3, body);
  M(new THREE.CylinderGeometry(0.035, 0.035, 0.35, 8), brass, 0, 0, -0.15, key).rotation.x = Math.PI / 2;
  for (const s of [-1, 1]) { const w = M(new THREE.TorusGeometry(0.14, 0.035, 8, 16), brass, s * 0.16, 0, -0.33, key); w.rotation.y = Math.PI / 2; }
  // arms (too long), hanging past the knees, big three-fingered brass hands
  const armL = pivot(-0.36, 2.2, 0, body), armR = pivot(0.36, 2.2, 0, body);
  for (const [A, s] of [[armL, -1], [armR, 1]]) {
    M(new THREE.CylinderGeometry(0.06, 0.05, 0.75, 8), coat, 0, -0.37, 0, A);
    M(new THREE.SphereGeometry(0.065, 8, 6), brass, 0, -0.76, 0, A);
    const fore = pivot(0, -0.76, 0, A); A.userData.fore = fore;
    M(new THREE.CylinderGeometry(0.045, 0.04, 0.7, 8), std("#0e0e10"), 0, -0.35, 0, fore);
    M(new THREE.BoxGeometry(0.16, 0.14, 0.08), brass, 0, -0.74, 0, fore);
    for (let i = 0; i < 3; i++) { const f = M(new THREE.CylinderGeometry(0.02, 0.015, 0.26, 5), brass, (i - 1) * 0.05, -0.9, 0.02, fore); f.rotation.x = 0.2; }
  }
  // head: a cracked porcelain face, glassy amber eyes, a too-wide painted smile, bowler hat
  const head = pivot(0, 2.45, 0.02, body);
  M(new THREE.CylinderGeometry(0.05, 0.05, 0.16, 8), brass, 0, -0.08, 0, head);
  const face = M(new THREE.SphereGeometry(0.22, 18, 14), porcelain, 0, 0.17, 0, head); face.scale.set(0.9, 1.15, 0.95);
  const c = document.createElement("canvas"); c.width = c.height = 256; const x = c.getContext("2d");
  x.fillStyle = "#e9e2d6"; x.fillRect(0, 0, 256, 256);
  x.fillStyle = "rgba(220,90,90,0.5)"; x.beginPath(); x.arc(70, 150, 20, 0, 7); x.arc(186, 150, 20, 0, 7); x.fill(); // painted cheeks
  x.strokeStyle = "#1a0a08"; x.lineWidth = 7; x.lineCap = "round"; x.beginPath(); x.moveTo(52, 168); x.quadraticCurveTo(128, 232, 204, 168); x.stroke(); // the smile
  for (let i = 0; i < 9; i++) { const t = 0.12 + i * 0.095, sx = 52 + (204 - 52) * t, sy = 168 + Math.sin(t * Math.PI) * 30; x.lineWidth = 3; x.beginPath(); x.moveTo(sx, sy - 9); x.lineTo(sx, sy + 9); x.stroke(); } // stitches
  x.lineWidth = 2; x.strokeStyle = "#3a2a22"; x.beginPath(); x.moveTo(150, 10); x.lineTo(160, 60); x.lineTo(142, 90); x.lineTo(156, 120); x.stroke(); // a crack
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
  face.material = std("#ffffff", { map: tex, roughness: 0.35, emissive: new THREE.Color("#8a8070"), emissiveMap: tex, emissiveIntensity: 0.35 }); // (his pale face glows a little in the dark)
  face.rotation.y = -Math.PI / 2; // (the drawing's middle faces forward)
  const eyeM = new THREE.MeshStandardMaterial({ color: "#ffb21a", emissive: new THREE.Color("#ff8a00"), emissiveIntensity: 2.2, roughness: 0.1 });
  const eyes = [];
  for (const s of [-1, 1]) {
    M(new THREE.SphereGeometry(0.065, 10, 8), std("#0a0a0a"), s * 0.08, 0.22, 0.16, head);
    eyes.push(M(new THREE.SphereGeometry(0.038, 10, 8), eyeM, s * 0.08, 0.22, 0.2, head));
  }
  M(new THREE.CylinderGeometry(0.3, 0.3, 0.025, 18), std("#121212"), 0, 0.42, 0, head);
  M(new THREE.CylinderGeometry(0.15, 0.17, 0.18, 16), std("#121212"), 0, 0.52, 0, head);
  M(new THREE.CylinderGeometry(0.152, 0.152, 0.04, 16), std("#5a1a1a"), 0, 0.46, 0, head);
  const glow = new THREE.PointLight("#ff9a2a", 4, 5, 1.5); glow.position.set(0, 2.65, 0.4); g.add(glow);
  g.userData = { legL, legR, armL, armR, head, key, eyes, body, glow, t: 0 };
  return g;
}

// speed in m/s; mode: "sleep" (slumped), "chase" (arms reaching), others = walking
export function animateTinker(g, dt, speed, mode) {
  const u = g.userData;
  u.t += dt * (2 + speed * 1.9);
  const sw = Math.min(0.75, speed * 0.17), s = Math.sin(u.t);
  u.legL.rotation.x = s * sw; u.legR.rotation.x = -s * sw;
  u.key.rotation.z += dt * (mode === "chase" ? 9 : mode === "sleep" ? 0 : 2.5);
  if (mode === "sleep") {
    u.body.rotation.x = 0.35; u.head.rotation.x = 0.6; u.armL.rotation.x = u.armR.rotation.x = 0.1; u.body.position.y = -0.15;
  } else if (mode === "chase") {
    u.body.rotation.x = 0.22; u.body.position.y = Math.abs(s) * 0.05; u.head.rotation.x = -0.25;
    u.armL.rotation.x = -1.25 + s * 0.15; u.armR.rotation.x = -1.25 - s * 0.15; u.armL.userData.fore.rotation.x = u.armR.userData.fore.rotation.x = -0.3;
    u.head.rotation.z = Math.sin(u.t * 2.7) * 0.12;
  } else {
    u.body.rotation.x = 0.08; u.body.position.y = Math.abs(s) * 0.03; u.head.rotation.x = 0;
    u.armL.rotation.x = -s * sw * 0.8; u.armR.rotation.x = s * sw * 0.8; u.armL.userData.fore.rotation.x = u.armR.userData.fore.rotation.x = -0.15;
    u.head.rotation.z = Math.random() < 0.01 ? (Math.random() - 0.5) * 0.8 : u.head.rotation.z * 0.95; // (a twitch now and then)
  }
  const eyeI = mode === "chase" ? 3.5 : mode === "sleep" ? 0.2 : 2.2;
  for (const e of u.eyes) e.material.emissiveIntensity = eyeI;
  u.glow.intensity = mode === "sleep" ? 0.3 : mode === "chase" ? 7 : 4;
}

// ---------------------------------------------------------------- his brain (the host runs this)
// players: [{id, x, z, alive, hidden, closet}] in metres. Returns {caught: player id} when he gets someone.
export class TinkerBrain {
  constructor(world, spawn, opts) {
    this.w = world; this.x = world.wx(spawn.x); this.z = world.wz(spawn.y); this.yaw = 0;
    this.mode = "sleep"; this.sleep = opts.wake || 15; this.mul = opts.speed || 1;
    this.path = []; this.pathT = 0; this.target = null; this.lastSeen = null; this.searchT = 0; this.stun = 0; this.speed = 0;
    this.chasing = 0; this.pull = null; this.boost = 0;
  }
  free(cx, cy) { const c = this.w.cell(cx, cy); return !!c && !c.solid; } // (doors never stop him)
  cellOf(x, z) { return [Math.floor(x / CELL), Math.floor(z / CELL)]; }
  bfs(tx, ty) { // a path of cells from where he is to (tx, ty)
    const W = this.w.W, [sx, sy] = this.cellOf(this.x, this.z);
    if (!this.free(tx, ty)) return null;
    const prev = new Int32Array(W * this.w.H).fill(-1), start = sy * W + sx, goal = ty * W + tx;
    const q = [start]; prev[start] = start;
    for (let qi = 0; qi < q.length; qi++) {
      const i = q[qi]; if (i === goal) break;
      const x = i % W, y = (i / W) | 0;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = x + dx, ny = y + dy, ni = ny * W + nx;
        if (nx < 0 || ny < 0 || nx >= W || ny >= this.w.H || prev[ni] !== -1 || !this.free(nx, ny)) continue;
        prev[ni] = i; q.push(ni);
      }
    }
    if (prev[goal] === -1) return null;
    const out = [];
    for (let i = goal; i !== start; i = prev[i]) out.push([i % W, (i / W) | 0]);
    return out.reverse();
  }
  // can he see the point (x, z)? (walls, props and closed doors block his view)
  sees(x, z) {
    const dx = x - this.x, dz = z - this.z, d = Math.hypot(dx, dz), n = Math.ceil(d / 0.4);
    for (let i = 1; i < n; i++) {
      const px = this.x + (dx * i) / n, pz = this.z + (dz * i) / n, [cx, cy] = this.cellOf(px, pz), c = this.w.cell(cx, cy);
      if (!c || (c.solid && !c.prop)) return false;
      if (c.door >= 0 && this.w.doors[c.door].open < 0.5) return false;
    }
    return true;
  }
  hear(x, z) { if (this.mode === "patrol" || this.mode === "search") { this.mode = "search"; this.goTo(x, z); this.searchT = 7; } }
  goTo(x, z) { const [tx, ty] = this.cellOf(x, z); this.path = this.bfs(tx, ty) || []; }
  randomSpot(players) {
    const W = this.w.W, H = this.w.H;
    const alive = players.filter((p) => p.alive);
    for (let tries = 0; tries < 60; tries++) {
      let x, y;
      if (alive.length && Math.random() < 0.45) { const p = alive[(Math.random() * alive.length) | 0]; [x, y] = this.cellOf(p.x, p.z); x += Math.round((Math.random() - 0.5) * 12); y += Math.round((Math.random() - 0.5) * 12); }
      else { x = (Math.random() * W) | 0; y = (Math.random() * H) | 0; }
      const c = this.w.cell(x, y);
      if (c && !c.solid && !c.out) { const p = this.bfs(x, y); if (p && p.length > 2) return p; }
    }
    return [];
  }
  update(dt, players) {
    let caught = 0;
    if (this.mode === "sleep") { this.sleep -= dt; this.speed = 0; if (this.sleep <= 0) { this.mode = "patrol"; this.path = []; } return { caught }; }
    if (this.stun > 0) { this.stun -= dt; this.speed = 0; if (this.stun <= 0) { this.mode = "patrol"; this.path = []; } return { caught }; }
    // look for players
    let best = null, bestD = 1e9;
    for (const p of players) {
      if (!p.alive) continue;
      const d = Math.hypot(p.x - this.x, p.z - this.z);
      if (p.hidden) { // hid right in front of him? he saw that.
        if (this.chasing === p.id && d < 5 && !this.pull) this.pull = p;
        continue;
      }
      const ang = Math.abs(((Math.atan2(p.x - this.x, p.z - this.z) - this.yaw + Math.PI * 3) % (Math.PI * 2)) - Math.PI);
      const inView = (d < 20 && ang < 1.25) || d < 4.5 || (this.chasing === p.id && d < 26);
      if (inView && d < bestD && this.sees(p.x, p.z)) { best = p; bestD = d; }
    }
    if (this.pull && !this.pull.hidden) this.pull = null;
    if (this.pull) { // walk to the closet and drag them out
      this.mode = "chase";
      this.pathT -= dt;
      if (this.pathT <= 0) { this.pathT = 0.4; const c = this.w.closets[this.pull.closet]; if (c) this.path = this.bfs(c.x + c.face.dx, c.y + c.face.dy) || []; }
      if (!this.path.length) { caught = this.pull.id; this.pull = null; }
    } else if (best) {
      this.mode = "chase"; this.chasing = best.id; this.lastSeen = { x: best.x, z: best.z };
      this.pathT -= dt;
      if (this.pathT <= 0) { this.pathT = 0.25; this.goTo(best.x, best.z); }
      if (bestD < 1.15) caught = best.id;
    } else if (this.mode === "chase") { // lost them: go where he saw them last, then look around
      this.mode = "search"; this.chasing = 0; this.searchT = 8;
      if (this.lastSeen) this.goTo(this.lastSeen.x, this.lastSeen.z);
    } else if (this.mode === "search") {
      this.searchT -= dt;
      if (this.searchT <= 0) { this.mode = "patrol"; this.path = []; }
      else if (!this.path.length) { const [cx, cy] = this.cellOf(this.x, this.z); for (let i = 0; i < 10 && !this.path.length; i++) { const nx = cx + ((Math.random() * 9) | 0) - 4, ny = cy + ((Math.random() * 9) | 0) - 4; if (this.free(nx, ny)) this.path = this.bfs(nx, ny) || []; } }
    } else if (!this.path.length) this.path = this.randomSpot(players);
    if (caught) { this.mode = "stun"; this.stun = 3.2; this.chasing = 0; this.path = []; this.speed = 0; return { caught }; }
    // walk the path
    const sp = (this.mode === "chase" ? 4.35 : this.mode === "search" ? 3.1 : 2.4) * this.mul * (1 + this.boost);
    let move = sp * dt;
    while (move > 0 && this.path.length) {
      const [cx, cy] = this.path[0], tx = this.w.wx(cx), tz = this.w.wz(cy);
      const dx = tx - this.x, dz = tz - this.z, d = Math.hypot(dx, dz);
      if (d < 0.05) { this.path.shift(); continue; }
      const step = Math.min(move, d); this.x += (dx / d) * step; this.z += (dz / d) * step; move -= step;
      const want = Math.atan2(dx, dz); let dy = want - this.yaw; while (dy > Math.PI) dy -= Math.PI * 2; while (dy < -Math.PI) dy += Math.PI * 2;
      this.yaw += dy * Math.min(1, dt * 10);
      if (d - step < 0.05) this.path.shift();
    }
    if (this.mode === "chase" && best && !this.path.length) { // in the same cell: close the last bit
      const dx = best.x - this.x, dz = best.z - this.z, d = Math.hypot(dx, dz);
      if (d > 0.01) { const st = Math.min(d, sp * dt); this.x += (dx / d) * st; this.z += (dz / d) * st; this.yaw = Math.atan2(dx, dz); }
    }
    this.speed = sp;
    return { caught };
  }
}
