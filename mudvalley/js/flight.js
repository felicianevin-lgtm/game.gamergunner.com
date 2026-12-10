// MUD VALLEY RP: ✈️ airplanes + the Mud Valley Airfield (north-west of the valley, up the airport road).
// The planes sit on the apron. Walk up and press F to steal one, taxi out onto the runway, hold W to speed up and
// pull up into the sky. Flies like a real plane (well, an easy one):
//   On the ground: W = gas, S = brake. Fast enough? Hold W + S together to pull up and lift off.
//   In the air: S = pull the nose up, W = push it down (from the pilot's seat: upside down, S takes you DOWN),
//   A / D = roll (it stays rolled: level it out yourself, or keep going for barrel rolls), banking turns you (pull
//   up while banked to turn hard), ← / → = turn the nose gently, Space = throttle back. Too slow = a stall.
//   Land gently (not too steep, wings level) on the runway or any flat field. Hit the ground hard = 💥.
// Jump out in the air and a parachute opens. Planes left somewhere far away get flown back to the airfield.
import * as THREE from "/create/vendor/three.module.js";
import { groundAt, surfaceAt, SURF } from "./terrain.js";
import { WATER_Y, EDGE, AIRPORT } from "./layout.js";
import { pushOut, addBox } from "./colliders.js";
import { vehicleById, newCar, bakeGroup } from "./vehicles.js";

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
export const isPlane = (c) => !!(c && vehicleById(c.s.id).plane);
export const FLY = { ceiling: 420, crashV: 9, hardV: 16, blastV: 22, blastHit: 38, pitchRate: 0.85, rollRate: 2.8, rudder: 0.5, gravity: 9.8 };

// ---------------------------------------------------------------- one step of flying (or rolling on the ground)
// inp = { w: 0..1 (W), s: 0..1 (S), steer: -1..1 (A / D: roll), yaw: -1..1 (arrow keys: turn the nose), hand: Space }.
// Sets b.rough = damage points from a rough landing / a bump (scratches, smoke... it adds up), and b.crash only for a
// real smash (a nose dive, a belly flop from way up, a building at full speed): main.js blows that one up.
// b.gear: 1 = landing gear down, 0 = up (G in main.js); b.gearK slides between them (the gear takes ~1.5 s to fold)
export function stepPlane(b, inp, dt) {
  const v = vehicleById(b.car.id), t = b.t, top = t.top, vTO = v.takeoff || 22, stall = v.stall || 15;
  b.hit = 0; b.land = 0; b.crash = 0; b.rough = 0; b.scrape = 0; b.belly = 0;
  if (b.gear == null) b.gear = 1;
  if (!Number.isFinite(b.gearK)) b.gearK = 1; // (the gear starts down)
  b.gearK = clamp(b.gearK + clamp(b.gear - b.gearK, -dt * 0.7, dt * 0.7), 0, 1);
  const drop = (b.model && b.model.bellyDrop || 0) * (1 - b.gearK), belly = b.gearK < 0.5; b.wa = 0; b.sa = 0; b.burn = false; b.mudD = 0; b.heat = 0; b.wheelie = false; b.stoppie = false;
  const W = inp.w || 0, Sk = inp.s || 0, st = inp.steer || 0;
  b.spd = b.spd || 0;
  const fl = (x, z) => { const g = groundAt(x, z); return g < WATER_Y ? WATER_Y : g; }; // (the water is a floor too)
  b.steer += (st - b.steer) * Math.min(1, dt * 5);
  const len = b.model ? b.model.len : 7;
  if (!b.air) {
    // ---- on the ground: taxi like a car, then rush down the runway and pull up
    const wet = waterOver(b.x, b.z);
    if (belly) { // on its belly (the gear is up): it scrapes along and stops. Put the gear down (G) to stand back up
      b.spd -= Math.sign(b.spd) * Math.min(Math.abs(b.spd), (5 + Math.abs(b.spd) * 0.35) * dt); b.scrape = Math.abs(b.spd) > 1.5 ? Math.abs(b.spd) : 0;
    } else if (W > 0.05) b.spd += t.acc * W * Math.max(0.04, 1 - (b.spd / top) ** 2) * (wet ? 0.4 : 1) * dt;
    else if (Sk > 0.05) b.spd = b.spd > 0.5 ? b.spd - 13 * Sk * dt : Math.max(b.spd - 3 * Sk * dt, -3.5); // (S alone = brake, then back up)
    else b.spd -= Math.sign(b.spd) * Math.min(Math.abs(b.spd), (wet ? 3 : 1.2) * dt);
    if (inp.hand) b.spd -= Math.sign(b.spd) * Math.min(Math.abs(b.spd), 11 * dt);
    const s = surfaceAt(b.x, b.z);
    if (s !== SURF.ROAD && s !== SURF.TOWN && Math.abs(b.spd) > 6) { b.spd -= b.spd * (s === SURF.MUD ? 0.9 : 0.12) * dt; b.suspV = (b.suspV || 0) + (Math.random() - 0.5) * Math.min(1, b.spd / 20) * 14 * dt; } // (bumpy grass)
    const turnK = Math.min(1, Math.abs(b.spd) / 2.5) * (1 - 0.65 * Math.min(1, Math.abs(b.spd) / Math.max(1, vTO)));
    b.yawRate = -clamp(b.steer + (inp.yaw || 0), -1, 1) * 1.5 * turnK * (b.spd < -0.3 ? -1 : 1);
    b.yaw += b.yawRate * dt;
    b.roll += (0 - b.roll) * Math.min(1, dt * 8);
    const fx = Math.sin(b.yaw), fz = Math.cos(b.yaw);
    const hF = fl(b.x + fx * len * 0.35, b.z + fz * len * 0.35), hB = fl(b.x - fx * len * 0.35, b.z - fz * len * 0.35);
    b.pitch += (Math.atan2(hF - hB, len * 0.7) - b.pitch) * Math.min(1, dt * 10);
    b.vx = fx * b.spd; b.vz = fz * b.spd; b.vy = 0;
    // fast enough + holding W and S (gas + pull up) = lift off!
    if (b.spd > vTO && Sk > 0.3 && !wet && !belly) { b.air = true; b.airT = 0; b.pitch = Math.max(b.pitch, 0.1); b.vy = 2.5; b.y += 0.15; }
    // stopped on the water: the engine floods (main.js tows you out, like a car in the lake)
    b.flood = wet && Math.abs(b.spd) < 8 ? Math.min(1, (b.flood || 0) + dt * 0.7) : Math.max(0, (b.flood || 0) - dt);
    b.floodT = b.flood > 0.5 ? (b.floodT || 0) + dt : 0;
  } else {
    // ---- flying
    b.airT += dt; b.flood = 0; b.floodT = 0;
    const power = inp.hand ? 0.12 : 1, lift = clamp((b.spd - stall * 0.75) / (stall * 0.5), 0, 1);
    const topA = top * (1 + 0.1 * (1 - b.gearK)); // (gear up: less drag, a bit faster)
    b.spd += (t.acc * 0.75 * power * Math.max(0, 1 - (b.spd / topA) ** 2) - FLY.gravity * Math.sin(b.pitch) - (1 - power) * 0.08 * b.spd) * dt;
    b.spd = clamp(b.spd, 0, top * 1.45);
    // S pulls the nose up, W pushes it down: from the PILOT's point of view. Rolled on your side, pulling turns you;
    // upside down, pulling sends the nose toward the ground. Banked or upside down, the nose slowly sags too.
    const q = (Sk - W) * FLY.pitchRate * (0.35 + 0.65 * lift), cr = Math.cos(b.roll), sr = Math.sin(b.roll);
    let pr = q * cr - (1 - cr) * 0.18 * lift;
    if (lift < 1) pr -= (1 - lift) * 1.1; // (too slow: a stall, the nose drops)
    const alt = b.y - fl(b.x, b.z);
    if (b.y > FLY.ceiling && pr > -0.3) pr = Math.min(pr, -0.35 * (b.y - FLY.ceiling) / 20 - 0.1); // (the sky ends up here)
    b.pitch += pr * dt;
    // loops: past straight up (or straight down) the plane is now heading the other way, upside down. Same pose,
    // written as: turned around + rolled over, so the nose keeps going round
    if (b.pitch > Math.PI / 2 || b.pitch < -Math.PI / 2) { b.pitch = (b.pitch > 0 ? Math.PI : -Math.PI) - b.pitch; b.yaw = wrap(b.yaw + Math.PI); b.roll = wrap(b.roll + Math.PI); }
    // A / D roll the plane (keep holding = a barrel roll). It STAYS rolled: level it out yourself. Banking turns
    // you a little, pulling up while banked turns you hard, the arrow keys turn the nose gently (the rudder)
    if (Math.abs(st) > 0.05) b.roll = wrap(b.roll + st * FLY.rollRate * dt);
    b.yawRate = -q * sr - sr * t.turn * 0.35 * lift - (inp.yaw || 0) * FLY.rudder;
    b.yaw += b.yawRate * dt;
    // the fence around the valley: the plane turns itself around
    const edge = Math.max(Math.abs(b.x), Math.abs(b.z)) > EDGE - 90;
    b.edgeTurn = edge;
    if (edge) { const want = Math.atan2(-b.x, -b.z); b.yaw += clamp(wrap(want - b.yaw), -1, 1) * dt * 0.9; b.roll += (-Math.sign(wrap(want - b.yaw)) * 0.6 - b.roll) * Math.min(1, dt * 2); }
    const hs = b.spd * Math.cos(b.pitch), sink = (1 - lift) * 9 + (1 - Math.max(0, cr)) * 3; // (on your side or upside down the wings don't hold you up)
    b.vx = Math.sin(b.yaw) * hs; b.vz = Math.cos(b.yaw) * hs;
    b.vy += (b.spd * Math.sin(b.pitch) - sink - b.vy) * Math.min(1, dt * 3);
    b.y += b.vy * dt;
    b.alt = alt;
  }
  // move
  const nx0 = b.x + b.vx * dt, nz0 = b.z + b.vz * dt;
  b.x = clamp(nx0, -EDGE, EDGE); b.z = clamp(nz0, -EDGE, EDGE);
  if (b.x !== nx0 || b.z !== nz0) { if (b.air) b.yaw += Math.PI * dt; else { b.hit = Math.max(b.hit, Math.abs(b.spd)); b.spd *= -0.2; } } // (in the air the fence just turns you around)
  const floor = fl(b.x, b.z);
  if (b.air) {
    if (b.y <= floor) {
      const down = -b.vy, wet = waterOver(b.x, b.z), ar = Math.abs(b.roll), level = ar < 0.6 && b.pitch > -0.4 && b.pitch < 0.65;
      const touch = () => { b.air = false; b.y = floor - drop; b.vy = 0; b.airT = 0; };
      if (wet && down < 6 && b.spd < 34 && ar < 0.7) { touch(); b.spd *= 0.4; b.splash = 1; if (down > 3) b.rough = (down - 3) * 4; } // (a splash landing)
      else if (!wet && level && !belly && down < FLY.hardV) { // wheels first: a landing! (a hard one shakes things loose)
        touch(); b.land = down; b.suspV = (b.suspV || 0) - Math.min(down, 10) * 0.12;
        if (down > FLY.crashV) b.rough = 10 + (down - FLY.crashV) * 4; else if (down > 5.5) b.rough = (down - 5.5) * 2.5;
      } else if (!wet && level && belly && down < FLY.hardV) { touch(); b.belly = 1; b.rough = 8 + Math.min(30, b.spd * 0.35) + Math.max(0, down - 5) * 2; } // a belly landing: scrapes, no boom
      else if (down > FLY.blastV || b.pitch < -0.8 && b.spd > 30 || ar > 1.2 && down > 10) { b.crash = Math.max(b.crash, Math.hypot(b.spd, down)); touch(); b.spd *= 0.15; b.roll = clamp(b.roll, -0.5, 0.5); } // (a nose dive / upside down into the ground: it's over)
      else { touch(); b.rough = 22 + down * 2 + Math.min(25, b.spd * 0.3); b.spd *= 0.4; b.roll = clamp(b.roll, -0.3, 0.3); b.pitch = clamp(b.pitch, -0.2, 0.2); } // (a bad landing: it hurts, but you live)
    }
  } else { b.y = floor - drop; b.alt = 0; }
  // bump into buildings, trees, the hangar, the tower... (flying into one at speed = a crash)
  const fx = Math.sin(b.yaw), fz = Math.cos(b.yaw), nC = Math.max(3, Math.ceil(len / 5)), rad = Math.min(2.6, (b.model ? b.model.wid : 1.8) * 0.5);
  for (let k = 0; k < nC; k++) {
    const off = (k / (nC - 1) - 0.5) * len * 0.85, cx = b.x + fx * off, cz = b.z + fz * off, p = pushOut(cx, cz, rad, b.y + 0.6);
    if (!p.hit) continue;
    // (lots of things only say "tall" (99 m) without a real height: up in the air, only count them if you're down low)
    if (b.air && p.top > 90 && !p.real && b.y - groundAt(cx, cz) > 12) continue;
    b.x += p.x - cx; b.z += p.z - cz;
    const vn = b.vx * p.nx + b.vz * p.nz;
    if (vn < 0) { const sp = Math.abs(b.spd); if (sp > FLY.blastHit) b.crash = Math.max(b.crash, sp); else if (b.air || sp > 14) b.rough = Math.max(b.rough, 6 + sp * 1.4); else b.hit = Math.max(b.hit, -vn); b.spd *= 0.25; b.vx -= p.nx * vn; b.vz -= p.nz * vn; }
  }
  b.vf = b.spd; b.slip = 0; b.surf = b.air ? SURF.GRASS : surfaceAt(b.x, b.z); b.depth = 0; b.flipped = false;
  b.bodyPitch = 0; b.bodyRoll = 0; b.sink = 0;
  b.suspV = (b.suspV || 0) + (-(b.susp || 0) * 140 - (b.suspV || 0) * 11) * dt; b.susp = clamp((b.susp || 0) + b.suspV * dt, -0.2, 0.15);
  if (b.model) b.model.wheels.forEach((w, i) => { b.wheelDrop[i] = b.air ? Math.max(b.wheelDrop[i] - dt * 2, -0.12) : 0; });
  return b;
}
const waterOver = (x, z) => groundAt(x, z) < WATER_Y - 0.3;

// ---------------------------------------------------------------- the airfield: runway, apron, hangar, tower, windsock
function textPlane(text, w, h, color = "#f4f4f4") {
  const c = document.createElement("canvas"); c.width = 256; c.height = 256 * (h / w) | 0; const g = c.getContext("2d");
  g.fillStyle = color; g.font = "bold " + (c.height * 0.8 | 0) + "px sans-serif"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(text, c.width / 2, c.height / 2 + 4);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshLambertMaterial({ map: t, transparent: true, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }));
  m.rotation.x = -Math.PI / 2; return m;
}
export function buildAirport(scene) {
  const A = AIRPORT, R = A.runway, P = A.apron, root = new THREE.Group(), flat = new THREE.Group(); root.add(flat); scene.add(root);
  const y0 = groundAt((R.x0 + R.x1) / 2, (R.z0 + R.z1) / 2);
  const lam = (c, o = {}) => new THREE.MeshLambertMaterial({ color: c, ...o });
  const asphalt = lam(0x34363b, { polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }), concrete = lam(0x7a7d82, { polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 });
  const paint = lam(0xf2f2f0, { polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), yellow = lam(0xf2c21a, { polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  const slab = (x0, x1, z0, z1, mat, y = 0.05) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0, z1 - z0), mat); m.rotation.x = -Math.PI / 2; m.position.set((x0 + x1) / 2, y0 + y, (z0 + z1) / 2); m.receiveShadow = true; flat.add(m); return m; };
  const zc = (R.z0 + R.z1) / 2;
  slab(R.x0, R.x1, R.z0, R.z1, asphalt); slab(P.x0, P.x1, P.z0, P.z1, concrete, 0.045);
  // runway paint: the dashed center line, edge lines, the "piano key" stripes at both ends + the numbers
  for (let x = R.x0 + 60; x < R.x1 - 60; x += 30) slab(x, x + 15, zc - 0.45, zc + 0.45, paint, 0.07);
  for (const z of [R.z0 + 0.8, R.z1 - 0.8]) slab(R.x0 + 4, R.x1 - 4, z - 0.3, z + 0.3, paint, 0.07);
  for (const [xa, dir] of [[R.x0 + 6, 1], [R.x1 - 6, -1]]) {
    for (let i = 0; i < 8; i++) { const z = R.z0 + 2.5 + i * 3.6 + (i >= 4 ? 0.6 : 0); slab(Math.min(xa, xa + dir * 28), Math.max(xa, xa + dir * 28), z, z + 1.8, paint, 0.07); }
    const n = textPlane(dir > 0 ? "09" : "27", 18, 18); n.rotation.z = dir > 0 ? -Math.PI / 2 : Math.PI / 2; n.position.set(xa + dir * 44, y0 + 0.08, zc); root.add(n);
  }
  // yellow taxi line from the apron out onto the runway, + a parking "T" for each plane
  slab(-420, -420 + 0.5, P.z0 - 14, P.z0 + 2, yellow, 0.075); slab(-440, P.x1 - 10, P.z0 + 4, P.z0 + 4.5, yellow, 0.075);
  for (const s of SLOTS) { slab(s.x - 0.25, s.x + 0.25, s.z - 5, s.z + 4, yellow, 0.075); slab(s.x - 3, s.x + 3, s.z + 4, s.z + 4.5, yellow, 0.075); }
  // runway edge lights (they glow at night, little bumps by day)
  const lightG = new THREE.BoxGeometry(0.35, 0.3, 0.35), lightM = new THREE.MeshBasicMaterial({ color: 0xffe9a0 }), endM = new THREE.MeshBasicMaterial({ color: 0x3aff6a });
  const lights = new THREE.Group(); root.add(lights);
  for (let x = R.x0; x <= R.x1; x += 36) for (const z of [R.z0 - 1, R.z1 + 1]) { const l = new THREE.Mesh(lightG, x === R.x0 || x + 36 > R.x1 ? endM : lightM); l.position.set(x, y0 + 0.15, z); lights.add(l); }
  bakeGroup(lights);
  // the hangar: a big arched roof, an open front facing the runway
  const H = { x: -236, z: -606, w: 30, d: 20, h: 6 }, steel = lam(0xb8bec6), dark = lam(0x4a4f57), red = lam(0xc8342c);
  const hg = new THREE.Group(); hg.position.set(H.x, y0, H.z); root.add(hg);
  const wall = (w, h, d, x, y, z, m) => { const q = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); q.position.set(x, y, z); q.castShadow = q.receiveShadow = true; hg.add(q); };
  wall(H.w, H.h, 0.4, 0, H.h / 2, H.d / 2, steel); for (const s of [-1, 1]) wall(0.4, H.h, H.d, s * H.w / 2, H.h / 2, 0, steel);
  const roof = new THREE.Mesh(new THREE.CylinderGeometry(H.w / 2 + 0.3, H.w / 2 + 0.3, H.d + 0.6, 20, 1, true, -Math.PI / 2, Math.PI), lam(0x8a9099, { side: THREE.DoubleSide }));
  roof.rotation.x = -Math.PI / 2; roof.scale.set(1, 1, 0.35); roof.position.set(0, H.h, 0); roof.castShadow = true; hg.add(roof);
  wall(H.w + 0.6, 0.9, 0.5, 0, H.h + 0.2, -H.d / 2 - 0.1, red); // (a red beam over the big door)
  wall(H.w - 1, 0.06, H.d - 1, 0, 0.06, 0, dark); // floor
  const sign = textPlane("MUD VALLEY AIRFIELD", 20, 2.4, "#ffffff"); sign.rotation.set(0, Math.PI, 0); sign.position.set(0, H.h + 0.2, -H.d / 2 - 0.37); hg.add(sign);
  addBox(H.x, H.z + H.d / 2, H.w / 2, 0.4, 0, y0 + 12); for (const s of [-1, 1]) addBox(H.x + s * H.w / 2, H.z, 0.4, H.d / 2, 0, y0 + 12);
  // the control tower
  const T = { x: -418, z: -606 }, tg = new THREE.Group(); tg.position.set(T.x, y0, T.z); root.add(tg);
  const tw = (w, h, d, y, m) => { const q = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); q.position.y = y; q.castShadow = true; tg.add(q); };
  tw(4, 14, 4, 7, lam(0xe4e2dc)); tw(6.4, 0.5, 6.4, 14.2, dark); tw(6, 3, 6, 15.9, lam(0x2a4a6a, { transparent: true, opacity: 0.75 })); tw(6.8, 0.6, 6.8, 17.7, dark);
  for (let i = 0; i < 4; i++) { const p = new THREE.Mesh(new THREE.BoxGeometry(0.25, 3, 0.25), dark); p.position.set(i % 2 ? 2.9 : -2.9, 15.9, i < 2 ? 2.9 : -2.9); tg.add(p); }
  const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.35, 10, 8), new THREE.MeshBasicMaterial({ color: 0xff3a2a })); beacon.position.y = 18.5; tg.add(beacon);
  addBox(T.x, T.z, 2.2, 2.2, 0, y0 + 30);
  // the windsock at the far end (it swings in the breeze)
  const ws = new THREE.Group(); ws.position.set(R.x1 - 30, y0, R.z1 + 12); root.add(ws);
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 6, 8), dark); pole.position.y = 3; ws.add(pole);
  const sock = new THREE.Group(); sock.position.y = 5.8; ws.add(sock);
  for (let i = 0; i < 4; i++) { const r0 = 0.5 - i * 0.08, c = new THREE.Mesh(new THREE.CylinderGeometry(r0 - 0.08, r0, 0.9, 12, 1, true), lam(i % 2 ? 0xffffff : 0xff6a1a, { side: THREE.DoubleSide })); c.rotation.z = Math.PI / 2; c.position.x = 0.45 + i * 0.9; sock.add(c); }
  addBox(ws.position.x, ws.position.z, 0.2, 0.2, 0, y0 + 6);
  return { root, beacon, sock, lights: lights };
}
export function animateAirport(a, t, dark) {
  if (!a) return;
  a.sock.rotation.y = 0.7 + Math.sin(t * 0.3) * 0.25 + Math.sin(t * 1.7) * 0.06; a.sock.rotation.z = -0.15 + Math.sin(t * 2.3) * 0.05;
  a.beacon.visible = Math.floor(t * 1.2) % 2 === 0;
}

// ---------------------------------------------------------------- the planes on the apron (anyone can steal one)
// paint = the plane's main color. They're not yours: they aren't saved, and they go back to their spot later.
export const SLOTS = [
  { id: "jumbo", paint: 0xd0302a, x: -380, z: -616 },
  { id: "jumbo", paint: 0x2a6ad8, x: -326, z: -616 },
  { id: "bushplane", paint: 0xffc21a, x: -280, z: -621 },
];
const HOME_YAW = Math.PI; // (parked facing the runway, north)
export class Airfield {
  // api: spawn(s) -> c (a ride in G.CARS), mine() -> the ride you drive, me() -> {x, z}, taken(id, paint) -> a friend has it,
  //      reset(c) -> fix it up (damage, wreck) after it gets flown back home
  constructor(api) {
    this.api = api;
    SLOTS.forEach((sl, i) => {
      const s = newCar(sl.id, -100 - i); Object.assign(s, { paint: sl.paint, x: sl.x, z: sl.z, yaw: HOME_YAW });
      const c = api.spawn(s); c.airport = sl; sl.c = c; sl.awayT = 0;
    });
  }
  home(c) { const sl = c.airport; return Math.hypot(c.b.x - sl.x, c.b.z - sl.z) < 4; }
  // put a plane back on its spot (fixed up)
  sendHome(sl) {
    const c = sl.c, b = c.b; this.api.reset(c);
    Object.assign(b, { x: sl.x, z: sl.z, yaw: HOME_YAW, vx: 0, vz: 0, vy: 0, spd: 0, air: false, pitch: 0, roll: 0, flipped: false, yawRate: 0, gear: 1, gearK: 1 });
    b.y = groundAt(sl.x, sl.z); sl.awayT = 0;
  }
  update(dt) {
    const me = this.api.me(), my = this.api.mine();
    for (const sl of SLOTS) {
      const c = sl.c; if (!c) continue;
      // a friend in the lobby flew off with this one: hide our copy so there aren't two
      const gone = c !== my && this.home(c) && this.api.taken(sl.id, sl.paint);
      c.m.root.visible = !gone; c.hidden = gone;
      if (c === my || this.home(c)) { sl.awayT = 0; continue; }
      sl.awayT += dt;
      const far = Math.hypot(me.x - c.b.x, me.z - c.b.z) > 220;
      if ((far && sl.awayT > 40) || (c.wreck && c.wreck.t > 22 && far) || sl.awayT > 600) this.sendHome(sl);
    }
  }
  // what friends see: a plane still on its spot isn't sent (everyone has their own copy there)
  atHome(c) { return !!c.airport && this.home(c); }
}
