// KEYHOLE world: turns a map (maps.js) into a 3D place with three.js. Walls, floors and ceilings are instanced boxes and
// planes; doors, the exit gate, closets, props, signs and items get their own little models. All art is drawn here in
// code (canvas textures), nothing is downloaded.
import * as THREE from "/create/vendor/three.module.js";
import { CELL, ITEMS, LOCKS, isFloor, isWall, tileAt } from "./maps.js";

export const WALL_H = 3.2;
const DOOR_W = 1.3, DOOR_H = 2.3;

// ---------------------------------------------------------------- textures (drawn once)
const texCache = {};
function tex(key, draw, rep) {
  if (texCache[key]) return texCache[key];
  const c = document.createElement("canvas"); c.width = c.height = 256;
  const g = c.getContext("2d"); draw(g, 256);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4;
  if (rep) t.repeat.set(rep[0], rep[1]);
  t.colorSpace = THREE.SRGBColorSpace;
  return (texCache[key] = t);
}
const rnd = (a) => { let s = a; return () => ((s = (s * 16807) % 2147483647) / 2147483647); };
function speckle(g, n, c, a, R) { const r = R || rnd(7); for (let i = 0; i < n; i++) { g.globalAlpha = a * r(); g.fillStyle = c; g.fillRect(r() * 256, r() * 256, 2, 2); } g.globalAlpha = 1; }
const TEX = {
  wallpaper: () => tex("wp", (g, S) => {
    g.fillStyle = "#3a2a4a"; g.fillRect(0, 0, S, S);
    for (let x = 0; x < S; x += 32) { g.fillStyle = "#33243f"; g.fillRect(x, 0, 12, S); }
    g.fillStyle = "rgba(201,162,39,0.22)";
    for (let y = 16; y < S * 0.62; y += 40) for (let x = 16; x < S; x += 32) { g.beginPath(); g.moveTo(x, y - 9); g.lineTo(x + 6, y); g.lineTo(x, y + 9); g.lineTo(x - 6, y); g.fill(); }
    g.fillStyle = "#2a1a12"; g.fillRect(0, S * 0.66, S, S * 0.34); // wainscot
    g.fillStyle = "#3b2618"; for (let x = 4; x < S; x += 64) g.fillRect(x, S * 0.7, 56, S * 0.26);
    g.fillStyle = "#c9a227"; g.fillRect(0, S * 0.65, S, 4);
    speckle(g, 900, "#000", 0.25);
  }),
  brick: () => tex("br", (g, S) => {
    g.fillStyle = "#3d2a24"; g.fillRect(0, 0, S, S);
    const r = rnd(3);
    for (let y = 0, row = 0; y < S; y += 22, row++) for (let x = (row % 2) * -24; x < S; x += 48) {
      const v = 80 + r() * 40; g.fillStyle = `rgb(${v + 30},${v * 0.45},${v * 0.35})`; g.fillRect(x + 2, y + 2, 44, 18);
    }
    speckle(g, 1500, "#000", 0.3);
  }),
  hedge: () => tex("hg", (g, S) => {
    g.fillStyle = "#16301a"; g.fillRect(0, 0, S, S);
    const r = rnd(11);
    for (let i = 0; i < 2600; i++) { const v = 40 + r() * 70; g.fillStyle = `rgb(${v * 0.4},${v},${v * 0.35})`; g.beginPath(); g.arc(r() * S, r() * S, 2 + r() * 4, 0, 7); g.fill(); }
  }),
  wood: () => tex("wd", (g, S) => {
    const r = rnd(5);
    for (let y = 0; y < S; y += 32) {
      const v = 70 + r() * 30; g.fillStyle = `rgb(${v + 30},${v * 0.7},${v * 0.42})`; g.fillRect(0, y, S, 32);
      g.fillStyle = "rgba(0,0,0,0.5)"; g.fillRect(0, y, S, 2); g.fillRect((r() * S) | 0, y, 2, 32);
      for (let i = 0; i < 20; i++) { g.fillStyle = "rgba(40,20,8,0.25)"; g.fillRect(r() * S, y + 4 + r() * 24, 30 + r() * 60, 1); }
    }
  }),
  tile: () => tex("tl", (g, S) => {
    for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) { g.fillStyle = (x + y) % 2 ? "#a7adb3" : "#d8d4c8"; g.fillRect(x * 64, y * 64, 64, 64); }
    g.strokeStyle = "rgba(0,0,0,0.35)"; g.lineWidth = 2; for (let i = 0; i <= 4; i++) { g.beginPath(); g.moveTo(i * 64, 0); g.lineTo(i * 64, S); g.moveTo(0, i * 64); g.lineTo(S, i * 64); g.stroke(); }
    speckle(g, 1200, "#3a2a1a", 0.35);
  }),
  carpet: () => tex("cp", (g, S) => {
    g.fillStyle = "#5e1a24"; g.fillRect(0, 0, S, S);
    g.strokeStyle = "#a27a24"; g.lineWidth = 3; g.strokeRect(12, 12, S - 24, S - 24);
    g.fillStyle = "#7a2632";
    for (let y = 48; y < S; y += 80) for (let x = 48; x < S; x += 80) { g.beginPath(); g.arc(x, y, 18, 0, 7); g.fill(); g.strokeStyle = "rgba(201,162,39,0.6)"; g.lineWidth = 2; g.stroke(); }
    speckle(g, 2500, "#000", 0.25);
  }),
  grass: () => tex("gr", (g, S) => {
    g.fillStyle = "#1c3317"; g.fillRect(0, 0, S, S);
    const r = rnd(13);
    for (let i = 0; i < 4000; i++) { const v = 30 + r() * 60; g.fillStyle = `rgb(${v * 0.5},${v},${v * 0.4})`; g.fillRect(r() * S, r() * S, 1, 3 + r() * 4); }
  }),
  ceiling: () => tex("cl", (g, S) => { g.fillStyle = "#1e1a1c"; g.fillRect(0, 0, S, S); speckle(g, 2000, "#000", 0.4); g.fillStyle = "#2a2426"; g.fillRect(0, 0, S, 6); g.fillRect(0, 0, 6, S); }),
  door: () => tex("dr", (g, S) => {
    g.fillStyle = "#5a3820"; g.fillRect(0, 0, S, S);
    g.fillStyle = "#4a2c18"; g.fillRect(24, 16, S - 48, S * 0.38); g.fillRect(24, S * 0.5, S - 48, S * 0.44);
    g.strokeStyle = "#2a160a"; g.lineWidth = 4; g.strokeRect(24, 16, S - 48, S * 0.38); g.strokeRect(24, S * 0.5, S - 48, S * 0.44);
    speckle(g, 900, "#000", 0.3);
  }),
  steel: () => tex("st", (g, S) => { g.fillStyle = "#5d646b"; g.fillRect(0, 0, S, S); speckle(g, 3000, "#222", 0.4); g.fillStyle = "#3c4248"; for (let i = 0; i < 4; i++) { g.beginPath(); g.arc(20 + (i % 2) * (S - 40), 20 + (i >> 1) * (S - 40), 6, 0, 7); g.fill(); } }),
};

const MAT = {};
function mat(key, make) { return MAT[key] || (MAT[key] = make()); }
const std = (c, o) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.8, ...(o || {}) });

// ---------------------------------------------------------------- items (also used in hands)
export function makeItemMesh(id) {
  const it = ITEMS[id] || ITEMS.kred, g = new THREE.Group();
  const m = std(it.color, { metalness: 0.5, roughness: 0.35, emissive: new THREE.Color(it.color), emissiveIntensity: 0.25 });
  const metal = std("#9aa3ad", { metalness: 0.8, roughness: 0.3 });
  const wood = std("#7a4a26");
  const add = (geo, mt, x, y, z, rx, ry, rz) => { const me = new THREE.Mesh(geo, mt); me.position.set(x || 0, y || 0, z || 0); me.rotation.set(rx || 0, ry || 0, rz || 0); g.add(me); return me; };
  if (id[0] === "k" && id.length > 3) { // a key
    add(new THREE.TorusGeometry(0.09, 0.03, 8, 20), m, 0, 0.12);
    add(new THREE.CylinderGeometry(0.022, 0.022, 0.26, 8), m, 0, -0.06);
    add(new THREE.BoxGeometry(0.07, 0.03, 0.03), m, 0.035, -0.15);
    add(new THREE.BoxGeometry(0.05, 0.03, 0.03), m, 0.025, -0.09);
  } else if (id === "hammer") {
    add(new THREE.CylinderGeometry(0.025, 0.03, 0.42, 8), wood, 0, -0.05);
    add(new THREE.BoxGeometry(0.22, 0.08, 0.08), metal, 0, 0.17);
  } else if (id === "wrench") {
    add(new THREE.BoxGeometry(0.05, 0.4, 0.025), metal, 0, -0.04);
    add(new THREE.BoxGeometry(0.15, 0.07, 0.03), metal, 0, 0.18); add(new THREE.BoxGeometry(0.04, 0.07, 0.03), metal, -0.06, 0.24); add(new THREE.BoxGeometry(0.04, 0.07, 0.03), metal, 0.06, 0.24);
  } else if (id === "fuse") {
    add(new THREE.CylinderGeometry(0.05, 0.05, 0.2, 12), std("#ffb04a", { emissive: new THREE.Color("#ff8a00"), emissiveIntensity: 0.9, transparent: true, opacity: 0.85 }));
    add(new THREE.CylinderGeometry(0.06, 0.06, 0.05, 12), metal, 0, 0.12); add(new THREE.CylinderGeometry(0.06, 0.06, 0.05, 12), metal, 0, -0.12);
  } else if (id === "note") {
    const c = document.createElement("canvas"); c.width = 128; c.height = 96; const x = c.getContext("2d");
    x.fillStyle = "#f3ecd2"; x.fillRect(0, 0, 128, 96); x.fillStyle = "#2a1a12"; x.font = "bold 34px monospace"; x.fillText("# ? ?", 18, 60);
    x.strokeStyle = "rgba(0,0,0,0.25)"; for (let y = 20; y < 96; y += 16) { x.beginPath(); x.moveTo(6, y); x.lineTo(122, y); x.stroke(); }
    add(new THREE.PlaneGeometry(0.3, 0.22), new THREE.MeshStandardMaterial({ map: new THREE.CanvasTexture(c), side: THREE.DoubleSide, emissive: new THREE.Color("#3a3220"), roughness: 0.9 }), 0, 0, 0, -0.3);
  } else if (id === "crank") {
    add(new THREE.CylinderGeometry(0.03, 0.03, 0.32, 8), m, 0, 0, 0, 0, 0, Math.PI / 2);
    add(new THREE.CylinderGeometry(0.03, 0.03, 0.22, 8), m, 0.16, 0.11);
    add(new THREE.CylinderGeometry(0.04, 0.04, 0.12, 8), wood, 0.16, 0.24);
    add(new THREE.BoxGeometry(0.06, 0.06, 0.06), m, -0.17, 0);
  } else if (id === "gear") {
    add(new THREE.TorusGeometry(0.14, 0.04, 6, 18), m);
    for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2; add(new THREE.BoxGeometry(0.06, 0.06, 0.05), m, Math.cos(a) * 0.2, Math.sin(a) * 0.2, 0, 0, 0, a); }
    add(new THREE.CylinderGeometry(0.04, 0.04, 0.06, 10), metal, 0, 0, 0, Math.PI / 2);
  } else if (id === "battery") {
    add(new THREE.CylinderGeometry(0.06, 0.06, 0.22, 12), m);
    add(new THREE.CylinderGeometry(0.025, 0.025, 0.04, 8), metal, 0, 0.13);
  }
  g.userData.item = id;
  return g;
}

// ---------------------------------------------------------------- props
function prop(p, face) {
  const g = new THREE.Group();
  const wood = mat("pwood", () => std("#5a3820", { map: TEX.door() })), dark = mat("pdark", () => std("#2a1a12")), brass = mat("brass", () => std("#c9a227", { metalness: 0.7, roughness: 0.35 }));
  const add = (geo, m, x, y, z) => { const me = new THREE.Mesh(geo, m); me.position.set(x, y, z); g.add(me); return me; };
  if (p === "table") { add(new THREE.BoxGeometry(1.7, 0.08, 1.2), wood, 0, 0.82, 0); for (const [x, z] of [[-0.75, -0.5], [0.75, -0.5], [-0.75, 0.5], [0.75, 0.5]]) add(new THREE.BoxGeometry(0.08, 0.8, 0.08), dark, x, 0.4, z); add(new THREE.CylinderGeometry(0.06, 0.08, 0.25, 8), brass, 0.3, 0.98, 0.1); }
  else if (p === "shelf") {
    add(new THREE.BoxGeometry(1.9, 2.6, 0.5), dark, 0, 1.3, -0.72);
    const r = rnd(p.length * 31 + (face.dx + 3) * 7);
    for (let s = 0; s < 4; s++) for (let i = 0; i < 9; i++) { const c = ["#6b1f1f", "#1f3d6b", "#2f5a2a", "#6b5a1f", "#4a2a5a"][(r() * 5) | 0]; add(new THREE.BoxGeometry(0.15, 0.4 + r() * 0.12, 0.34), mat("bk" + c, () => std(c)), -0.75 + i * 0.19, 0.4 + s * 0.6, -0.6); }
  }
  else if (p === "bed") { add(new THREE.BoxGeometry(1.4, 0.45, 1.9), dark, 0, 0.25, 0); add(new THREE.BoxGeometry(1.3, 0.18, 1.8), mat("sheet", () => std("#c8c0b0")), 0, 0.55, 0); add(new THREE.BoxGeometry(1.4, 0.9, 0.1), wood, 0, 0.6, -0.95); add(new THREE.BoxGeometry(0.6, 0.12, 0.35), mat("pillow", () => std("#e8e0d0")), 0, 0.68, -0.65); }
  else if (p === "couch") { add(new THREE.BoxGeometry(1.8, 0.45, 0.85), mat("couch", () => std("#4a1a2a")), 0, 0.3, 0); add(new THREE.BoxGeometry(1.8, 0.7, 0.2), mat("couch", () => std("#4a1a2a")), 0, 0.65, -0.35); for (const x of [-0.85, 0.85]) add(new THREE.BoxGeometry(0.15, 0.6, 0.85), mat("couch", () => std("#4a1a2a")), x, 0.45, 0); }
  else if (p === "plant") { add(new THREE.CylinderGeometry(0.25, 0.18, 0.45, 10), mat("pot", () => std("#7a3a20")), 0, 0.22, 0); const lf = mat("leaf", () => std("#1f4a1c")); for (let i = 0; i < 5; i++) add(new THREE.SphereGeometry(0.32, 8, 6), lf, Math.cos(i * 1.3) * 0.18, 0.75 + (i % 3) * 0.2, Math.sin(i * 1.3) * 0.18); }
  else if (p === "lamp") {
    add(new THREE.CylinderGeometry(0.25, 0.3, 0.06, 12), brass, 0, 0.03, 0); add(new THREE.CylinderGeometry(0.03, 0.03, 1.6, 8), brass, 0, 0.82, 0);
    add(new THREE.CylinderGeometry(0.22, 0.38, 0.4, 14, 1, true), mat("shade", () => std("#d9b46a", { emissive: new THREE.Color("#ffb347"), emissiveIntensity: 0.7, side: THREE.DoubleSide })), 0, 1.65, 0);
    add(new THREE.SphereGeometry(0.1, 10, 8), mat("bulb", () => new THREE.MeshBasicMaterial({ color: "#fff2c8" })), 0, 1.6, 0);
  }
  else if (p === "clock") {
    add(new THREE.BoxGeometry(0.9, 2.9, 0.6), dark, 0, 1.45, -0.6);
    const c = document.createElement("canvas"); c.width = c.height = 128; const x = c.getContext("2d");
    x.fillStyle = "#e8dcc0"; x.beginPath(); x.arc(64, 64, 60, 0, 7); x.fill(); x.fillStyle = "#2a1a12"; x.font = "bold 14px serif"; x.textAlign = "center";
    for (let i = 1; i <= 13; i++) { const a = (i / 13) * Math.PI * 2 - Math.PI / 2; x.fillText(String(i), 64 + Math.cos(a) * 48, 69 + Math.sin(a) * 48); }
    x.strokeStyle = "#2a1a12"; x.lineWidth = 4; x.beginPath(); x.moveTo(64, 64); x.lineTo(64, 22); x.moveTo(64, 64); x.lineTo(86, 70); x.stroke();
    const face = add(new THREE.CircleGeometry(0.36, 24), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c) }), 0, 2.35, -0.29);
    face.userData.clock = 1;
    add(new THREE.CylinderGeometry(0.12, 0.12, 0.02, 16), brass, 0, 1.0, -0.29).rotation.x = Math.PI / 2;
  }
  else if (p === "crate") { add(new THREE.BoxGeometry(1.2, 1.1, 1.2), mat("crate", () => std("#7a5a32", { map: TEX.wood() })), 0, 0.55, 0); add(new THREE.BoxGeometry(0.9, 0.8, 0.9), mat("crate", () => std("#7a5a32", { map: TEX.wood() })), 0.2, 1.5, 0.1); }
  else if (p === "barrel") { for (const [x, z] of [[-0.4, -0.3], [0.45, 0.25]]) add(new THREE.CylinderGeometry(0.42, 0.42, 1.2, 14), mat("barrel", () => std("#5a3a20")), x, 0.6, z); }
  else if (p === "piano") { add(new THREE.BoxGeometry(1.8, 1.4, 0.7), mat("piano", () => std("#111", { roughness: 0.3 })), 0, 0.7, -0.55); add(new THREE.BoxGeometry(1.6, 0.06, 0.3), mat("keys", () => std("#eee")), 0, 0.8, -0.1); }
  g.rotation.y = Math.atan2(face.dx, face.dy); // (models face +z; turn them to face the open side)
  return g;
}

// ---------------------------------------------------------------- the world
export function buildWorld(scene, map) {
  const root = new THREE.Group(); scene.add(root);
  const W = map.w, H = map.h;
  const cells = new Array(W * H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const c = tileAt(map, x, y);
    cells[y * W + x] = { t: c, solid: !isFloor(c), door: -1, exit: false, prop: false, closet: -1, out: c === "_" };
  }
  const cell = (x, y) => (x < 0 || y < 0 || x >= W || y >= H ? null : cells[y * W + x]);
  const wx = (x) => (x + 0.5) * CELL, wz = (y) => (y + 0.5) * CELL;
  const objAt = new Map();
  for (const o of map.o) objAt.set(o.x + "," + o.y, (objAt.get(o.x + "," + o.y) || []).concat(o));
  const isWallXY = (x, y) => { const c = tileAt(map, x, y); return c === " " || isWall(c); };
  const blockingXY = (x, y) => isWallXY(x, y) || (objAt.get(x + "," + y) || []).some((o) => o.k === "prop" || o.k === "closet");
  const openFace = (x, y) => { // the side of a cell that's open floor (props and closets turn to face it)
    for (const [dx, dy] of [[0, 1], [0, -1], [1, 0], [-1, 0]]) if (isWallXY(x - dx, y - dy) && !blockingXY(x + dx, y + dy)) return { dx, dy };
    for (const [dx, dy] of [[0, 1], [0, -1], [1, 0], [-1, 0]]) if (!blockingXY(x + dx, y + dy)) return { dx, dy };
    return { dx: 0, dy: 1 };
  };

  // walls (instanced per kind), floors per kind, ceilings
  const box = new THREE.BoxGeometry(CELL, WALL_H, CELL), plane = new THREE.PlaneGeometry(CELL, CELL);
  const wallMats = {
    "#": mat("w#", () => std("#ffffff", { map: TEX.wallpaper() })), "%": mat("w%", () => std("#ffffff", { map: TEX.brick() })), "=": mat("w=", () => std("#ffffff", { map: TEX.hedge() })),
    " ": mat("w ", () => std("#0a0a0c")),
  };
  const floorMats = { ".": mat("f.", () => std("#ffffff", { map: TEX.wood() })), ",": mat("f,", () => std("#ffffff", { map: TEX.tile() })), ":": mat("f:", () => std("#ffffff", { map: TEX.carpet() })), "_": mat("f_", () => std("#ffffff", { map: TEX.grass() })) };
  const ceilMat = mat("ceil", () => std("#ffffff", { map: TEX.ceiling() }));
  const groups = {};
  const nearFloor = (x, y) => { for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (isFloor(tileAt(map, x + dx, y + dy))) return true; return false; };
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const c = tileAt(map, x, y);
    let key = null;
    if (isWall(c) || (c === " " && nearFloor(x, y))) key = "w" + c;
    else if (isFloor(c)) { (groups["f" + c] = groups["f" + c] || []).push([x, y]); if (c !== "_") (groups.ceil = groups.ceil || []).push([x, y]); continue; }
    if (key) (groups[key] = groups[key] || []).push([x, y]);
  }
  const dummy = new THREE.Object3D();
  for (const [key, list] of Object.entries(groups)) {
    const isW = key[0] === "w", isC = key === "ceil";
    const hedge = key === "w=";
    const geo = isW ? (hedge ? new THREE.BoxGeometry(CELL, 2.3, CELL) : box) : plane;
    const im = new THREE.InstancedMesh(geo, isW ? wallMats[key[1]] : isC ? ceilMat : floorMats[key[1]], list.length);
    list.forEach(([x, y], i) => {
      dummy.position.set(wx(x), isW ? (hedge ? 1.15 : WALL_H / 2) : isC ? WALL_H : 0, wz(y));
      dummy.rotation.set(isW ? 0 : isC ? Math.PI / 2 : -Math.PI / 2, 0, 0);
      dummy.updateMatrix(); im.setMatrixAt(i, dummy.matrix);
    });
    im.receiveShadow = false; root.add(im);
  }

  // doors + the exit gate
  const doors = [];
  let exit = null;
  const lamps = [], clocks = [];
  const closets = [];
  const signMeshes = [];
  for (const o of map.o) {
    const c = cell(o.x, o.y); if (!c) continue;
    if (o.k === "door" || o.k === "exit") {
      if (!isFloor(c.t)) { c.solid = false; c.t = "."; }
      // which way does the wall run? walls left + right -> the door spans x
      const wl = isWallXY(o.x - 1, o.y), wr = isWallXY(o.x + 1, o.y), wu = isWallXY(o.x, o.y - 1), wd = isWallXY(o.x, o.y + 1);
      const alongX = wl && wr ? true : wu && wd ? false : wl || wr;
      const g = new THREE.Group(); g.position.set(wx(o.x), 0, wz(o.y)); g.rotation.y = alongX ? 0 : Math.PI / 2; root.add(g);
      const frameM = c.out ? wallMats["%"] : wallMats["#"];
      const lintelH = WALL_H - DOOR_H;
      const lintel = new THREE.Mesh(new THREE.BoxGeometry(CELL, lintelH, 0.3), frameM); lintel.position.set(0, DOOR_H + lintelH / 2, 0); g.add(lintel);
      if (o.k === "door") {
        const sideW = (CELL - DOOR_W) / 2;
        for (const s of [-1, 1]) { const p = new THREE.Mesh(new THREE.BoxGeometry(sideW, DOOR_H, 0.3), frameM); p.position.set(s * (DOOR_W / 2 + sideW / 2), DOOR_H / 2, 0); g.add(p); }
        const d = { o, x: o.x, y: o.y, idx: doors.length, g, alongX, open: 0, target: 0, lock: o.l, unlocked: o.l === "none", isOpen: false, deco: [] };
        makeDoorPanel(d);
        c.door = d.idx; doors.push(d);
      } else {
        exit = { o, x: o.x, y: o.y, g, alongX, open: 0, target: 0, bars: new THREE.Group(), parts: {} };
        const iron = mat("iron", () => std("#2a2a2e", { metalness: 0.7, roughness: 0.4 }));
        for (let i = 0; i < 9; i++) { const b = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, DOOR_H + 0.1, 6), iron); b.position.set(-0.9 + i * 0.225, DOOR_H / 2, 0); exit.bars.add(b); }
        for (const yy of [0.3, 1.2, 2.1]) { const r = new THREE.Mesh(new THREE.BoxGeometry(1.95, 0.08, 0.06), iron); r.position.set(0, yy, 0); exit.bars.add(r); }
        g.add(exit.bars);
        // a panel above the gate shows each part it needs (they light up when fitted)
        const need = o.n || [];
        need.forEach((n, i) => {
          const holder = new THREE.Group(); holder.position.set((i - (need.length - 1) / 2) * 0.5, DOOR_H + 0.45, -0.2);
          const ghost = makeItemMesh(n); ghost.scale.setScalar(1.1);
          ghost.traverse((m) => { if (m.isMesh) { m.material = m.material.clone(); m.material.transparent = true; m.material.opacity = 0.25; m.material.emissiveIntensity = 0; } });
          holder.add(ghost); g.add(holder); exit.parts[n] = { holder, ghost, real: null };
        });
        c.exit = true;
      }
    } else if (o.k === "prop") {
      c.solid = true; c.prop = true;
      const face = openFace(o.x, o.y);
      const p = prop(o.p, face); p.position.set(wx(o.x), 0, wz(o.y)); root.add(p);
      if (o.p === "lamp") lamps.push(new THREE.Vector3(wx(o.x), 1.6, wz(o.y)));
      if (o.p === "clock") p.traverse((m) => { if (m.userData.clock) clocks.push(m); });
    } else if (o.k === "closet") {
      c.solid = true; c.closet = closets.length;
      const face = openFace(o.x, o.y);
      const g = new THREE.Group(); g.position.set(wx(o.x), 0, wz(o.y)); g.rotation.y = Math.atan2(face.dx, face.dy); root.add(g);
      const wood = mat("closet", () => std("#3b2618", { map: TEX.door() }));
      const bodyM = new THREE.Mesh(new THREE.BoxGeometry(1.5, 2.5, 1.0), wood); bodyM.position.set(0, 1.25, -0.35); g.add(bodyM);
      const doorsG = []; // two little doors on the front
      for (const s of [-1, 1]) {
        const piv = new THREE.Group(); piv.position.set(s * 0.72, 0, 0.16); g.add(piv);
        const pan = new THREE.Mesh(new THREE.BoxGeometry(0.71, 2.3, 0.05), wood); pan.position.set(-s * 0.355, 1.2, 0); piv.add(pan);
        for (let i = 0; i < 6; i++) { const sl = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.03, 0.06), mat("slat", () => std("#140c06"))); sl.position.set(-s * 0.355, 1.5 + i * 0.09, 0.01); piv.add(sl); }
        doorsG.push(piv);
      }
      closets.push({ x: o.x, y: o.y, face, g, doors: doorsG, open: 0, target: 0, by: 0, pos: new THREE.Vector3(wx(o.x) + face.dx * 0.1, 0, wz(o.y) + face.dy * 0.1) });
    } else if (o.k === "sign") {
      const s = makeSign(o.m);
      // on the nearest wall, facing into the room
      let placed = false;
      for (const [dx, dy] of [[0, -1], [0, 1], [-1, 0], [1, 0]]) if (isWallXY(o.x + dx, o.y + dy)) {
        s.position.set(wx(o.x) + dx * (CELL / 2 - 0.02), 1.7, wz(o.y) + dy * (CELL / 2 - 0.02)); s.rotation.y = Math.atan2(-dx, -dy); placed = true; break;
      }
      if (!placed) { s.position.set(wx(o.x), 1.4, wz(o.y)); const post = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 1.4, 6), mat("pdark", () => std("#2a1a12"))); post.position.set(wx(o.x), 0.7, wz(o.y)); root.add(post); }
      root.add(s); signMeshes.push(s);
    }
  }

  // light: a dim moon + ambience; lamps share a few real lights (given to the lamps nearest the camera)
  const dark = map.s && Number.isFinite(map.s.dark) ? map.s.dark : 0.6;
  const amb = new THREE.HemisphereLight("#7a7aaa", "#2a1a14", 0.95 - dark * 0.6); root.add(amb);
  const moon = new THREE.DirectionalLight("#7d8fd8", 0.35 - dark * 0.2); moon.position.set(-20, 40, 10); root.add(moon);
  const pool = [];
  for (let i = 0; i < Math.min(5, lamps.length); i++) { const l = new THREE.PointLight("#ffb860", 12, 13, 1.4); root.add(l); pool.push(l); }
  let poolT = 0;

  function makeDoorPanel(d) {
    const g = d.g, L = LOCKS[d.lock] || LOCKS.none, it = ITEMS[L.item];
    const piv = new THREE.Group(); piv.position.set(-DOOR_W / 2, 0, 0); g.add(piv); d.piv = piv;
    if (d.lock === "wrench") { // a bolted grate that slides up
      const iron = mat("iron", () => std("#2a2a2e", { metalness: 0.7, roughness: 0.4 }));
      for (let i = 0; i < 6; i++) { const b = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, DOOR_H, 6), iron); b.position.set(0.1 + i * 0.22, DOOR_H / 2, 0); piv.add(b); }
      for (const yy of [0.25, 1.15, 2.05]) { const r = new THREE.Mesh(new THREE.BoxGeometry(DOOR_W, 0.07, 0.06), iron); r.position.set(DOOR_W / 2, yy, 0); piv.add(r); }
      for (const [x, yy] of [[0.06, 0.25], [DOOR_W - 0.06, 0.25], [0.06, 2.05], [DOOR_W - 0.06, 2.05]]) { const bolt = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.1, 6), mat("bolt", () => std("#c0c6cc", { metalness: 0.9, roughness: 0.2 }))); bolt.rotation.x = Math.PI / 2; bolt.position.set(x, yy, 0.05); piv.add(bolt); d.deco.push(bolt); }
      d.slide = true; return;
    }
    const isSteel = d.lock === "fuse" || d.lock === "code";
    const paint = it && d.lock[0] === "k" ? it.color : null;
    const m = isSteel ? mat("steel", () => std("#ffffff", { map: TEX.steel(), metalness: 0.5, roughness: 0.45 })) : paint ? mat("dp" + paint, () => std(paint, { map: TEX.door(), roughness: 0.6 })) : mat("dwood", () => std("#ffffff", { map: TEX.door() }));
    const panel = new THREE.Mesh(new THREE.BoxGeometry(DOOR_W, DOOR_H, 0.08), m); panel.position.set(DOOR_W / 2, DOOR_H / 2, 0); piv.add(panel);
    const knob = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 6), mat("brass", () => std("#c9a227", { metalness: 0.7, roughness: 0.35 })));
    for (const s of [-1, 1]) { const k = knob.clone(); k.position.set(DOOR_W - 0.15, 1.05, s * 0.07); piv.add(k); }
    if (paint) { // a glowing lock plate in the key's color, both sides
      for (const s of [-1, 1]) {
        const plate = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.24, 0.03), mat("lk" + paint, () => std(paint, { emissive: new THREE.Color(paint), emissiveIntensity: 1.2 })));
        plate.position.set(DOOR_W - 0.15, 1.3, s * 0.06); piv.add(plate); d.deco.push(plate);
        const hole = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.1, 0.035), mat("hole", () => std("#000"))); hole.position.set(DOOR_W - 0.15, 1.3, s * 0.07); piv.add(hole); d.deco.push(hole);
      }
    }
    if (d.lock === "hammer") { // boards nailed across the doorway (fall off when you use the hammer)
      const plank = mat("plank", () => std("#8a6a42", { map: TEX.wood() }));
      for (const [yy, rot] of [[0.6, 0.35], [1.35, -0.3], [1.95, 0.2]]) for (const s of [-1, 1]) {
        const b = new THREE.Mesh(new THREE.BoxGeometry(1.95, 0.22, 0.06), plank); b.position.set(0, yy, s * 0.2); b.rotation.z = rot; g.add(b); d.deco.push(b);
      }
    }
    if (d.lock === "fuse") { // a fuse box beside the door: red light until a fuse goes in
      for (const s of [-1, 1]) {
        const bx = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.45, 0.12), mat("fbox", () => std("#4a4f55", { metalness: 0.6 }))); bx.position.set(DOOR_W / 2 + 0.2, 1.4, s * 0.2); g.add(bx);
        const lt = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 6), new THREE.MeshBasicMaterial({ color: "#ff2a1a" })); lt.position.set(DOOR_W / 2 + 0.2, 1.55, s * 0.27); g.add(lt);
        (d.lights = d.lights || []).push(lt);
      }
    }
    if (d.lock === "code") {
      for (const s of [-1, 1]) {
        const kp = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.3, 0.05), mat("kpad", () => std("#1a1a1a"))); kp.position.set(DOOR_W / 2 + 0.17, 1.3, s * 0.18); g.add(kp);
        const sc = new THREE.Mesh(new THREE.PlaneGeometry(0.16, 0.06), new THREE.MeshBasicMaterial({ color: "#ff3322" })); sc.position.set(DOOR_W / 2 + 0.17, 1.38, s * 0.21); sc.rotation.y = s < 0 ? Math.PI : 0; g.add(sc);
        (d.lights = d.lights || []).push(sc);
      }
    }
  }
  function makeSign(text) {
    const c = document.createElement("canvas"); c.width = 512; c.height = 128; const x = c.getContext("2d");
    x.fillStyle = "#2a1a12"; x.fillRect(0, 0, 512, 128); x.strokeStyle = "#c9a227"; x.lineWidth = 6; x.strokeRect(6, 6, 500, 116);
    x.fillStyle = "#f0e0b0"; x.textAlign = "center"; x.textBaseline = "middle";
    let size = 44; x.font = "bold " + size + "px Georgia, serif";
    while (x.measureText(text).width > 470 && size > 18) { size -= 2; x.font = "bold " + size + "px Georgia, serif"; }
    x.fillText(text, 256, 66);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
    return new THREE.Mesh(new THREE.PlaneGeometry(1.4, 0.35), new THREE.MeshStandardMaterial({ map: t, emissive: new THREE.Color("#3a2a10"), emissiveMap: t, roughness: 0.8 }));
  }

  return {
    root, cells, cell, W, H, doors, exit, closets, lamps, wx, wz,
    // the door/gate state changed: animate toward it
    setDoor(i, open, unlocked) {
      const d = doors[i]; if (!d) return;
      d.isOpen = !!open; if (unlocked) d.unlocked = true;
      d.target = d.isOpen ? 1 : 0;
      if (d.unlocked && d.lock !== "none") {
        for (const b of d.deco) if (d.lock === "hammer") b.userData.fall = b.userData.fall || 0.001;
        if (d.lights) for (const l of d.lights) l.material.color.set("#33ff55");
      }
    },
    setExitPart(n) {
      if (!exit || !exit.parts[n] || exit.parts[n].real) return;
      const p = exit.parts[n]; p.ghost.visible = false; p.real = makeItemMesh(n); p.real.scale.setScalar(1.1); p.holder.add(p.real);
    },
    setExitOpen(o) { if (exit) exit.target = o ? 1 : 0; },
    reset() {
      for (const d of doors) { d.isOpen = false; d.unlocked = d.lock === "none"; d.target = d.open = 0; for (const b of d.deco) { b.visible = true; b.userData.fall = 0; if (b.userData.home) { b.position.copy(b.userData.home); b.rotation.copy(b.userData.homeR); } } if (d.lights) for (const l of d.lights) l.material.color.set(d.lock === "fuse" ? "#ff2a1a" : "#ff3322"); d.piv.rotation.y = 0; d.piv.position.y = 0; }
      if (exit) { exit.target = exit.open = 0; exit.bars.position.y = 0; for (const p of Object.values(exit.parts)) { if (p.real) p.holder.remove(p.real); p.real = null; p.ghost.visible = true; } }
      for (const c of closets) { c.by = 0; c.target = c.open = 0; }
    },
    update(dt, camPos, tinkerPos, t) {
      for (const d of doors) {
        // the Tinker walks through every door: it swings open in front of him
        let tg = d.target;
        if (tinkerPos && Math.hypot(tinkerPos.x - wx(d.x), tinkerPos.z - wz(d.y)) < 1.9) tg = 1;
        d.open += (tg - d.open) * Math.min(1, dt * 5);
        if (d.slide) d.piv.position.y = d.open * (DOOR_H - 0.15);
        else d.piv.rotation.y = -d.open * 1.75;
        for (const b of d.deco) if (b.userData.fall) { // hammered-off boards drop to the floor
          if (!b.userData.home) { b.userData.home = b.position.clone(); b.userData.homeR = b.rotation.clone(); }
          b.userData.fall = Math.min(1, b.userData.fall + dt * 1.6);
          b.position.y = Math.max(0.05, b.userData.home.y - b.userData.fall * b.userData.home.y); b.rotation.z = b.userData.homeR.z * (1 - b.userData.fall);
          if (b.userData.fall >= 1 && d.lock === "hammer") b.position.z = b.userData.home.z * 2.5;
        }
      }
      if (exit) { exit.open += (exit.target - exit.open) * Math.min(1, dt * 1.2); exit.bars.position.y = exit.open * (DOOR_H - 0.1); for (const p of Object.values(exit.parts)) if (p.real) p.real.rotation.y += dt * 1.5; }
      for (const c of closets) { c.open += (c.target - c.open) * Math.min(1, dt * 8); c.doors[0].rotation.y = -c.open * 1.2; c.doors[1].rotation.y = c.open * 1.2; }
      for (const cl of clocks) cl.rotation.z = Math.sin(t * 0.5) * 0.02;
      poolT -= dt;
      if (poolT <= 0 && pool.length) {
        poolT = 0.5;
        const near = lamps.slice().sort((a, b) => a.distanceToSquared(camPos) - b.distanceToSquared(camPos));
        pool.forEach((l, i) => { if (near[i]) l.position.copy(near[i]); });
      }
      for (const l of pool) l.intensity = 11 + Math.sin(t * 13 + l.position.x) * 0.25 + (Math.random() < 0.004 ? -4 : 0); // (a flicker now and then)
    },
    dispose() { scene.remove(root); root.traverse((o) => { if (o.geometry) o.geometry.dispose(); }); },
  };
}
