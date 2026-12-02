// The AVATAR page on the GunnerVerse home page (#/avatar in site/hub.js loads this file when it's needed): a 3D preview
// you can spin, and tabs of cosmetics (body, face, hair, hats, shirts, pants, face stuff, back, hand) with colors.
// 🎨 Draw: paint your own shirt or pants, pixel by pixel. 🛠️ Build: make your own hats and gear out of shapes, or a whole
// skin (head, body, arms and legs in one cosmetic), in a full-screen Cosmetic Studio
// (your creations wait in this browser, "gv_made"; up to MAX_WORN are worn and go with your avatar).
// Every change saves right away (avatar.js saveAvatar); hub.js also sends it to your account.
import * as THREE from "../vendor/three.module.js";
import { OrbitControls } from "../vendor/OrbitControls.js";
import { TransformControls } from "../vendor/TransformControls.js";
import { buildAvatar, animateAvatar, loadAvatar, saveAvatar, sanitizeAvatar, sanitizeMade, randomAvatar, avatarPicture, DEFAULT_AVATAR, PALETTE,
  TOPS, FACES, HAIR, HATS, EYES, BACK, HAND, BUILDS, SUITS, SUIT_FROM, suitsUnlocked, ART, DRAW_COLORS, SHAPES, ATTACH, KIT_PARTS, MAX_WORN, MAX_PIECES, MAX_KIT_PIECES, MAX_POS, MAX_SIZE } from "./avatar.js";

export { avatarPicture, loadAvatar, sanitizeAvatar };

const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const TABS = [
  { k: "body", icon: "🧍", label: "Body", items: ["build", BUILDS], colors: [["skin", "Skin"]] },
  { k: "face", icon: "😀", label: "Face", items: ["face", FACES] },
  { k: "hair", icon: "💇", label: "Hair", items: ["hair", HAIR], colors: [["hairColor", "Hair color"]] },
  { k: "hat", icon: "🎩", label: "Hats", items: ["hat", HATS], colors: [["hatColor", "Hat color"]] },
  { k: "top", icon: "👕", label: "Shirts", items: ["top", TOPS], colors: [["shirt", "Shirt color"], ["accent", "Design color"]] },
  { k: "pants", icon: "👖", label: "Pants", colors: [["pants", "Pants color"], ["shoes", "Shoe color"]] },
  { k: "eyes", icon: "🕶️", label: "Face stuff", items: ["eyes", EYES] },
  { k: "back", icon: "🎒", label: "Back", items: ["back", BACK], colors: [["accent", "Color"]] },
  { k: "hand", icon: "🗡️", label: "Hand", items: ["hand", HAND] },
  { k: "suit", icon: "☣️", label: "Suits", items: ["suit", SUITS] },
  { k: "draw", icon: "🎨", label: "Draw" },
  { k: "make", icon: "🛠️", label: "Build" },
];
const SHAPE_ICON = { box: "🟫", ball: "⚪", cyl: "🛢️", cone: "🔺", dome: "🥣", ring: "⭕", wedge: "📐", star: "⭐", heart: "❤️" };
const MAX_LOCKER = 30;
function loadLocker() { try { const l = JSON.parse(localStorage.getItem("gv_made") || "[]"); return Array.isArray(l) ? l.map((m) => { const s = sanitizeMade(m); return s && { ...s, n: String(m.n || "My cosmetic").slice(0, 24) }; }).filter(Boolean) : []; } catch { return []; } }
function saveLocker(l) { try { localStorage.setItem("gv_made", JSON.stringify(l.slice(0, MAX_LOCKER))); } catch {} }
const newId = () => Math.random().toString(36).slice(2, 10);

// opts = {onChange(avatar)}
export function mountAvatarEditor(box, opts) {
  let av = loadAvatar(), tab = "body";
  box.innerHTML = '<div class="av-wrap"><div class="av-stage"><canvas id="avCanvas" aria-label="Your avatar (drag to spin)"></canvas><div class="mk-bar" id="mkBar"></div>' +
    '<div class="av-btns"><button class="btn" type="button" id="avRand">🎲 Random</button><button class="btn ghost" type="button" id="avReset">↺ Start over</button></div>' +
    '<p class="av-note">Drag to spin. Your avatar is you in every game made in GunnerVerse Studio. It saves by itself!</p></div>' +
    '<div class="av-pick"><div class="av-tabs" id="avTabs"></div><div class="av-items" id="avItems"></div></div></div>';
  const canvas = box.querySelector("#avCanvas");
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, preserveDrawingBuffer: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  const scene = new THREE.Scene();
  scene.add(new THREE.HemisphereLight(0xffffff, 0x334455, 1.4));
  const sun = new THREE.DirectionalLight(0xffffff, 2.4); sun.position.set(-3, 6, -6); scene.add(sun);
  const floor = new THREE.Mesh(new THREE.CylinderGeometry(2.4, 2.4, 0.2, 40), new THREE.MeshStandardMaterial({ color: 0x1fae45, roughness: 0.8 }));
  floor.position.y = -0.1; scene.add(floor);
  const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 100);
  const holder = new THREE.Group(); scene.add(holder);
  let model = null, yaw = 0.5, spin = 0.5, drag = null, last = performance.now(), alive = true, t = 0;
  let draft = null, sel = 0; // (🛠️ Build: the cosmetic being made, shown on the avatar until it's saved)
  let zoom = 0; // (0 = whole avatar, 1 = close to the head)
  // 🛠️ Build is a little studio: drag to look around, click a piece to pick it, then drag the arrows / rings / boxes
  // to move, turn or size it (like the Studio's gizmo).
  const orbit = new OrbitControls(camera, canvas);
  orbit.enabled = false; orbit.enableDamping = true; orbit.dampingFactor = 0.15; orbit.minDistance = 1.2; orbit.maxDistance = 14;
  orbit.mouseButtons = { LEFT: THREE.MOUSE.ROTATE, MIDDLE: THREE.MOUSE.DOLLY, RIGHT: THREE.MOUSE.PAN };
  const gizmo = new TransformControls(camera, canvas);
  gizmo.setSize(0.75); gizmo.setSpace("local");
  scene.add(gizmo.getHelper());
  let gizmoMode = "translate", gizmoMesh = null;
  gizmo.addEventListener("dragging-changed", (e) => { orbit.enabled = !!draft && !e.value; });
  gizmo.addEventListener("objectChange", () => { // (the piece follows the gizmo; the sliders follow too)
    const P = draft && draft.b[sel], m = gizmoMesh; if (!P || !m) return;
    const R2 = (v) => Math.round(v * 100) / 100, cl = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
    P.p = [0, 1, 2].map((i) => R2(cl(m.position.getComponent(i), -MAX_POS, MAX_POS)));
    P.k = [0, 1, 2].map((i) => R2(cl(Math.abs(m.scale.getComponent(i)), 0.05, MAX_SIZE)));
    P.r = ["x", "y", "z"].map((a) => Math.round(m.rotation[a] * 180 / Math.PI));
    syncSliders();
  });
  gizmo.addEventListener("mouseDown", () => { snap(); });
  gizmo.addEventListener("mouseUp", () => { rebuild(); drawBar(); });
  function attachPiece() {
    gizmo.detach(); gizmoMesh = null;
    if (!draft || !model) return;
    let m = null;
    model.traverse((o) => { if (!m && o.userData.madeI === draft.i && !o.userData.mirror) m = o.children.find((c) => c.userData.piece === sel) || null; });
    if (m) { gizmoMesh = m; gizmo.setMode(gizmoMode); gizmo.attach(m); }
  }
  // where the camera looks for each body part (the avatar faces -z, so the camera sits on the -z side)
  const LOOK = { head: [0, 2.8, 3.6], body: [0, 1.8, 5], hand: [0.95, 1.2, 4], handL: [-0.95, 1.2, 4], armR: [0.95, 1.7, 4], armL: [-0.95, 1.7, 4],
    legR: [0.32, 0.6, 4], legL: [-0.32, 0.6, 4], arms: [0, 1.7, 5], legs: [0, 0.6, 4.6], kit: [0, 1.5, 9] };
  function startStudio(whole) {
    const at = LOOK[whole ? "kit" : curPart()] || [0, 2, 5];
    yaw = 0; holder.rotation.y = 0;
    orbit.target.set(at[0], at[1], 0);
    camera.position.set(at[0] + at[2] * 0.4, at[1] + at[2] * 0.2, -at[2]);
    orbit.enabled = true; orbit.update();
  }
  function stopStudio() { gizmo.detach(); gizmoMesh = null; orbit.enabled = false; camera.userData.look = null; drawBar(); }
  let downAt = null; // (a click, not a drag, picks a piece)
  canvas.addEventListener("pointerdown", (e) => { downAt = draft && !gizmo.axis ? { x: e.clientX, y: e.clientY } : null; });
  canvas.addEventListener("pointerup", (e) => {
    if (!draft || !downAt || Math.hypot(e.clientX - downAt.x, e.clientY - downAt.y) > 5) return;
    downAt = null;
    const r = canvas.getBoundingClientRect(), ray = new THREE.Raycaster();
    ray.setFromCamera(new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1), camera);
    for (const h of ray.intersectObject(model, true)) {
      let o = h.object, piece = o.userData.piece;
      while (o && o.userData.madeI == null) o = o.parent;
      if (o && o.userData.madeI === draft.i && piece != null) {
        sel = piece; const t = draft.b[sel] && draft.b[sel].t; if (draft.a === "kit" && t && t !== kitPart) kitPart = t;
        attachPiece(); drawItems(); return;
      }
    }
  });
  function rebuild() {
    if (model) holder.remove(model);
    let show = av;
    if (draft) show = sanitizeAvatar({ ...av, made: [draft].concat((av.made || []).filter((m) => m.i !== draft.i)).slice(0, MAX_WORN) });
    model = buildAvatar(show); holder.add(model);
    if (draft) attachPiece();
    box.querySelector(".av-wrap").classList.toggle("building", !!draft); // (🛠️ Build fills the whole screen, like the Studio)
    document.body.classList.toggle("av-building", !!draft);
  }
  function changed() { saveAvatar(av); av = loadAvatar(); rebuild(); if (opts && opts.onChange) opts.onChange(av); }
  canvas.addEventListener("pointerdown", (e) => { if (draft) return; drag = e.clientX; spin = 0; canvas.setPointerCapture(e.pointerId); });
  canvas.addEventListener("pointermove", (e) => { if (drag == null || draft) return; yaw += (e.clientX - drag) * 0.012; drag = e.clientX; });
  canvas.addEventListener("pointerup", () => { drag = null; setTimeout(() => { if (drag == null && !draft) spin = 0.5; }, 1500); });
  const camAt = new THREE.Vector3(), lookAt = new THREE.Vector3();
  function frame(now) {
    if (!alive || !canvas.isConnected) { alive = false; renderer.dispose(); window.removeEventListener("keydown", onKey); document.body.classList.remove("av-building"); return; }
    requestAnimationFrame(frame);
    const dt = Math.min(0.05, (now - last) / 1000); last = now; t += dt;
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (w && h && (canvas.width !== Math.floor(w * renderer.getPixelRatio()) || canvas.height !== Math.floor(h * renderer.getPixelRatio()))) { renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); }
    if (draft) { // (the little studio: you move the camera; the avatar stands still so the arrows match)
      orbit.update();
      if (model) { const L = model.userData.limbs; for (const k of ["legL", "legR", "armL", "armR"]) L[k].rotation.set(0, 0, 0); }
      renderer.render(scene, camera);
      return;
    }
    yaw += spin * dt;
    holder.rotation.y = yaw;
    // the camera slides closer to the head while you build a hat
    camAt.set(0, 2.2 + zoom * 0.9, -10 + zoom * 5); lookAt.set(0, 1.75 + zoom * 1.15, 0);
    camera.position.lerp(camAt, Math.min(1, dt * 6)); camera.userData.look = (camera.userData.look || lookAt.clone()).lerp(lookAt, Math.min(1, dt * 6)); camera.lookAt(camera.userData.look);
    if (model) { animateAvatar(model, dt, true, 0); model.userData.limbs.armR.rotation.x = Math.sin(t * 2) * 0.08; }
    renderer.render(scene, camera);
  }
  camera.position.set(0, 2.2, -10);
  requestAnimationFrame(frame);

  function drawTabs() {
    box.querySelector("#avTabs").innerHTML = TABS.map((x) => '<button type="button" data-tab="' + x.k + '" class="' + (x.k === tab ? "on" : "") + '"><span>' + x.icon + "</span>" + esc(x.label) + "</button>").join("");
    box.querySelectorAll("[data-tab]").forEach((b) => (b.onclick = () => {
      if (draft && b.dataset.tab !== "make" && !confirm("Leave without saving your cosmetic?")) return;
      if (b.dataset.tab !== "make") { draft = null; zoom = 0; stopStudio(); rebuild(); }
      tab = b.dataset.tab; drawTabs(); drawItems();
    }));
  }
  function drawItems() {
    if (tab === "draw") return drawDraw();
    if (tab === "make") return draft ? drawEditor() : drawLocker();
    const T = TABS.find((x) => x.k === tab);
    let html = "";
    if (T.items) {
      const [key, list] = T.items;
      const have = key === "suit" ? suitsUnlocked().concat(["none", av.suit]) : null; // (suits are prizes: locked until you win them)
      html += '<div class="av-grid">' + Object.entries(list).filter(([k]) => !(key === "top" && k === "draw" && !av.art)).map(([k, label]) => {
        const locked = have && !have.includes(k);
        return '<button type="button" ' + (locked ? 'disabled title="' + esc(SUIT_FROM[k] || "Locked") + '" class="locked"' : 'data-set="' + key + '" data-v="' + k + '" class="' + (av[key] === k ? "on" : "") + '"') + '>' +
          (thumbs[key] ? '<img alt="" src="' + thumb(key, k) + '"' + (locked ? ' style="filter:brightness(0.15)"' : "") + ">" : "") + "<span>" + (locked ? "🔒 " : "") + esc(label) + "</span></button>";
      }).join("") + "</div>";
      if (key === "suit") html += '<p class="av-hint">Suits change your whole avatar. Win them in games: escape <a href="backrooms/">The Backrooms</a> to unlock the hazmat suit and the monster.</p>';
      if (key === "top") html += '<p class="av-hint">Want your own design? Paint one in <button type="button" class="linkish" data-go="draw">🎨 Draw</button>.</p>';
    }
    if (tab === "body") html += '<div class="av-colors"><b>Width</b><div><input type="range" min="0.5" max="4" step="0.05" data-shape="width" value="' + (av.width || 1) + '" style="width:100%"></div></div>' +
      '<div class="av-colors"><b>Round</b><div><input type="range" min="0" max="1" step="0.05" data-shape="round" value="' + (av.round || 0) + '" style="width:100%"></div></div>';
    if (tab === "pants" && av.pantsArt) html += '<p class="av-hint">Your pants drawing is on. Change it in <button type="button" class="linkish" data-go="draw">🎨 Draw</button>.</p>';
    if (tab === "hat") html += '<p class="av-hint">Build your own hat in <button type="button" class="linkish" data-go="make">🛠️ Build</button>.</p>';
    html += colorRows(T.colors);
    const box2 = items();
    box2.innerHTML = html;
    box2.querySelectorAll("[data-set]").forEach((b) => (b.onclick = () => { av[b.dataset.set] = b.dataset.v; changed(); drawItems(); }));
    box2.querySelectorAll("[data-shape]").forEach((r) => { r.oninput = () => { av[r.dataset.shape] = Number(r.value); rebuild(); }; r.onchange = () => { av[r.dataset.shape] = Number(r.value); changed(); }; });
    wireColors(box2);
  }
  const items = () => box.querySelector("#avItems");
  function colorRows(list) {
    let html = "";
    for (const [key, label] of list || []) {
      html += '<div class="av-colors"><b>' + esc(label) + "</b><div>" + PALETTE.map((c) => '<button type="button" data-color="' + key + '" data-v="' + c + '" class="' + (av[key] === c ? "on" : "") + '" style="background:' + c + '" aria-label="' + c + '"></button>').join("") +
        '<label class="av-more" title="Any color"><input type="color" data-pick="' + key + '" value="' + av[key] + '">🎨</label></div></div>';
    }
    return html;
  }
  function wireColors(el) {
    el.querySelectorAll("[data-color]").forEach((b) => (b.onclick = () => { av[b.dataset.color] = b.dataset.v; changed(); drawItems(); }));
    el.querySelectorAll("[data-pick]").forEach((inp) => (inp.onchange = () => { av[inp.dataset.pick] = inp.value; changed(); drawItems(); }));
    el.querySelectorAll("[data-go]").forEach((b) => (b.onclick = () => { tab = b.dataset.go; drawTabs(); drawItems(); }));
  }

  // ---------------------------------------------------------------- 🎨 Draw: your own shirt / pants
  let drawOn = "shirt", tool = "pen", ink = 1, brush = 1, mirror = false;
  const undo = [];
  function drawDraw() {
    const key = drawOn === "shirt" ? "art" : "pantsArt";
    let px = (av[key] || "0".repeat(ART * ART)).split("");
    const base = drawOn === "shirt" ? av.shirt : av.pants;
    const B = (k, v, label, on) => '<button type="button" class="chip' + (on ? " on" : "") + '" data-' + k + '="' + v + '">' + label + "</button>";
    items().innerHTML =
      '<div class="dr-top">' + B("on", "shirt", "👕 Shirt", drawOn === "shirt") + B("on", "pants", "👖 Pants", drawOn === "pants") + "</div>" +
      '<div class="dr-wrap"><canvas class="dr-pad" id="drPad" width="' + ART * 12 + '" height="' + ART * 12 + '" aria-label="Drawing pad"></canvas>' +
      '<div class="dr-side"><div class="dr-tools">' + B("tool", "pen", "✏️ Pen", tool === "pen") + B("tool", "erase", "🧽 Eraser", tool === "erase") + B("tool", "fill", "🪣 Fill", tool === "fill") + "</div>" +
      '<div class="dr-tools">' + [1, 2, 3].map((n) => B("brush", n, ["Thin", "Medium", "Thick"][n - 1], brush === n)).join("") + B("mirror", 1, "🪞 Mirror", mirror) + "</div>" +
      '<div class="dr-inks">' + DRAW_COLORS.map((c, i) => (c ? '<button type="button" data-ink="' + i + '" class="' + (ink === i ? "on" : "") + '" style="background:' + c + '" aria-label="' + c + '"></button>' : "")).join("") + "</div>" +
      '<div class="dr-tools"><button type="button" class="chip" id="drUndo">↶ Undo</button><button type="button" class="chip" id="drClear">🗑️ Clear</button></div>' +
      '<p class="av-hint">' + (drawOn === "shirt" ? "Your drawing goes on the front and back of your shirt." : "The left half goes on one leg, the right half on the other.") + " The empty squares show your " + (drawOn === "shirt" ? "shirt" : "pants") + " color.</p></div></div>" +
      colorRows(drawOn === "shirt" ? [["shirt", "Shirt color"]] : [["pants", "Pants color"]]);
    const el = items(), pad = el.querySelector("#drPad"), g = pad.getContext("2d"), S = pad.width / ART;
    function paint() {
      g.fillStyle = base; g.fillRect(0, 0, pad.width, pad.height);
      for (let i = 0; i < px.length; i++) { const c = DRAW_COLORS[parseInt(px[i], 16)]; if (c) { g.fillStyle = c; g.fillRect((i % ART) * S, Math.floor(i / ART) * S, S, S); } }
      g.strokeStyle = "rgba(0,0,0,.18)"; g.lineWidth = 1;
      for (let i = 1; i < ART; i++) { g.beginPath(); g.moveTo(i * S + 0.5, 0); g.lineTo(i * S + 0.5, pad.height); g.moveTo(0, i * S + 0.5); g.lineTo(pad.width, i * S + 0.5); g.stroke(); }
      if (drawOn === "pants") { g.strokeStyle = "rgba(255,255,255,.55)"; g.lineWidth = 2; g.beginPath(); g.moveTo(pad.width / 2, 0); g.lineTo(pad.width / 2, pad.height); g.stroke(); }
    }
    const val = () => (tool === "erase" ? "0" : ink.toString(16));
    function dot(x, y) {
      const r = brush - 1;
      for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
        if (r > 1 && dx * dx + dy * dy > r * r + 1) continue;
        for (const xx of mirror ? [x + dx, ART - 1 - x - dx] : [x + dx]) { const yy = y + dy; if (xx >= 0 && yy >= 0 && xx < ART && yy < ART) px[yy * ART + xx] = val(); }
      }
    }
    function fill(x, y) {
      const from = px[y * ART + x], to = val();
      if (from === to) return;
      const stack = [[x, y]];
      while (stack.length) { const [a, b] = stack.pop(); if (a < 0 || b < 0 || a >= ART || b >= ART || px[b * ART + a] !== from) continue; px[b * ART + a] = to; stack.push([a + 1, b], [a - 1, b], [a, b + 1], [a, b - 1]); }
    }
    const cell = (e) => { const r = pad.getBoundingClientRect(); return [Math.floor(((e.clientX - r.left) / r.width) * ART), Math.floor(((e.clientY - r.top) / r.height) * ART)]; };
    let down = false, lastC = null;
    pad.onpointerdown = (e) => {
      e.preventDefault(); pad.setPointerCapture(e.pointerId);
      undo.push({ key, v: px.join("") }); if (undo.length > 40) undo.shift();
      const [x, y] = cell(e);
      if (tool === "fill") { fill(x, y); if (mirror) fill(ART - 1 - x, y); paint(); commit(); return; }
      down = true; lastC = [x, y]; dot(x, y); paint();
    };
    pad.onpointermove = (e) => {
      if (!down) return;
      const [x, y] = cell(e), [x0, y0] = lastC, n = Math.max(Math.abs(x - x0), Math.abs(y - y0));
      for (let i = 1; i <= n; i++) dot(Math.round(x0 + ((x - x0) * i) / n), Math.round(y0 + ((y - y0) * i) / n));
      lastC = [x, y]; paint();
    };
    pad.onpointerup = pad.onpointercancel = () => { if (!down) return; down = false; commit(); };
    function commit() {
      const s = px.join("");
      if (/[1-9a-f]/.test(s)) { av[key] = s; if (key === "art") av.top = "draw"; }
      else { delete av[key]; if (key === "art" && av.top === "draw") av.top = "plain"; }
      changed();
    }
    el.querySelectorAll("[data-on]").forEach((b) => (b.onclick = () => { drawOn = b.dataset.on; drawItems(); }));
    el.querySelectorAll("[data-tool]").forEach((b) => (b.onclick = () => { tool = b.dataset.tool; drawItems(); }));
    el.querySelectorAll("[data-brush]").forEach((b) => (b.onclick = () => { brush = Number(b.dataset.brush); drawItems(); }));
    el.querySelectorAll("[data-mirror]").forEach((b) => (b.onclick = () => { mirror = !mirror; drawItems(); }));
    el.querySelectorAll("[data-ink]").forEach((b) => (b.onclick = () => { ink = Number(b.dataset.ink); if (tool === "erase") tool = "pen"; drawItems(); }));
    el.querySelector("#drUndo").onclick = () => { const u = undo.pop(); if (!u) return; if (u.key !== key) { undo.push(u); return; } px = u.v.split(""); paint(); commit(); };
    el.querySelector("#drClear").onclick = () => { if (!confirm("Clear your " + (drawOn === "shirt" ? "shirt" : "pants") + " drawing?")) return; undo.push({ key, v: px.join("") }); px = "0".repeat(ART * ART).split(""); paint(); commit(); };
    wireColors(el);
    paint();
  }

  // ---------------------------------------------------------------- 🛠️ Build: your own cosmetics out of shapes
  // the locker: 🧰 your creations (wear, change, delete, 🌍 publish) and 🌍 everyone's (published by players)
  let shelf = "mine", pub = null, pubAt = 0;
  const signedIn = () => !!(opts && opts.me && opts.me() && opts.me().t);
  const API_ERR = { signin: "Sign in first (top right) to publish.", name: "Give it a name (2 letters or more).", toomany: "You've published 40 things. Remove one first.", slowdown: "Slow down a little, then try again.", banned: "Your account can't publish right now.", thumb: "The picture didn't work. Try again.", thing: "That cosmetic didn't work. Add at least one shape." };
  function smallPic(m) { // (a little picture for everyone's shelf: your avatar wearing it, on a dark square)
    const src = avatarPicture({ ...DEFAULT_AVATAR, made: [m] }, 160, m.a !== "head");
    return new Promise((ok) => { const i = new Image(); i.onload = () => { const c = document.createElement("canvas"); c.width = c.height = 128; const g = c.getContext("2d"); g.fillStyle = "#0b1210"; g.fillRect(0, 0, 128, 128); g.drawImage(i, 0, 0, 128, 128); ok(c.toDataURL("image/jpeg", 0.85)); }; i.onerror = () => ok(""); i.src = src; });
  }
  function drawLocker() {
    const tabs = '<div class="dr-top"><button type="button" class="chip' + (shelf === "mine" ? " on" : "") + '" data-shelf="mine">🧰 Mine</button><button type="button" class="chip' + (shelf === "all" ? " on" : "") + '" data-shelf="all">🌍 Everyone\'s</button></div>';
    if (shelf === "all") return drawEveryone(tabs);
    const locker = loadLocker(), worn = new Set((av.made || []).map((m) => m.i));
    items().innerHTML = tabs + '<p class="av-hint">Make your own hats, horns, wings, swords, anything! Stack shapes, drag them into place, and wear up to ' + MAX_WORN + " at once. 🌍 Publish one so everyone can wear it.</p>" +
      '<div class="av-grid mk-grid"><button type="button" id="mkNew" class="mk-new"><span class="mk-plus">＋</span><span>New cosmetic</span></button>' +
      '<button type="button" id="mkNewSkin" class="mk-new"><span class="mk-plus">🧍</span><span>New whole skin</span><small class="mk-by">head, body, arms and legs in one</small></button>' +
      locker.map((m) => '<div class="mk-item' + (worn.has(m.i) ? " on" : "") + '"><img alt="" src="' + avatarPicture({ ...av, made: [m] }, 96, m.a !== "head") + '"><span>' + esc(m.n) + "</span>" +
        '<div class="mk-acts"><button type="button" class="chip' + (worn.has(m.i) ? " on" : "") + '" data-wear="' + m.i + '">' + (worn.has(m.i) ? "✓ Wearing" : "Wear") + '</button><button type="button" class="chip" data-edit="' + m.i + '" title="Change it">✏️</button><button type="button" class="chip" data-pub="' + m.i + '" title="Publish it for everyone">🌍</button><button type="button" class="chip" data-del="' + m.i + '" title="Delete it">🗑️</button></div></div>').join("") + "</div>";
    const el = items();
    wireShelf(el);
    el.querySelector("#mkNew").onclick = () => {
      if (locker.length >= MAX_LOCKER) { alert("You have " + MAX_LOCKER + " cosmetics. Delete one to make a new one."); return; }
      draft = { i: newId(), n: "My cosmetic", a: "head", b: [{ s: "box", c: "#ffc531", p: [0, 0.6, 0], k: [0.8, 0.3, 0.8], r: [0, 0, 0] }] }; sel = 0; kitPart = "body"; startEdit();
    };
    el.querySelector("#mkNewSkin").onclick = () => {
      if (locker.length >= MAX_LOCKER) { alert("You have " + MAX_LOCKER + " cosmetics. Delete one to make a new one."); return; }
      draft = { i: newId(), n: "My skin", a: "kit", h: 1, b: Object.keys(KIT_PARTS).map((t) => ({ ...cover(t, t === "head" ? av.skin : t.startsWith("leg") ? av.pants : av.shirt), t })) };
      kitPart = "body"; sel = draft.b.findIndex((p) => p.t === "body"); startEdit(true);
    };
    el.querySelectorAll("[data-wear]").forEach((b) => (b.onclick = () => {
      const m = locker.find((x) => x.i === b.dataset.wear); if (!m) return;
      let made = (av.made || []).filter((x) => x.i !== m.i);
      if (!worn.has(m.i)) { if (made.length >= MAX_WORN) { alert("You can wear " + MAX_WORN + " at once. Take one off first."); return; } if (m.h) made = made.filter((x) => !x.h); made.push(worn1(m)); }
      av.made = made; changed(); drawItems();
    }));
    el.querySelectorAll("[data-edit]").forEach((b) => (b.onclick = () => { const m = locker.find((x) => x.i === b.dataset.edit); if (!m) return; draft = JSON.parse(JSON.stringify(m)); sel = 0; kitPart = (m.b[0] && m.b[0].t) || "body"; startEdit(m.a === "kit"); }));
    el.querySelectorAll("[data-del]").forEach((b) => (b.onclick = () => {
      const m = locker.find((x) => x.i === b.dataset.del); if (!m || !confirm('Delete "' + m.n + '"?')) return;
      saveLocker(locker.filter((x) => x.i !== m.i)); av.made = (av.made || []).filter((x) => x.i !== m.i); changed(); drawItems();
    }));
    el.querySelectorAll("[data-pub]").forEach((b) => (b.onclick = async () => {
      const m = locker.find((x) => x.i === b.dataset.pub); if (!m) return;
      if (!signedIn() || !opts.api) { alert(API_ERR.signin); return; }
      const name = prompt("Send it in so everyone can find it in 🌍 Everyone's and wear it.\nThe GunnerVerse dev checks it first, then it shows up for everyone.\nWhat's it called?", m.n);
      if (name == null) return;
      b.disabled = true; b.textContent = "…";
      try {
        const r = await opts.api("/hub/share", { t: opts.me().t, kind: "cos", name: name.trim().slice(0, 30), thing: { made: worn1(m) }, thumb: await smallPic(m) });
        if (r && r.ok) { pub = null; alert(r.pending ? "📨 Sent in! The GunnerVerse dev will check it. Once it's approved, everyone can find it in 🌍 Everyone's." : "🌍 Published! Everyone can wear it now. (It's in 🌍 Everyone's.)"); }
        else alert(API_ERR[r && r.e] || "That didn't work. Try again in a bit.");
      } catch { alert("Couldn't reach the server. Try again in a bit."); }
      drawItems();
    }));
  }
  function wireShelf(el) { el.querySelectorAll("[data-shelf]").forEach((b) => (b.onclick = () => { shelf = b.dataset.shelf; drawItems(); })); }
  async function drawEveryone(tabs) {
    const el = items();
    if (!opts || !opts.api) { el.innerHTML = tabs + '<p class="av-hint">Everyone\'s cosmetics show up on the GunnerVerse home page.</p>'; wireShelf(el); return; }
    if (!pub || Date.now() - pubAt > 60000) {
      el.innerHTML = tabs + '<p class="av-hint">Loading…</p>'; wireShelf(el);
      try { const r = await opts.api("/hub/shared", { kind: "cos" }); pub = r && r.ok ? r.items : []; pubAt = Date.now(); } catch { pub = null; }
      if (tab !== "make" || draft || shelf !== "all") return;
    }
    const me = opts.me && opts.me(), mine = me ? String(me.u).toLowerCase() : "";
    el.innerHTML = tabs + (!pub ? '<p class="av-hint">Couldn\'t load them. Try again in a bit.</p>' : !pub.length ? '<p class="av-hint">Nobody has published one yet. Be the first: make one in 🧰 Mine and press 🌍!</p>' :
      '<p class="av-hint">Cosmetics players made. Press Get it to put one in your locker (then wear it or change it).</p><div class="av-grid mk-grid">' +
      pub.map((c) => '<div class="mk-item"><img alt="" src="' + esc((opts.relay || "") + "/hub/sthumb/" + c.id) + '"><span>' + esc(c.name) + '</span><small class="mk-by">by @' + esc(c.by) + (c.uses ? " · " + c.uses + " got it" : "") + "</small>" +
        '<div class="mk-acts"><button type="button" class="chip" data-get="' + c.id + '">＋ Get it</button>' + (String(c.by).toLowerCase() === mine ? '<button type="button" class="chip" data-unpub="' + c.id + '" title="Take it down">🗑️</button>' : '<button type="button" class="chip" data-rep="' + c.id + '" title="Report it">🚩</button>') + "</div></div>").join("") + "</div>");
    wireShelf(el);
    el.querySelectorAll("[data-get]").forEach((b) => (b.onclick = async () => {
      const locker = loadLocker();
      if (locker.length >= MAX_LOCKER) { alert("Your locker is full (" + MAX_LOCKER + "). Delete one first."); return; }
      b.disabled = true;
      try {
        const r = await opts.api("/hub/shared-get", { id: b.dataset.get });
        const m = r && r.ok && r.thing && sanitizeMade(r.thing.made);
        if (!m) { alert("That one isn't there anymore."); b.disabled = false; return; }
        locker.unshift({ ...m, i: newId(), n: String(r.card.name || "Cosmetic").slice(0, 24) }); saveLocker(locker);
        b.textContent = "✓ In your locker";
      } catch { alert("Couldn't reach the server. Try again in a bit."); b.disabled = false; }
    }));
    el.querySelectorAll("[data-rep]").forEach((b) => (b.onclick = async () => {
      if (!signedIn()) { alert("Sign in to report."); return; }
      const why = prompt("What's wrong with it? (The GunnerVerse team will look.)", ""); if (why == null) return;
      try { await opts.api("/hub/share-report", { t: opts.me().t, id: b.dataset.rep, why: why.slice(0, 200) }); b.textContent = "✓ Reported"; b.disabled = true; } catch {}
    }));
    el.querySelectorAll("[data-unpub]").forEach((b) => (b.onclick = async () => {
      if (!confirm("Take it down? People who already got it keep theirs.")) return;
      try { await opts.api("/hub/unshare", { t: opts.me().t, id: b.dataset.unpub }); pub = null; drawItems(); } catch {}
    }));
  }
  // ---- the Cosmetic Studio (full screen while you build): pick a body part on the right, add shapes, drag them into place
  let kitPart = "body", hist = [];
  const worn1 = (m) => (m.h ? { i: m.i, a: m.a, b: m.b, h: 1 } : { i: m.i, a: m.a, b: m.b });
  // the body part you're working on: in a whole skin it's the one picked on the right; "Both arms / legs" are shown on the right side
  function curPart() { return draft.a === "kit" ? kitPart : draft.a; }
  const limbOf = (k) => (k === "arms" ? "armR" : k === "legs" ? "legR" : k);
  const OTHER = { armL: "armR", armR: "armL", legL: "legR", legR: "legL" };
  const PART_ICON = { head: "🙂", body: "👕", armL: "💪", armR: "💪", legL: "🦵", legR: "🦵" };
  // a block the size of that body part (a little bigger), so one click covers it
  function cover(k, c) {
    const C = { head: [[0, 0, 0], [0.98, 0.94, 0.94]], body: [[0, 0, 0], [1.5, 1.24, 0.84]], armL: [[0, -0.55, 0], [0.54, 1.18, 0.58]], armR: [[0, -0.55, 0], [0.54, 1.18, 0.58]],
      legL: [[0, -0.6, -0.02], [0.64, 1.24, 0.76]], legR: [[0, -0.6, -0.02], [0.64, 1.24, 0.76]] }[limbOf(k)];
    return C && { s: "box", c: c || "#ffc531", p: C[0].slice(), k: C[1].slice(), r: [0, 0, 0] };
  }
  const maxPieces = () => (draft.a === "kit" ? MAX_KIT_PIECES : MAX_PIECES);
  const inPart = (p) => draft.a !== "kit" || p.t === kitPart;
  function snap() { hist.push(JSON.stringify({ draft, sel, kitPart })); if (hist.length > 60) hist.shift(); }
  function undoIt() { const h = hist.pop(); if (!h) return; const o = JSON.parse(h); draft = o.draft; sel = o.sel; kitPart = o.kitPart; rebuild(); drawItems(); }
  function onKey(e) {
    if (!draft || tab !== "make" || /^(INPUT|TEXTAREA|SELECT)$/.test((e.target && e.target.tagName) || "")) return;
    const k = e.key.toLowerCase();
    if ((e.ctrlKey || e.metaKey) && k === "z") { e.preventDefault(); undoIt(); return; }
    if ((e.ctrlKey || e.metaKey) && k === "d") { e.preventDefault(); const c = items().querySelector("#mkCopy"); if (c) c.click(); return; }
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const arrow = { arrowleft: [-1, 0], arrowright: [1, 0], arrowup: [0, -1], arrowdown: [0, 1] }[k];
    if (arrow) { e.preventDefault(); turnCam(arrow[0] * 0.12, arrow[1] * 0.1); return; }
    if (k === "+" || k === "=" || k === "-" || k === "_") { zoomCam(k === "-" || k === "_" ? 1.15 : 1 / 1.15); return; }
    const mode = { w: "translate", e: "rotate", r: "scale" }[k];
    if (mode) { gizmoMode = mode; gizmo.setMode(mode); drawBar(); return; }
    if (k === "delete" || k === "backspace") { const d = items().querySelector("#mkDel"); if (d) { e.preventDefault(); d.click(); } }
  }
  window.addEventListener("keydown", onKey);
  // turning / zooming the camera with the arrow keys or the bar's buttons (around what you're building)
  function turnCam(dYaw, dPitch) {
    const off = camera.position.clone().sub(orbit.target), sph = new THREE.Spherical().setFromVector3(off);
    sph.theta -= dYaw; sph.phi = Math.min(Math.PI - 0.05, Math.max(0.05, sph.phi + dPitch));
    camera.position.copy(orbit.target).add(off.setFromSpherical(sph)); camera.lookAt(orbit.target); orbit.update();
  }
  function zoomCam(k) {
    const off = camera.position.clone().sub(orbit.target), l = Math.min(orbit.maxDistance, Math.max(orbit.minDistance, off.length() * k));
    camera.position.copy(orbit.target).add(off.setLength(l)); orbit.update();
  }
  function startEdit(whole) { spin = 0; hist = []; zoom = draft.a === "head" ? 1 : 0; rebuild(); startStudio(whole); attachPiece(); drawItems(); }
  function syncSliders() {
    const P = draft && draft.b[sel]; if (!P) return;
    items().querySelectorAll("[data-sl]").forEach((inp) => { const [, w, i, , , , flip] = SL[Number(inp.dataset.sl)]; inp.value = (flip ? -1 : 1) * P[w][i]; });
  }
  const SL = [ // [label, which list, index, min, max, step, flip]  (the avatar faces -z, so "Front" is -z)
    ["Left ↔ Right", "p", 0, -MAX_POS, MAX_POS, 0.02, true], ["Down ↔ Up", "p", 1, -MAX_POS, MAX_POS, 0.02], ["Back ↔ Front", "p", 2, -MAX_POS, MAX_POS, 0.02, true],
    ["Width", "k", 0, 0.05, MAX_SIZE, 0.01], ["Height", "k", 1, 0.05, MAX_SIZE, 0.01], ["Depth", "k", 2, 0.05, MAX_SIZE, 0.01],
    ["Tip forward", "r", 0, -180, 180, 1, true], ["Turn", "r", 1, -180, 180, 1], ["Lean sideways", "r", 2, -180, 180, 1],
  ];
  // the bar over the 3D view: move / turn / size, undo, and how many pieces
  function drawBar() {
    const bar = box.querySelector("#mkBar"); if (!bar) return;
    if (!draft) { bar.innerHTML = ""; return; }
    bar.innerHTML = '<b class="mk-title">🛠️ Cosmetic Studio</b>' +
      [["translate", "✥ Move", "W"], ["rotate", "⟳ Turn", "E"], ["scale", "⤢ Size", "R"]].map(([k, v, key]) => '<button type="button" class="chip' + (gizmoMode === k ? " on" : "") + '" data-gm="' + k + '" title="' + v.slice(2) + " (" + key + ')">' + v + "</button>").join("") +
      '<button type="button" class="chip" id="mkUndo" title="Undo (Ctrl+Z)"' + (hist.length ? "" : " disabled") + ">↶ Undo</button>" +
      '<button type="button" class="chip" id="mkWhole" title="See the whole avatar">🧍 Whole view</button>' +
      '<span class="mk-cam" title="Turn the camera (arrow keys) and zoom (+ / -)">' + [["◀", -0.25, 0], ["▲", 0, -0.2], ["▼", 0, 0.2], ["▶", 0.25, 0]].map(([t, x, y]) => '<button type="button" class="chip" data-cam="' + x + "," + y + '">' + t + "</button>").join("") +
        '<button type="button" class="chip" data-zoom="0.85">＋</button><button type="button" class="chip" data-zoom="1.18">－</button></span>' +
      '<span class="mk-count">' + draft.b.length + " / " + maxPieces() + " pieces</span>" +
      '<span class="mk-tip">Click a piece to pick it · drag empty space or use the arrow keys to turn the camera · right-drag to slide · scroll or + / - to zoom</span>';
    bar.querySelectorAll("[data-gm]").forEach((b) => (b.onclick = () => { gizmoMode = b.dataset.gm; gizmo.setMode(gizmoMode); drawBar(); }));
    bar.querySelector("#mkUndo").onclick = undoIt;
    bar.querySelectorAll("[data-cam]").forEach((b) => (b.onclick = () => { const [x, y] = b.dataset.cam.split(",").map(Number); turnCam(x, y); }));
    bar.querySelectorAll("[data-zoom]").forEach((b) => (b.onclick = () => zoomCam(Number(b.dataset.zoom))));
    bar.querySelector("#mkWhole").onclick = () => startStudio(true);
  }
  function drawEditor() {
    const kit = draft.a === "kit";
    if (draft.b[sel] && !inPart(draft.b[sel])) sel = draft.b.findIndex(inPart);
    const P = draft.b[sel];
    const part = curPart(), canCover = !!cover(part), side = OTHER[part];
    drawBar();
    items().innerHTML =
      '<div class="mk-head"><input id="mkName" maxlength="24" value="' + esc(draft.n) + '" aria-label="Name"><button type="button" class="btn" id="mkSave">✓ Save &amp; wear</button><button type="button" class="btn ghost" id="mkCancel">Cancel</button></div>' +
      '<div class="mk-row"><b>What are you making?</b>' + Object.entries(ATTACH).map(([k, v]) => '<button type="button" class="chip' + (draft.a === k ? " on" : "") + '" data-at="' + k + '">' + v + "</button>").join("") + "</div>" +
      (kit ? '<div class="mk-parts"><b>Body part</b><p class="mk-sub">Pick a part, then add shapes to it. Do them one by one. It all saves as one skin.</p><div class="mk-partgrid">' +
          Object.entries(KIT_PARTS).map(([k, v]) => { const n = draft.b.filter((p) => p.t === k).length; return '<button type="button" class="mk-part' + (kitPart === k ? " on" : "") + '" data-part="' + k + '"><span>' + PART_ICON[k] + "</span>" + v + "<small>" + (n ? n + " piece" + (n > 1 ? "s" : "") : "empty") + "</small></button>"; }).join("") +
          '</div><label class="tick"><input type="checkbox" id="mkHide"' + (draft.h ? " checked" : "") + "> Hide my normal avatar under it (the skin is all you see)</label></div>" : "") +
      '<div class="mk-row"><b>' + (kit ? "Add to the " + esc(KIT_PARTS[kitPart].toLowerCase()) : "Add a shape") + "</b>" +
        (canCover ? '<button type="button" class="chip go" id="mkCover" title="A block that covers the whole ' + esc((KIT_PARTS[limbOf(part)] || part).toLowerCase()) + '">🧱 Cover it</button>' : "") +
        Object.entries(SHAPES).map(([k, v]) => '<button type="button" class="chip" data-add="' + k + '" title="' + v + '">' + SHAPE_ICON[k] + " " + v + "</button>").join("") + "</div>" +
      (kit && side ? '<div class="mk-row"><button type="button" class="chip" id="mkSide">🪞 Copy this ' + (part.startsWith("arm") ? "arm" : "leg") + " to the " + KIT_PARTS[side].toLowerCase() + "</button></div>" : "") +
      (draft.a === "arms" || draft.a === "legs" ? '<p class="av-hint">You\'re building the right ' + (draft.a === "arms" ? "arm" : "leg") + ". The left one gets a mirror copy by itself.</p>" : "") +
      '<div class="mk-row"><b>Pieces' + (kit ? " on the " + esc(KIT_PARTS[kitPart].toLowerCase()) : "") + "</b>" + (draft.b.some(inPart) ? (() => { let n = 0; return draft.b.map((p, i) => (inPart(p) ? '<button type="button" class="chip piece' + (i === sel ? " on" : "") + '" data-sel="' + i + '"><i style="background:' + p.c + '"></i>' + SHAPE_ICON[p.s] + " " + ++n + "</button>" : "")).join(""); })() : '<span class="mk-sub">None yet</span>') + "</div>" +
      (P ? '<div class="mk-piece"><div class="av-colors"><b>Color</b><div>' + PALETTE.map((c) => '<button type="button" data-pc="' + c + '" class="' + (P.c === c ? "on" : "") + '" style="background:' + c + '" aria-label="' + c + '"></button>').join("") +
        '<label class="av-more" title="Any color"><input type="color" id="mkPick" value="' + P.c + '">🎨</label></div></div>' +
        '<div class="mk-sliders">' + SL.map(([label, w, i, lo, hi, st, flip], n) => '<label><span>' + label + '</span><input type="range" data-sl="' + n + '" min="' + lo + '" max="' + hi + '" step="' + st + '" value="' + (flip ? -P[w][i] : P[w][i]) + '"></label>').join("") + "</div>" +
        '<div class="mk-row"><label class="tick"><input type="checkbox" id="mkGlow"' + (P.g ? " checked" : "") + '> ✨ Glows</label><label class="tick"><input type="checkbox" id="mkShiny"' + (P.m ? " checked" : "") + "> 🪙 Shiny metal</label></div>" +
        '<div class="mk-row"><button type="button" class="chip" id="mkCopy" title="Ctrl+D">⧉ Copy piece</button><button type="button" class="chip" id="mkMirror" title="A copy on the other side (for horns, ears, wings…)">🪞 Mirror copy</button><button type="button" class="chip" id="mkDel" title="Delete key">🗑️ Delete piece</button></div></div>'
        : '<p class="av-hint">' + (canCover ? "Press 🧱 Cover it for a quick start, or add" : "Add") + " a shape.</p>") +
      '<p class="av-hint">Tip: drag the arrows on a piece to move it. Keys: W move, E turn, R size, Ctrl+Z undo, Delete removes a piece.</p>';
    const el = items(), redraw = () => { rebuild(); drawItems(); };
    const add = (p) => { if (draft.b.length >= maxPieces()) { alert("A " + (kit ? "skin" : "cosmetic") + " can have " + maxPieces() + " pieces."); return false; } if (kit) p.t = kitPart; draft.b.push(p); sel = draft.b.length - 1; return true; };
    el.querySelector("#mkName").oninput = (e) => { draft.n = e.target.value; };
    el.querySelectorAll("[data-at]").forEach((b) => (b.onclick = () => {
      const to = b.dataset.at; if (to === draft.a) return;
      if (to === "kit") { // everything you made so far goes on that body part, and "Both" ones go on each side
        snap();
        const t = { head: "head", body: "body", hand: "armR", handL: "armL", arms: "armR", legs: "legR" }[draft.a];
        const both = draft.a === "arms" || draft.a === "legs", hand = draft.a === "hand" || draft.a === "handL";
        const mine = draft.b.map((p) => ({ ...p, t, p: hand ? [p.p[0], p.p[1] - 1.05, p.p[2] - 0.15] : p.p }));
        const left = both ? mine.map((p) => ({ ...p, t: OTHER[t], p: [-p.p[0], p.p[1], p.p[2]], r: [p.r[0], -p.r[1], -p.r[2]] })) : [];
        draft.b = mine.concat(left).slice(0, MAX_KIT_PIECES); draft.a = "kit"; kitPart = t; sel = 0;
        if (draft.h == null) draft.h = 1;
      } else {
        if (kit && draft.b.some((p) => p.t !== kitPart) && !confirm("Make it just one part? Only the " + KIT_PARTS[kitPart].toLowerCase() + " pieces stay.")) return;
        snap();
        if (kit) { draft.b = draft.b.filter((p) => p.t === kitPart).map(({ t, ...p }) => p); delete draft.h; }
        draft.a = to; draft.b = draft.b.slice(0, MAX_PIECES); sel = 0;
      }
      zoom = draft.a === "head" ? 1 : 0; redraw(); startStudio(draft.a === "kit");
    }));
    el.querySelectorAll("[data-part]").forEach((b) => (b.onclick = () => { kitPart = b.dataset.part; sel = draft.b.findIndex(inPart); redraw(); startStudio(); }));
    if (el.querySelector("#mkHide")) el.querySelector("#mkHide").onchange = (e) => { snap(); if (e.target.checked) draft.h = 1; else draft.h = 0; rebuild(); };
    if (el.querySelector("#mkCover")) el.querySelector("#mkCover").onclick = () => { snap(); if (add(cover(part, P ? P.c : av.shirt))) redraw(); };
    if (el.querySelector("#mkSide")) el.querySelector("#mkSide").onclick = () => {
      const there = draft.b.filter((p) => p.t === side).length;
      if (there && !confirm("The " + KIT_PARTS[side].toLowerCase() + " already has pieces. Replace them with a copy of this one?")) return;
      snap();
      const copy = draft.b.filter((p) => p.t === kitPart).map((p) => ({ ...JSON.parse(JSON.stringify(p)), t: side, p: [-p.p[0], p.p[1], p.p[2]], r: [p.r[0], -p.r[1], -p.r[2]] }));
      draft.b = draft.b.filter((p) => p.t !== side).concat(copy).slice(0, MAX_KIT_PIECES);
      kitPart = side; sel = draft.b.findIndex(inPart); redraw(); startStudio();
    };
    el.querySelectorAll("[data-add]").forEach((b) => (b.onclick = () => {
      const lp = limbOf(part), y = lp === "head" ? 0.7 : lp.startsWith("arm") ? -0.55 : lp.startsWith("leg") ? -0.6 : 0, z = lp === "body" ? -0.5 : 0;
      snap();
      if (add({ s: b.dataset.add, c: P ? P.c : "#ffc531", p: [0, y, z], k: [0.4, 0.4, 0.4], r: [0, 0, 0] })) redraw();
    }));
    el.querySelectorAll("[data-sel]").forEach((b) => (b.onclick = () => { sel = Number(b.dataset.sel); attachPiece(); drawItems(); }));
    el.querySelector("#mkCancel").onclick = () => { draft = null; zoom = 0; spin = 0.5; stopStudio(); rebuild(); drawItems(); };
    el.querySelector("#mkSave").onclick = () => {
      const clean = sanitizeMade(draft);
      if (!clean) { alert("Add at least one shape first."); return; }
      const item = { ...clean, i: draft.i, n: (draft.n || "").trim().slice(0, 24) || (kit ? "My skin" : "My cosmetic") };
      const locker = loadLocker(), at = locker.findIndex((x) => x.i === item.i);
      if (at >= 0) locker[at] = item; else locker.unshift(item);
      saveLocker(locker);
      let made = (av.made || []).filter((x) => x.i !== item.i);
      if (item.h) made = made.filter((x) => !x.h); // (one whole skin at a time)
      made.unshift(worn1(item)); av.made = made.slice(0, MAX_WORN);
      draft = null; zoom = 0; spin = 0.5; stopStudio(); changed(); drawItems();
    };
    if (!P) return;
    el.querySelectorAll("[data-pc]").forEach((b) => (b.onclick = () => { snap(); P.c = b.dataset.pc; redraw(); }));
    el.querySelector("#mkPick").onchange = (e) => { snap(); P.c = e.target.value; redraw(); };
    el.querySelectorAll("[data-sl]").forEach((inp) => { inp.onpointerdown = snap; inp.oninput = () => { const [, w, i, , , , flip] = SL[Number(inp.dataset.sl)]; P[w][i] = (flip ? -1 : 1) * Number(inp.value); rebuild(); }; });
    el.querySelector("#mkGlow").onchange = (e) => { snap(); if (e.target.checked) P.g = 1; else delete P.g; rebuild(); };
    el.querySelector("#mkShiny").onchange = (e) => { snap(); if (e.target.checked) P.m = 1; else delete P.m; rebuild(); };
    el.querySelector("#mkCopy").onclick = () => { snap(); const c = JSON.parse(JSON.stringify(P)); c.p[0] = Math.min(MAX_POS, c.p[0] + 0.3); if (add(c)) redraw(); };
    el.querySelector("#mkMirror").onclick = () => { snap(); const c = JSON.parse(JSON.stringify(P)); c.p[0] = -c.p[0]; c.r[1] = -c.r[1]; c.r[2] = -c.r[2]; if (add(c)) redraw(); };
    el.querySelector("#mkDel").onclick = () => { snap(); draft.b.splice(sel, 1); sel = draft.b.findIndex(inPart); redraw(); };
  }

  // little pictures of each hat / hair / face / shirt: your avatar wearing it (made once, then remembered)
  const thumbs = { hat: 1, hair: 1, face: 1, eyes: 1, top: 1, back: 1, build: 1, suit: 1 };
  function thumb(key, v) { return avatarPicture({ ...av, [key]: v }, 96, key === "top" || key === "back" || key === "build" || key === "suit"); }
  box.querySelector("#avRand").onclick = () => { const keep = { art: av.art, pantsArt: av.pantsArt }; av = randomAvatar(); Object.assign(av, keep); if (!av.art && av.top === "draw") av.top = "plain"; changed(); drawItems(); };
  box.querySelector("#avReset").onclick = () => { if (!confirm("Start over? (Your shirt drawing and the cosmetics you built stay saved, so you can put them back on.)")) return; av = { ...DEFAULT_AVATAR, art: av.art }; changed(); drawItems(); };
  rebuild(); drawTabs(); drawItems();
  return { set(a) { av = sanitizeAvatar(a); rebuild(); drawItems(); } };
}
