// The Jupiter Incident: people (crew, the new guy, kids) and the KIES.
import { THREE, onUpdate, tween, ease, wait, clock, rand, pick } from "./engine.js";
import { kiesAround } from "./sfx.js";

const geo = {
  cap: (r, l) => new THREE.CapsuleGeometry(r, l, 6, 14),
  sph: new THREE.SphereGeometry(1, 24, 18),
  box: new THREE.BoxGeometry(1, 1, 1),
};
const matCache = new Map();
export function mat(color, o = {}) {
  const key = color + JSON.stringify(o);
  if (!matCache.has(key)) matCache.set(key, new THREE.MeshStandardMaterial({ color, roughness: o.r ?? 0.65, metalness: o.m ?? 0, emissive: o.e ?? 0x000000, emissiveIntensity: o.ei ?? 1, transparent: !!o.t, opacity: o.o ?? 1 }));
  return matCache.get(key);
}
function mesh(g, m, sx = 1, sy = 1, sz = 1) { const o = new THREE.Mesh(g, m); o.scale.set(sx, sy, sz); o.castShadow = true; o.receiveShadow = true; return o; }

export function textTex(lines, o = {}) {
  const w = o.w || 256, h = o.h || 64;
  const c = document.createElement("canvas"); c.width = w; c.height = h;
  const x = c.getContext("2d");
  if (o.bg) { x.fillStyle = o.bg; x.fillRect(0, 0, w, h); }
  x.fillStyle = o.color || "#111"; x.textAlign = "center"; x.textBaseline = "middle";
  const arr = Array.isArray(lines) ? lines : [lines];
  const fs = o.size || Math.floor(h / (arr.length + 0.6));
  x.font = `${o.weight || 700} ${fs}px ${o.font || "Oswald, Impact, sans-serif"}`;
  arr.forEach((l, i) => x.fillText(l, w / 2, h / 2 + (i - (arr.length - 1) / 2) * fs * 1.1, w - 8));
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}

// ---------------- people ----------------
export const actors = [];
const EXPR = {
  neutral: { b: 0, by: 0, m: [1, 1], md: false },
  smile: { b: -0.1, by: 0.005, m: [1.25, 1], md: false, curve: 1 },
  laugh: { b: -0.2, by: 0.01, m: [1.1, 3.5], md: true },
  angry: { b: 0.45, by: -0.01, m: [0.9, 1], md: false },
  evil: { b: 0.5, by: -0.012, m: [1.5, 1.3], md: true, curve: 1 },
  scared: { b: -0.45, by: 0.02, m: [0.8, 2.6], md: true },
  shock: { b: -0.3, by: 0.03, m: [0.7, 3.2], md: true },
  sad: { b: -0.5, by: 0.008, m: [0.9, 1], md: false, curve: -1 },
  yell: { b: 0.3, by: 0, m: [1.2, 3.2], md: true },
  dead: { b: 0, by: -0.01, m: [0.8, 1.6], md: true },
};

export function person(o) {
  const skin = mat(o.skin || 0xc68a5e, { r: 0.75 });
  const suitC = o.casual ? null : mat(0xe8e8ea, { r: 0.8 });
  const shirt = o.casual ? mat(o.shirt || 0x3a6ad0, { r: 0.85 }) : suitC;
  const pants = o.casual ? mat(o.pants || 0x2a2d3a, { r: 0.85 }) : suitC;
  const hairM = mat(o.hair ?? 0x2a1a10, { r: 0.9 });
  const bulk = o.bulk || 1, kid = !!o.kid;
  const root = new THREE.Group();
  const body = new THREE.Group(); root.add(body); // (the whole body: tilts when falling)
  const hips = new THREE.Group(); hips.position.y = 0.95; body.add(hips);
  const legs = [-1, 1].map((s) => {
    const g = new THREE.Group(); g.position.set(0.13 * s * bulk, 0, 0); hips.add(g);
    const l = mesh(geo.cap(0.1 * Math.sqrt(bulk), 0.62), pants); l.position.y = -0.42; g.add(l);
    const boot = mesh(geo.box, mat(o.casual ? (o.shoe || 0x222222) : 0x9a9aa2, { r: 0.6 }), 0.17 * Math.sqrt(bulk), 0.12, 0.28); boot.position.set(0, -0.88, 0.05); g.add(boot);
    return g;
  });
  const spine = new THREE.Group(); hips.add(spine);
  const torso = mesh(geo.cap(0.24, 0.42), shirt, bulk, 1, bulk * 0.85); torso.position.y = 0.36; spine.add(torso);
  if (bulk > 1.2) { const belly = mesh(geo.sph, shirt, 0.3 * bulk, 0.28, 0.27 * bulk); belly.position.set(0, 0.18, 0.08); spine.add(belly); }
  if (!o.casual) {
    const band = mesh(new THREE.CylinderGeometry(0.245, 0.245, 0.07, 24, 1, true), mat(o.stripe || 0x3060ff, { r: 0.5 }), bulk, 1, bulk * 0.85); band.position.y = 0.5; spine.add(band);
    const collar = mesh(new THREE.TorusGeometry(0.15, 0.04, 8, 20), mat(0xb8b8c0, { r: 0.4, m: 0.6 })); collar.rotation.x = Math.PI / 2; collar.position.y = 0.74; spine.add(collar);
    const patch = mesh(new THREE.CircleGeometry(0.075, 20), mat(0x1c3a9a)); patch.position.set(-0.12 * bulk, 0.55, 0.215 * bulk * 0.85 + 0.02); spine.add(patch);
    const ptx = mesh(new THREE.PlaneGeometry(0.12, 0.12), new THREE.MeshBasicMaterial({ map: textTex("J-11", { w: 64, h: 64, color: "#fff", size: 22 }), transparent: true })); ptx.position.copy(patch.position); ptx.position.z += 0.002; spine.add(ptx);
    if (o.tag) {
      const tag = mesh(new THREE.PlaneGeometry(0.2, 0.055), new THREE.MeshBasicMaterial({ map: textTex(o.tag.toUpperCase(), { w: 256, h: 64, bg: "#20242e", color: "#fff", size: 40 }) }));
      tag.position.set(0.11 * bulk, 0.56, 0.215 * bulk * 0.85 + 0.02); spine.add(tag);
    }
    if (o.pack) { const pk = mesh(geo.box, mat(0xd0d0d4), 0.34 * bulk, 0.42, 0.14); pk.position.set(0, 0.4, -0.27 * bulk); spine.add(pk); }
  }
  const neck = new THREE.Group(); neck.position.y = 0.76; spine.add(neck);
  const headG = new THREE.Group(); neck.add(headG);
  const hs = kid ? 1.22 : 1;
  headG.scale.setScalar(hs);
  const head = mesh(geo.sph, skin, 0.17, 0.19, 0.17); head.position.y = 0.14; headG.add(head);
  const skull = mesh(geo.sph, skin, 0.155, 0.16, 0.13); skull.position.set(0, 0.17, -0.06); headG.add(skull); // (the back of the skull bulges out a bit)
  const jaw = mesh(geo.sph, skin, 0.13, 0.09, 0.13); jaw.position.set(0, 0.05, 0.03); headG.add(jaw);
  const neckM = mesh(new THREE.CylinderGeometry(0.075, 0.085, 0.14, 14), skin); neckM.position.set(0, -0.02, -0.01); headG.add(neckM);
  for (const s of [-1, 1]) { const ear = mesh(geo.sph, skin, 0.03, 0.045, 0.025); ear.position.set(0.17 * s, 0.14, 0); headG.add(ear); }
  const nose = mesh(geo.sph, skin, 0.028, 0.035, 0.035); nose.position.set(0, 0.12, 0.17); headG.add(nose);
  const eyeM = mat(0x111111, { r: 0.2 }), whiteM = mat(0xf4f4f4, { r: 0.4 });
  const eyes = [], brows = [];
  for (const s of [-1, 1]) {
    const w = mesh(geo.sph, whiteM, 0.03, 0.026, 0.015); w.position.set(0.062 * s, 0.165, 0.152); headG.add(w);
    const e = mesh(geo.sph, eyeM, 0.016, 0.018, 0.01); e.position.set(0.062 * s, 0.165, 0.163); headG.add(e); eyes.push(e);
    const b = mesh(geo.box, hairM, 0.06, 0.013, 0.012); b.position.set(0.062 * s, 0.2, 0.158); headG.add(b); brows.push(b);
  }
  const mouthM = mat(0x5a1a1a, { r: 0.6 });
  const mouth = mesh(geo.box, mouthM, 0.07, 0.013, 0.012); mouth.position.set(0, 0.07, 0.162); headG.add(mouth);
  hairStyle(headG, o.hairStyle || "short", hairM, o);
  if (o.beard) {
    const bd = mesh(geo.sph, hairM, 0.16, 0.12, 0.13); bd.position.set(0, 0.06, 0.05); headG.add(bd);
    const mus = mesh(geo.box, hairM, 0.1, 0.022, 0.03); mus.position.set(0, 0.095, 0.165); headG.add(mus);
    mouth.position.z = 0.185; mouth.position.y = 0.072;
  }
  if (o.glasses) {
    const gm = mat(0x111111, { r: 0.3, m: 0.4 });
    for (const s of [-1, 1]) { const r = mesh(new THREE.TorusGeometry(0.042, 0.008, 6, 18), gm); r.position.set(0.062 * s, 0.165, 0.172); headG.add(r); }
    const br = mesh(geo.box, gm, 0.04, 0.008, 0.008); br.position.set(0, 0.17, 0.175); headG.add(br);
  }
  const arms = [-1, 1].map((s) => {
    const g = new THREE.Group(); g.position.set(0.31 * s * bulk, 0.62, 0); spine.add(g);
    const a = mesh(geo.cap(0.075 * Math.sqrt(bulk), 0.42), shirt); a.position.y = -0.3; g.add(a);
    const hand = mesh(geo.sph, o.casual ? skin : mat(0xb8b8c0, { r: 0.6 }), 0.07, 0.08, 0.07); hand.position.y = -0.6; g.add(hand);
    g.userData.hand = hand;
    return g;
  });
  if (kid) root.scale.setScalar(0.6);
  if (o.scale) root.scale.multiplyScalar(o.scale);

  const a = {
    name: o.name, root, body, hips, spine, neck, headG, legs, arms, mouth, brows, eyes,
    pose: "idle", phase: Math.random() * 6, speed: 1, expr: "neutral", look: null, dead: false,
    rot: { lL: 0, lR: 0, aLx: 0, aLz: 0.08, aRx: 0, aRz: -0.08, sp: 0, hy: 0, hx: 0, hipY: 0.95, kneel: 0 },
    held: null, bounce: o.bounce || 1, bulk,
  };
  a.setExpr = (e) => { a.expr = e; applyExpr(a); };
  a.setPose = (p) => { a.pose = p; };
  a.hold = (obj, hand = 1) => { if (a.held) a.held.removeFromParent(); a.held = obj; if (obj) { arms[hand].add(obj); obj.position.y = -0.6; } }; // (on the arm at the hand, not inside the hand: the hand is a shrunk sphere and would shrink it too)
  a.place = (x, y, z, ry = 0) => { root.position.set(x, y, z); root.rotation.y = ry; };
  a.faceTo = (x, z) => { root.rotation.y = Math.atan2(x - root.position.x, z - root.position.z); };
  a.turnTo = (x, z, dur = 0.4) => { const r0 = root.rotation.y; let r1 = Math.atan2(x - root.position.x, z - root.position.z); while (r1 - r0 > Math.PI) r1 -= Math.PI * 2; while (r1 - r0 < -Math.PI) r1 += Math.PI * 2; return tween(dur, (k) => { root.rotation.y = r0 + (r1 - r0) * k; }); };
  a.walkTo = async (x, z, spd = 1.4, pose = "walk") => {
    await a.turnTo(x, z, 0.25);
    const p0 = root.position.clone(), d = Math.hypot(x - p0.x, z - p0.z);
    a.pose = pose; a.speed = spd / 1.4;
    await tween(d / spd, (k) => { root.position.x = p0.x + (x - p0.x) * k; root.position.z = p0.z + (z - p0.z) * k; }, ease.lin);
    a.pose = "idle";
  };
  a.fall = async (dir = 1, dur = 0.7) => { // drop dead: tip over backwards (dir 1) or forwards (-1)
    a.dead = true; a.pose = "dead"; a.setExpr("dead"); a.look = null;
    await tween(dur, (k) => { body.rotation.x = -dir * (Math.PI / 2) * k; body.position.y = 0.16 * k; body.position.z = -dir * 0.3 * k; }, ease.in);
  };
  a.revive = () => { a.dead = false; body.rotation.set(0, 0, 0); body.position.set(0, 0, 0); a.pose = "idle"; a.setExpr("neutral"); };
  applyExpr(a);
  actors.push(a);
  return a;
}

function hairStyle(h, style, m, o) {
  const add = (sx, sy, sz, x, y, z) => { const p = mesh(geo.sph, m, sx, sy, sz); p.position.set(x, y, z); h.add(p); return p; };
  const back = (sy = 0.15, low = 0.12) => { // hair covering the back of the head down to the neck, with a few clumps so it isn't one smooth ball
    add(0.168, sy, 0.13, 0, low + 0.04, -0.075);
    for (let i = 0; i < 7; i++) { const a = -1.1 + (i / 6) * 2.2; add(0.045, 0.06, 0.04, Math.sin(a) * 0.14, low - 0.02 + Math.abs(Math.sin(i * 1.7)) * 0.03, -0.13 - Math.cos(a) * 0.05); }
  };
  if (style === "bald") {
    const sh = mesh(geo.sph, mat(0xffffff, { r: 0.2, t: true, o: 0.12 }), 0.172, 0.192, 0.172); sh.position.y = 0.142; h.add(sh);
    for (const s of [-1, 1]) { const crease = mesh(geo.box, mat(0x000000, { t: true, o: 0.12 }), 0.06, 0.006, 0.01); crease.position.set(0.04 * s, 0.04, -0.155); crease.rotation.z = 0.2 * s; h.add(crease); }
    return;
  }
  if (style === "short") { add(0.178, 0.12, 0.178, 0, 0.23, -0.01); back(0.13, 0.13); return; }
  if (style === "side") { add(0.18, 0.12, 0.18, 0, 0.235, -0.01); add(0.12, 0.05, 0.08, 0.06, 0.29, 0.09).rotation.z = -0.3; back(0.14, 0.12); return; }
  if (style === "curly") {
    for (let i = 0; i < 26; i++) { const t = Math.random() * Math.PI * 2, p = rand(0.05, 1.25); add(0.06, 0.06, 0.06, Math.cos(t) * Math.sin(p) * 0.17, 0.16 + Math.cos(p) * 0.16, Math.sin(t) * Math.sin(p) * 0.17 - 0.02); }
    for (let i = 0; i < 14; i++) { const t = Math.PI + rand(-1.3, 1.3), y = rand(0.06, 0.2); add(0.055, 0.055, 0.055, Math.sin(t) * 0.16, y, Math.cos(t) * 0.15 - 0.03); } // (curls down the back)
    return;
  }
  if (style === "messy") {
    add(0.185, 0.13, 0.185, 0, 0.235, -0.01);
    for (let i = 0; i < 10; i++) { const c = mesh(new THREE.ConeGeometry(0.04, 0.12, 6), m); const t = (i / 10) * Math.PI * 2; c.position.set(Math.cos(t) * 0.13, 0.3, Math.sin(t) * 0.12 - 0.02); c.rotation.set(Math.sin(t) * 0.8, 0, -Math.cos(t) * 0.8); h.add(c); }
    back(0.16, 0.12);
    return;
  }
  if (style === "long") { add(0.185, 0.13, 0.185, 0, 0.235, -0.01); back(0.17, 0.1); add(0.18, 0.24, 0.08, 0, 0.0, -0.13); for (const s of [-1, 1]) add(0.05, 0.2, 0.08, 0.16 * s, 0.07, -0.02); return; }
  if (style === "bun") { add(0.18, 0.12, 0.18, 0, 0.23, -0.01); back(0.14, 0.13); add(0.08, 0.08, 0.08, 0, 0.32, -0.15); return; }
  if (style === "buzz") { add(0.176, 0.11, 0.176, 0, 0.215, -0.01); const b = mesh(geo.sph, m, 0.165, 0.14, 0.125); b.position.set(0, 0.15, -0.07); h.add(b); return; }
}

function applyExpr(a) {
  const e = EXPR[a.expr] || EXPR.neutral;
  a.brows[0].rotation.z = -e.b; a.brows[1].rotation.z = e.b;
  a.brows[0].position.y = a.brows[1].position.y = 0.2 + e.by;
  a.mouth.scale.set(0.07 * e.m[0], 0.013 * e.m[1], 0.012);
  a.mouth.material = e.md ? mat(0x2a0808) : mat(0x5a1a1a, { r: 0.6 });
  a.mouth.rotation.z = 0;
}

const POSES = {
  idle(a, t) { const b = Math.sin(t * 1.6) * 0.02; return { lL: 0, lR: 0, aLx: b, aLz: 0.1, aRx: b, aRz: -0.1, sp: 0, hipY: 0.95 + b * 0.2 }; },
  talk(a, t) { const b = Math.sin(t * 1.6) * 0.02; return { lL: 0, lR: 0, aLx: b, aLz: 0.12, aRx: -0.5 - Math.sin(t * 3) * 0.25, aRz: -0.2, sp: 0, hx: Math.sin(t * 4) * 0.05, hipY: 0.95 }; },
  walk(a, t) { const s = Math.sin(t * 7 * a.speed); return { lL: s * 0.55, lR: -s * 0.55, aLx: -s * 0.45, aLz: 0.08, aRx: s * 0.45, aRz: -0.08, sp: 0.05, hipY: 0.95 + Math.abs(Math.cos(t * 7 * a.speed)) * 0.03 }; },
  run(a, t) { const s = Math.sin(t * 11 * a.speed); return { lL: s * 0.95, lR: -s * 0.95, aLx: -s * 0.9 - 0.3, aLz: 0.12, aRx: s * 0.9 - 0.3, aRz: -0.12, sp: 0.28, hipY: 0.92 + Math.abs(Math.cos(t * 11 * a.speed)) * 0.07 }; },
  wave(a, t) { return { lL: 0, lR: 0, aLx: 0, aLz: 0.1, aRx: -0.2, aRz: -2.6 + Math.sin(t * 9) * 0.35, sp: 0, hipY: 0.95 }; },
  thumbs(a, t) { return { lL: 0, lR: 0, aLx: 0, aLz: 0.1, aRx: -1.3, aRz: -0.35, sp: 0, hipY: 0.95 }; },
  point(a, t) { return { lL: 0, lR: 0, aLx: 0, aLz: 0.1, aRx: -1.55, aRz: -0.05, sp: 0, hipY: 0.95 }; },
  cheer(a, t) { const b = Math.sin(t * 8) * 0.25; return { lL: 0, lR: 0, aLx: -0.2, aLz: 2.7 + b, aRx: -0.2, aRz: -2.7 - b, sp: -0.05, hipY: 0.95 + Math.abs(b) * 0.1 }; },
  cower(a, t) { const b = Math.sin(t * 30) * 0.03; return { lL: -1.2, lR: -1.2, kneel: 1, aLx: -2.6 + b, aLz: 0.5, aRx: -2.6 - b, aRz: -0.5, sp: 0.6, hx: 0.4, hipY: 0.55 }; },
  flail(a, t) { return { lL: Math.sin(t * 13) * 0.8, lR: Math.cos(t * 12) * 0.8, aLx: -1.5 + Math.sin(t * 15) * 1.1, aLz: 0.9, aRx: -1.5 + Math.cos(t * 14) * 1.1, aRz: -0.9, sp: -0.25, hx: -0.3 + Math.sin(t * 9) * 0.2, hipY: 0.95 }; },
  sit(a, t) { const b = Math.sin(t * 1.6) * 0.02; return { lL: -1.45, lR: -1.45, knee: 1.45, aLx: -0.5 + b, aLz: 0.1, aRx: -0.5 + b, aRz: -0.1, sp: 0, hipY: 0.55 }; },
  float(a, t) { const b = Math.sin(t * 2) * 0.1; return { lL: 0.15 + b, lR: -0.1 - b, aLx: -0.1, aLz: 1.3 + b, aRx: -0.1, aRz: -1.3 - b, sp: -0.15, hx: -0.25, hipY: 0.95 }; },
  aim(a, t) { const r = Math.random() * 0.04; return { lL: 0.25, lR: -0.2, aLx: -1.35 + r, aLz: -0.35, aRx: -1.45 + r, aRz: 0.15, sp: 0.08, hipY: 0.92 }; },
  push(a, t) { const b = Math.sin(t * 20) * 0.04; return { lL: 0.5, lR: -0.4, aLx: -2.2 + b, aLz: 0.3, aRx: -2.2 - b, aRz: -0.3, sp: 0.25, hipY: 0.9 }; },
  lift(a, t) { const b = Math.sin(t * 25) * 0.05; return { lL: -0.9, lR: -0.9, kneel: 0.6, aLx: -2.9 + b, aLz: 0.25, aRx: -2.9 - b, aRz: -0.25, sp: 0.2, hipY: 0.7 }; },
  type(a, t) { return { lL: 0, lR: 0, aLx: -1.0 + Math.sin(t * 20) * 0.08, aLz: 0.25, aRx: -1.0 + Math.cos(t * 22) * 0.08, aRz: -0.25, sp: 0.15, hx: 0.25, hipY: 0.95 }; },
  laugh(a, t) { const b = Math.abs(Math.sin(t * 10)) * 0.12; return { lL: 0, lR: 0, aLx: -0.3, aLz: 0.35, aRx: -0.3, aRz: -0.35, sp: -0.15 - b, hx: -0.35, hipY: 0.95 + b * 0.2 }; },
  sad(a, t) { return { lL: 0, lR: 0, aLx: 0.05, aLz: 0.05, aRx: 0.05, aRz: -0.05, sp: 0.25, hx: 0.5, hipY: 0.93 }; },
  slump(a, t) { return { lL: -1.4, lR: -1.2, knee: 1.5, aLx: 0.2, aLz: 0.3, aRx: -0.4, aRz: -0.3, sp: 0.45, hx: 0.6, hipY: 0.32 }; },
  kneelHold(a, t) { const b = Math.sin(t * 1.4) * 0.02; return { lL: -1.5, lR: 0.1, knee: 1.6, kneel: 1, aLx: -1.1 + b, aLz: 0.5, aRx: -1.1 - b, aRz: -0.5, sp: 0.35, hx: 0.45, hipY: 0.48 }; },
  dead(a, t) { return { lL: 0.1, lR: -0.15, aLx: -0.3, aLz: 0.9, aRx: 0.2, aRz: -1.1, sp: 0, hx: 0.3, hipY: 0.95 }; },
  run_gun(a, t) { const s = Math.sin(t * 11); return { lL: s * 0.9, lR: -s * 0.9, aLx: -1.2, aLz: -0.35, aRx: -1.3, aRz: 0.15, sp: 0.22, hipY: 0.92 + Math.abs(Math.cos(t * 11)) * 0.06 }; },
  bang(a, t) { const s = Math.abs(Math.sin(t * 9)); return { lL: 0.1, lR: -0.1, aLx: -2.3 + s * 0.6, aLz: 0.2, aRx: -2.3 + (1 - s) * 0.6, aRz: -0.2, sp: 0.1, hipY: 0.95 }; },
  arms(a, t) { const b = Math.sin(t * 1.6) * 0.02; return { lL: 0, lR: 0, aLx: -1.2 + b, aLz: 0.9, aRx: -1.2 + b, aRz: -0.9, sp: 0, hipY: 0.95 }; },
  raise(a, t) { return { lL: 0, lR: 0, aLx: 0, aLz: 0.1, aRx: -0.1, aRz: -2.9, sp: 0, hipY: 0.95 }; },
};
const lerp = (a, b, k) => a + (b - a) * k;
const headTmp = new THREE.Vector3();
onUpdate((dt) => {
  for (const a of actors) {
    if (!a.root.parent || !a.root.visible) continue;
    a.phase += dt * (a.bounce || 1);
    const p = (POSES[a.pose] || POSES.idle)(a, a.phase);
    const k = Math.min(1, dt * 12), r = a.rot;
    for (const n of ["lL", "lR", "aLx", "aLz", "aRx", "aRz", "sp", "hx", "hipY", "kneel", "knee"]) r[n] = lerp(r[n] || 0, p[n] ?? (n === "hipY" ? 0.95 : 0), k);
    a.legs[0].rotation.x = r.lL; a.legs[1].rotation.x = r.lR;
    a.arms[0].rotation.x = r.aLx; a.arms[0].rotation.z = r.aLz;
    a.arms[1].rotation.x = r.aRx; a.arms[1].rotation.z = r.aRz;
    a.spine.rotation.x = r.sp; a.hips.position.y = r.hipY;
    let hy = 0;
    if (a.look && !a.dead) {
      a.headG.getWorldPosition(headTmp);
      const L = a.look.isVector3 ? a.look : a.look.root ? a.look.root.position.clone().setY(a.look.root.position.y + 1.6) : a.look;
      const ang = Math.atan2(L.x - headTmp.x, L.z - headTmp.z) - a.root.rotation.y;
      hy = Math.atan2(Math.sin(ang), Math.cos(ang));
      hy = Math.max(-1.1, Math.min(1.1, hy));
    }
    r.hy = lerp(r.hy || 0, hy, Math.min(1, dt * 6));
    a.neck.rotation.y = r.hy; a.neck.rotation.x = r.hx || 0;
    // blink
    const blink = (a.phase % 3.7) < 0.12 && !a.dead;
    for (const e of a.eyes) e.scale.y = blink ? 0.002 : 0.018;
    if (a.dead) for (const e of a.eyes) e.scale.y = 0.004;
    if (a.talking) a.mouth.scale.y = 0.013 * (1 + Math.abs(Math.sin(a.phase * 14)) * 2.5);
  }
});
export function talk(a, on) { if (!a) return; a.talking = on; if (!on) applyExpr(a); }

// ---------------- props ----------------
export function makeCase() {
  const g = new THREE.Group();
  const b = mesh(geo.box, mat(0xb8bcc4, { r: 0.25, m: 0.9 }), 0.48, 0.34, 0.12); b.position.y = -0.24; g.add(b);
  const h = mesh(new THREE.TorusGeometry(0.06, 0.012, 6, 12, Math.PI), mat(0x222222)); h.position.y = -0.06; g.add(h);
  const lock = mesh(geo.box, mat(0xffcc33, { m: 1, r: 0.3, e: 0x553300 }), 0.05, 0.04, 0.13); lock.position.set(0, -0.12, 0); g.add(lock);
  return g;
}
export function makeBox() { // the containment box in the cargo bay
  const g = new THREE.Group();
  const base = mesh(geo.box, mat(0x30343c, { r: 0.4, m: 0.7 }), 1.3, 0.9, 1.0); base.position.y = 0.45; g.add(base);
  const lid = new THREE.Group(); lid.position.set(0, 0.9, -0.5); g.add(lid);
  const lm = mesh(geo.box, mat(0x3a3f48, { r: 0.4, m: 0.7 }), 1.34, 0.12, 1.04); lm.position.set(0, 0.06, 0.5); lid.add(lm);
  const stripe = mesh(geo.box, mat(0xffc400, { e: 0x664400 }), 1.32, 0.12, 0.08); stripe.position.set(0, 0.45, 0.52); g.add(stripe);
  const label = mesh(new THREE.PlaneGeometry(1.0, 0.24), new THREE.MeshBasicMaterial({ map: textTex(["DO NOT OPEN"], { w: 512, h: 120, bg: "#ffc400", color: "#111", size: 70 }) }));
  label.position.set(0, 0.22, 0.505); g.add(label);
  const glow = new THREE.PointLight(0xffb030, 0, 6); glow.position.set(0, 1.4, 0); g.add(glow);
  g.userData = { lid, glow };
  return g;
}
export function makeGun() {
  const g = new THREE.Group();
  const dark = mat(0x1d1f24, { r: 0.45, m: 0.7 });
  const body = mesh(geo.box, dark, 0.12, 0.16, 0.7); body.position.set(0, 0, 0.25); g.add(body);
  const barrel = mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.6, 10), dark); barrel.rotation.x = Math.PI / 2; barrel.position.set(0, 0.02, 0.85); g.add(barrel);
  const shroud = mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.35, 10), mat(0x33363d, { m: 0.6, r: 0.5 })); shroud.rotation.x = Math.PI / 2; shroud.position.set(0, 0.02, 0.68); g.add(shroud);
  const drum = mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.1, 18), mat(0x5a5e48, { r: 0.6 })); drum.rotation.z = Math.PI / 2; drum.position.set(0, -0.14, 0.25); g.add(drum);
  const stock = mesh(geo.box, dark, 0.08, 0.14, 0.3); stock.position.set(0, -0.03, -0.18); g.add(stock);
  const muzzle = new THREE.Object3D(); muzzle.position.set(0, 0.02, 1.18); g.add(muzzle);
  g.userData.muzzle = muzzle;
  g.rotation.x = Math.PI / 2; // (held in the right hand, pointing forward when the arm aims)
  g.scale.setScalar(1.15);
  return g;
}

// ---------------- KIES ----------------
const FACES = ["angry", "grin", "scream", "cute"].map(faceTex);
function faceTex(kind) {
  const c = document.createElement("canvas"); c.width = c.height = 256;
  const x = c.getContext("2d");
  x.translate(128, 128);
  const eye = (ex, ey, s, tilt) => {
    x.save(); x.translate(ex, ey); x.rotate(tilt);
    x.fillStyle = "#fff"; x.beginPath(); x.ellipse(0, 0, 26 * s, 20 * s, 0, 0, 7); x.fill();
    x.fillStyle = "#ff1a1a"; x.shadowColor = "#ff0000"; x.shadowBlur = 18; x.beginPath(); x.arc(0, 2, 10 * s, 0, 7); x.fill(); x.shadowBlur = 0;
    x.fillStyle = "#000"; x.beginPath(); x.arc(0, 2, 4 * s, 0, 7); x.fill();
    x.restore();
  };
  x.lineWidth = 9; x.strokeStyle = "#1a0d00"; x.lineCap = "round";
  if (kind === "angry") {
    eye(-42, -18, 1, 0.3); eye(42, -18, 1, -0.3);
    x.beginPath(); x.moveTo(-72, -58); x.lineTo(-18, -34); x.moveTo(72, -58); x.lineTo(18, -34); x.stroke();
    teeth(x, 0, 40, 110, 34, 8);
  } else if (kind === "grin") {
    eye(-40, -22, 1.05, 0); eye(40, -22, 1.05, 0);
    x.fillStyle = "#1a0400"; x.beginPath(); x.moveTo(-80, 18); x.quadraticCurveTo(0, 110, 80, 18); x.quadraticCurveTo(0, 50, -80, 18); x.fill();
    x.fillStyle = "#fff"; for (let i = -6; i <= 6; i++) { x.beginPath(); x.moveTo(i * 11 - 5, 30 + Math.abs(i) * -1); x.lineTo(i * 11 + 5, 30); x.lineTo(i * 11, 46 - Math.abs(i) * 2); x.fill(); }
  } else if (kind === "scream") {
    eye(-40, -30, 1.15, 0.1); eye(40, -30, 1.15, -0.1);
    x.fillStyle = "#1a0400"; x.beginPath(); x.ellipse(0, 42, 34, 46, 0, 0, 7); x.fill();
    x.fillStyle = "#fff"; for (let i = -3; i <= 3; i++) { x.beginPath(); x.moveTo(i * 9 - 4, 2); x.lineTo(i * 9 + 4, 2); x.lineTo(i * 9, 16); x.fill(); x.beginPath(); x.moveTo(i * 9 - 4, 84); x.lineTo(i * 9 + 4, 84); x.lineTo(i * 9, 70); x.fill(); }
  } else {
    eye(-34, -14, 0.85, 0.25); eye(34, -14, 0.85, -0.25);
    x.beginPath(); x.arc(0, 18, 34, 0.2, Math.PI - 0.2); x.stroke();
    x.fillStyle = "#fff"; x.beginPath(); x.moveTo(-14, 47); x.lineTo(-6, 47); x.lineTo(-10, 62); x.fill(); x.beginPath(); x.moveTo(6, 47); x.lineTo(14, 47); x.lineTo(10, 62); x.fill();
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
function teeth(x, cx, cy, w, h, n) {
  x.fillStyle = "#1a0400"; x.fillRect(cx - w / 2, cy - h / 2, w, h);
  x.fillStyle = "#fff";
  for (let i = 0; i < n; i++) { const tx = cx - w / 2 + (i + 0.5) * (w / n); x.beginPath(); x.moveTo(tx - 6, cy - h / 2); x.lineTo(tx + 6, cy - h / 2); x.lineTo(tx, cy - 2); x.fill(); x.beginPath(); x.moveTo(tx - 6, cy + h / 2); x.lineTo(tx + 6, cy + h / 2); x.lineTo(tx, cy + 2); x.fill(); }
}
const goldM = new THREE.MeshStandardMaterial({ color: 0xe0a83a, metalness: 0.85, roughness: 0.28, emissive: 0x3a2200, emissiveIntensity: 1 });
const goldDark = new THREE.MeshStandardMaterial({ color: 0xa8761e, metalness: 0.85, roughness: 0.35, emissive: 0x201200 });
const bowGeo = new THREE.CylinderGeometry(0.5, 0.5, 0.14, 32);
const rimGeo = new THREE.TorusGeometry(0.5, 0.06, 8, 32);
const faceGeo = new THREE.CircleGeometry(0.44, 32);
export const kies = [];
export function kie(size = 0.4, face) {
  const g = new THREE.Group();
  const inner = new THREE.Group(); g.add(inner); // (tilted while charging)
  const bow = mesh(bowGeo, goldM); bow.rotation.x = Math.PI / 2; inner.add(bow);
  const rim = mesh(rimGeo, goldDark); inner.add(rim);
  const f = new THREE.Mesh(faceGeo, new THREE.MeshBasicMaterial({ map: FACES[face ?? (size > 0.8 ? Math.floor(Math.random() * 3) : Math.floor(Math.random() * 4))], transparent: true }));
  f.position.z = 0.075; inner.add(f);
  const neck = mesh(geo.box, goldDark, 0.22, 0.14, 0.12); neck.position.y = -0.52; inner.add(neck);
  const shaft = mesh(geo.box, goldM, 0.13, 1.25, 0.1); shaft.position.y = -1.15; inner.add(shaft);
  const tCount = 2 + Math.floor(Math.random() * 2);
  for (let i = 0; i < tCount; i++) { const t = mesh(geo.box, goldM, rand(0.16, 0.26), 0.12, 0.09); t.position.set(0.1 + t.scale.x / 2 - 0.05, -1.6 + i * 0.2, 0); inner.add(t); }
  inner.position.y = 0.6; // (pivot near the middle of the key)
  g.scale.setScalar(size);
  const k = { g, inner, size, mode: "hover", center: new THREE.Vector3(), radius: 1, spd: 1, ph: Math.random() * 7, off: Math.random() * 7, h: 0, target: null, look: null, vel: new THREE.Vector3(), alive: true, chatter: Math.random() * 5, tilt: 0 };
  kies.push(k);
  return k;
}
export function removeKie(k) { k.alive = false; k.g.removeFromParent(); const i = kies.indexOf(k); if (i >= 0) kies.splice(i, 1); }
export function clearKies() { for (const k of [...kies]) removeKie(k); }
const kTmp = new THREE.Vector3(), kTmp2 = new THREE.Vector3();
onUpdate((dt) => {
  const t = clock.t;
  kiesAround(kies.filter((k) => k.g.parent && k.g.parent.visible !== false).length);
  for (const k of kies) {
    if (!k.alive || !k.g.parent) continue;
    k.ph += dt;
    const p = k.g.position;
    if (k.mode === "orbit") {
      const a = k.ph * k.spd + k.off;
      kTmp.set(k.center.x + Math.cos(a) * k.radius, k.center.y + k.h + Math.sin(k.ph * 1.7 + k.off) * 0.35, k.center.z + Math.sin(a) * k.radius);
      p.lerp(kTmp, Math.min(1, dt * 3));
    } else if (k.mode === "chase" && k.target) {
      const T = k.target.isVector3 ? k.target : k.target.root ? kTmp2.copy(k.target.root.position).setY(k.target.root.position.y + (k.aimY ?? 1.2)) : k.target;
      kTmp.subVectors(T, p); const d = kTmp.length();
      if (d > 0.05) p.addScaledVector(kTmp.normalize(), Math.min(d, k.spd * dt));
      p.y += Math.sin(k.ph * 9) * 0.01;
    } else if (k.mode === "hover") {
      kTmp.copy(k.center); kTmp.y += Math.sin(k.ph * 2 + k.off) * 0.15; kTmp.x += Math.sin(k.ph * 1.3 + k.off) * 0.1;
      p.lerp(kTmp, Math.min(1, dt * 2));
    } else if (k.mode === "fly") {
      p.addScaledVector(k.vel, dt);
    }
    // face what it's looking at, wobble, chatter
    const L = k.look ? (k.look.isVector3 ? k.look : k.look.root ? kTmp2.copy(k.look.root.position).setY(k.look.root.position.y + 1.6) : k.look) : null;
    if (L) { k.g.lookAt(L); } else k.g.rotation.y += dt * 0.8;
    k.inner.rotation.z = Math.sin(k.ph * 3 + k.off) * 0.25;
    k.inner.rotation.x = lerp(k.inner.rotation.x, k.tilt, Math.min(1, dt * 6));
    k.inner.position.x = Math.sin(t * 40 + k.chatter) * 0.015;
  }
});
export function swarm(parent, n, o = {}) {
  const out = [];
  for (let i = 0; i < n; i++) {
    const s = o.big && Math.random() < o.big ? rand(0.75, 1.1) : rand(o.min ?? 0.18, o.max ?? 0.38);
    const k = kie(s);
    k.off = (i / n) * Math.PI * 2 + rand(-0.3, 0.3);
    k.radius = o.radius ? rand(o.radius * 0.6, o.radius * 1.2) : 1;
    k.spd = o.spd ? o.spd * rand(0.7, 1.3) : rand(0.6, 1.2);
    k.h = rand(o.hMin ?? 0, o.hMax ?? 1.5);
    k.mode = o.mode || "orbit";
    if (o.center) k.center.copy(o.center);
    k.g.position.copy(o.from || o.center || new THREE.Vector3()).add(new THREE.Vector3(rand(-0.4, 0.4), rand(-0.3, 0.3), rand(-0.4, 0.4)));
    parent.add(k.g);
    out.push(k);
  }
  return out;
}
export async function dartTo(k, target, spd = 14) { k.mode = "chase"; k.target = target; k.spd = spd; k.tilt = -Math.PI / 2; k.look = target; }
