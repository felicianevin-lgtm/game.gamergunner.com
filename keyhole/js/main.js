// KEYHOLE (site/keyhole): the menus. PLAY (story chapters, community maps, join a friend's lobby) or BUILD (the map
// builder, editor.js). The game itself is game.js; maps + chapters are maps.js; the relay side is relay/src/keyhole.js.
// Links: ?m=<6-letter map code> opens a shared map, ?j=<5-number lobby code> joins a friend's lobby, ?thumb draws the
// home page card picture.
import { CHAPTERS, mapFrom, drawMapPicture, checkMap } from "./maps.js";
import { startGame, leaveGame } from "./game.js";
import { openEditor, closeEditor, toast } from "./editor.js";
import { api, account, newCode, RELAY } from "/create/js/net.js";
import { audioStart, setMuted, isMuted, sfx } from "./sfx.js";

const $ = (id) => document.getElementById(id);
const done = () => { try { return JSON.parse(localStorage.getItem("kh_done") || "[]"); } catch { return []; } };
const markDone = (id) => { const d = done(); if (!d.includes(id)) { d.push(id); try { localStorage.setItem("kh_done", JSON.stringify(d)); } catch {} } };

function show(id) {
  for (const s of document.querySelectorAll(".scr")) s.classList.toggle("hidden", s.id !== id);
  $("menu").classList.remove("hidden");
  if (id === "scrPlay") renderChapters();
}
for (const b of document.querySelectorAll(".backBtn")) b.onclick = () => show(b.dataset.to);
$("goPlay").onclick = () => { audioStart(); show("scrPlay"); };
$("goBuild").onclick = () => { audioStart(); openBuilder(); };
const muteLabel = () => { $("muteBtn").textContent = isMuted() ? "🔇" : "🔊"; $("pauseMute").textContent = isMuted() ? "🔇 Sound off" : "🔊 Sound on"; };
$("muteBtn").onclick = () => { setMuted(!isMuted()); muteLabel(); };
$("pauseMute").onclick = () => { setMuted(!isMuted()); muteLabel(); };
muteLabel();
for (const t of document.querySelectorAll(".tabs button")) t.onclick = () => {
  for (const x of document.querySelectorAll(".tabs button")) x.classList.toggle("on", x === t);
  for (const x of document.querySelectorAll(".tab")) x.classList.toggle("hidden", x.id !== t.dataset.tab);
  if (t.dataset.tab === "tabComm") loadCommunity(commSort);
};

// ---------------------------------------------------------------- story chapters
function renderChapters() {
  const box = $("chapters"); box.textContent = "";
  const d = done();
  for (const c of CHAPTERS) {
    const card = document.createElement("div"); card.className = "card" + (c.soon ? " soon" : "");
    const pic = document.createElement("div"); pic.className = "pic"; pic.style.background = `radial-gradient(circle at 50% 60%, ${c.color}55, #0b0706 75%)`;
    if (c.map) { const cv = document.createElement("canvas"); cv.width = 240; cv.height = 130; drawMapPicture(c.map(), cv); pic.appendChild(cv); } else pic.textContent = "🔒";
    card.innerHTML = `<span class="n">CHAPTER ${c.n}</span>` + (d.includes(c.id) ? '<span class="done">✓ ESCAPED</span>' : "");
    card.prepend(pic);
    const txt = document.createElement("div"); txt.className = "txt"; txt.innerHTML = `<b></b><small></small>`;
    txt.querySelector("b").textContent = c.title; txt.querySelector("small").textContent = c.soon ? "Coming soon. " + c.blurb : c.blurb;
    card.appendChild(txt);
    if (!c.soon) card.onclick = () => pickMode({ title: "Chapter " + c.n + ": " + c.title, desc: c.blurb, src: c.id, map: c.map(), intro: c.intro, publicKey: "kh" + c.id, chapter: c.id });
    box.appendChild(card);
  }
}

// ---------------------------------------------------------------- community maps
let commSort = "new";
$("commNew").onclick = () => { commSort = "new"; $("commNew").classList.add("on"); $("commTop").classList.remove("on"); loadCommunity("new"); };
$("commTop").onclick = () => { commSort = "top"; $("commTop").classList.add("on"); $("commNew").classList.remove("on"); loadCommunity("top"); };
async function loadCommunity(s) {
  const box = $("comm"); box.innerHTML = "<p class='dim'>Loading...</p>";
  const r = await fetch(RELAY + "/kh/list?s=" + s).then((x) => x.json()).catch(() => null);
  if (!r || !r.ok) { box.innerHTML = "<p class='dim'>Couldn't load the maps. Try again in a bit.</p>"; return; }
  box.textContent = "";
  if (!r.maps.length) box.innerHTML = "<p class='dim'>No maps published yet. Be the first: press BUILD!</p>";
  for (const m of r.maps) {
    const card = document.createElement("div"); card.className = "card";
    const pic = document.createElement("div"); pic.className = "pic";
    if (m.th) { const img = document.createElement("img"); img.loading = "lazy"; img.alt = ""; img.src = RELAY + "/kh/th/" + m.id + "?v=" + (m.tv || ""); pic.appendChild(img); } else pic.textContent = "🗝️";
    const txt = document.createElement("div"); txt.className = "txt"; txt.innerHTML = "<b></b><small></small>";
    txt.querySelector("b").textContent = m.title; txt.querySelector("small").textContent = "by @" + m.by + " · " + (m.plays || 0) + " plays" + (m.desc ? " · " + m.desc : "");
    card.append(pic, txt);
    card.onclick = () => openCode(m.code, m);
    box.appendChild(card);
  }
}
$("codeForm").onsubmit = (e) => { e.preventDefault(); const c = $("mapCode").value.toUpperCase().replace(/[^A-Z0-9]/g, ""); if (c.length === 6) openCode(c); else toast("Map codes have 6 letters and numbers."); };
async function fetchMap(code) {
  const r = await api("/kh/map/" + code).catch(() => null);
  return r && r.ok ? r.map : null;
}
async function openCode(code, card) {
  const map = await fetchMap(code);
  if (!map) { toast("Couldn't find map " + code + "."); return; }
  pickMode({ title: card ? card.title : map.name, desc: card ? "by @" + card.by + (card.desc ? ": " + card.desc : "") : "A shared map (code " + code + ")", src: code, map, publicKey: "khm" + code.toLowerCase(),
    intro: map.s && map.s.story ? [map.s.story] : null, mapId: card ? card.id : "", remix: true });
}

// ---------------------------------------------------------------- join a friend
$("joinForm").onsubmit = (e) => { e.preventDefault(); joinLobby($("joinCode").value.replace(/\D/g, "")); };
function joinLobby(code) {
  if (code.length !== 5) { $("joinMsg").textContent = "Lobby codes have 5 numbers."; return; }
  $("joinMsg").textContent = "";
  $("menu").classList.add("hidden");
  startGame({ map: null, code, loadMap: (src) => (CHAPTERS.find((c) => c.id === src) ? mapFrom(src) : /^[A-Z0-9]{6}$/.test(src || "") ? fetchMap(src) : null),
    ...common(), intro: null, onError: (why) => { show("scrPlay"); tab("tabJoin"); $("joinMsg").textContent = why; } });
}
function tab(id) { for (const x of document.querySelectorAll(".tabs button")) if (x.dataset.tab === id) x.click(); }

// ---------------------------------------------------------------- how to play a map
let picking = null;
function pickMode(p) {
  picking = p;
  $("mpTitle").textContent = p.title; $("mpDesc").textContent = p.desc || "";
  $("mpRemix").classList.toggle("hidden", !p.remix);
  $("mpReport").classList.toggle("hidden", !p.mapId);
  $("modePick").classList.remove("hidden");
}
$("mpCancel").onclick = () => $("modePick").classList.add("hidden");
const common = () => ({
  onLeave: () => { show(picking && picking.fromBuilder ? "scrTitle" : "scrPlay"); if (picking && picking.fromBuilder) openBuilder(); },
  onWin: () => { if (picking && picking.chapter) markDone(picking.chapter); },
  countPlay: () => { if (picking && picking.mapId) api("/kh/play", { id: picking.mapId }).catch(() => {}); },
});
function go(extra) {
  const p = picking; $("modePick").classList.add("hidden"); $("menu").classList.add("hidden"); closeEditor();
  startGame({ map: p.map, src: p.src, name: p.title, intro: p.intro, mapId: p.mapId || "", ...common(), ...extra });
}
$("mpSolo").onclick = () => go({ solo: true });
$("mpFriends").onclick = () => go({ code: newCode(), create: true });
$("mpQuick").onclick = () => go({ publicKey: picking.publicKey });
$("mpRemix").onclick = () => { $("modePick").classList.add("hidden"); const m = JSON.parse(JSON.stringify(picking.map)); m.name = (m.name || "Map") + " (remix)"; openBuilder(m); };
$("mpReport").onclick = async () => {
  const a = account(); if (!a) { toast("Sign in on the GunnerVerse home page to report."); return; }
  const why = prompt("What's wrong with this map?"); if (!why) return;
  const r = await api("/kh/report", { t: a.t, id: picking.mapId, why }).catch(() => null);
  toast(r && r.ok ? "Thanks! The developer will look at it." : "Couldn't send the report.");
};

// in a game
$("lobLeave").onclick = () => leaveGame();
$("endLeave").onclick = () => leaveGame();
$("pauseLeave").onclick = () => leaveGame();
$("lobCopy").onclick = () => {
  const code = $("lobCode").textContent, link = location.origin + location.pathname + "?j=" + code;
  (navigator.clipboard ? navigator.clipboard.writeText(link) : Promise.reject()).then(() => toast("Invite link copied! Send it to your friends."), () => prompt("Send this link to your friends:", link));
};

// ---------------------------------------------------------------- the builder
function openBuilder(map) {
  $("menu").classList.add("hidden");
  openEditor({
    map,
    onExit: () => { closeEditor(); show("scrTitle"); },
    onTest: (m) => { // test alone, then come back to the builder
      closeEditor();
      picking = { fromBuilder: true };
      startGame({ map: m, src: "", name: "Test: " + (m.name || "My Map"), solo: true, intro: m.s && m.s.story ? [m.s.story] : null,
        onLeave: () => openBuilder() });
    },
    onPlay: (m, code) => { picking = null; pickMode({ title: m.name, desc: "Your map (code " + code + ")", src: code, map: m, publicKey: "khm" + code.toLowerCase(), intro: m.s && m.s.story ? [m.s.story] : null, fromBuilder: true }); $("menu").classList.remove("hidden"); for (const s of document.querySelectorAll(".scr")) s.classList.add("hidden"); },
  });
}

// ---------------------------------------------------------------- links
const q = new URLSearchParams(location.search);
if (q.has("thumb")) thumb();
else if (/^\d{5}$/.test(q.get("j") || "")) { show("scrPlay"); joinLobby(q.get("j")); }
else if (/^[A-Za-z0-9]{6}$/.test(q.get("m") || "")) { show("scrPlay"); tab("tabComm"); openCode(q.get("m").toUpperCase()); }
else show("scrTitle");

// the home page card: the inn's lobby, the Tinker in the doorway
async function thumb() {
  $("menu").classList.add("hidden");
  const c = CHAPTERS[0];
  startGame({ map: c.map(), src: "c1", name: "", solo: true });
  const S = window.KH.S;
  document.body.insertAdjacentHTML("beforeend", '<style>#game, #menu, #toast { display: none !important }</style>' +
    '<div style="position:fixed;left:40px;bottom:30px;font-family:Creepster,Georgia,serif;font-size:120px;color:#e8c45a;text-shadow:0 0 30px #000,0 6px 0 #3a2208;letter-spacing:6px">KEYHOLE</div>');
  // (a few frames after the round starts: no Tinker brain, the Tinker under the lamp in front of you)
  const pose = () => {
    S.ph = "end"; S.ended = { at: 0 }; S.brain = null;
    S.me.x = 41; S.me.z = 31.5; S.me.yaw = 0; S.me.pitch = 0.12; S.me.alive = true; S.me.inRound = true;
    S.tk.x = S.tk.tx = 41.6; S.tk.z = S.tk.tz = 27.3; S.tk.yaw = 0; S.tk.m = "chase";
    window.KH.tick(20);
  };
  pose(); setTimeout(pose, 300); setTimeout(pose, 1200);
}
