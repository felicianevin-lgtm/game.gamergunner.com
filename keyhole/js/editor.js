// KEYHOLE BUILDER: draw your own escape map from above (a grid), test it, save it, share it with a code and publish it.
// Rooms, floors, walls, doors (normal or locked: colored keys, boarded up, bolted grates, power doors, code doors),
// items, closets, furniture, signs, the player start, the Tinker's spawn and the exit (with the parts it needs).
import { CELL, FLOORS, WALLS, ITEMS, LOCKS, PARTS, PROPS, CHAPTERS, emptyMap, tileAt, setTile, isFloor, isWall, checkMap, drawMapPicture } from "./maps.js";
import { api, account } from "/create/js/net.js";

const $ = (id) => document.getElementById(id);
const TILE_COL = { " ": "#07070b", ".": "#6b4a2e", ",": "#8c9298", ":": "#7a2a33", "_": "#2f5a2a", "#": "#3a2c4a", "%": "#6a3328", "=": "#24461f" };
const OBJ_ICON = { start: "🧍", villain: "👹", exit: "🏁", closet: "🗄️", sign: "🪧" };
const PROP_ICON = { table: "🍽️", shelf: "📚", bed: "🛏️", couch: "🛋️", plant: "🪴", lamp: "💡", clock: "🕰️", crate: "📦", barrel: "🛢️", piano: "🎹" };
const LOCK_ICON = { none: "🚪", hammer: "🪵", wrench: "⛓️", fuse: "⚡", code: "🔢" };

let E = null; // editor state

export function openEditor(opts) {
  if (!E) init();
  E.opts = opts || {};
  $("editor").classList.remove("hidden");
  if (opts && opts.map) load(opts.map, opts.entry || null);
  else if (!E.map) { const d = draft(); if (d) load(d.map, d.entry); else load(emptyMap(28, 20), null); }
  resize(); draw();
}
export function closeEditor() { if (E) $("editor").classList.add("hidden"); }
export function editorMap() { return E && E.map; }

function draft() { try { return JSON.parse(localStorage.getItem("kh_draft") || "null"); } catch { return null; } }
function saveDraft() { try { localStorage.setItem("kh_draft", JSON.stringify({ map: E.map, entry: E.entry })); } catch {} }
function myMaps() { try { const l = JSON.parse(localStorage.getItem("kh_maps") || "[]"); return Array.isArray(l) ? l : []; } catch { return []; } }
function setMyMaps(l) { try { localStorage.setItem("kh_maps", JSON.stringify(l)); return true; } catch { toast("Your browser's storage is full. Delete an old map."); return false; } }

function load(map, entry) {
  E.map = JSON.parse(JSON.stringify(map));
  E.map.s = { story: "", speed: 1, wake: 15, dark: 0.6, ...(E.map.s || {}) };
  E.entry = entry; E.undo = []; E.redo = []; E.sel = null;
  $("edName").value = E.map.name || "My Map";
  fit(); changed(true);
}

// ---------------------------------------------------------------- tools
const TOOLS = [
  { id: "room", icon: "🧱", name: "Room", tip: "Drag a box: floor inside, walls around it" },
  { id: "floor", icon: "🟫", name: "Floor", tip: "Paint floor", opts: Object.entries(FLOORS).map(([k, n]) => ({ v: k, n, col: TILE_COL[k] })) },
  { id: "wall", icon: "⬛", name: "Wall", tip: "Paint walls", opts: Object.entries(WALLS).map(([k, n]) => ({ v: k, n, col: TILE_COL[k] })) },
  { id: "erase", icon: "🧽", name: "Erase", tip: "Erase to nothing (and remove things)" },
  { id: "door", icon: "🚪", name: "Door", tip: "Put a door in a wall gap", opts: Object.entries(LOCKS).map(([k, L]) => ({ v: k, n: L.name, col: L.item && ITEMS[L.item] && k[0] === "k" ? ITEMS[L.item].color : null, ic: LOCK_ICON[k] || "🔒" })) },
  { id: "item", icon: "🔑", name: "Item", tip: "Things players pick up", opts: Object.entries(ITEMS).map(([k, it]) => ({ v: k, n: it.name, col: it.color, ic: it.icon })) },
  { id: "start", icon: "🧍", name: "Start", tip: "Where players spawn (up to 4)" },
  { id: "villain", icon: "👹", name: "Tinker", tip: "Where the Tinker wakes up" },
  { id: "exit", icon: "🏁", name: "Exit", tip: "The way out (a gate in a wall). Pick the parts it needs below." },
  { id: "closet", icon: "🗄️", name: "Closet", tip: "Players can hide inside" },
  { id: "prop", icon: "🪑", name: "Furniture", tip: "Tables, shelves, beds, lamps...", opts: Object.entries(PROPS).map(([k, n]) => ({ v: k, n, ic: PROP_ICON[k] })) },
  { id: "sign", icon: "🪧", name: "Sign", tip: "A sign with words (put it next to a wall)" },
  { id: "select", icon: "✋", name: "Pick", tip: "Click a thing to change or delete it" },
];

function init() {
  E = { tool: "room", opt: {}, ox: 0, oy: 0, z: 24, map: null, undo: [], redo: [], drag: null, hover: null, sel: null, exitNeeds: ["crank", "gear"] };
  const pal = $("edTools");
  for (const t of TOOLS) {
    const b = document.createElement("button"); b.type = "button"; b.dataset.t = t.id; b.title = t.tip;
    b.innerHTML = `<span>${t.icon}</span><small>${t.name}</small>`;
    b.onclick = () => pickTool(t.id); pal.appendChild(b);
    if (t.opts) E.opt[t.id] = t.opts[0].v;
  }
  E.opt.item = "kred"; E.opt.door = "kred";
  pickTool("room");
  const cv = $("edCv");
  cv.addEventListener("contextmenu", (e) => e.preventDefault());
  cv.addEventListener("pointerdown", down); cv.addEventListener("pointermove", move); window.addEventListener("pointerup", up);
  cv.addEventListener("wheel", (e) => { e.preventDefault(); zoomAt(e.offsetX, e.offsetY, e.deltaY < 0 ? 1.15 : 1 / 1.15); }, { passive: false });
  new ResizeObserver(() => { if (!$("editor").classList.contains("hidden")) { resize(); draw(); } }).observe($("edWrap")); // (the options panel below changes height with each tool)
  window.addEventListener("keydown", (e) => {
    if ($("editor").classList.contains("hidden") || /INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return;
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z") { e.preventDefault(); e.shiftKey ? redo() : undo(); }
    else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "y") { e.preventDefault(); redo(); }
    else if ((e.key === "Delete" || e.key === "Backspace") && E.sel) { snap(); E.map.o = E.map.o.filter((o) => o !== E.sel); E.sel = null; changed(); }
    else if (e.key === " ") E.space = true;
  });
  window.addEventListener("keyup", (e) => { if (e.key === " ") E.space = false; });
  $("edName").oninput = () => { E.map.name = $("edName").value.slice(0, 40); changed(true); };
  $("edUndo").onclick = undo; $("edRedo").onclick = redo;
  $("edNew").onclick = () => openModal("edNewP");
  $("edNewGo").onclick = () => {
    const w = clampI($("edNewW").value, 10, 64, 28), h = clampI($("edNewH").value, 10, 64, 20);
    load($("edNewTpl").checked ? CHAPTERS[0].map() : emptyMap(w, h), null);
    if ($("edNewTpl").checked) { E.map.name = "My Inn"; $("edName").value = E.map.name; }
    closeModals(); saveDraft();
  };
  $("edSave").onclick = save;
  $("edOpen").onclick = showMine;
  $("edTest").onclick = () => { const c = checkMap(E.map); if (!c.ok) { toast("Can't test yet: " + c.problems[0]); return; } saveDraft(); E.opts.onTest && E.opts.onTest(clone()); };
  $("edShare").onclick = share;
  $("edPublish").onclick = publishOpen;
  $("edPubGo").onclick = publish;
  $("edSettings").onclick = settingsOpen;
  $("edSetGo").onclick = settingsSave;
  $("edExit").onclick = () => { saveDraft(); E.opts.onExit && E.opts.onExit(); };
  $("edCheck").onclick = () => { const c = checkMap(E.map); toast(c.ok ? "✅ This map can be beaten! (" + c.steps + " locked doors on the way)" : "⚠️ " + c.problems.join(" ")); };
  for (const b of document.querySelectorAll("#editor .modal .close")) b.onclick = closeModals;
  $("edCopyLink").onclick = () => copy($("edShareLink").value);
  $("edFriends").onclick = () => { closeModals(); E.opts.onPlay && E.opts.onPlay(clone(), E.lastCode); };
}
const clampI = (v, lo, hi, d) => { const n = parseInt(v, 10); return Number.isFinite(n) ? Math.max(lo, Math.min(hi, n)) : d; };
const clone = () => JSON.parse(JSON.stringify(E.map));

function pickTool(id) {
  E.tool = id; E.sel = null;
  for (const b of $("edTools").children) b.classList.toggle("on", b.dataset.t === id);
  const t = TOOLS.find((x) => x.id === id), box = $("edOpts"); box.textContent = "";
  const tip = document.createElement("p"); tip.textContent = t.tip; box.appendChild(tip);
  if (t.opts) {
    const row = document.createElement("div"); row.className = "chips";
    for (const o of t.opts) {
      const b = document.createElement("button"); b.type = "button"; b.className = "chip" + (E.opt[id] === o.v ? " on" : "");
      b.innerHTML = (o.col ? `<i style="background:${o.col}"></i>` : "") + (o.ic ? o.ic + " " : "") + o.n;
      b.onclick = () => { E.opt[id] = o.v; pickTool(id); };
      row.appendChild(b);
    }
    box.appendChild(row);
  }
  if (id === "exit") {
    const p = document.createElement("p"); p.textContent = "Parts the exit needs (players find them and fit them):"; box.appendChild(p);
    const row = document.createElement("div"); row.className = "chips";
    for (const n of PARTS) {
      const b = document.createElement("button"); b.type = "button"; b.className = "chip" + (E.exitNeeds.includes(n) ? " on" : "");
      b.innerHTML = `<i style="background:${ITEMS[n].color}"></i>${ITEMS[n].icon} ${ITEMS[n].name}`;
      b.onclick = () => {
        E.exitNeeds = E.exitNeeds.includes(n) ? E.exitNeeds.filter((x) => x !== n) : E.exitNeeds.concat(n).slice(0, 6);
        const ex = E.map.o.find((o) => o.k === "exit"); if (ex) { snap(); ex.n = [...E.exitNeeds]; changed(); }
        pickTool("exit");
      };
      row.appendChild(b);
    }
    box.appendChild(row);
  }
  if (id === "select") selPanel();
}
function selPanel() {
  const box = $("edOpts");
  if (E.tool !== "select") return;
  box.querySelectorAll(".sel").forEach((x) => x.remove());
  if (!E.sel) return;
  const o = E.sel, d = document.createElement("div"); d.className = "sel";
  const name = o.k === "door" ? LOCKS[o.l].name : o.k === "item" ? ITEMS[o.i].name : o.k === "prop" ? PROPS[o.p] : o.k === "sign" ? "Sign: " + o.m : { start: "Player Start", villain: "Tinker Spawn", exit: "Exit", closet: "Closet" }[o.k];
  d.innerHTML = `<b>${esc(name)}</b> `;
  if (o.k === "sign") { const b = document.createElement("button"); b.type = "button"; b.textContent = "✏️ Change words"; b.onclick = () => { const m = prompt("Sign words (60 letters max):", o.m); if (m) { snap(); o.m = m.slice(0, 60); changed(); selPanel(); } }; d.appendChild(b); }
  const del = document.createElement("button"); del.type = "button"; del.textContent = "🗑️ Delete"; del.onclick = () => { snap(); E.map.o = E.map.o.filter((x) => x !== o); E.sel = null; changed(); selPanel(); };
  d.appendChild(del); box.appendChild(d);
}
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

// ---------------------------------------------------------------- undo
function snap() { E.undo.push(JSON.stringify(E.map)); if (E.undo.length > 80) E.undo.shift(); E.redo = []; }
function undo() { if (!E.undo.length) return; E.redo.push(JSON.stringify(E.map)); E.map = JSON.parse(E.undo.pop()); E.sel = null; changed(); }
function redo() { if (!E.redo.length) return; E.undo.push(JSON.stringify(E.map)); E.map = JSON.parse(E.redo.pop()); E.sel = null; changed(); }
let draftT = 0;
function changed(noCheck) {
  draw();
  clearTimeout(draftT); draftT = setTimeout(saveDraft, 600);
  const c = checkMap(E.map);
  $("edStatus").textContent = c.ok ? "✅ Ready to play! Players get through " + c.steps + " locked door" + (c.steps === 1 ? "" : "s") + "." : "⚠️ " + c.problems[0];
  $("edStatus").className = c.ok ? "ok" : "bad";
  $("edSize").textContent = E.map.w + " × " + E.map.h;
}

// ---------------------------------------------------------------- view
function resize() { const cv = $("edCv"), r = cv.parentElement.getBoundingClientRect(); cv.width = r.width * devicePixelRatio; cv.height = r.height * devicePixelRatio; cv.style.width = r.width + "px"; cv.style.height = r.height + "px"; }
function fit() { const cv = $("edCv"), r = cv.parentElement.getBoundingClientRect(); E.z = Math.max(8, Math.min(40, Math.min((r.width - 40) / E.map.w, (r.height - 40) / E.map.h))); E.ox = (r.width - E.map.w * E.z) / 2; E.oy = (r.height - E.map.h * E.z) / 2; }
function zoomAt(x, y, f) { const nz = Math.max(6, Math.min(80, E.z * f)); E.ox = x - (x - E.ox) * (nz / E.z); E.oy = y - (y - E.oy) * (nz / E.z); E.z = nz; draw(); }
const cellAt = (x, y) => [Math.floor((x - E.ox) / E.z), Math.floor((y - E.oy) / E.z)];
const inMap = (cx, cy) => cx >= 0 && cy >= 0 && cx < E.map.w && cy < E.map.h;
const objAt = (cx, cy) => E.map.o.find((o) => o.x === cx && o.y === cy);

function draw() {
  if (!E || !E.map) return;
  const cv = $("edCv"), g = cv.getContext("2d"), m = E.map, z = E.z;
  g.setTransform(devicePixelRatio, 0, 0, devicePixelRatio, 0, 0);
  g.fillStyle = "#020203"; g.fillRect(0, 0, cv.width, cv.height);
  g.save(); g.translate(E.ox, E.oy);
  for (let y = 0; y < m.h; y++) for (let x = 0; x < m.w; x++) {
    const c = m.t[y * m.w + x];
    g.fillStyle = TILE_COL[c]; g.fillRect(x * z, y * z, z + 0.5, z + 0.5);
    if (isWall(c)) { g.fillStyle = "rgba(255,255,255,0.07)"; g.fillRect(x * z, y * z, z, z * 0.25); }
    if (c === ",") { g.fillStyle = "rgba(255,255,255,0.12)"; g.fillRect(x * z, y * z, z / 2, z / 2); g.fillRect(x * z + z / 2, y * z + z / 2, z / 2, z / 2); }
  }
  if (z >= 10) { g.strokeStyle = "rgba(255,255,255,0.06)"; g.lineWidth = 1; g.beginPath(); for (let x = 0; x <= m.w; x++) { g.moveTo(x * z, 0); g.lineTo(x * z, m.h * z); } for (let y = 0; y <= m.h; y++) { g.moveTo(0, y * z); g.lineTo(m.w * z, y * z); } g.stroke(); }
  g.strokeStyle = "#c9a227"; g.lineWidth = 2; g.strokeRect(0, 0, m.w * z, m.h * z);
  g.textAlign = "center"; g.textBaseline = "middle"; g.font = Math.round(z * 0.7) + "px sans-serif";
  for (const o of m.o) {
    const cx = (o.x + 0.5) * z, cy = (o.y + 0.5) * z;
    if (o.k === "door") {
      const L = LOCKS[o.l], col = L.item && o.l[0] === "k" ? ITEMS[L.item].color : o.l === "none" ? "#b07a44" : "#8a939c";
      g.fillStyle = col; g.fillRect(o.x * z + z * 0.12, o.y * z + z * 0.12, z * 0.76, z * 0.76);
      if (o.l !== "none") g.fillText(o.l[0] === "k" ? "🔒" : LOCK_ICON[o.l], cx, cy + 1);
    } else if (o.k === "item") {
      g.fillStyle = ITEMS[o.i].color; g.beginPath(); g.arc(cx, cy, z * 0.42, 0, 7); g.fill();
      g.fillText(ITEMS[o.i].icon, cx, cy + 1);
    } else if (o.k === "exit") {
      g.fillStyle = "#e8e8e8"; g.fillRect(o.x * z + 2, o.y * z + 2, z - 4, z - 4); g.fillText("🏁", cx, cy + 1);
    } else if (o.k === "prop") { g.fillText(PROP_ICON[o.p] || "🪑", cx, cy + 1); }
    else g.fillText(OBJ_ICON[o.k] || "?", cx, cy + 1);
    if (o === E.sel) { g.strokeStyle = "#fff"; g.lineWidth = 2; g.strokeRect(o.x * z + 1, o.y * z + 1, z - 2, z - 2); }
  }
  // the room tool's box while dragging
  if (E.drag && E.drag.room) {
    const [x0, y0, x1, y1] = E.drag.room; g.strokeStyle = "#ffd21f"; g.lineWidth = 2; g.setLineDash([6, 4]);
    g.strokeRect(Math.min(x0, x1) * z, Math.min(y0, y1) * z, (Math.abs(x1 - x0) + 1) * z, (Math.abs(y1 - y0) + 1) * z); g.setLineDash([]);
  }
  if (E.hover && inMap(...E.hover)) { g.strokeStyle = "rgba(255,210,31,0.8)"; g.lineWidth = 2; g.strokeRect(E.hover[0] * z, E.hover[1] * z, z, z); }
  g.restore();
}

// ---------------------------------------------------------------- editing
const pointers = new Map();
function down(e) {
  const cv = $("edCv"); cv.setPointerCapture(e.pointerId);
  pointers.set(e.pointerId, { x: e.offsetX, y: e.offsetY });
  if (pointers.size === 2) { const [a, b] = [...pointers.values()]; E.pinch = { d: Math.hypot(a.x - b.x, a.y - b.y), cx: (a.x + b.x) / 2, cy: (a.y + b.y) / 2 }; E.drag = null; return; }
  if (e.button === 1 || e.button === 2 && E.tool === "room" || E.space) { E.drag = { pan: true, x: e.offsetX, y: e.offsetY }; return; }
  const [cx, cy] = cellAt(e.offsetX, e.offsetY);
  if (e.button === 2) { const o = objAt(cx, cy); if (o) { snap(); E.map.o = E.map.o.filter((x) => x !== o); changed(); } else { E.drag = { pan: true, x: e.offsetX, y: e.offsetY }; } return; }
  if (!inMap(cx, cy)) { E.drag = { pan: true, x: e.offsetX, y: e.offsetY }; return; }
  snap();
  if (E.tool === "room") { E.drag = { room: [cx, cy, cx, cy] }; draw(); return; }
  if (E.tool === "select") { E.sel = objAt(cx, cy) || null; E.drag = E.sel ? { moving: E.sel } : null; selPanel(); draw(); if (!E.sel) E.undo.pop(); return; }
  E.drag = { paint: true, last: null };
  paint(cx, cy);
}
function move(e) {
  if (pointers.has(e.pointerId)) pointers.set(e.pointerId, { x: e.offsetX, y: e.offsetY });
  if (E.pinch && pointers.size === 2) {
    const [a, b] = [...pointers.values()], d = Math.hypot(a.x - b.x, a.y - b.y), cx = (a.x + b.x) / 2, cy = (a.y + b.y) / 2;
    E.ox += cx - E.pinch.cx; E.oy += cy - E.pinch.cy; zoomAt(cx, cy, d / E.pinch.d); E.pinch = { d, cx, cy }; return;
  }
  const [cx, cy] = cellAt(e.offsetX, e.offsetY);
  E.hover = [cx, cy];
  const D = E.drag;
  if (D && D.pan) { E.ox += e.offsetX - D.x; E.oy += e.offsetY - D.y; D.x = e.offsetX; D.y = e.offsetY; }
  else if (D && D.room) { D.room[2] = Math.max(0, Math.min(E.map.w - 1, cx)); D.room[3] = Math.max(0, Math.min(E.map.h - 1, cy)); }
  else if (D && D.moving && inMap(cx, cy) && (D.moving.x !== cx || D.moving.y !== cy) && !objAt(cx, cy)) {
    if (canHold(D.moving.k, cx, cy)) { D.moving.x = cx; D.moving.y = cy; if (D.moving.k === "door" || D.moving.k === "exit") floorUnder(cx, cy); }
  }
  else if (D && D.paint && inMap(cx, cy)) paint(cx, cy);
  draw();
}
function up(e) {
  pointers.delete(e.pointerId);
  if (pointers.size < 2) E && (E.pinch = null);
  if (!E || !E.drag) return;
  const D = E.drag; E.drag = null;
  if (D.room) {
    const [a, b, c, d] = D.room, x0 = Math.min(a, c), x1 = Math.max(a, c), y0 = Math.min(b, d), y1 = Math.max(b, d);
    if (x1 - x0 < 2 || y1 - y0 < 2) { toast("Drag a bigger box (at least 3 × 3)."); E.undo.pop(); draw(); return; }
    const fl = E.opt.floor || ".", wl = E.opt.wall || "#";
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      const edge = x === x0 || x === x1 || y === y0 || y === y1;
      if (edge) {
        // walls around the room, but a wall between two rooms stays one wall, and doors stay
        const o = objAt(x, y); if (o && (o.k === "door" || o.k === "exit")) continue;
        setTile(E.map, x, y, wl);
        E.map.o = E.map.o.filter((q) => !(q.x === x && q.y === y));
      } else if (!isFloor(tileAt(E.map, x, y))) setTile(E.map, x, y, fl);
    }
    changed();
  } else if (D.paint || D.moving) changed();
}
function floorUnder(x, y) {
  if (isFloor(tileAt(E.map, x, y))) return;
  let f = ".";
  for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const c = tileAt(E.map, x + dx, y + dy); if (isFloor(c)) { f = c; break; } }
  setTile(E.map, x, y, f);
}
function canHold(k, x, y) {
  if (k === "door" || k === "exit") return true;
  return isFloor(tileAt(E.map, x, y));
}
function paint(cx, cy) {
  const D = E.drag; const key = cx + "," + cy; if (D.last === key) return; D.last = key;
  const t = E.tool, m = E.map;
  if (t === "floor") { setTile(m, cx, cy, E.opt.floor); m.o = m.o.filter((o) => !(o.x === cx && o.y === cy && (o.k === "door" || o.k === "exit"))); }
  else if (t === "wall") { setTile(m, cx, cy, E.opt.wall); m.o = m.o.filter((o) => !(o.x === cx && o.y === cy)); }
  else if (t === "erase") { setTile(m, cx, cy, " "); m.o = m.o.filter((o) => !(o.x === cx && o.y === cy)); }
  else {
    // placing a thing: one thing per square
    if (!canHold(t, cx, cy)) { toast("Put that on a floor square."); return; }
    if (t === "start" && m.o.filter((o) => o.k === "start").length >= 4 && !objAt(cx, cy)) { toast("4 player starts at most."); return; }
    let o;
    if (t === "door") { floorUnder(cx, cy); o = { k: "door", x: cx, y: cy, l: E.opt.door }; }
    else if (t === "item") o = { k: "item", x: cx, y: cy, i: E.opt.item };
    else if (t === "prop") o = { k: "prop", x: cx, y: cy, p: E.opt.prop, r: 0 };
    else if (t === "exit") { floorUnder(cx, cy); m.o = m.o.filter((q) => q.k !== "exit"); o = { k: "exit", x: cx, y: cy, n: [...E.exitNeeds] }; }
    else if (t === "villain") { m.o = m.o.filter((q) => q.k !== "villain"); o = { k: "villain", x: cx, y: cy }; }
    else if (t === "sign") { const words = prompt("What should the sign say? (60 letters max)", ""); E.drag = null; if (!words) { E.undo.pop(); return; } o = { k: "sign", x: cx, y: cy, m: words.slice(0, 60) }; }
    else o = { k: t, x: cx, y: cy };
    if (m.o.length >= 700) { toast("That's the most things a map can hold (700)."); return; }
    m.o = m.o.filter((q) => !(q.x === cx && q.y === cy));
    m.o.push(o);
    if (t === "sign") changed();
  }
}

// ---------------------------------------------------------------- saving, sharing, publishing
function save() {
  const l = myMaps(), now = Date.now();
  let e = E.entry && l.find((x) => x.id === E.entry.id);
  if (!e) { e = { id: now.toString(36) + Math.random().toString(36).slice(2, 6), created: now }; l.unshift(e); }
  Object.assign(e, { name: E.map.name, map: clone(), at: now });
  E.entry = { id: e.id, pubId: e.pubId || "" };
  if (setMyMaps(l)) toast("💾 Saved \"" + E.map.name + "\" on this device.");
  saveDraft();
}
function showMine() {
  const box = $("edMineList"); box.textContent = "";
  const l = myMaps();
  if (!l.length) box.innerHTML = "<p>No saved maps yet. Press 💾 Save.</p>";
  for (const e of l) {
    const row = document.createElement("div"); row.className = "mrow";
    const pic = document.createElement("canvas"); pic.width = 96; pic.height = 64; try { drawMapPicture(e.map, pic); } catch {}
    const info = document.createElement("div"); info.innerHTML = `<b>${esc(e.name)}</b><small>${new Date(e.at).toLocaleString()}${e.pubId ? " · 🌍 published" : ""}</small>`;
    const open = document.createElement("button"); open.type = "button"; open.textContent = "Open"; open.onclick = () => { load(e.map, { id: e.id, pubId: e.pubId || "" }); closeModals(); };
    const del = document.createElement("button"); del.type = "button"; del.textContent = "🗑️"; del.title = "Delete";
    del.onclick = () => { if (confirm("Delete \"" + e.name + "\" from this device?")) { setMyMaps(myMaps().filter((x) => x.id !== e.id)); showMine(); } };
    row.append(pic, info, open, del); box.appendChild(row);
  }
  openModal("edMineP");
}
async function uploadSnapshot() {
  const c = checkMap(E.map);
  if (!c.ok) { toast("Fix this first: " + c.problems[0]); return null; }
  const a = account();
  const r = await api("/kh/share", { map: clone(), t: a ? a.t : "" }).catch(() => null);
  if (!r || !r.ok) { toast(r && r.e === "slowdown" ? "Too many shares. Wait a bit and try again." : "Couldn't reach the server. Try again."); return null; }
  return r.code;
}
async function share() {
  $("edShare").disabled = true;
  const code = await uploadSnapshot();
  $("edShare").disabled = false;
  if (!code) return;
  E.lastCode = code;
  $("edShareCode").textContent = code;
  $("edShareLink").value = location.origin + location.pathname + "?m=" + code;
  openModal("edShareP");
}
function publishOpen() {
  const a = account();
  $("edPubWho").textContent = a ? "Publishing as @" + a.u : "";
  $("edPubSign").classList.toggle("hidden", !!a);
  $("edPubForm").classList.toggle("hidden", !a);
  $("edPubTitle").value = E.map.name || "";
  if (!$("edPubDesc").value) $("edPubDesc").value = E.map.s.story ? E.map.s.story.slice(0, 200) : "";
  drawMapPicture(E.map, $("edPubPic"));
  $("edPubMsg").textContent = E.entry && E.entry.pubId ? "This updates your published map." : "";
  openModal("edPubP");
}
async function publish() {
  const a = account(); if (!a) return;
  const title = $("edPubTitle").value.trim(), desc = $("edPubDesc").value.trim();
  if (title.length < 3) { $("edPubMsg").textContent = "Give it a name (3 letters or more)."; return; }
  $("edPubGo").disabled = true; $("edPubMsg").textContent = "Publishing...";
  const code = await uploadSnapshot();
  if (!code) { $("edPubGo").disabled = false; $("edPubMsg").textContent = ""; return; }
  const th = $("edPubPic").toDataURL("image/png");
  const r = await api("/kh/publish", { t: a.t, code, title, desc, th, id: (E.entry && E.entry.pubId) || "" }).catch(() => null);
  $("edPubGo").disabled = false;
  if (!r || !r.ok) { $("edPubMsg").textContent = r && r.e === "signin" ? "Sign in again on the GunnerVerse home page." : r && r.e === "title" ? "That name isn't allowed. Try another." : "Couldn't publish. Try again."; return; }
  // remember the published id with this map (so publishing again updates it)
  const l = myMaps(); let e = E.entry && l.find((x) => x.id === E.entry.id);
  if (!e) { e = { id: Date.now().toString(36), created: Date.now() }; l.unshift(e); }
  Object.assign(e, { name: E.map.name, map: clone(), at: Date.now(), pubId: r.id });
  E.entry = { id: e.id, pubId: r.id }; setMyMaps(l); saveDraft();
  E.lastCode = code;
  $("edPubMsg").textContent = "🌍 Published! Everyone can find it in Community Maps.";
  setTimeout(closeModals, 1800);
}
function settingsOpen() {
  const s = E.map.s;
  $("edSetStory").value = s.story || ""; $("edSetSpeed").value = String(s.speed || 1); $("edSetWake").value = String(s.wake || 15);
  $("edSetDark").value = String(s.dark ?? 0.6); $("edSetW").value = E.map.w; $("edSetH").value = E.map.h;
  openModal("edSetP");
}
function settingsSave() {
  snap();
  const s = E.map.s;
  s.story = $("edSetStory").value.slice(0, 300); s.speed = +$("edSetSpeed").value || 1; s.wake = clampI($("edSetWake").value, 5, 60, 15); s.dark = Math.max(0, Math.min(1, +$("edSetDark").value));
  const w = clampI($("edSetW").value, 10, 64, E.map.w), h = clampI($("edSetH").value, 10, 64, E.map.h);
  if (w !== E.map.w || h !== E.map.h) { // resize: keep the top-left corner
    const old = E.map; let t = "";
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) t += tileAt(old, x, y);
    E.map.t = t; E.map.w = w; E.map.h = h; E.map.o = E.map.o.filter((o) => o.x < w && o.y < h); fit();
  }
  closeModals(); changed();
}

// ---------------------------------------------------------------- little UI helpers
function openModal(id) { closeModals(); $(id).classList.remove("hidden"); }
function closeModals() { for (const m of document.querySelectorAll("#editor .modal")) m.classList.add("hidden"); }
let toastT = 0;
export function toast(m) { const t = $("toast"); t.textContent = m; t.classList.add("on"); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove("on"), 3500); }
function copy(text) { (navigator.clipboard ? navigator.clipboard.writeText(text) : Promise.reject()).then(() => toast("Copied!"), () => { prompt("Copy this:", text); }); }
// (test hook: where a map square is on the screen)
window.KH = window.KH || {};
window.KH.edCell = (x, y) => { const r = $("edCv").getBoundingClientRect(); return [Math.round(r.left + E.ox + E.z * (x + 0.5)), Math.round(r.top + E.oy + E.z * (y + 0.5))]; };
window.KH.edMap = () => E && E.map;
