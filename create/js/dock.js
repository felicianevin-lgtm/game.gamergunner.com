// The BOTTOM DOCK of GunnerVerse Studio (like Unity's Console + Project windows), under the 3D view.
//   🖥️ Console: everything scripts print (print / console.log), warnings (console.warn), errors (with the script's name
//     and line: click one to open that script at the line), and the studio's own messages. Filters for logs / warnings /
//     errors, a search box, Collapse (the same message counted instead of repeated), Clear and "Clear on Play".
//   📁 Project: the game's assets in folders: Scripts (all of them), Imports (models + pictures you brought in), Animations
//     (🎞️ keyframe animations on things), Screen GUI, and Script Templates (click one to add it to what's selected).
// editor.js gives it a context (ctx) with what it needs: the game, the selected thing and the studio's actions.
const $ = (id) => document.getElementById(id);
const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const store = (k, v) => { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch {} return null; };

let ctx = null;
const entries = []; // {kind: log / warn / err / info, text, where, n, t}
const show = { log: true, warn: true, err: true };
let collapse = store("gv_con_collapse") !== "0", clearOnPlay = store("gv_con_clear") !== "0", query = "", tab = "console", folder = "scripts";

export function initDock(c) {
  ctx = c;
  document.body.classList.add("ed");
  const dock = $("dock");
  dock.innerHTML =
    '<div class="dock-tabs" role="tablist">' +
    '<button type="button" class="dt on" data-dt="console" role="tab">🖥️ Console <b class="dt-badge hidden" id="conBadge"></b></button>' +
    '<button type="button" class="dt" data-dt="project" role="tab">📁 Project</button>' +
    '<div class="dock-tools" id="conTools">' +
    '<button type="button" class="dk" id="conClear" title="Clear the Console">Clear</button>' +
    '<button type="button" class="dk' + (collapse ? " on" : "") + '" id="conCollapse" title="Show the same message once, with how many times it happened">Collapse</button>' +
    '<button type="button" class="dk' + (clearOnPlay ? " on" : "") + '" id="conClearPlay" title="Clear the Console every time you press Play">Clear on Play</button>' +
    '<input class="dk-search" id="conSearch" placeholder="Search" aria-label="Search the Console">' +
    '<button type="button" class="dk lvl on" data-lvl="log" title="Show logs (print, console.log)">💬 <span id="nLog">0</span></button>' +
    '<button type="button" class="dk lvl on" data-lvl="warn" title="Show warnings (console.warn)">⚠️ <span id="nWarn">0</span></button>' +
    '<button type="button" class="dk lvl on" data-lvl="err" title="Show errors">⛔ <span id="nErr">0</span></button></div>' +
    '<div class="dock-tools hidden" id="projTools"><button type="button" class="dk" id="projNew" title="A new Game Script">＋ Script</button><button type="button" class="dk" id="projImport" title="Import a 3D model or a picture">📥 Import</button></div>' +
    '<button type="button" class="dock-min" id="dockMin" title="Make this panel small / big again">▾</button></div>' +
    '<div class="dock-body"><div class="con" id="conList" role="log" aria-live="polite"></div><div class="proj hidden" id="projBody"></div></div>';
  dock.querySelectorAll(".dt").forEach((b) => (b.onclick = () => setTab(b.dataset.dt)));
  $("conClear").onclick = () => clearConsole();
  $("conCollapse").onclick = () => { collapse = !collapse; store("gv_con_collapse", collapse ? "1" : "0"); $("conCollapse").classList.toggle("on", collapse); drawConsole(); };
  $("conClearPlay").onclick = () => { clearOnPlay = !clearOnPlay; store("gv_con_clear", clearOnPlay ? "1" : "0"); $("conClearPlay").classList.toggle("on", clearOnPlay); };
  $("conSearch").oninput = () => { query = $("conSearch").value.trim().toLowerCase(); drawConsole(); };
  $("conSearch").addEventListener("keydown", (e) => e.stopPropagation());
  dock.querySelectorAll(".lvl").forEach((b) => (b.onclick = () => { show[b.dataset.lvl] = !show[b.dataset.lvl]; b.classList.toggle("on", show[b.dataset.lvl]); drawConsole(); }));
  $("dockMin").onclick = () => setMin(!document.body.classList.contains("dock-min"));
  $("projNew").onclick = () => ctx.addScript("");
  $("projImport").onclick = () => ctx.importFile();
  if (store("gv_dock_min") === "1") setMin(true);
  drawConsole();
}
function setMin(on) {
  document.body.classList.toggle("dock-min", on);
  $("dockMin").textContent = on ? "▴" : "▾";
  store("gv_dock_min", on ? "1" : "0");
}
export function setTab(t) {
  tab = t;
  document.querySelectorAll("#dock .dt").forEach((b) => b.classList.toggle("on", b.dataset.dt === t));
  $("conList").classList.toggle("hidden", t !== "console"); $("conTools").classList.toggle("hidden", t !== "console");
  $("projBody").classList.toggle("hidden", t !== "project"); $("projTools").classList.toggle("hidden", t !== "project");
  if (t === "project") drawProject();
  if (t === "console") $("conBadge").classList.add("hidden");
  if (document.body.classList.contains("dock-min")) setMin(false);
}

// ---------------------------------------------------------------- 🖥️ Console
const LEVEL = { print: "log", log: "log", info: "log", warn: "warn", err: "err", error: "err" };
const ICON = { log: "💬", warn: "⚠️", err: "⛔" };
export function log(kind, text, where) {
  const k = LEVEL[kind] || "log";
  const last = entries[entries.length - 1];
  const sid = where && where.id ? where.id : "";
  if (last && last.kind === k && last.text === text && last.sid === sid) { last.n++; last.t = Date.now(); }
  else { entries.push({ kind: k, info: kind === "info", text: String(text), sid, line: (where && where.line) || 0, n: 1, t: Date.now() }); if (entries.length > 500) entries.splice(0, entries.length - 500); }
  drawConsole();
  if (tab !== "console" || document.body.classList.contains("dock-min")) {
    const errs = entries.filter((e) => e.kind === "err").length;
    if (k === "err" || errs) { $("conBadge").textContent = errs || "•"; $("conBadge").classList.remove("hidden"); }
    if (k === "err" && document.body.classList.contains("dock-min")) setMin(false);
  }
}
export function clearConsole() { entries.length = 0; drawConsole(); $("conBadge").classList.add("hidden"); }
export function playStarted() { if (clearOnPlay) clearConsole(); }
let drawQueued = false;
function drawConsole() { // (many messages in one frame: drawn once)
  if (drawQueued) return; drawQueued = true;
  requestAnimationFrame(() => { drawQueued = false; drawNow(); });
}
function drawNow() {
  const list = $("conList"); if (!list) return;
  const counts = { log: 0, warn: 0, err: 0 };
  for (const e of entries) counts[e.kind] += e.n;
  $("nLog").textContent = counts.log; $("nWarn").textContent = counts.warn; $("nErr").textContent = counts.err;
  let rows = entries.filter((e) => show[e.kind] && (!query || e.text.toLowerCase().includes(query)));
  if (!collapse) rows = rows.flatMap((e) => Array.from({ length: Math.min(e.n, 50) }, () => ({ ...e, n: 1 })));
  const atEnd = list.scrollTop + list.clientHeight >= list.scrollHeight - 8;
  list.innerHTML = rows.length ? rows.slice(-400).map((e) => {
    const tm = new Date(e.t), hh = String(tm.getHours()).padStart(2, "0") + ":" + String(tm.getMinutes()).padStart(2, "0") + ":" + String(tm.getSeconds()).padStart(2, "0");
    return '<div class="ce ce-' + e.kind + (e.sid ? " ce-link" : "") + '"' + (e.sid ? ' data-sid="' + esc(e.sid) + '" data-line="' + e.line + '" title="Click to open this script' + (e.line ? " at line " + e.line : "") + '"' : "") + ">" +
      '<span class="ce-i">' + (e.info ? "ℹ️" : ICON[e.kind]) + '</span><span class="ce-t">' + hh + '</span><span class="ce-m">' + esc(e.text) + "</span>" + (e.n > 1 ? '<b class="ce-n">' + e.n + "</b>" : "") + "</div>";
  }).join("") : '<div class="ce-empty">Nothing here yet. Things your scripts print (print("hi") or console.log) and their errors show up here.</div>';
  list.querySelectorAll("[data-sid]").forEach((d) => (d.onclick = () => ctx.openScript(d.dataset.sid, +d.dataset.line || 0)));
  if (atEnd) list.scrollTop = list.scrollHeight;
}

// ---------------------------------------------------------------- 📁 Project
const FOLDERS = [["scripts", "📜", "Scripts"], ["imports", "📦", "Imports"], ["anims", "🎞️", "Animations"], ["gui", "🖥️", "Screen GUI"], ["templates", "📚", "Script Templates"]];
export function refreshProject() { if (tab === "project") drawProject(); }
function drawProject() {
  const g = ctx.game(); if (!g) return;
  const objs = g.objects || [], byId = new Map(objs.map((o) => [o.id, o])), gui = g.gui || [];
  const owner = (id) => (byId.get(id) || gui.find((x) => x.id === id) || { name: "?" }).name;
  const items = {
    scripts: (g.scripts || []).map((s) => ({ icon: "📜", name: s.name, sub: s.on ? "in " + owner(s.on) : "Game Script", act: () => ctx.openScript(s.id, 0) })),
    imports: ctx.files().map((f) => ({ icon: f.kind === "image" ? "🖼️" : "🧊", name: f.name, sub: f.kind === "image" ? "picture" : "3D model", act: () => ctx.placeFile(f), tip: "Click to put it in the world" })),
    anims: objs.flatMap((o) => (o.anims || []).map((a) => ({ icon: "🎞️", name: a.name, sub: "on " + o.name, act: () => ctx.select(o.id) }))),
    gui: gui.map((x) => ({ icon: "🖥️", name: x.name, sub: x.kind, act: () => ctx.select(x.id) })),
    templates: ctx.templates().map((t) => ({ icon: "📚", name: t.name, sub: t.for === "game" ? "Game Script" : "add to what's selected", act: () => ctx.useTemplate(t), tip: t.tip })),
  };
  $("projBody").innerHTML = '<div class="pj-folders">' + FOLDERS.map(([k, ic, label]) => '<button type="button" class="pj-f' + (k === folder ? " on" : "") + '" data-f="' + k + '">' + ic + " " + label + " <small>" + items[k].length + "</small></button>").join("") + "</div>" +
    '<div class="pj-items">' + (items[folder].length ? items[folder].map((it, i) => '<button type="button" class="pj-it" data-i="' + i + '" title="' + esc(it.tip || it.name) + '"><span class="pj-ic">' + it.icon + '</span><b>' + esc(it.name) + "</b><small>" + esc(it.sub) + "</small></button>").join("")
      : '<p class="pj-empty">' + ({ scripts: "No scripts yet. Press ＋ Script, or select a thing and use Add Component.", imports: "Nothing imported yet. Press 📥 Import to bring in a 3D model or a picture.", anims: "No keyframe animations yet. Select a thing, then Add Component > Keyframe Animation.", gui: "No Screen GUI yet. ＋ Add > GUI, or make it from a script with ui.button(...).", templates: "" }[folder]) + "</p>") + "</div>";
  $("projBody").querySelectorAll(".pj-f").forEach((b) => (b.onclick = () => { folder = b.dataset.f; drawProject(); }));
  $("projBody").querySelectorAll(".pj-it").forEach((b) => (b.onclick = () => items[folder][+b.dataset.i].act()));
}
