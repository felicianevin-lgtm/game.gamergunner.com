// The 🛠 Dev menu's 3D viewer (site/hub.js #/admin): look all the way around a Mud Valley contest build or a
// player's avatar cosmetic before picking / approving it. Like the Studio: drag to turn, right-drag (or shift-drag)
// to slide, scroll / pinch to zoom, arrow keys + / - too. Full screen; Esc or ✕ closes it.
//   openBuildViewer(entry)            entry = a /mv/builds row {base, name, by, paint, rims, tires, engine, lift, neon, m?}
//   openCosmeticViewer(thing, card)   thing = {made} from /hub/admin/cos-get, card = its row {name, by}
import * as THREE from "../vendor/three.module.js";
import { OrbitControls } from "../vendor/OrbitControls.js";

let open = null; // (only one at a time)

function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]); }

// The shell: a full-screen stage with a top bar, buttons and a little info panel. make(scene) builds the model.
function viewer({ title, sub, info, buttons = [], make }) {
  if (open) open.close();
  const wrap = document.createElement("div");
  wrap.className = "mv3d";
  wrap.innerHTML = `<div class="mv3d-top"><div class="mv3d-title"><b>${esc(title)}</b><small>${esc(sub || "")}</small></div>
    <div class="mv3d-btns">${buttons.map((b, i) => `<button type="button" class="btn small ghost" data-b="${i}">${esc(b.label)}</button>`).join("")}
    <button type="button" class="btn small ghost" data-a="spin">⏸ Stop spin</button><button type="button" class="btn small ghost" data-a="reset">⟲ Whole view</button>
    <button type="button" class="btn small" data-a="close" aria-label="Close">✕ Close</button></div></div>
    <div class="mv3d-stage"><canvas></canvas><p class="mv3d-msg">Loading the 3D model…</p></div>
    <div class="mv3d-foot">${info ? `<div class="mv3d-info">${info}</div>` : ""}<p class="mv3d-hint">Drag to turn · right-drag to slide · scroll to zoom · arrow keys and + / − work too</p></div>`;
  document.body.appendChild(wrap);
  document.body.classList.add("mv3d-on");
  const canvas = wrap.querySelector("canvas"), stage = wrap.querySelector(".mv3d-stage"), msg = wrap.querySelector(".mv3d-msg");

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
  renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
  renderer.shadowMap.enabled = true;
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x1b2430);
  scene.fog = new THREE.Fog(0x1b2430, 60, 160);
  const camera = new THREE.PerspectiveCamera(40, 1, 0.05, 400);
  scene.add(new THREE.HemisphereLight(0xdfeaff, 0x3a3226, 1.1));
  const sun = new THREE.DirectionalLight(0xffffff, 1.6); sun.position.set(6, 12, 8); sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048); scene.add(sun, sun.target);
  const back = new THREE.DirectionalLight(0xbcd4ff, 0.6); back.position.set(-8, 5, -6); scene.add(back);
  const floor = new THREE.Mesh(new THREE.CircleGeometry(40, 64), new THREE.MeshLambertMaterial({ color: 0x2a3442 }));
  floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);
  const grid = new THREE.GridHelper(40, 40, 0x4a5a70, 0x34404f); grid.position.y = 0.005; scene.add(grid);
  const turntable = new THREE.Group(); scene.add(turntable);

  const orbit = new OrbitControls(camera, canvas);
  orbit.enableDamping = true; orbit.dampingFactor = 0.12; orbit.screenSpacePanning = true;
  orbit.autoRotate = true; orbit.autoRotateSpeed = 1.6;
  let home = null; // {target, pos}
  const fit = () => { // (the camera backs up until the whole model fits)
    const box = new THREE.Box3(); turntable.updateMatrixWorld(true);
    const shown = (o) => { for (let q = o; q; q = q.parent) if (!q.visible) return false; return true; };
    turntable.traverse((o) => { if (o.isMesh && shown(o)) { o.geometry.computeBoundingBox(); box.union(o.geometry.boundingBox.clone().applyMatrix4(o.matrixWorld)); } });
    if (box.isEmpty()) return;
    const c = box.getCenter(new THREE.Vector3()), s = box.getSize(new THREE.Vector3()), r = Math.max(0.5, s.length() / 2);
    const d = r / Math.sin(THREE.MathUtils.degToRad(camera.fov / 2)) * 1.05;
    home = { target: c, pos: new THREE.Vector3(c.x + d * 0.62, c.y + d * 0.38, c.z + d * 0.68) };
    orbit.target.copy(home.target); camera.position.copy(home.pos);
    orbit.minDistance = r * 0.3; orbit.maxDistance = d * 4;
    camera.near = Math.max(0.02, r / 200); camera.far = d * 10; camera.updateProjectionMatrix();
    sun.position.set(c.x + r * 2, c.y + r * 4, c.z + r * 3); sun.target.position.copy(c);
    const sc = sun.shadow.camera; sc.left = sc.bottom = -r * 2; sc.right = sc.top = r * 2; sc.far = r * 12; sc.updateProjectionMatrix();
    floor.position.y = grid.position.y = box.min.y - 0.002;
    floor.scale.setScalar(Math.max(1, r / 6)); grid.scale.setScalar(Math.max(1, r / 6));
  };
  const resize = () => {
    const w = stage.clientWidth, h = stage.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix();
  };
  const ro = new ResizeObserver(resize); ro.observe(stage); resize();

  // arrow keys turn around the model, + / - zoom (like the Cosmetic Studio)
  const turn = (dYaw, dPitch) => {
    const off = camera.position.clone().sub(orbit.target), sph = new THREE.Spherical().setFromVector3(off);
    sph.theta += dYaw; sph.phi = Math.min(Math.PI - 0.05, Math.max(0.05, sph.phi + dPitch));
    camera.position.copy(orbit.target).add(new THREE.Vector3().setFromSpherical(sph));
  };
  const zoom = (k) => { const off = camera.position.clone().sub(orbit.target); off.multiplyScalar(k); const len = off.length(); if (len < orbit.minDistance || len > orbit.maxDistance) return; camera.position.copy(orbit.target).add(off); };
  const key = (e) => {
    if (e.key === "Escape") { close(); e.preventDefault(); return; }
    const k = { ArrowLeft: () => turn(-0.12, 0), ArrowRight: () => turn(0.12, 0), ArrowUp: () => turn(0, -0.1), ArrowDown: () => turn(0, 0.1), "+": () => zoom(0.88), "=": () => zoom(0.88), "-": () => zoom(1.14), _: () => zoom(1.14) }[e.key];
    if (k) { k(); stopSpin(); e.preventDefault(); }
  };
  document.addEventListener("keydown", key);
  const spinBtn = wrap.querySelector('[data-a="spin"]');
  const stopSpin = () => { orbit.autoRotate = false; spinBtn.textContent = "▶ Spin"; };
  canvas.addEventListener("pointerdown", stopSpin);
  canvas.addEventListener("wheel", stopSpin, { passive: true });
  spinBtn.onclick = () => { orbit.autoRotate = !orbit.autoRotate; spinBtn.textContent = orbit.autoRotate ? "⏸ Stop spin" : "▶ Spin"; };
  wrap.querySelector('[data-a="reset"]').onclick = () => { if (home) { orbit.target.copy(home.target); camera.position.copy(home.pos); } };
  wrap.querySelector('[data-a="close"]').onclick = () => close();

  let raf = 0, alive = true;
  const loop = () => { if (!alive) return; raf = requestAnimationFrame(loop); orbit.update(); renderer.render(scene, camera); };

  const api = {
    scene, camera, renderer, turntable, fit,
    set(obj) { turntable.clear(); if (obj) turntable.add(obj); obj && obj.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } }); fit(); },
    close,
  };
  buttons.forEach((b, i) => { wrap.querySelector(`[data-b="${i}"]`).onclick = (e) => b.onClick(api, e.currentTarget); });
  function close() {
    if (!alive) return;
    alive = false; cancelAnimationFrame(raf); ro.disconnect(); orbit.dispose();
    document.removeEventListener("keydown", key);
    renderer.dispose(); wrap.remove(); document.body.classList.remove("mv3d-on");
    if (open === api) open = null;
  }
  open = api;
  window.MODVIEW = api; // (test hook)
  Promise.resolve().then(() => make(api)).then(() => { msg.remove(); loop(); }, (e) => { console.error(e); msg.textContent = "The 3D model didn't load: " + (e && e.message || e); msg.classList.add("err"); });
  return api;
}

// ---------------------------------------------------------------- Mud Valley build contest entries
const MV_NAMES = { atv: "Quad", bike: "Dirt bike", sportquad: "Sport quad", bigquad: "Big quad", bike450: "Race dirt bike", pickup: "Pickup", jeep: "Jeep", buggy: "Dune buggy", sports: "Sports car", hyper: "Hypercar", minitruck: "Mini truck", ranch: "Ranch truck", trailboss: "Lifted truck", prerunner: "Prerunner", monster: "Monster truck", swamp: "Swamp truck", dumper: "Dump truck", crew: "Crew cab pickup", foxhatch: "80s hatchback", sxs: "Side-by-side", sxs4: "4-door side-by-side", drift: "Drift coupe", pitbike: "Pit bike", bike125: "125 dirt bike", sport300: "300 sport bike", super1000: "1000 superbike", midrunner: "Midsize prerunner", trail4: "4x4 SUV", fullsize: "Full-size pickup", hd2500: "Heavy-duty pickup" };
const ENGINES = ["Stock engine", "Engine upgrade 1 of 4", "Engine upgrade 2 of 4", "Engine upgrade 3 of 4", "Engine upgrade 4 of 4 (max)"];
const NEONS = ["No neon", "Blue neon", "Pink neon", "Green neon", "Yellow neon", "Red neon", "White neon"]; // (vehicles.js NEONS)
let MVV = null;
const mudValley = () => MVV || (MVV = import("/mudvalley/js/vehicles.js").then(async (V) => { await V.loadBikeModel(); return V; }).catch((e) => { MVV = null; throw e; }));

// the car the game would make for this entry (same as Valley Motors' winner preview, plus its bolt-on mods code)
export function buildCarFor(V, b) {
  const car = b.m ? V.carFromCode(b.base, b.m, b.paint) : V.newCar(b.base, 0);
  Object.assign(car, { paint: b.paint, rims: b.rims, tires: b.tires, engine: b.engine, lift: b.lift, neon: b.neon });
  return car;
}
export function openBuildViewer(b) {
  const col = "#" + (b.paint || 0).toString(16).padStart(6, "0");
  return viewer({
    title: "🏆 " + (b.name || "Custom Build"), sub: (MV_NAMES[b.base] || b.base) + " built by " + (b.by || "a player"),
    info: `<span class="mv3d-chip"><i style="background:${col}"></i>Paint ${esc(col)}</span><span class="mv3d-chip">${esc(b.rims)} rims</span><span class="mv3d-chip">${esc(b.tires === "allterrain" ? "all-terrain" : b.tires)} tires</span>` +
      `<span class="mv3d-chip">${esc(ENGINES[b.engine | 0] || "Engine " + b.engine)}</span>${b.lift ? `<span class="mv3d-chip">Lift kit ${b.lift | 0}</span>` : ""}<span class="mv3d-chip">${esc(NEONS[b.neon | 0] || "Neon " + b.neon)}</span>` +
      (typeof b.m === "string" ? "" : `<span class="mv3d-chip dim">Entered before bolt-on mods were saved: light bars, bumpers etc. don't show</span>`),
    buttons: !(b.neon | 0) ? [] : [{ label: "💡 Neon glow on", onClick(api, el) { const C = api.car; if (!C || !C.neon) return; const on = !C.neon.userData.off; C.neon.userData.off = on; C.neon.visible = !on && !!(b.neon | 0); el.textContent = on ? "💡 Neon glow off" : "💡 Neon glow on"; } }],
    async make(api) {
      const V = await mudValley();
      const C = V.buildCar(buildCarFor(V, b), { noCockpit: true });
      api.car = C;
      C.root.updateMatrixWorld(true);
      const g = new THREE.Group(); g.add(C.root);
      api.set(g);
    },
  });
}

// ---------------------------------------------------------------- avatar cosmetics waiting for approval
let AV = null;
const avatarLib = () => AV || (AV = import("./avatar.js").catch((e) => { AV = null; throw e; }));
export function openCosmeticViewer(thing, card) {
  const m = thing && thing.made, parts = m && m.b ? m.b.length : 0;
  let solo = false;
  return viewer({
    title: "🧢 " + ((card && card.name) || "Cosmetic"), sub: "by @" + ((card && card.by) || "?") + (m && m.a ? " · goes on: " + ({ head: "head", body: "body", hand: "right hand", handL: "left hand", arms: "both arms", legs: "both legs", kit: "whole skin" }[m.a] || m.a) : ""),
    info: `<span class="mv3d-chip">${parts} piece${parts === 1 ? "" : "s"}</span>${m && m.h ? '<span class="mv3d-chip">Hides the normal avatar (whole skin)</span>' : ""}`,
    buttons: [{ label: "👤 Just the cosmetic", onClick(api, el) { solo = !solo; el.textContent = solo ? "🧍 Show it on a player" : "👤 Just the cosmetic"; api.show(); } }],
    async make(api) {
      const A = await avatarLib();
      const made = A.sanitizeMade(m);
      if (!made) throw new Error("this cosmetic's shapes are broken");
      api.show = () => {
        const g = A.buildAvatar({ ...A.DEFAULT_AVATAR, made: [made] });
        if (solo) { // (hide everything that isn't the cosmetic)
          g.updateMatrixWorld(true);
          g.traverse((o) => { if (!o.isMesh) return; let mine = false; for (let q = o; q; q = q.parent) if (q.userData && q.userData.madeI != null) { mine = true; break; } if (!mine) o.visible = false; });
        }
        const holder = new THREE.Group(); holder.add(g); api.set(holder);
      };
      api.show();
    },
  });
}
