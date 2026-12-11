// MUD VALLEY RP: the shop screens and menus. Dealership, customize shop, houses + garage, job board, races, phone, map.
import { VEHICLES, vehicleById, statBars, tune, PAINTS, RIMS, TIRES, ENGINE_COST, LIFT_COST, NEONS, PRICES, rustOf, BEDS, FLATBED_PRICE, SUSP, BED_LENS, OFFSETS, CAMBERS, LOWER_COST, LOWER_NAMES, canLower, TIRE_DIA, TIRE_WID, canTireSize, SNORKEL_PRICE, canSnorkel, BATTS, BRAKES, RAD_PRICE, canRadiator, COAL, canCoal, RIM_STYLES } from "./vehicles.js";
import { TRAILERS, trailerById, ENCLOSED_COLORS } from "./trailer.js";
import { HOUSES, PLACES } from "./layout.js";
import { JOB_TYPES } from "./jobs.js";
import { RACES } from "./races.js";
import { S, money, slots, save } from "./save.js";
import { SFX } from "./sfx.js";
import * as H from "./hud.js";
import { RELAY, account } from "/create/js/net.js";
import { meCard } from "./rumble.js";
import { lbFetch, lbMe } from "./lb.js";
import { GEAR, BLASTERS, RANKS, rankOf, nextRank, lootCap, BOOK_PAY } from "./crime.js";
import { RODS, FISH, fishById, fishValue, coolerValue, COOLER, RARITY_COLOR } from "./fishing.js";
import { QUICK } from "./mp.js";
import { CAMP_ITEMS, campItem, CAMP_MAX, TENT_COLORS } from "./camp.js";
import { CLOTH_COLORS, LOOKS, BODY_W, BODY_R } from "./character.js";
import { itemById, packCap } from "./npcs.js";
import { PARTS, partById, KINDS, SHIP_FEE, have } from "./parts.js";
import * as IN from "./input.js";
import { LIGHTBARS, BOARDS, ANTENNAS, WINCH_PRICE, BAR_COLORS, PAD_COLORS, GRIP_COLORS, BAR_PRICE, PAD_PRICE, GRIP_PRICE, MOTO_PRICE, KIT_PRICE, KITS, KIT_COLORS, HELMETS, HELMET_PRICE, isTruckish, canWinch, hasHelmet, helmetOf } from "./mods.js";
export const CUTS = [{ name: "High (4 in)", desc: "Just a trim. Tall and fluffy." }, { name: "Normal (3 in)", desc: "A nice clean lawn." }, { name: "Low (1.5 in)", desc: "Short like a golf course." }, { name: "Scalped (DEEP!)", desc: "Cuts right down to the dirt. Ouch!" }];

const $ = (id) => document.getElementById(id);
let GM = null;
const ICON = { hellcat: "🏎️", ram1500: "🛻", vargmx: "🏍️", ptcruise: "🚙", hatch89: "🚗", blackout: "🏍️", ultrab: "🏍️", move10: "🏍️", dirtkart: "🏎️", bassboat: "🚤", gooseneck: "🚛", drift: "🏎️", sxs: "🏎️", sxs4: "🏎️", crew: "🛻", foxhatch: "🏎️", bike125: "🏍️", pitbike: "🏍️", sport300: "🏍️", super1000: "🏍️", pickup: "🛻", atv: "🏍️", bike: "🏍️", jeep: "🚙", buggy: "🏎️", sports: "🏎️", hauler: "🚚", monster: "🚜", hyper: "🏎️", utility: "🛒", flatbed: "🚛", enclosed: "📦" };
ICON.atv = "🛵"; Object.assign(ICON, { squarebody: "🛻", muscle: "🏎️", suv: "🚙", rally: "🏎️", skidsteer: "🚜", excavator: "🏗️", ztmower: "🚜", lawntractor: "🚜" }); Object.assign(ICON, { midrunner: "🛻", trail4: "🚙", fullsize: "🛻", hd2500: "🛻", jumbo: "✈️", bushplane: "🛩️", fighter: "🛩️" }); Object.assign(ICON, { bike125f: "🏍️", dual250: "🏍️", ebike: "🚲", efat: "🚲", mudmower: "🚜", racemower: "🚜", camper: "🚐" });
const hex = (c) => "#" + c.toString(16).padStart(6, "0");
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const bars = (st) => `<div class="stats"><span>Speed</span><div class="bar"><i style="width:${st.speed * 100}%"></i></div><span>Acceleration</span><div class="bar"><i style="width:${st.accel * 100}%"></i></div><span>Off-road</span><div class="bar g"><i style="width:${st.offroad * 100}%"></i></div><span>Handling</span><div class="bar b"><i style="width:${st.handling * 100}%"></i></div></div>`;
const mph = (ms) => Math.round(ms * 2.237);
const rideName = (s) => s.name || vehicleById(s.id).name;

function side(html, panel) {
  GM.G.mode = "side"; GM.G.panel = panel;
  $("sideBox").innerHTML = `<button type="button" class="closeX" data-a="close">✕</button>` + html;
  $("side").classList.remove("hidden"); $("side").scrollTop = 0;
}
function modal(html, cls = "") {
  GM.G.mode = "modal"; GM.G.panel = null;
  $("modalBox").className = "box " + cls;
  $("modalBox").innerHTML = (cls.includes("noX") ? "" : `<button type="button" class="closeX" data-a="close">✕</button>`) + html;
  $("modal").classList.remove("hidden"); $("modal").scrollTop = 0;
}
function close() {
  $("side").classList.add("hidden"); $("modal").classList.add("hidden");
  const G = GM.G; G.mode = G.race ? "race" : "play"; G.panel = null; G.houseView = null;
  GM.showroom(null);
  $("canvas").focus();
}
// clicks on any [data-a] button go to the current screen's handler
let onAct = () => {};
function wire() {
  for (const box of ["sideBox", "modalBox"]) $(box).addEventListener("click", (e) => {
    const b = e.target.closest("[data-a]"); if (!b || b.disabled || b.type === "range") return;
    if (b.dataset.a === "close") { SFX.click(); close(); return; }
    onAct(b.dataset.a, b.dataset.v, b);
  });
  for (const box of ["sideBox", "modalBox"]) $(box).addEventListener("input", (e) => { if (e.target.dataset.a) onAct(e.target.dataset.a, e.target.value, e.target, true); });
}

// ---------------------------------------------------------------- dealership
let dSel = "atv", dTab = "rides", tColor = 0x1a1a1e, rColor = null;
const swatches = (cur, act) => `<div class="swatches" style="display:flex;flex-wrap:wrap;gap:6px;margin:6px 0">${ENCLOSED_COLORS.map((c) => `<button type="button" data-a="${act}" data-v="${c}" title="color" style="width:30px;height:30px;border-radius:50%;background:${hex(c)};border:3px solid ${c === cur ? "#ffd23a" : "rgba(255,255,255,0.5)"};cursor:pointer"></button>`).join("")}</div>`;
// the build contest winners (rides players built, picked by the GunnerVerse team)
let wSel = 0;
function winnersTab() {
  const W = GM.winners, w = W[wSel] || W[0];
  if (w) wSel = W.indexOf(w);
  const price = (x) => Math.round(vehicleById(x.base).price * 1.25 / 100) * 100, full = S.cars.length >= slots();
  side(`<h2>VALLEY MOTORS</h2><div class="bank">${money(S.money)}</div> <span class="note">Garage: ${S.cars.length} / ${slots()} rides</span>
    <div class="tabs"><button type="button" data-a="tab" data-v="rides">🚗 Rides</button><button type="button" data-a="tab" data-v="trailers">🚛 Trailers</button><button type="button" data-a="tab" data-v="winners" class="on">🏆 Winners</button></div>
    <p class="sub">🏆 Build contest winners! Players built these from parts, and the GunnerVerse team picked the best ones.</p>
    ${w ? `<h3>${ICON[w.base] || "🚗"} ${esc(w.name)}</h3><p class="note">Built by <b>${esc(w.by)}</b> · a ${esc(vehicleById(w.base).name)} with engine level ${w.engine}, ${esc(w.tires)} tires${w.lift ? ", lift " + w.lift : ""}${w.neon ? ", neon underglow" : ""}.</p>${bars(statBars(w.base, { id: w.base, tires: w.tires, engine: w.engine, limit: 1, lift: w.lift }))}
      <div class="btns"><button type="button" class="big" data-a="buyW" ${S.money >= price(w) && !full ? "" : "disabled"}>BUY ${money(price(w))}</button>${full ? `<span class="note">Garage full!</span>` : ""}</div>
      <div class="list">${W.map((x, i) => `<button type="button" class="item ${i === wSel ? "sel" : ""}" data-a="wSel" data-v="${i}"><span class="ico">${ICON[x.base] || "🚗"}</span><span class="nm"><b>${esc(x.name)}</b><small>by ${esc(x.by)}</small></span><span class="pr">${money(price(x))}</span></button>`).join("")}</div>`
      : `<p class="note">No winners yet! Build a ride from parts in your garage and press 🏆 Enter contest. Yours could be here!</p>`}`, "dealer");
  if (w) GM.winnerPreview(wSel); else GM.showroom(null);
  onAct = (a, val) => {
    if (a === "tab") { dTab = val; dSel = val === "rides" ? "atv" : "utility"; SFX.click(); dealer(); }
    if (a === "wSel") { wSel = +val; SFX.click(); winnersTab(); }
    if (a === "buyW") { if (GM.buyWinner(wSel)) close(); }
  };
}
function dealer() {
  if (dTab === "winners") return winnersTab();
  if (!VEHICLES.some((v) => v.id === dSel) && !trailerById(dSel)) dSel = "atv";
  const own = (id) => S.cars.filter((c) => c.id === id).length;
  const list = dTab === "rides" ? VEHICLES.filter((v) => !v.police && (v.price > 0 || own(v.id))) : TRAILERS;
  if (!list.some((v) => v.id === dSel)) dSel = list[0].id;
  const v = vehicleById(dSel), T = trailerById(dSel), it = T || v;
  const st = T ? null : statBars(v.id);
  const full = !T && S.cars.length >= slots();
  const canBuy = S.money >= it.price && !full;
  side(`<h2>VALLEY MOTORS</h2><div class="bank">${money(S.money)}</div> <span class="note">Garage: ${S.cars.length} / ${slots()} rides</span>
    <div class="tabs"><button type="button" data-a="tab" data-v="rides" class="${dTab === "rides" ? "on" : ""}">🚗 Rides</button><button type="button" data-a="tab" data-v="trailers" class="${dTab === "trailers" ? "on" : ""}">🚛 Trailers</button><button type="button" data-a="tab" data-v="winners" class="${dTab === "winners" ? "on" : ""}">🏆 Winners</button></div>
    <h3>${ICON[it.id] || "🚗"} ${esc(it.name)}</h3><p class="sub">${esc(it.desc)}</p>
    ${st ? bars(st) + `<p class="note">Top speed: <b>${mph(tune({ id: v.id, tires: "street", engine: 0, limit: 1, lift: 0 }).top)} mph</b> on the road. ${v.tow >= 2 ? "Can pull any trailer." : v.tow === 1 ? "Can pull the small trailer." : "Can't pull trailers."} ${v.size <= 2 ? "Fits on a trailer." : ""}</p><p class="note"><b>Pick your color:</b></p><div class="swatches">${PAINTS.map((p) => `<button type="button" class="sw ${p === (rColor ?? v.color) ? "on" : ""}" style="background:${hex(p)}" data-a="rcol" data-v="${p}"></button>`).join("")}</div>` : (T.rv ? `<p class="note">You can live in it! Tow it anywhere (any truck that can pull the big trailers), unhitch it and walk in the side door.</p>` : `<p class="note">Room for <b>${T.cap}</b> small rides${T.maxSize > 1 ? " (a car takes 2)" : ""}.</p>`) + (T.paintable ? `<p class="note"><b>Pick your color${T.rv ? " (the stripes + awning)" : ""}:</b></p>${swatches(tColor, "tcol")}${T.enclosed ? `<p class="note">Walk or drive up to the back and press E to open the door. T closes it.</p>` : ""}` : "")}
    <div class="btns"><button type="button" class="big" data-a="buy" ${canBuy ? "" : "disabled"}>${it.price ? "BUY " + money(it.price) : "FREE"}</button>
    ${full ? `<span class="note">Garage full! Buy a bigger house.</span>` : S.money < it.price ? `<span class="note">You need ${money(it.price - S.money)} more. Do jobs!</span>` : ""}</div>
    <div class="list">${list.map((x) => `<button type="button" class="item ${x.id === dSel ? "sel" : ""}" data-a="sel" data-v="${x.id}"><span class="ico">${ICON[x.id] || "🚗"}</span><span class="nm"><b>${esc(x.name)}${!T && own(x.id) ? `<span class="tag">OWNED${own(x.id) > 1 ? " x" + own(x.id) : ""}</span>` : ""}</b><small>${esc(x.desc).slice(0, 70)}...</small></span><span class="pr">${x.price ? money(x.price) : "FREE"}</span></button>`).join("")}</div>`, "dealer");
  GM.showroom(it.id, T ? (T.paintable ? tColor : undefined) : rColor ?? undefined);
  onAct = (a, val) => {
    if (a === "tab") { dTab = val; dSel = val === "rides" ? "atv" : "utility"; SFX.click(); dealer(); }
    if (a === "sel") { dSel = val; rColor = null; SFX.click(); dealer(); }
    if (a === "rcol") { rColor = +val; SFX.click(); dealer(); }
    if (a === "tcol") { tColor = +val; SFX.click(); dealer(); }
    if (a === "buy") { if (T ? GM.buyTrailer(T.id, tColor) : GM.buyCar(v.id, rColor ?? undefined)) { if (T) dealer(); else close(); } }
  };
}

// ---------------------------------------------------------------- customize shop
let cTab = "paint";
function customs() {
  const c = GM.mine(); if (!c) return;
  if (GM.G.panel !== "customs") { const b = c.b; b.x = 36; b.z = -40; b.yaw = 0; b.vx = b.vz = 0; b.flipped = false; } // (onto the turntable in the bay)
  const s = c.s, v = vehicleById(s.id), t = tune(s);
  const tabs = [...((s.dmg || 0) >= 1 ? [["repair", "🔧 Repair"]] : []), ["paint", "🎨 Paint"], ...(v.boat ? [] : [["wheels", "🛞 Wheels"]]), ["engine", "⚙️ Engine"], ["speed", "🎚️ Speed"], ...(v.bike || v.boat ? [] : [["lift", canLower(v) ? "↕️ Lift / Lower" : "⬆️ Lift"]]), ...(BEDS[s.id] ? [["bed", "🛻 Bed"]] : []), ...(c.m.realBike ? [["susp", "🔧 Suspension"]] : []), ["neon", "💡 Neon"], ...(c.m.hasRust ? [["rust", "🧽 Rust"]] : []), ...(!v.bike && !v.boat ? [["truck", v.quad || v.heavy || v.mower || v.open ? "🔦 Lights + Winch" : "🔦 Truck Mods"]] : []), ...(v.bike ? [["bikemods", "🏍️ Bike Mods"]] : []), ...(v.emoto ? [["emoto", "⚡ E-Moto"]] : []), ...(v.bike || v.quad ? [["kit", "🎨 Graphics"]] : []), ...(hasHelmet(v) ? [["helmet", "⛑️ Helmet"]] : []), ...(v.mower ? [["deck", "🌱 Mower Deck"]] : [])];
  if ((v.bike || v.boat) && cTab === "lift") cTab = "paint";
  const maxLift = v.bike ? 0 : LIFT_COST.length - 1; // (dirt bikes don't get lift kits)
  if (s.lift > maxLift) s.lift = maxLift;
  let body = "";
  const ownOf = (k, d = 0) => s["own_" + k] || [d];
  const optList = (list, cur, k, act, priceOf, d = 0) => `<div class="opts">${list.map((q, i) => `<button type="button" class="opt ${cur === i ? "on" : ""}" data-a="${act}" data-v="${i}"><span>${q.name}${q.desc ? `<small>${q.desc}</small>` : ""}</span><em>${cur === i ? "✓" : ownOf(k, d).includes(i) || !priceOf(q, i) ? "FREE" : money(priceOf(q, i))}</em></button>`).join("")}</div>`;
  if (cTab === "paint") body = `<p class="note">Paint job: <b>${money(PRICES.paint)}</b> each</p><div class="swatches">${PAINTS.map((p) => `<button type="button" class="sw ${p === s.paint ? "on" : ""}" style="background:${hex(p)}" data-a="paint" data-v="${p}"></button>`).join("")}</div>`;
  if (cTab === "wheels") body = `<h3>Tires</h3><div class="opts">${TIRES.map((x) => `<button type="button" class="opt ${s.tires === x.id ? "on" : ""}" data-a="tires" data-v="${x.id}"><span>${x.name}<small>${x.desc}</small></span><em>${s.tires === x.id ? "✓" : x.price ? money(x.price) : "FREE"}</em></button>`).join("")}</div>
    ${canTireSize(v) ? `<h3>Tire size: how tall</h3><p class="note">Taller tires = more ground clearance, better in mud + climbing, a bit slower to get going.</p><div class="opts">${TIRE_DIA.map((q, i) => `<button type="button" class="opt ${(s.tdia ?? 1) === i ? "on" : ""}" data-a="mod:tdia" data-v="${i}"><span>${q.name}</span><em>${(s.tdia ?? 1) === i ? "✓" : (s.own_tdia || [1]).includes(i) || !q.price ? "FREE" : money(q.price)}</em></button>`).join("")}</div>
    <h3>Tire size: how wide</h3><p class="note">Wide tires grip more and float on top of the mud. Skinny ones cut down through it.</p><div class="opts">${TIRE_WID.map((q, i) => `<button type="button" class="opt ${(s.twid ?? 1) === i ? "on" : ""}" data-a="mod:twid" data-v="${i}"><span>${q.name}</span><em>${(s.twid ?? 1) === i ? "✓" : (s.own_twid || [1]).includes(i) || !q.price ? "FREE" : money(q.price)}</em></button>`).join("")}</div>` : ""}
    ${!v.bike && !v.boat && v.id !== "excavator" ? `<h3>Rim style</h3><p class="note">Pick a style, then pick its color below. You keep every style you buy.</p>${optList(RIM_STYLES, s.rimStyle || 0, "rimStyle", "mod:rimStyle", (q) => q.price)}` : ""}
    <h3>Rim color (${money(PRICES.rims)})</h3><div class="swatches">${RIMS.map((r) => `<button type="button" class="sw ${s.rims === r.id ? "on" : ""}" style="background:${hex(r.c)}" title="${r.name}" data-a="rims" data-v="${r.id}"></button>`).join("")}</div>
    ${v.bike ? "" : `<h3>Wheel offset</h3><p class="note">How far the wheels stick out. Poke = wide and mean, tucked = tight under the fenders.</p><div class="opts">${OFFSETS.map((q, i) => `<button type="button" class="opt ${(s.offset ?? 1) === i ? "on" : ""}" data-a="offset" data-v="${i}"><span>${q.name}</span><em>${(s.offset ?? 1) === i ? "✓" : (s.ownOffset || [1]).includes(i) || !q.price ? "FREE" : money(q.price)}</em></button>`).join("")}</div>
    <h3>Camber</h3><p class="note">Tilts the tops of the wheels in. The stanced drift look!</p><div class="opts">${CAMBERS.map((q, i) => `<button type="button" class="opt ${(s.camber ?? 0) === i ? "on" : ""}" data-a="camber" data-v="${i}"><span>${q.name}</span><em>${(s.camber ?? 0) === i ? "✓" : (s.ownCamber || [0]).includes(i) || !q.price ? "FREE" : money(q.price)}</em></button>`).join("")}</div>`}`;
  if (cTab === "engine") body = `<p class="note">Faster engines = more top speed and quicker starts. Want it slower? Pick a lower level any time for free!</p><div class="opts">${ENGINE_COST.map((cost, i) => `<button type="button" class="opt ${s.engine === i ? "on" : ""}" data-a="engine" data-v="${i}"><span>${(v.bike ? ["Stock motor", "Stage 1", "Stage 2", "Stage 3", "Stage 4 RACE"] : ["Stock engine", "Stage 1 Turbo", "Stage 2 Turbo", "Stage 3 Super", "Stage 4 MONSTER (flames!)"])[i]}<small>${i ? "+" + i * 6 + "% top speed, +" + i * 10 + "% acceleration" : "The engine it came with"}${!v.bike && i >= 2 ? " · hood scoop" : ""}${!v.bike && i >= 3 ? " · big exhausts" : ""}</small></span><em>${s.engine === i ? "✓" : i <= (s.maxEngine || s.engine) ? "FREE" : money(cost)}</em></button>`).join("")}</div>`;
  if (cTab === "speed") body = `<p class="note">The speed limiter makes your ride slower. Great for tricky trails, towing, or learning to drive. Free!</p>
    <h3>Top speed: <span id="limLbl">${mph(t.top)} mph</span> (${Math.round(s.limit * 100)}%)</h3><input type="range" min="30" max="100" step="5" value="${Math.round(s.limit * 100)}" data-a="limit">`;
  if (cTab === "lift") body = `<p class="note">A lift kit raises your ride: better off-road, a bit wobblier on the road.</p><div class="opts">${LIFT_COST.slice(0, maxLift + 1).map((cost, i) => `<button type="button" class="opt ${s.lift === i ? "on" : ""}" data-a="lift" data-v="${i}"><span>${["Stock height", "Lift 1 (+15 cm)", "Lift 2 (+30 cm)", "Lift 3 (+45 cm)"][i]}</span><em>${s.lift === i && (i || !s.lower) ? "✓" : i <= (s.maxLift || s.lift) ? "FREE" : money(cost)}</em></button>`).join("")}</div>${canLower(v) ? `<h3>Lowering kit</h3><p class="note">Drops your ride closer to the road: grips better on pavement, worse in mud.</p><div class="opts">${LOWER_COST.map((cost, i) => i ? `<button type="button" class="opt ${(s.lower || 0) === i ? "on" : ""}" data-a="lower" data-v="${i}"><span>${LOWER_NAMES[i]}</span><em>${(s.lower || 0) === i ? "✓" : i <= (s.maxLower || 0) ? "FREE" : money(cost)}</em></button>` : "").join("")}</div>` : ""}`;
  if (cTab === "susp") body = `<p class="note">Longer suspension makes your dirt bike taller. The wheels grow with it, so it always looks right!</p><div class="opts">${SUSP.map((q, i) => `<button type="button" class="opt ${(s.susp ?? 1) === i ? "on" : ""}" data-a="susp" data-v="${i}"><span>${q.name}<small>${i === 0 ? "Lower + smaller wheels: easier to stand over" : i === 1 ? "How it came from the shop" : i === 2 ? "Long-travel suspension + bigger wheels" : "Huge suspension + big wheels: sits up high"}</small></span><em>${(s.susp ?? 1) === i ? "✓" : (s.ownSusp || [1]).includes(i) || !q.price ? "FREE" : money(q.price)}</em></button>`).join("")}</div>`;
  if (cTab === "bed") body = `<p class="note">Swap the truck bed for a <b>flatbed</b>: a flat steel deck with a headache rack and toolboxes. Bikes and quads still ride on the back!</p><div class="opts">
    <button type="button" class="opt ${!s.flatbed ? "on" : ""}" data-a="flat" data-v="0"><span>Stock bed<small>The normal truck bed with sides</small></span><em>${!s.flatbed ? "✓" : "FREE"}</em></button>
    <button type="button" class="opt ${s.flatbed ? "on" : ""}" data-a="flat" data-v="1"><span>Flatbed<small>Flat steel deck, headache rack, toolboxes</small></span><em>${s.flatbed ? "✓" : s.ownFlat ? "FREE" : money(FLATBED_PRICE)}</em></button></div>
    <h3>Bed length</h3><p class="note">A longer bed makes the whole truck longer (the back wheels move back). A short bed is quick and nimble.</p><div class="opts">${BED_LENS.map((q, i) => `<button type="button" class="opt ${(s.bedLen ?? 1) === i ? "on" : ""}" data-a="bedLen" data-v="${i}"><span>${q.name}</span><em>${(s.bedLen ?? 1) === i ? "✓" : (s.ownBed || [1]).includes(i) || !q.price ? "FREE" : money(q.price)}</em></button>`).join("")}</div>`;
  if (cTab === "rust") { const r = rustOf(s), pct = Math.round((1 - r) * 100), bar = "█".repeat(Math.round(pct / 10)) + "░".repeat(10 - Math.round(pct / 10));
    body = r <= 0.02 ? `<p class="note">✨ No rust! Your ${esc(v.name)} is shiny clean.</p>` : !S.scrubber ? `<p class="note">Rust spots! Grab a scrubber and scrub them off yourself.</p><div class="btns"><button type="button" class="mid" data-a="buyScrub">🧽 Buy a scrubber ${money(25)}</button></div>`
      : `<p class="note">Keep scrubbing! Watch the rust fade away.</p><p style="font:700 18px monospace;letter-spacing:1px">[${bar}] ${pct}%</p><div class="btns"><button type="button" class="big" data-a="scrub">🧽 SCRUB!</button></div>`; }
  const swList = (list, cur, act, none) => `<div class="swatches">${none ? `<button type="button" class="sw ${cur === -1 ? "on" : ""}" style="background:repeating-linear-gradient(45deg,#333 0 6px,#555 6px 12px)" title="None" data-a="${act}" data-v="-1"></button>` : ""}${list.map((q, i) => `<button type="button" class="sw ${cur === i ? "on" : ""}" style="background:${hex(q.c ?? q)}" title="${q.name || ""}" data-a="${act}" data-v="${i}"></button>`).join("")}</div>`;
  if (cTab === "truck") body = `<p class="note">Bolt-on mods! Light bars light up at night (press <kbd>L</kbd> for your lights).${canWinch(v) ? " The winch pulls you out when you're stuck: press <kbd>J</kbd> near a tree, rock or pole." : ""}</p>
    <h3>💡 Light bar</h3>${optList(LIGHTBARS, s.lbar || 0, "lbar", "mod:lbar", (q) => q.price)}
    ${canWinch(v) ? `<h3>🪝 Front bumper winch</h3>${optList([{ name: "No winch" }, { name: "12,000 lb winch", desc: "Steel cable + a hook. J = winch yourself out of the mud!" }], s.winch || 0, "winch", "mod:winch", (q, i) => (i ? WINCH_PRICE : 0))}` : ""}
    ${canSnorkel(v) ? `<h3>🤿 Snorkel kit</h3>${optList([{ name: "No snorkel", desc: "The engine breathes from down low" }, { name: "Snorkel kit", desc: "A tall air intake: drive through DEEP water + mud (like The Abyss) without flooding the engine" }], s.snork ? 1 : 0, "snork", "mod:snork", (q, i) => (i ? SNORKEL_PRICE : 0))}` : ""}
    ${canRadiator(v) ? `<h3>🌡️ Radiator relocation kit</h3>${optList([{ name: "Stock radiator", desc: "Down low in front: it clogs with mud + the engine overheats" }, { name: "Radiator relocation kit", desc: "Moves the radiator up onto the front rack, out of the mud: no more overheating!" }], s.rad ? 1 : 0, "rad", "mod:rad", (q, i) => (i ? RAD_PRICE : 0))}` : ""}
    ${canCoal(v) ? `<h3>💨 Roll coal (diesel tune)</h3><p class="note">Stomp the gas and black smoke pours out!</p>${optList(COAL, s.coal || 0, "coal", "mod:coal", (q) => q.price)}` : ""}
    ${isTruckish(v) && !v.open ? `<h3>🪜 Running boards</h3>${optList(BOARDS, s.boards || 0, "boards", "mod:boards", (q) => q.price)}` : ""}
    <h3>📡 Antenna</h3>${optList(ANTENNAS, s.antenna || 0, "antenna", "mod:antenna", (q) => q.price)}`;
  if (cTab === "bikemods") body = `<p class="note">Make your dirt bike YOURS.${c.m.steerG ? "" : " (Bars, pads and grips only show on the full-size dirt bikes.)"}</p>
    <h3>Tapered handlebars (${money(BAR_PRICE)})</h3>${swList(BAR_COLORS, s.bars ?? 0, "mod:bars")}
    <h3>Bar pad (${money(PAD_PRICE)})</h3>${swList(PAD_COLORS, s.pad ?? 0, "mod:pad", true)}
    <h3>Grips (${money(GRIP_PRICE)})</h3>${swList(GRIP_COLORS, s.grips ?? 0, "mod:grips")}
    <h3>🛣️ Supermoto kit</h3>${optList([{ name: "Dirt wheels", desc: "Tall knobby wheels for the dirt" }, { name: "Supermoto wheels", desc: "Small, fat street tires: faster + grippier on roads, worse in dirt and mud" }], s.moto || 0, "moto", "mod:moto", (q, i) => (i ? MOTO_PRICE : 0))}`;
  if (cTab === "emoto") body = `<p class="note">Electric moto upgrades! Your bike gets rebuilt with the new parts.</p>
    <h3>🔋 Battery</h3>${optList(BATTS, s.batt || 0, "batt", "mod:batt", (q) => q.price)}
    <h3>🛑 Brakes</h3>${optList(BRAKES, s.brk || 0, "brk", "mod:brk", (q) => q.price)}`;
  if (cTab === "kit") body = `<p class="note">A graphic kit printed right onto your plastics. ${money(KIT_PRICE)} for a new design, colors are free!</p>
    ${optList(KITS, s.kit || 0, "kit", "kit", (q, i) => (i ? KIT_PRICE : 0))}<h3>Graphics color</h3>${swList(KIT_COLORS, s.kitCol ?? 0, "kitCol")}`;
  if (cTab === "helmet") { const hi = helmetOf(s, v); body = `<p class="note">Safety first (and style)! A full-face motocross helmet with a peak and goggles. ${money(HELMET_PRICE)} each, and you keep the ones you buy.</p>
    <div class="opts">${HELMETS.map((h, i) => `<button type="button" class="opt ${hi === i ? "on" : ""}" data-a="mod:helmet" data-v="${i}"><span>${h.c == null ? "🚫 " : `<i style="display:inline-block;width:14px;height:14px;border-radius:50%;background:${hex(h.c)};border:3px solid ${hex(h.c2)};vertical-align:middle;margin-right:6px"></i>`}${h.name}</span><em>${hi === i ? "✓" : ownOf("helmet", 1).includes(i) || !i ? "FREE" : money(HELMET_PRICE)}</em></button>`).join("")}</div>`; }
  if (cTab === "deck") body = `<p class="note">Your mower cuts REAL grass! Press <kbd>B</kbd> to turn the blades on, then drive over the grass. Lower = deeper cut. Mow lawns and fields to get paid!</p>
    <h3>Cutting height</h3>${optList(CUTS, s.cut ?? 1, "cut", "mod:cut", () => 0, 1)}`;
  if (cTab === "repair") { const d = Math.round(s.dmg || 0), n = Math.round(d / 10);
    body = d < 1 ? `<p class="note">✨ No damage! Your ${esc(v.name)} is in great shape.</p>` : `<p class="note">Crashes leave dents + scratches, and a badly banged-up ride starts to smoke... then catches fire and BLOWS UP. Fix it before that happens!</p><p style="font:700 18px monospace;letter-spacing:1px">💥 [${"█".repeat(n)}${"░".repeat(10 - n)}] ${d}%</p><div class="btns"><button type="button" class="big" data-a="repair">🔧 Fix it all: ${money(GM.repairCost())}</button></div>`; }
  if (cTab === "neon") body = `<p class="note">Underglow lights! ${money(PRICES.neon)} for a new color.</p><div class="swatches">${NEONS.map((n, i) => `<button type="button" class="sw ${s.neon === i ? "on" : ""}" style="background:${n === null ? "repeating-linear-gradient(45deg,#333 0 6px,#555 6px 12px)" : hex(n)}" data-a="neon" data-v="${i}" title="${n === null ? "No neon" : ""}"></button>`).join("")}</div>`;
  side(`<h2>MUD & CHROME</h2><div class="bank">${money(S.money)}</div><h3>${ICON[s.id] || "🚗"} ${esc(v.name)}</h3>${bars(statBars(s.id, s))}
    <div class="tabs">${tabs.map(([k, n]) => `<button type="button" data-a="tab" data-v="${k}" class="${cTab === k ? "on" : ""}">${n}</button>`).join("")}</div>${body}
    <div class="btns"><button type="button" class="mid" data-a="close">✓ Done</button></div>`, "customs");
  onAct = (a, val, el, live) => {
    if (a === "tab") { cTab = val; SFX.click(); customs(); return; }
    if (a.startsWith("mod:")) {
      const k = a.slice(4), i = +val, d = { pad: 0, bars: 0, grips: 0, helmet: 1, cut: 1, tdia: 1, twid: 1 }[k] ?? 0, cur = k === "helmet" ? helmetOf(s, v) : k === "snork" || k === "rad" ? (s[k] ? 1 : 0) : s[k] ?? d, own = s["own_" + k] || [d];
      const price = { lbar: () => LIGHTBARS[i].price, boards: () => BOARDS[i].price, antenna: () => ANTENNAS[i].price, winch: () => (i ? WINCH_PRICE : 0), bars: () => BAR_PRICE, pad: () => (i < 0 ? 0 : PAD_PRICE), grips: () => GRIP_PRICE, moto: () => (i ? MOTO_PRICE : 0), helmet: () => (i ? HELMET_PRICE : 0), cut: () => 0, rimStyle: () => RIM_STYLES[i].price, tdia: () => TIRE_DIA[i].price, twid: () => TIRE_WID[i].price, snork: () => (i ? SNORKEL_PRICE : 0), batt: () => BATTS[i].price, brk: () => BRAKES[i].price, rad: () => (i ? RAD_PRICE : 0), coal: () => COAL[i].price }[k];
      if (i !== cur && price) GM.setMod(k, i, own.includes(i) ? 0 : price());
      customs(); return;
    }
    if (a === "kit") { const i = +val, own = s.own_kit || [0]; if (i !== (s.kit || 0) && GM.custom("kit", i, own.includes(i) || !i ? 0 : KIT_PRICE)) s.own_kit = [...new Set([...own, i])]; }
    if (a === "kitCol") GM.custom("kitCol", +val, 0);
    if (a === "paint") { if (+val !== s.paint) GM.custom("paint", +val, PRICES.paint); }
    if (a === "rims") { if (val !== s.rims) GM.custom("rims", val, PRICES.rims); }
    if (a === "tires") { const x = TIRES.find((q) => q.id === val); if (val !== s.tires) GM.custom("tires", val, (s.ownTires || []).includes(val) ? 0 : x.price) && (s.ownTires = [...new Set([...(s.ownTires || ["street"]), val])]); }
    if (a === "engine") { const i = +val, free = i <= (s.maxEngine || s.engine); if (i !== s.engine && GM.custom("engine", i, free ? 0 : ENGINE_COST[i])) s.maxEngine = Math.max(s.maxEngine || 0, i); }
    if (a === "lift") { const i = +val, free = i <= (s.maxLift || s.lift); if (i !== s.lift && GM.custom("lift", i, free ? 0 : LIFT_COST[i])) s.maxLift = Math.max(s.maxLift || 0, i); if (s.lower) GM.custom("lower", 0, 0); } // (a lift and a lowering kit don't go together)
    if (a === "lower") { const i = +val, free = i <= (s.maxLower || 0); if (i !== (s.lower || 0) && GM.custom("lower", i, free ? 0 : LOWER_COST[i])) { s.maxLower = Math.max(s.maxLower || 0, i); if (s.lift) GM.custom("lift", 0, 0); } }
    if (a === "buyScrub") GM.buyScrubber();
    if (a === "repair") { if (GM.repair()) cTab = "paint"; }
    if (a === "flat") GM.setFlatbed(val === "1");
    if (a === "bedLen") GM.setBedLen(+val);
    if (a === "camber") { const i = +val, own = s.ownCamber || [0]; if (i !== (s.camber ?? 0) && GM.custom("camber", i, own.includes(i) ? 0 : CAMBERS[i].price)) s.ownCamber = [...new Set([...own, i])]; }
    if (a === "offset") { const i = +val, own = s.ownOffset || [1]; if (i !== (s.offset ?? 1) && GM.custom("offset", i, own.includes(i) ? 0 : OFFSETS[i].price)) s.ownOffset = [...new Set([...own, i])]; }
    if (a === "susp") GM.setSuspension(+val);
    if (a === "scrub") { const r = Math.max(0, rustOf(s) - 0.1); GM.custom("rust", r < 0.02 ? 0 : r, 0); GM.scrubFx(r < 0.02); }
    if (a === "neon") { const i = +val, owned = (s.ownNeon || [0]).includes(i); if (i !== s.neon && GM.custom("neon", i, owned ? 0 : PRICES.neon)) s.ownNeon = [...new Set([...(s.ownNeon || [0]), i])]; }
    if (a === "limit") { GM.custom("limit", +val / 100, 0); const l = $("limLbl"); if (l) l.textContent = mph(tune(s).top) + " mph"; if (live) return; }
    save(); customs();
  };
}

// ---------------------------------------------------------------- Valley Parts + building your own ride
function parts() {
  side(`<h2>🔩 VALLEY PARTS</h2><div class="bank">${money(S.money)}</div><p class="sub">Buy parts here, then build a ride in your garage (🏠 Open garage → 🔧 Build a ride). No delivery fee in the store!</p>
    <div class="tabs">${KINDS.map(([k, n]) => `<button type="button" data-a="tab" data-v="${k}" class="${vpTab === k ? "on" : ""}">${n}</button>`).join("")}</div>
    <div class="list">${PARTS.filter((p) => p.kind === vpTab).map((p) => `<div class="item"><span class="ico">${p.icon}</span><span class="nm"><b>${esc(p.name)}${have(p.id) ? `<span class="tag">HAVE ${have(p.id)}</span>` : ""}</b><small>${esc(p.desc)}</small></span><span class="pr">${money(p.price)}</span><button type="button" class="small" data-a="buy" data-v="${p.id}" ${S.money >= p.price ? "" : "disabled"}>Buy</button></div>`).join("")}</div>`, "parts");
  onAct = (a, val) => {
    if (a === "tab") { vpTab = val; SFX.click(); parts(); }
    if (a === "buy") { GM.buyPart(val); parts(); }
  };
}
let bSel = { frame: null, motor: null, tires: null, color: null, lift: false, rims: "chrome", neon: 0, name: "", flat: false };
function builder(h) {
  const own = (kind) => PARTS.filter((p) => p.kind === kind && have(p.id));
  for (const k of ["frame", "motor", "tires"]) if (!bSel[k] || !have(bSel[k])) bSel[k] = own(k)[0] ? own(k)[0].id : null;
  if (bSel.lift && !have("p_lift")) bSel.lift = false;
  const fr = bSel.frame && partById(bSel.frame), needBody = !!(fr && fr.body);
  const checks = [["🔩 Frame", !!bSel.frame], ["⚙️ Motor", !!bSel.motor], ["⚫ Tires", !!bSel.tires], ["💺 Seat", have("p_seat") > 0], ...(needBody ? [["🧱 Body panels", have("p_body") > 0]] : [])];
  const done = checks.filter((c) => c[1]).length, bar = "█".repeat(Math.round((done / checks.length) * 10)).padEnd(10, "░"), ready = done === checks.length;
  const pick = (kind, title) => `<h3>${title}</h3>${own(kind).length ? `<div class="opts">${own(kind).map((p) => `<button type="button" class="opt ${bSel[kind] === p.id ? "on" : ""}" data-a="bPick" data-v="${kind}:${p.id}"><span>${p.icon} ${esc(p.name)}<small>you have ${have(p.id)}</small></span><em>${bSel[kind] === p.id ? "✓" : ""}</em></button>`).join("")}</div>` : `<p class="note">You don't have any. Buy some at Valley Parts or on 📦 SkyDrop.</p>`}`;
  const v = fr ? vehicleById(fr.model) : null;
  side(`<h2>🔧 BUILD A RIDE</h2><div class="bank">${money(S.money)}</div><p class="sub">At ${esc(h.name)}. Pick your parts and put them together!</p>
    ${pick("frame", "1. Frame")}${pick("motor", "2. Motor")}${pick("tires", "3. Tires")}
    <h3>4. Color</h3><div class="swatches">${PAINTS.map((p) => `<button type="button" class="sw ${p === (bSel.color ?? (v ? v.color : -1)) ? "on" : ""}" style="background:${hex(p)}" data-a="bColor" data-v="${p}"></button>`).join("")}</div>
    <h3>5. Rims</h3><div class="swatches">${RIMS.map((r) => `<button type="button" class="sw ${bSel.rims === r.id ? "on" : ""}" style="background:${hex(r.c)}" title="${r.name}" data-a="bRims" data-v="${r.id}"></button>`).join("")}</div>
    <h3>6. Underglow</h3><div class="swatches">${NEONS.map((n, i) => `<button type="button" class="sw ${bSel.neon === i ? "on" : ""}" style="background:${n === null ? "repeating-linear-gradient(45deg,#333 0 6px,#555 6px 12px)" : hex(n)}" data-a="bNeon" data-v="${i}" title="${n === null ? "No neon" : ""}"></button>`).join("")}</div>
    ${v && BEDS[v.id] ? `<div class="btns"><button type="button" class="small" data-a="bFlat">${bSel.flat ? "✓ Flatbed (free when you build it)" : "🛻 Make it a flatbed"}</button></div>` : ""}
    <h3>7. Name it</h3><input id="bName" maxlength="24" placeholder="${esc(v ? "My " + v.name : "My Build")}" value="${esc(bSel.name)}" style="font:inherit;font-size:16px;width:100%;max-width:18em;padding:6px;border-radius:8px">
    ${have("p_lift") && !(v && v.bike) ? `<div class="btns"><button type="button" class="small" data-a="bLift">${bSel.lift ? "✓ Use a lift kit" : "Add a lift kit"}</button></div>` : ""}
    <h3>Checklist</h3><p style="font:700 16px monospace">[${bar}] ${done}/${checks.length}</p><p class="note">${checks.map(([n, ok]) => (ok ? "✅ " : "❌ ") + n).join("<br>")}</p>
    <div class="btns"><button type="button" class="big" data-a="build" ${ready ? "" : "disabled"}>🔧 BUILD IT!</button><span class="note">${S.cars.length}/${slots()} rides in your garage</span></div>
    <div class="btns"><button type="button" class="small" data-a="back">← Back to the garage</button></div>`, "house");
  onAct = (a, val) => {
    if (a === "bPick") { const [k, id] = String(val).split(":"); bSel[k] = id; if (k === "frame") bSel.color = null; SFX.click(); builder(h); }
    if (a === "bColor") { bSel.color = +val; SFX.click(); builder(h); }
    if (a === "bLift") { bSel.lift = !bSel.lift; SFX.click(); builder(h); }
    if (a === "bRims") { bSel.rims = val; SFX.click(); builder(h); }
    if (a === "bFlat") { bSel.flat = !bSel.flat; SFX.click(); builder(h); }
    if (a === "bNeon") { bSel.neon = +val; SFX.click(); builder(h); }
    if (a === "back") house(h);
    if (a === "build") {
      const ni = $("bName"); bSel.name = ni ? ni.value.replace(/[<>]/g, "").trim().slice(0, 24) : "";
      // a little "putting it together" moment, then it rolls out of the garage
      const box = $("sideBox"); let k = 0; SFX.click();
      const tickB = () => { k++; box.innerHTML = `<h2>🔧 BUILDING...</h2><p style="font:700 20px monospace;margin-top:30px">[${"█".repeat(k).padEnd(10, "░")}]</p><p class="sub">${["Bolting on the motor...", "Mounting the tires...", "Putting in the seat...", "Painting it...", "Tightening every bolt..."][Math.min(4, Math.floor(k / 2))]}</p>`; SFX.click();
        if (k < 10) setTimeout(tickB, 140); else { const c = GM.buildRide(h, bSel); if (c) { bSel = { frame: null, motor: null, tires: null, color: null, lift: false, rims: "chrome", neon: 0, name: "", flat: false }; close(); } else builder(h); } };
      tickB();
    }
  };
}

// ---------------------------------------------------------------- houses + garage
function house(h) {
  const own = S.houses.includes(h.id);
  GM.G.houseView = h;
  let html = `<h2>${esc(h.name)}</h2><div class="bank">${money(S.money)}</div><p class="sub">${esc(h.desc)}</p>`;
  if (!own) {
    html += `<p class="note">🚗 Garage room: <b>${h.slots} rides</b> (you have room for ${slots()} now, and this adds ${h.slots} more)</p><div class="btns"><button type="button" class="big" data-a="buyHouse" ${S.money >= h.price ? "" : "disabled"}>BUY ${money(h.price)}</button>${S.money < h.price ? `<span class="note">You need ${money(h.price - S.money)} more.</span>` : ""}</div>
      <h3>All houses</h3><div class="list">${HOUSES.filter((x) => x.price).map((x) => `<div class="item ${x.id === h.id ? "sel" : ""}"><span class="ico">🏠</span><span class="nm"><b>${esc(x.name)}${S.houses.includes(x.id) ? '<span class="tag">YOURS</span>' : ""}</b><small>${x.slots} rides</small></span><span class="pr">${money(x.price)}</span></div>`).join("")}</div>`;
  } else {
    html += `<p class="note">${S.home === h.id ? "⭐ This is your home." : ""} Garage room (all your houses): <b>${S.cars.length} / ${slots()}</b></p>
      <div class="btns">${S.home !== h.id ? `<button type="button" class="small" data-a="home">⭐ Make this my home</button>` : ""}<button type="button" class="small" data-a="builder">🔧 Build a ride from parts</button>${h.price ? `<button type="button" class="small" data-a="sellHouse">💲 Sell this house for ${money(Math.round(h.price * 0.6))}</button>` : ""}</div>
      <h3>Your rides</h3><div class="list">${S.cars.map((c) => { const C = GM.G.CARS.get(c.uid), d = C ? Math.round(Math.hypot(C.b.x - h.garage.x, C.b.z - h.garage.z)) : 0, onTr = C && C.on; return `<div class="item"><span class="ico">${ICON[c.id]}</span><span class="nm"><b>${esc(rideName(c))}${c.built ? '<span class="tag">BUILT</span>' : ""}</b><small>${onTr ? "On a trailer" : d < 25 ? "Parked here" : d + " m away"}${C === GM.mine() ? " · you're driving it" : ""}</small></span>
        <span class="btns" style="margin:0"><button type="button" class="small" data-a="drive" data-v="${c.uid}">Drive</button>${c.built ? (c.entered ? `<span class="tag">🏆 ENTERED</span>` : `<button type="button" class="small" data-a="contest" data-v="${c.uid}">🏆 Enter contest</button>`) : ""}${d >= 25 || onTr ? `<button type="button" class="small" data-a="bring" data-v="${c.uid}">Bring here${d > 60 ? " $25" : ""}</button>` : ""}${S.cars.length > 1 && vehicleById(c.id).price ? `<button type="button" class="small" data-a="sell" data-v="${c.uid}">Sell ${money(vehicleById(c.id).price / 2)}</button>` : ""}</span></div>`; }).join("")}</div>
      ${S.trailers.length ? `<h3>Your trailers</h3><div class="list">${S.trailers.map((t) => { const T = GM.G.TRS.get(t.uid), d = Math.round(Math.hypot(T.x - h.garage.x, T.z - h.garage.z)); return `<div class="item"><span class="ico">${ICON[t.type]}</span><span class="nm"><b>${esc(trailerById(t.type).name)}</b><small>${T.hitched ? "Hitched to a truck" : d < 25 ? "Parked here" : d + " m away"} · ${T.loaded.length ? T.loaded.length + " ride(s) on it" : "empty"}</small></span>${d >= 25 ? `<button type="button" class="small" data-a="bringT" data-v="${t.uid}">Bring here</button>` : ""}</div>${trailerById(t.type).paintable ? `<p class="note">Repaint it ($150):</p>` + swatches(t.color, "tpaint").replace(/data-v="(\d+)"/g, 'data-v="${t.uid}:$1"') : ""}`; }).join("")}</div>` : ""}`;
  }
  side(html, "house");
  onAct = (a, val) => {
    if (a === "buyHouse") { GM.buyHouse(h); house(h); }
    if (a === "home") { GM.setHome(h.id); SFX.click(); house(h); }
    if (a === "builder") { SFX.click(); builder(h); }
    if (a === "contest") { const C = S.cars.find((c) => c.uid === +val); if (C && confirm("Enter your " + rideName(C) + " in the build contest? The GunnerVerse team picks 3 winners, and everyone gets to buy the winners!")) GM.enterContest(+val).then(() => house(h)); }
    if (a === "sellHouse") { if (confirm("Sell " + h.name + " for " + money(Math.round(h.price * 0.6)) + "?")) { GM.sellHouse(h); house(h); } }
    if (a === "drive") { GM.bringCar(+val, h, true); }
    if (a === "bring") { GM.bringCar(+val, h, false); house(h); }
    if (a === "bringT") { GM.bringTrailer(+val, h); house(h); }
    if (a === "tpaint") { const [u, c] = String(val).split(":").map(Number); GM.paintTrailer(u, c); house(h); }
    if (a === "sell") { const C = S.cars.find((c) => c.uid === +val); if (C && confirm("Sell your " + vehicleById(C.id).name + " for " + money(vehicleById(C.id).price / 2) + "?")) { GM.sellCar(+val); house(h); } }
  };
}

// ---------------------------------------------------------------- job board
function jobsPanel(fromPhone) {
  const J = GM.jobs;
  const act = J.active;
  const html = `<h2>💼 JOB BOARD</h2><p class="sub">Pick a job, drive to the <b style="color:#ffd23a">yellow arrow</b>, then drop it off. Be quick for a speed bonus. Don't crash for a no-crash bonus!</p>
    ${act ? `<div class="item sel"><span class="ico">${act.T.icon}</span><span class="nm"><b>Now: ${act.T.name}</b><small>${esc(act.goal || "")}</small></span><button type="button" class="small" data-a="quit">Quit job</button></div>` : ""}
    <div class="item"><span class="ico">👮</span><span class="nm"><b>Police Patrol ${S.role === "cop" ? '<span class="tag">ON DUTY</span>' : ""}</b><small>${S.cop.joined ? "Answer radio calls, chase getaway cars, cuff robbers. " + money(Math.round(BOOK_PAY * rankOf().mult)) + "+ per arrest (" + rankOf().name + ")." : "Sign up at the Police Station in Copper Creek. You get a uniform + a police car!"}</small></span>${S.cop.joined ? (S.role === "cop" ? `<button type="button" class="small" data-a="offduty">End shift</button>` : `<button type="button" class="mid" data-a="patrol">Start shift</button>`) : `<button type="button" class="small" data-a="gpsPolice">📍 GPS</button>`}</div>
    <div class="list jobs" style="margin-top:10px">${J.offers.map((o, i) => { const T = JOB_TYPES[o.type], why = J.blocked(o); return `<div class="item ${why ? "lock" : ""}"><span class="ico">${T.icon}</span><span class="nm"><b>${T.name}</b><small>${esc(o.from.name)} → ${esc(o.to.name)} · ${o.dist} m · ⏱ ${Math.round(o.time)} s${why ? "<br>🔒 " + esc(why) : ""}</small></span><span class="pr">${money(o.pay)}</span><button type="button" class="mid" data-a="take" data-v="${i}" ${act || why ? "disabled" : ""}>Take</button></div>`; }).join("")}</div>
    <div class="btns"><button type="button" class="small" data-a="new">🔄 New jobs</button><span class="note">Hauling (needs a trailer) and tow jobs (needs a truck) pay the most!</span></div>`;
  modal(html);
  onAct = (a, val) => {
    if (a === "take") { if (GM.takeJob(+val)) close(); }
    if (a === "quit") { GM.cancelJob(); jobsPanel(fromPhone); }
    if (a === "new") { J.offers = []; J.refill(); SFX.click(); jobsPanel(fromPhone); }
    if (a === "patrol") { if (GM.setRole("cop")) close(); }
    if (a === "offduty") { if (GM.setRole("civ")) jobsPanel(fromPhone); }
    if (a === "gpsPolice") { GM.setWaypoint({ x: PLACES.police.x, z: PLACES.police.z, name: "the Police Station" }); close(); }
  };
}

// ---------------------------------------------------------------- races
function raceInfo(def) {
  const c = GM.mine(), best = S.best[def.id];
  if (def.drift) {
    modal(`<h2>💨 ${esc(def.name)}</h2><p class="sub">${esc(def.desc)}</p><p class="note">${def.laps} laps · just you vs. the scoreboard</p>
      <div class="list">${["🥇", "🥈", "🥉"].map((m, i) => `<div class="item"><span class="ico">${m}</span><span class="nm"><b>${def.goal[i].toLocaleString()} points</b></span><span class="pr">${money(def.prize[i])}</span></div>`).join("")}</div>
      <p class="note">🏆 Best score: <b>${best ? best.toLocaleString() : "none yet"}</b> · Gold medals: <b>${S.wins[def.id] || 0}</b></p>
      <p class="note">Slide sideways to fill your drift. Keep it going for a bigger combo (up to x5). Stop or spin out and you lose it! Drive through the hoops.</p>
      <div class="btns">${c ? `<button type="button" class="big" data-a="go">START DRIFTING</button><span class="note">In your ${esc(vehicleById(c.s.id).name)}</span>` : `<span class="note">Get in a car to drift!</span>`}</div>`);
    onAct = (a) => { if (a === "go") GM.startRace(def.id); };
    return;
  }
  modal(`<h2>🏁 ${esc(def.name)}</h2><p class="sub">${esc(def.desc)}</p>
    <p class="note">${def.laps > 1 ? def.laps + " laps" : "Point to point"} · ${def.ai.length} other racers: ${def.ai.map((a) => ICON[a]).join(" ")}</p>
    <div class="list"><div class="item"><span class="ico">🥇</span><span class="nm"><b>1st place</b></span><span class="pr">${money(def.prize[0])}</span></div><div class="item"><span class="ico">🥈</span><span class="nm"><b>2nd place</b></span><span class="pr">${money(def.prize[1])}</span></div><div class="item"><span class="ico">🥉</span><span class="nm"><b>3rd place</b></span><span class="pr">${money(def.prize[2])}</span></div></div>
    <p class="note">🏆 Best time: <b>${best ? H.fmtTime(best) : "none yet"}</b> · Wins: <b>${S.wins[def.id] || 0}</b></p>
    <p class="note">Drive through the glowing hoops. Press <b>R</b> to get back on the track.</p>
    <div class="btns">${c ? `<button type="button" class="big" data-a="go">START RACE</button><span class="note">Racing in your ${esc(vehicleById(c.s.id).name)}</span>` : `<span class="note">Get in a vehicle to race!</span>`}</div>`);
  onAct = (a) => { if (a === "go") GM.startRace(def.id); };
}
function raceResults(r) {
  if (r.def.drift) {
    const p = r.finishPlace;
    modal(`<h2>${p === 1 ? "🥇 GOLD!" : p === 2 ? "🥈 SILVER!" : p === 3 ? "🥉 BRONZE!" : "💨 NICE TRY"}</h2><p class="sub">${esc(r.def.name)} · <b>${r.score.toLocaleString()} points</b>${r.newBest ? " · <b style='color:#7aff5a'>NEW BEST!</b>" : ""}</p>
      <div class="bank">+${money(r.prize || 0)}</div><p class="note">Gold ${r.def.goal[0].toLocaleString()} · Silver ${r.def.goal[1].toLocaleString()} · Bronze ${r.def.goal[2].toLocaleString()}</p>
      <div class="btns"><button type="button" class="big" data-a="again">↻ Drift again</button><button type="button" class="mid" data-a="done">Done</button></div>`, "noX");
    onAct = (a) => { const id = r.def.id; GM.quitRace(); close(); if (a === "again") GM.startRace(id); };
    return;
  }
  const st = r.standings(), me = st.findIndex((x) => !x.ai) + 1;
  modal(`<h2>${me === 1 ? "🏆 YOU WIN!" : "🏁 " + H.ordinal(me) + " PLACE"}</h2><p class="sub">${esc(r.def.name)} · Your time <b>${H.fmtTime(r.time)}</b>${r.newBest ? " · <b style='color:#7aff5a'>NEW BEST!</b>" : ""}</p>
    <div class="bank">+${money(r.prize || 0)}</div>
    <ol class="results">${st.map((x, i) => `<li class="${x.ai ? "" : "you"}"><span>${i + 1}. ${esc(x.name)}</span><span>${x.time ? H.fmtTime(x.time) : "still racing"}</span></li>`).join("")}</ol>
    <div class="btns"><button type="button" class="big" data-a="again">↻ Race again</button><button type="button" class="mid" data-a="done">Done</button></div>`, "noX");
  onAct = (a) => { const id = r.def.id; GM.quitRace(); close(); if (a === "again") GM.startRace(id); };
}

// ---------------------------------------------------------------- the phone
// the Dev app on the phone: ONLY for the @GamerGunner account (its sign-in name, not the name shown on the front).
// The relay checks the sign-in (POST /mv/dev), so nobody can turn it on just by typing something in their browser.
let devOk = false;
export function checkDev() {
  const a = account(); devOk = false;
  if (!a) return;
  fetch(RELAY + "/mv/dev", { method: "POST", body: JSON.stringify({ t: a.t }) }).then((r) => r.json()).then((r) => { devOk = !!(r && r.ok && r.dev); }).catch(() => {});
}
const devOpen = () => devOk;
let sdTab = "frame", vpTab = "frame";
let waitKey = null;
function phone(view = "home") {
  SFX.phone();
  const back = `<button type="button" class="small" data-a="view" data-v="home">← Back</button>`;
  let html = "";
  if (view === "home") html = `<h2>📱 PHONE</h2><div class="bank">${money(S.money)}</div>${meCard(GM.energy())}
    <div class="apps">${[["lb", "🏆", "Leaderboards"], ["news", "🆕", "What's New"], ["jobs", "💼", "Jobs"], ["career", S.role === "cop" ? "👮" : S.role === "robber" ? "🦹" : "🧑", "Career"], ["friends", "👥", "Lobby"], ["messages", "💬", "Messages" + (GM.mp.unread ? " (" + GM.mp.unread + ")" : "")], ["map", "🗺️", "Map"], ["rides", "🚗", "My Rides"], ["races", "🏁", "Races"], ["fishlog", "🐟", "Fish Log"], ["backpack", "🎒", "Backpack"], ["ideas", "💡", "Ideas"], ["houses", "🏠", "Houses"], ["gps", "📍", "Places"], ["home", "🏡", "Go Home"], ["stats", "📊", "Stats"], ["settings", "⚙️", "Settings"], ["help", "❓", "Help"], ["skydrop", "📦", "SkyDrop"], ["market", "🛒", "Marketplace" + (GM.market.list.reduce((a, l) => a + l.offers.length, 0) ? " (" + GM.market.list.reduce((a, l) => a + l.offers.length, 0) + ")" : "")], ["camp", "⛺", "Camp Bag"], ...(devOpen() ? [["dev", "🛠", "Dev"]] : [])].map(([v, i, n]) => `<button type="button" class="app" data-a="view" data-v="${v}"><i>${i}</i>${n}</button>`).join("")}</div>
    ${GM.G.race ? `<div class="btns"><button type="button" class="small" data-a="quitRace">🏳️ Quit the race</button></div>` : ""}`;
  if (view === "rides") html = `<h2>🚗 MY RIDES</h2>${back}<div class="list" style="margin-top:10px">${S.cars.map((c) => { const C = GM.G.CARS.get(c.uid); return `<div class="item"><span class="ico">${ICON[c.id]}</span><span class="nm"><b>${esc(vehicleById(c.id).name)}</b><small>${C.on ? "On a trailer" : C === GM.mine() ? "You're driving it" : "Parked"}</small></span>${C !== GM.mine() ? `<button type="button" class="small" data-a="gpsCar" data-v="${c.uid}">📍 GPS</button>` : ""}</div>`; }).join("")}</div><p class="note">To bring a ride to you, go to one of your houses (or Town Parking) and open the garage.</p>`;
  if (view === "races") html = `<h2>🏁 RACES</h2>${back}<div class="list" style="margin-top:10px">${RACES.map((r) => `<div class="item"><span class="ico">🏁</span><span class="nm"><b>${esc(r.name)}</b><small>1st: ${money(r.prize[0])} · Best: ${S.best[r.id] ? (r.drift ? S.best[r.id].toLocaleString() + " pts" : H.fmtTime(S.best[r.id])) : "—"} · Wins: ${S.wins[r.id] || 0}</small></span><button type="button" class="small" data-a="gpsPlace" data-v="${r.place}">📍 GPS</button></div>`).join("")}</div>`;
  if (view === "houses") html = `<h2>🏠 HOUSES</h2>${back}<div class="list" style="margin-top:10px">${HOUSES.filter((h) => h.price).map((h) => `<div class="item"><span class="ico">🏠</span><span class="nm"><b>${esc(h.name)}${S.houses.includes(h.id) ? '<span class="tag">YOURS</span>' : ""}</b><small>${h.slots} rides · ${esc(h.desc)}</small></span><span class="pr">${money(h.price)}</span><button type="button" class="small" data-a="gpsHouse" data-v="${h.id}">📍</button></div>`).join("")}</div>`;
  if (view === "gps") html = `<h2>📍 PLACES</h2>${back}<div class="list" style="margin-top:10px">${Object.entries(PLACES).map(([id, p]) => `<button type="button" class="item" data-a="gpsPlace" data-v="${id}"><span class="ico">${p.icon}</span><span class="nm"><b>${esc(p.name)}</b></span><span class="pr">📍</span></button>`).join("")}</div>`;
  if (view === "stats") html = `<h2>📊 STATS</h2>${back}<div class="list" style="margin-top:10px">${[["💵", "Money earned", money(S.stats.earned)], ["💼", "Jobs done", S.stats.jobs], ["🏁", "Races", S.stats.races], ["🏆", "Race wins", Object.values(S.wins).reduce((a, b) => a + b, 0)], ["🚀", "Big airs", S.stats.bigAir], ["🚗", "Rides owned", S.cars.length], ["🏠", "Houses", S.houses.length - 1], ["🐟", "Fish caught", S.stats.fish], ["🦹", "Robberies", S.stats.robberies], ["💰", "Loot stashed", money(S.stats.stolen)], ["🚔", "Times busted", S.stats.busted], ["👮", "Arrests", S.cop.arrests]].map(([i, n, v]) => `<div class="item"><span class="ico">${i}</span><span class="nm"><b>${n}</b></span><span class="pr">${v}</span></div>`).join("")}</div>`;
  if (view === "controls") {
    const C = IN.controls;
    html = `<h2>🎮 CONTROLS</h2><button type="button" class="small" data-a="view" data-v="settings">← Settings</button>
      <p class="sub">Tap <b>Change</b>, then press the key you want. If another action already uses that key, they swap.</p>
      ${waitKey ? `<p class="note" style="font-size:18px;color:#ffd23a"><b>Press a key for "${esc(IN.ACTIONS.find((a) => a[0] === waitKey)[1])}"...</b> (Esc to cancel)</p>` : ""}
      <div class="list">${IN.ACTIONS.map(([d, name]) => `<div class="item"><span class="nm"><b>${esc(name)}</b></span><kbd style="min-width:54px;text-align:center;font-size:15px">${esc(IN.keyName(IN.keyOf(d)))}</kbd><button type="button" class="small" data-a="rebind" data-v="${d}">${waitKey === d ? "..." : "Change"}</button></div>`).join("")}</div>
      <h3>Camera</h3><p class="note">Camera speed (mouse + arrow keys): <b id="sensLbl">${Math.round(C.sens * 100)}%</b></p><input type="range" min="30" max="250" step="10" value="${Math.round(C.sens * 100)}" data-a="sens">
      <div class="btns"><button type="button" class="small" data-a="invert">${C.invert ? "✓ Up/down is flipped" : "Flip camera up/down"}</button></div>
      <div class="btns"><button type="button" class="small" data-a="resetKeys">↺ Put all controls back to normal</button></div>`;
  }
  if (view === "settings") html = `<h2>⚙️ SETTINGS</h2>${back}<div class="btns"><button type="button" class="mid" data-a="view" data-v="controls">🎮 Controls</button></div>${gfxHtml()}<div class="btns"><button type="button" class="mid" data-a="mute">${S.muted ? "🔇 Sound is OFF" : "🔊 Sound is ON"}</button></div><div class="btns"><button type="button" class="mid" data-a="daymode">${["🌗 Day + night cycle", "☀️ Always day", "🌙 Always night"][S.dayMode || 0]}</button>${GM.timeInfo().lobby ? `<small style="display:block">In a lobby everyone shares the same time of day.</small>` : ""}</div><div class="btns"><button type="button" class="mid" data-a="radio">📻 Country radio (N)</button></div>
    <h3>Texting friends</h3><p class="note">Quick texts and “send my location” always work in a lobby. Typing your own texts is <b>${S.chatOn ? "ON" : "OFF"}</b> (it’s filtered: no links, no phone numbers, no bad words). A grown-up can turn it off here.</p><div class="btns"><button type="button" class="small" data-a="chatOn">${S.chatOn ? "Turn typing OFF" : "Turn typing ON"}</button></div><h3>Start over</h3><p class="note">This deletes your money, rides and houses in this browser.</p><div class="btns"><button type="button" class="small" data-a="wipe">🗑️ Reset my game</button></div><p class="note"><a class="back" href="../#/">← Back to GunnerVerse</a></p>`;
  if (view === "help") html = `<h2>❓ HELP</h2>${back}${helpHtml()}`;
  if (view === "career") html = careerHtml(back);
  if (view === "friends") html = lobbyHtml(back);
  if (view === "lb") html = lbHtml(back);
  if (view === "news") html = `<h2>🆕 WHAT'S NEW</h2>${back}${newsHtml()}`;
  if (view === "messages") { GM.mp.unread = 0; html = messagesHtml(back); }
  phoneView = view;
  if (view === "fishlog") html = fishLogHtml(back);
  if (view === "camp") html = campHtml(back);
  if (view === "backpack") html = `<h2>🎒 BACKPACK</h2>${back}<p class="sub">${S.backpack.length} / ${packCap()} things · worth about ${money(packValue())} at a Pawn Shop${S.gear.duffel ? "" : " (a Big Duffel Bag from the Tool Barn makes it bigger)"}</p>${packList(false)}<div class="btns"><button type="button" class="small" data-a="gpsPawn">📍 Nearest Pawn Shop</button></div>`;
  if (view === "market") html = marketHtml(back);
  if (view === "ideas") html = `<h2>💡 IDEAS</h2>${back}<p class="sub">What should we add to Mud Valley? New cars, places, jobs, anything! Your idea goes straight to the game maker.</p>
    <textarea id="ideaTxt" maxlength="480" rows="5" placeholder="I think you should add..." style="width:100%;box-sizing:border-box;font:inherit;padding:8px;border-radius:8px"></textarea>
    <div class="btns"><button type="button" class="big" data-a="sendIdea">SEND IDEA 💡</button></div><p class="note" id="ideaNote">Please don't put your real name, address or phone number in it.</p>`;
  if (view === "skydrop") {
    const sub = S.cart.reduce((a, id) => a + partById(id).price, 0), fee = sub ? SHIP_FEE(sub) : 0;
    html = `<h2>📦 SKYDROP</h2>${back}<div class="bank">${money(S.money)}</div><p class="sub">Car parts delivered by drone, right to where you're standing! Drone delivery: ${money(60)} + 10%.</p>
      <div class="tabs">${KINDS.map(([k, n]) => `<button type="button" data-a="sdTab" data-v="${k}" class="${sdTab === k ? "on" : ""}">${n}</button>`).join("")}</div>
      <div class="list">${PARTS.filter((p) => p.kind === sdTab).map((p) => `<div class="item"><span class="ico">${p.icon}</span><span class="nm"><b>${esc(p.name)}${have(p.id) ? `<span class="tag">HAVE ${have(p.id)}</span>` : ""}</b><small>${esc(p.desc)}</small></span><span class="pr">${money(p.price)}</span><button type="button" class="small" data-a="sdAdd" data-v="${p.id}">+ Cart</button></div>`).join("")}</div>
      <h3>🛒 Your cart (${S.cart.length})</h3>${S.cart.length ? `<div class="list">${S.cart.map((id, i) => `<div class="item"><span class="ico">${partById(id).icon}</span><span class="nm"><b>${esc(partById(id).name)}</b></span><span class="pr">${money(partById(id).price)}</span><button type="button" class="small" data-a="sdRm" data-v="${i}">✕</button></div>`).join("")}</div>
      <p class="note">Parts: ${money(sub)} · Drone delivery: ${money(fee)} · <b>Total: ${money(sub + fee)}</b></p><div class="btns"><button type="button" class="big" data-a="sdOrder" ${S.money >= sub + fee ? "" : "disabled"}>🚁 ORDER ${money(sub + fee)}</button></div>` : `<p class="note">Your cart is empty. Tap "+ Cart" on some parts!</p>`}
      <p class="note">Build your own ride from parts in any of your garages (🏠 Open garage → 🔧 Build a ride).</p>`;
  }
  if (view === "dev") {
    if (!devOpen()) html = `<h2>🛠 DEV</h2>${back}<p class="sub">The Dev menu is only for the @GamerGunner account.</p>`;
    else html = `<h2>🛠 DEV MENU</h2>${back}<div class="bank">${money(S.money)}</div>
      <h3>💵 Money</h3><p class="note">Type how much money you want:</p>
      <input id="devCash" type="number" min="0" max="999999999" step="1" value="${S.money}" style="font:inherit;font-size:18px;width:11em;padding:6px;border-radius:8px">
      <div class="btns"><button type="button" class="mid" data-a="devSet">SET MONEY</button></div>
      <div class="btns">${[1000, 10000, 100000, 1000000].map((n) => `<button type="button" class="small" data-a="devAdd" data-v="${n}">+${money(n)}</button>`).join("")}<button type="button" class="small" data-a="devSetN" data-v="0">Set to $0</button></div>
      <h3>🚗 Free ride</h3><select id="devRide" style="font:inherit;padding:6px;border-radius:8px">${VEHICLES.map((v) => `<option value="${v.id}">${esc(v.name)}</option>`).join("")}</select>
      <div class="btns"><button type="button" class="mid" data-a="devCar">GET IT FREE</button></div><p class="note">Free rides don't care if your garage is full.</p>
      <h3>🌗 Day + night ${(() => { const T = GM.timeInfo(); return `<small>(${T.lobby ? "for everyone in the lobby" : "just you, you're not in a lobby"} · now ${T.text}${T.m ? (T.m === 1 ? ", always day" : ", always night") : ""})</small>`; })()}</h3>
      <p class="note">Jump to a time (the day keeps going from there):</p>
      <div class="btns">${[["🌅 Sunrise", 0.26], ["☀️ Noon", 0.5], ["🌇 Sunset", 0.77], ["🌙 Midnight", 0.0]].map(([n, t]) => `<button type="button" class="small" data-a="devTime" data-v="0:${t}">${n}</button>`).join("")}</div>
      <p class="note">Or lock it:</p>
      <div class="btns"><button type="button" class="small" data-a="devTime" data-v="1:">☀️ Always day</button><button type="button" class="small" data-a="devTime" data-v="2:">🌙 Always night</button><button type="button" class="small" data-a="devTime" data-v="0:">🔁 Normal day + night</button></div>
      <h3>🏠 Houses</h3><div class="btns"><button type="button" class="small" data-a="devHouses">Own every house</button></div>
      <h3>🚨 Wanted stars</h3><div class="btns">${[0, 1, 2, 3, 4, 5].map((n) => `<button type="button" class="small" data-a="devWanted" data-v="${n}">${n ? "★".repeat(n) : "Clear"}</button>`).join("")}</div>
      <h3>🏆 Build contest</h3><p class="note">Players' builds go to the GunnerVerse 🛠 Dev menu (your profile on the GunnerVerse home page → 🛠 Dev menu → 🏆 Mud Valley build contest). Pick 3 winners there and they show up at Valley Motors for everyone.</p>
`;
  }
  modal(html, "phone");
  onAct = (a, val) => {
    if (a === "rebind") {
      waitKey = val; SFX.click(); phone("controls");
      IN.captureKey((code) => { const d = waitKey; waitKey = null; if (code !== "Escape" && d) { IN.bindKey(d, code); SFX.cash(); } phone("controls"); });
      return;
    }
    if (a === "sens") { if (!(+val > 0)) return; IN.controls.sens = +val / 100; IN.saveControls(); const l = $("sensLbl"); if (l) l.textContent = val + "%"; return; }
    if (a === "invert") { IN.controls.invert = !IN.controls.invert; IN.saveControls(); SFX.click(); phone("controls"); return; }
    if (a === "resetKeys") { if (confirm("Put all the controls back to normal?")) { IN.resetControls(); SFX.click(); } phone("controls"); return; }
    if (a === "sdTab") { sdTab = val; SFX.click(); phone("skydrop"); return; }
    if (a === "lbTab") { lbTab = val; SFX.click(); phone("lb"); return; }
    if (a === "sdAdd") { GM.cartAdd(val); phone("skydrop"); return; }
    if (a === "sdRm") { GM.cartRemove(+val); phone("skydrop"); return; }
    if (a === "sdOrder") { if (GM.orderCart()) close(); else phone("skydrop"); return; }
    if (a.startsWith("dev") && !devOpen()) return;
    if (a === "devSet") { const v = +document.getElementById("devCash").value; if (Number.isFinite(v)) { GM.devMoney(v); SFX.cash(); } phone("dev"); return; }
    if (a === "devSetN") { GM.devMoney(+val); phone("dev"); return; }
    if (a === "devAdd") { GM.devMoney(S.money + +val); SFX.cash(); phone("dev"); return; }
    if (a === "devCar") { GM.devCar(document.getElementById("devRide").value); return; }
    if (a === "devTime") { const [m, t] = String(val).split(":"); const r = GM.devTime(+m, t === "" ? null : +t); SFX.click(); if (r === "solo") H.toast("🕒 Time changed", "Just for you. Join a lobby to change it for everyone.", "", 2200); setTimeout(() => phone("dev"), 250); return; }
    if (a === "devHouses") { GM.devHouses(); phone("dev"); return; }
    if (a === "devWanted") { GM.devWanted(+val); SFX.click(); return; }
    if (a === "sendIdea") {
      const ta = document.getElementById("ideaTxt"), note = document.getElementById("ideaNote"), text = ((ta && ta.value) || "").trim();
      if (text.length < 3) { SFX.nope(); note.textContent = "Type your idea first!"; return; }
      note.textContent = "Sending...";
      fetch(RELAY + "/idea", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ text, game: "Mud Valley" }) })
        .then((r) => { if (r.ok) { SFX.cash(); ta.value = ""; note.textContent = "✅ Sent! Thanks for the idea!"; H.toast("💡 Idea sent!", "Thanks! The game maker will read it.", "good", 2600); } else note.textContent = r.status === 429 ? "That's a lot of ideas! Try again in a few minutes." : "Couldn't send it. Try again later."; })
        .catch(() => { note.textContent = "Couldn't send it. Check the internet and try again."; });
      return;
    }
    if (a === "mkTab") { mkTab = val; mkSel = null; mkPrice = 0; SFX.click(); return phone("market"); }
    if (a === "mkBuy") { if (GM.marketBuy(+val)) phone("market"); return; }
    if (a === "mkSell") { mkSel = +val; mkPrice = 0; SFX.click(); return phone("market"); }
    if (a === "mkCancel") { mkSel = null; SFX.click(); return phone("market"); }
    if (a === "mkPrice") { mkPrice = +val; const l = document.getElementById("mkLbl"); if (l) l.textContent = money(mkPrice); return; }
    if (a === "mkList") { if (GM.marketList(+val, mkPrice)) { mkSel = null; mkPrice = 0; } return phone("market"); }
    if (a === "mkUnlist") { GM.marketUnlist(+val); return phone("market"); }
    if (a === "mkAccept") { const [u, i] = val.split(":").map(Number); const C = GM.G.CARS.get(u); if (C && confirm("Sell your " + vehicleById(C.s.id).name + "?")) GM.marketAccept(u, i); return phone("market"); }
    if (a === "mkDecline") { const [u, i] = val.split(":").map(Number); GM.marketDecline(u, i); return phone("market"); }
    if (a === "view") { if (val === "jobs") return jobsPanel(true); if (val === "map") { close(); return map(); } if (val === "home") { goHome(); return; } phone(val); }
    if (a === "gpsPawn") { const me = GM.mePos(); let best = null; for (const [id, p] of Object.entries(PLACES)) if (id.startsWith("pawn") && (!best || Math.hypot(p.x - me.x, p.z - me.z) < Math.hypot(best.x - me.x, best.z - me.z))) best = p; GM.setWaypoint({ x: best.x, z: best.z, name: best.name }); close(); }
    if (a === "gpsCar") { const C = GM.G.CARS.get(+val); const p = C.on ? C.on : C.b; GM.setWaypoint({ x: p.x, z: p.z, name: "your " + vehicleById(C.s.id).name }); close(); }
    if (a === "gpsPlace") { const p = PLACES[val]; GM.setWaypoint({ x: p.x, z: p.z, name: p.name }); close(); }
    if (a === "campSet") { if (GM.setUpCamp(val)) close(); else phone("camp"); }
    if (a === "campPack") { GM.packCamp(+val); phone("camp"); }
    if (a === "campPackNear") { const me = GM.mePos(); for (const it of S.camp.set.slice()) if (Math.hypot(it.x - me.x, it.z - me.z) < 40) GM.packCamp(it.u); phone("camp"); }
    if (a === "campGps") { const it = S.camp.set.find((x) => x.u === +val); if (it) { GM.setWaypoint({ x: it.x, z: it.z, name: "your " + campItem(it.id).name }); close(); } }
    if (a === "gpsHouse") { const h = HOUSES.find((x) => x.id === val); GM.setWaypoint({ x: h.garage.x, z: h.garage.z, name: h.name }); close(); }
    if (a === "mute") { GM.muted(!S.muted); phone("settings"); }
    if (a === "gfx") { GM.setGfx(+val); SFX.click(); phone("settings"); }
    if (a === "daymode") { GM.dayMode(); SFX.click(); phone("settings"); }
    if (a === "radio") { GM.radio(); }
    if (a === "wipe") { if (confirm("Really start over? Everything will be deleted!") && confirm("Are you SURE? This can't be undone.")) GM.wipe(); }
    if (a === "quitRace") { GM.quitRace(); close(); }
    if (a === "role") { if (GM.setRole(val)) phone("career"); }
    if (a === "chatOn") { S.chatOn = !S.chatOn; save(); phone("settings"); }
    if (a === "mpCreate") { GM.mp.create(); phone("friends"); }
    if (a === "mpJoin") { GM.mp.join(($("mpCode") || {}).value); phone("friends"); }
    if (a === "mpLeave") { GM.mp.leave(); phone("friends"); }
    if (a === "mpKick") { if (confirm("Remove this player from your lobby?")) GM.mp.kick(+val); }
    if (a === "mpMute") { const p = GM.mp.players.get(+val); if (p) { p.mutedByMe = !p.mutedByMe; GM.mp.mute(+val, p.mutedByMe); phone("friends"); } }
    if (a === "mpCops") { GM.mp.setCops(GM.mp.copsOn === false); return; }
    if (a === "mpChatRoom") { GM.mp.setChatRoom(!GM.mp.chatRoom); GM.mp.chatRoom = !GM.mp.chatRoom; phone("friends"); }
    if (a === "qt") { GM.mp.quick(+val); SFX.phone(); }
    if (a === "pin") { GM.mp.sendPin(); SFX.phone(); }
    if (a === "send") { const i = $("mpText"); if (i && i.value.trim()) { GM.mp.chat(i.value); i.value = ""; SFX.phone(); } }
    if (a === "gpsPolice") { GM.setWaypoint({ x: PLACES.police.x, z: PLACES.police.z, name: "the Police Station" }); close(); }
    if (a === "gpsHideout") { GM.setWaypoint({ x: PLACES.hideout.x, z: PLACES.hideout.z, name: "the Robber Hideout" }); close(); }
    if (a === "gpsBait") { GM.setWaypoint({ x: PLACES.bait.x, z: PLACES.bait.z, name: "the Bait & Tackle" }); close(); }
  };
}
// ---------------------------------------------------------------- play with friends: the lobby + the Messages app
let phoneView = "home";
function lobbyHtml(back) {
  const M = GM.mp;
  if (M.status === "connecting") return `<h2>👥 LOBBY</h2>${back}<p class="sub">Connecting to lobby ${esc(M.code)}...</p><div class="btns"><button type="button" class="small" data-a="mpLeave">Cancel</button></div>`;
  if (!M.on) return `<h2>👥 PLAY WITH FRIENDS</h2>${back}<p class="sub">Make a lobby and tell your friends the code, or type a friend’s code to join them. You’ll see each other driving around Mud Valley and you can text (📱 Messages). Your money and stuff stay your own.</p>
    ${M.status === "error" ? `<p class="note" style="color:#ff9a7a">${esc(M.err || "")}</p>` : ""}
    <div class="btns"><button type="button" class="big" data-a="mpCreate">MAKE A LOBBY</button></div>
    <h3>Join a friend</h3><div class="btns"><input id="mpCode" inputmode="numeric" maxlength="8" placeholder="8-digit code" style="font:inherit;font-size:20px;width:170px;padding:8px;border-radius:10px;border:2px solid #6a4a28;text-align:center"><button type="button" class="mid" data-a="mpJoin">JOIN</button></div>`;
  const host = M.host === M.id;
  return `<h2>👥 LOBBY</h2>${back}<div class="bank" style="font-size:28px;letter-spacing:3px">${esc(M.code)}</div><p class="note">Tell your friends this code! You are <b>${esc(M.name)}</b>${host ? " (host)" : ""}.</p>
    <div class="list"><div class="item"><span class="ico">🙂</span><span class="nm"><b>${esc(M.name)} (you)</b></span></div>${[...M.players.values()].map((p) => `<div class="item"><span class="ico">${p.v ? "🚗" : "🚶"}</span><span class="nm"><b>${esc(p.n)}${p.id === M.host ? '<span class="tag">HOST</span>' : ""}</b><small>${p.away ? "Reconnecting..." : p.v ? "Driving a " + esc((p.v.split("|")[1] || "ride")) : "On foot"}</small></span>${host ? `<button type="button" class="small" data-a="mpMute" data-v="${p.id}">${p.mutedByMe ? "Unmute" : "Mute"}</button><button type="button" class="small" data-a="mpKick" data-v="${p.id}">Remove</button>` : ""}</div>`).join("")}</div>
    <p class="note">🚓 Cops: <b>${M.copsOn === false ? "OFF (nobody gets chased)" : "ON"}</b>${host ? "" : " (the host decides)"}</p><div class="btns">${host ? `<button type="button" class="small" data-a="mpChatRoom">${M.chatRoom ? "Turn texting OFF for everyone" : "Turn texting ON"}</button>` : ""}${host ? `<button type="button" class="small" data-a="mpCops">${M.copsOn === false ? "🚓 Turn the cops back ON" : "🚫 Turn the cops OFF"}</button>` : ""}<button type="button" class="small" data-a="view" data-v="messages">💬 Messages</button><button type="button" class="small" data-a="mpLeave">Leave lobby</button></div>`;
}
function messagesHtml(back) {
  const M = GM.mp;
  if (!M.on) return `<h2>💬 MESSAGES</h2>${back}<p class="sub">Join a lobby first (📱 Phone → Lobby) to text your friends.</p><div class="btns"><button type="button" class="mid" data-a="view" data-v="friends">👥 Lobby</button></div>`;
  return `<h2>💬 MESSAGES</h2>${back}<div class="msgs" id="msgList">${M.msgs.slice(-25).map((m) => m.kind === "sys" ? `<div class="msg sys">${esc(m.text)}</div>` : `<div class="msg ${m.from === "You" ? "me" : ""}"><b>${esc(m.from)}</b> ${esc(m.text)}</div>`).join("") || '<div class="msg sys">No messages yet. Say hi!</div>'}</div>
    <div class="qts">${QUICK.map((q, i) => `<button type="button" class="small" data-a="qt" data-v="${i}">${esc(q)}</button>`).join("")}</div>
    <div class="btns"><button type="button" class="mid" data-a="pin">📍 Send my location</button></div>
    ${S.chatOn ? `<div class="btns"><input id="mpText" maxlength="80" placeholder="Type a text (filtered)" style="flex:1;font:inherit;padding:8px;border-radius:10px;border:2px solid #4a5a70"><button type="button" class="mid" data-a="send">Send</button></div>` : `<p class="note">Typing is off. (Settings → Texting friends.)</p>`}`;
}
function mpChanged() {
  if (GM.G.mode !== "modal" || !$("modalBox").classList.contains("phone")) return;
  if (phoneView === "messages" || phoneView === "friends") {
    const t = $("mpText"), v = t ? t.value : null, f = document.activeElement === t;
    phone(phoneView); if (v !== null && $("mpText")) { $("mpText").value = v; if (f) $("mpText").focus(); }
    const l = $("msgList"); if (l) l.scrollTop = l.scrollHeight;
  }
}
// ---------------------------------------------------------------- careers (civilian / robber / cop)
function careerHtml(back) {
  const r = S.role, rk = rankOf(), nx = nextRank();
  const card = (id, ico, name, desc, extra = "") => `<div class="item ${r === id ? "sel" : ""}"><span class="ico">${ico}</span><span class="nm"><b>${name}${r === id ? '<span class="tag">NOW</span>' : ""}</b><small>${desc}</small>${extra}</span>${r === id ? "" : `<button type="button" class="mid" data-a="role" data-v="${id}" ${(id === "cop" && !S.cop.joined) || S.wanted ? "disabled" : ""}>Switch</button>`}</div>`;
  return `<h2>CAREER</h2>${back}<p class="note">You can be one thing at a time. ${S.wanted ? "<b style='color:#ff8a5a'>You’re wanted! Lose the cops before you switch.</b>" : ""}</p><div class="list">
    ${card("civ", "🧑", "Civilian", "Do jobs, race, fish, build your garage.")}
    ${card("robber", "🦹", "Robber", "Rob registers, ATMs, the jewelry store and the bank. Lose the cops, then stash your loot at the hideout.", `<small>Loot bag: ${money(S.loot)} / ${money(lootCap())} · Robberies: ${S.stats.robberies} · Busted: ${S.stats.busted}</small>`)}
    ${card("cop", "👮", "Police Officer", S.cop.joined ? "Answer radio calls, stop getaway cars and cuff robbers." : "Sign up at the Police Station in Copper Creek first!", S.cop.joined ? `<small>Rank: <b>${rk.name}</b> · Arrests: ${S.cop.arrests}${nx ? " · " + (nx.at - S.cop.arrests) + " more for " + nx.name : " · Top rank!"} · Pay: ${money(Math.round(BOOK_PAY * rk.mult))}+ per arrest</small>` : `<button type="button" class="small" data-a="gpsPolice">📍 GPS to the station</button>`)}
  </div>
  <h3>How it works</h3><p class="note">🦹 <b>Robbers:</b> buy tools at the Tool Barn (Copper Creek). Walk up to a red ring and <b>hold E</b>. Robbing gives you ⭐ wanted stars. Cops chase you! Get out of sight until the bar fills up, then go to the 🎭 Robber Hideout and stash your loot for cash. If they catch you: BUSTED (jail + you lose the loot).
  <br>👮 <b>Cops:</b> sign up at the 👮 Police Station. Press <b>G</b> for the siren, <b>Q</b> in the car to drop a spike strip. Bump the getaway car 3 times, spike it or stun it. Then <b>hold E</b> next to the robber to cuff them and drive them to the station.</p>
  <div class="btns"><button type="button" class="small" data-a="gpsHideout">📍 Hideout</button><button type="button" class="small" data-a="gpsPolice">📍 Police Station</button></div>`;
}
function fishLogHtml(back) {
  const n = Object.keys(S.fishLog).length;
  return `<h2>🐟 FISH LOG</h2>${back}<p class="note">Species found: <b>${n} / ${FISH.length}</b> · In your cooler: <b>${S.fish.length} / ${COOLER}</b> fish worth <b>${money(coolerValue())}</b></p>
    <div class="list">${FISH.map((f) => { const L = S.fishLog[f.id]; return `<div class="item"><span class="ico" style="filter:${L ? "none" : "grayscale(1) brightness(0.4)"}">${f.id === "boot" ? "🥾" : "🐟"}</span><span class="nm"><b>${L ? esc(f.name) : "???"}<span class="tag" style="background:${RARITY_COLOR[f.rarity]}">${f.rarity}</span></b><small>${L ? "Caught " + L.n + " · biggest " + L.best + " lb" : "Not caught yet"} · ${f.where === "both" ? "anywhere" : f.where.split(" ").map((w) => ({ pond: "Lily Pond", river: "the river", lake: "Big Bass Lake" })[w]).join(" + ")}${f.minRod ? " · needs a " + RODS[f.minRod].name : ""}</small></span><span class="pr">${L ? "~" + money(f.price) : ""}</span></div>`; }).join("")}</div>
    <div class="btns"><button type="button" class="small" data-a="gpsBait">📍 Bait & Tackle</button></div>`;
}
// ---------------------------------------------------------------- Copper Creek shops + the police station + the hideout
function gear() {
  const html = `<h2>🧰 TOOL BARN</h2><div class="bank">${money(S.money)}</div><p class="sub">Robber gear! (Only robbers can use it to rob things. Switch careers in 📱 Phone → Career.)</p>
    <div class="list">${GEAR.map((g) => `<div class="item ${S.gear[g.id] ? "sel" : ""}"><span class="ico">${g.icon}</span><span class="nm"><b>${g.name}${S.gear[g.id] ? '<span class="tag">OWNED</span>' : ""}</b><small>${esc(g.desc)}</small></span>${S.gear[g.id] ? "" : `<button type="button" class="mid" data-a="buy" data-v="${g.id}" ${S.money >= g.price ? "" : "disabled"}>${money(g.price)}</button>`}</div>`).join("")}</div>
    <p class="note">🧾 Cash registers: no tool needed · 🏧 ATMs: crowbar · 💎 Jewelry cases: lockpick set · 🏦 Bank vault: Super Drill</p>`;
  side(html, "shop");
  onAct = (a, val) => { if (a === "buy") { GM.buyGear(GEAR.find((g) => g.id === val)); gear(); } };
}
function blasters() {
  const html = `<h2>🔫 GUN SHOP</h2><div class="bank">${money(S.money)}</div><p class="sub">Anyone you hit gets knocked out for a few seconds (they see stars, then get back up). Press <b>X</b> to hold your gun, <b>Q</b> to shoot. It aims for you!</p>
    <div class="list">${BLASTERS.map((b) => { const own = S.blasters.includes(b.id); return `<div class="item ${S.blaster === b.id ? "sel" : ""}"><span class="ico">${["🔫", "🔫", "🎯", "💥"][b.tier]}</span><span class="nm"><b>${b.name}${own ? '<span class="tag">' + (S.blaster === b.id ? "HOLDING" : "OWNED") + "</span>" : ""}</b><small>${esc(b.desc)} · range ${b.range} m · knocks out for ${b.stun}s</small></span>${own ? (S.blaster === b.id ? "" : `<button type="button" class="small" data-a="buy" data-v="${b.id}">Use</button>`) : `<button type="button" class="mid" data-a="buy" data-v="${b.id}" ${S.money >= b.price ? "" : "disabled"}>${money(b.price)}</button>`}</div>`; }).join("")}</div>`;
  side(html, "shop");
  onAct = (a, val) => { if (a === "buy") { GM.buyBlaster(BLASTERS.find((b) => b.id === val)); blasters(); } };
}
function bait() {
  const v = coolerValue();
  const html = `<h2>🪱 BAIT & TACKLE</h2><div class="bank">${money(S.money)}</div><p class="sub">Press <b>X</b> to hold your rod, face the water and press <b>Q</b> to cast. When the bobber dips and you see <b>!</b>, press <b>Q</b> fast. Then hold <b>Q</b> to reel (let go if the marker gets near the red!).</p>
    <div class="btns"><button type="button" class="big" data-a="sell" ${S.fish.length ? "" : "disabled"}>SELL ${S.fish.length} FISH ${money(v)}</button></div>
    ${S.fish.length ? `<p class="note">${S.fish.slice(-12).map((f) => esc(fishById(f.id).name) + " " + f.w + " lb (" + money(fishValue(f)) + ")").join(" · ")}${S.fish.length > 12 ? " ..." : ""}</p>` : ""}
    <h3>Fishing rods</h3><div class="list">${RODS.map((r) => { const own = S.rods.includes(r.id); return `<div class="item ${S.rod === r.id ? "sel" : ""}"><span class="ico">🎣</span><span class="nm"><b>${r.name}${own ? '<span class="tag">' + (S.rod === r.id ? "USING" : "OWNED") + "</span>" : ""}</b><small>${esc(r.desc)}</small></span>${own ? (S.rod === r.id ? "" : `<button type="button" class="small" data-a="rod" data-v="${r.id}">Use</button>`) : `<button type="button" class="mid" data-a="rod" data-v="${r.id}" ${S.money >= r.price ? "" : "disabled"}>${money(r.price)}</button>`}</div>`; }).join("")}</div>
    <p class="note">🐟 Lily Pond has perch, Golden Carp and Crystal Koi. The river has trout and pike. Legends say a Mud Monster Catfish lives in both...</p>`;
  side(html, "shop");
  onAct = (a, val) => { if (a === "sell") { GM.sellFish(); bait(); } if (a === "rod") { GM.buyRod(RODS.find((r) => r.id === val)); bait(); } };
}
// ---------------------------------------------------------------- the Camp Store (camp.js): tents, camp stuff + the RV
let campColor = null;
const campSw = (cur, act) => `<div class="swatches" style="display:flex;flex-wrap:wrap;gap:6px;margin:6px 0">${TENT_COLORS.map((c) => `<button type="button" data-a="${act}" data-v="${c}" title="color" style="width:30px;height:30px;border-radius:50%;background:${hex(c)};border:3px solid ${c === cur ? "#ffd23a" : "rgba(255,255,255,0.5)"};cursor:pointer"></button>`).join("")}</div>`;
function campShop() {
  if (campColor == null) campColor = S.camp.color ?? TENT_COLORS[0];
  const rv = trailerById("camper"), haveRV = S.trailers.some((t) => t.type === "camper");
  const html = `<h2>🏕️ CAMP STORE</h2><div class="bank">${money(S.money)}</div><p class="sub">“Howdy, camper! Buy what you need, then set up your camp ANYWHERE: 📱 Phone → ⛺ Camp Bag → 📍 Place it.”</p>
    <p class="note"><b>Tent + chair color:</b></p>${campSw(campColor, "ccol")}
    <div class="list">${CAMP_ITEMS.map((it) => { const n = S.camp.have[it.id] || 0, out = S.camp.set.filter((x) => x.id === it.id).length; return `<div class="item"><span class="ico">${it.icon}</span><span class="nm"><b>${esc(it.name)}${n + out ? `<span class="tag">HAVE ${n + out}</span>` : ""}</b><small>${esc(it.desc)}</small></span><button type="button" class="mid" data-a="buy" data-v="${it.id}" ${S.money >= it.price ? "" : "disabled"}>${money(it.price)}</button></div>`; }).join("")}</div>
    <h3>🚐 ${esc(rv.name)}</h3><p class="note">${esc(rv.desc)}${haveRV ? " <b>(You have one!)</b>" : ""}</p><p class="note"><b>Stripe color:</b></p>${swatches(tColor, "rcol")}
    <div class="btns"><button type="button" class="big" data-a="rv" ${S.money >= rv.price ? "" : "disabled"}>BUY THE RV ${money(rv.price)}</button></div><p class="note">It gets parked right outside. Hitch it to a truck with T and tow it anywhere!</p>`;
  side(html, "shop");
  onAct = (a, val) => {
    if (a === "ccol") { campColor = +val; S.camp.color = campColor; save(); SFX.click(); campShop(); }
    if (a === "rcol") { tColor = +val; SFX.click(); campShop(); }
    if (a === "buy") { if (GM.buyCamp(val, campColor)) H.toast(campItem(val).icon + " Bought a " + campItem(val).name + "!", "It's in your Camp Bag: 📱 Phone → ⛺ Camp Bag → 📍 Place it.", "good", 3000); campShop(); }
    if (a === "rv") { if (GM.buyTrailer("camper", tColor, { x: 300, z: 128, yaw: Math.PI / 2, name: "by the Campground" })) close(); }
  };
}
function campHtml(back) {
  const me = GM.mePos(), have = CAMP_ITEMS.filter((it) => S.camp.have[it.id] > 0), set = S.camp.set.map((it) => ({ it, d: Math.round(Math.hypot(it.x - me.x, it.z - me.z)) })).sort((a, b) => a.d - b.d);
  return `<h2>⛺ CAMP BAG</h2>${back}<p class="sub">Pick something from your bag, then walk to where you want it (you'll see a see-through copy). E = put it there, Q = turn it. (${S.camp.set.length} / ${CAMP_MAX} set up)</p>
    <h3>In your bag</h3>${have.length ? `<div class="list">${have.map((it) => `<div class="item"><span class="ico">${it.icon}</span><span class="nm"><b>${esc(it.name)} ×${S.camp.have[it.id]}</b></span><button type="button" class="mid" data-a="campSet" data-v="${it.id}">📍 Place it</button></div>`).join("")}</div>` : `<p class="note">Nothing yet. Buy tents and camp stuff at the Camp Store (by the Campground).</p><div class="btns"><button type="button" class="small" data-a="gpsPlace" data-v="campstore">📍 GPS to the Camp Store</button></div>`}
    <h3>Set up</h3>${set.length ? `<div class="list">${set.map(({ it, d }) => `<div class="item"><span class="ico">${campItem(it.id).icon}</span><span class="nm"><b>${esc(campItem(it.id).name)}</b><small>${d < 15 ? "Right here" : d + " m away"}</small></span><button type="button" class="small" data-a="campGps" data-v="${it.u}">📍</button><button type="button" class="small" data-a="campPack" data-v="${it.u}">Pack up</button></div>`).join("")}</div>
      <div class="btns"><button type="button" class="small" data-a="campPackNear">Pack up everything near me</button></div>` : `<p class="note">Nothing set up yet.</p>`}`;
}
// ---------------------------------------------------------------- Threads Clothing (character.js draws the clothes)
// [name, price] for each style; the free ones are always yours. You buy a style once, then every color is free.
const CLOTHES = {
  top: { name: "Tops", icon: "👕", list: [["T-Shirt", 0], ["Hoodie", 150], ["Open Jacket", 250], ["Tank Top", 60], ["Flannel", 120], ["Sports Jersey", 180]] },
  legs: { name: "Pants", icon: "👖", list: [["Jeans", 0], ["Shorts", 80], ["Cargo Pants", 140]] },
  hat: { name: "Hats", icon: "🧢", list: [["Ball Cap", 0], ["Beanie", 60], ["Cowboy Hat", 200], ["Bucket Hat", 90], ["No Hat", 0]] },
  glasses: { name: "Glasses", icon: "🕶️", list: [["No Glasses", 0], ["Sunglasses", 75], ["Glasses", 50]] },
  extra: { name: "Extras", icon: "📿", list: [["Nothing", 0], ["Gold Chain", 400], ["Backpack", 120]] },
};
const HAIR = [0x1a1a1a, 0x3a2414, 0x5a3a1a, 0x8a5a2a, 0xd8a040, 0xf0d890, 0xb0b0b0, 0xc0402a, 0xff5ad8, 0x3ad0ff, 0x6aff3a, 0x6a3ad0];
let clTab = "top";
const owns = (k, i) => !CLOTHES[k].list[i][1] || S.closet.includes(k + i);
function clothesShop() {
  const O = S.outfit, Y = LOOKS.you, cur = (k) => (k === "hat" ? (O.cap === null ? 4 : O.hat || 0) : O[k] || 0);
  const sw = (list, val, act) => `<div class="swatches" style="display:flex;flex-wrap:wrap;gap:6px;margin:6px 0">${list.map((c) => `<button type="button" data-a="${act}" data-v="${c}" title="color" style="width:30px;height:30px;border-radius:50%;background:${hex(c)};border:3px solid ${c === val ? "#ffd23a" : "rgba(255,255,255,0.5)"};cursor:pointer"></button>`).join("")}</div>`;
  const tabs = [["body", "🧍 Body"], ...Object.entries(CLOTHES).map(([k, c]) => [k, c.icon + " " + c.name]), ["shoes", "👟 Shoes"], ["hair", "💇 Hair"]];
  let body = "";
  if (CLOTHES[clTab]) {
    body = `<div class="list">${CLOTHES[clTab].list.map(([n, pr], i) => { const on = cur(clTab) === i, own = owns(clTab, i); return `<div class="item ${on ? "sel" : ""}"><span class="nm"><b>${esc(n)}${on ? '<span class="tag">WEARING</span>' : own && pr ? '<span class="tag">YOURS</span>' : ""}</b></span>${on ? "" : own ? `<button type="button" class="small" data-a="wear" data-v="${i}">Wear it</button>` : `<button type="button" class="mid" data-a="buyc" data-v="${i}" ${S.money >= pr ? "" : "disabled"}>${money(pr)}</button>`}</div>`; }).join("")}</div>`;
    if (clTab === "top") body += `<p class="note"><b>Color:</b></p>${sw(CLOTH_COLORS, O.shirt ?? Y.shirt, "col_shirt")}<p class="note"><b>Second color</b> (jacket inside, hoodie strings, flannel checks, jersey number, backpack):</p>${sw(CLOTH_COLORS, O.acc ?? 0xffffff, "col_acc")}`;
    if (clTab === "legs") body += `<p class="note"><b>Color:</b></p>${sw(CLOTH_COLORS, O.pants ?? Y.pants, "col_pants")}`;
    if (clTab === "hat" && O.cap !== null) body += `<p class="note"><b>Hat color:</b></p>${sw(CLOTH_COLORS, O.cap ?? Y.cap, "col_cap")}`;
    if (clTab === "extra" && O.extra === 2) body += `<p class="note"><b>Backpack color</b> (same as the second color):</p>${sw(CLOTH_COLORS, O.acc ?? 0xffffff, "col_acc")}`;
  }
  if (clTab === "shoes") body = `<p class="note"><b>Shoe color</b> (free!):</p>${sw(CLOTH_COLORS, O.shoes ?? Y.shoes, "col_shoes")}`;
  if (clTab === "body") body = `<p class="note"><b>Body shape</b> (free!). Your friends see it too.</p><h3>Width</h3><div class="opts">${["Skinny", "Normal", "Wide", "Extra wide", "HUGE"].map((n, i) => `<button type="button" class="opt ${(O.bw ?? 1) === i ? "on" : ""}" data-a="bw" data-v="${i}"><span>${n}</span><em>${(O.bw ?? 1) === i ? "✓" : ""}</em></button>`).join("")}</div>
    <h3>Round</h3><div class="opts">${["Normal", "A little round", "Round", "SUPER round"].map((n, i) => `<button type="button" class="opt ${(O.br ?? 0) === i ? "on" : ""}" data-a="br" data-v="${i}"><span>${n}</span><em>${(O.br ?? 0) === i ? "✓" : ""}</em></button>`).join("")}</div>`;
  if (clTab === "hair") body = `<p class="note"><b>Hair color</b> (free!):</p>${sw(HAIR, O.hair ?? Y.hair, "col_hair")}`;
  side(`<h2>👕 THREADS CLOTHING</h2><div class="bank">${money(S.money)}</div><p class="sub">“Hey! Let’s find your style.” Buy a style once and every color is free. You change right away, and your friends see your new look too!${S.role !== "civ" ? " <b>(" + (S.role === "cop" ? "Cops wear their uniform on the job" : "Robbers keep the striped shirt") + ": you’ll see your outfit when you’re a civilian.)</b>" : ""}</p>
    <div class="tabs">${tabs.map(([k, n]) => `<button type="button" data-a="ctab" data-v="${k}" class="${clTab === k ? "on" : ""}">${n}</button>`).join("")}</div>${body}`, "shop");
  onAct = (a, val) => {
    if (a === "ctab") { clTab = val; SFX.click(); return clothesShop(); }
    if (a === "buyc") { const pr = CLOTHES[clTab].list[+val][1]; if (!GM.buyCloth(clTab + val, pr)) return; a = "wear"; }
    if (a === "wear") { const i = +val; if (clTab === "hat") { if (i === 4) { if (O.cap !== null) O.capColor = O.cap ?? Y.cap; O.cap = null; } else { O.hat = i; if (O.cap === null) O.cap = O.capColor ?? Y.cap; } } else O[clTab] = i; SFX.click(); GM.wearOutfit(); return clothesShop(); }
    if (a.startsWith("col_")) { O[a.slice(4)] = +val; SFX.click(); GM.wearOutfit(); return clothesShop(); }
    if (a === "bw" || a === "br") { O[a] = +val; SFX.click(); GM.wearOutfit(); return clothesShop(); }
  };
}
// ---------------------------------------------------------------- 🛒 Valley Marketplace (phone): buy + sell used rides
let mkTab = "buy", mkSel = null, mkPrice = 0;
const swatch = (c) => `<i style="display:inline-block;width:12px;height:12px;border-radius:3px;background:${hex(c)};vertical-align:middle;margin-right:4px;border:1px solid #0004"></i>`;
function marketHtml(back) {
  const M = GM.market, offers = M.list.reduce((a, l) => a + l.offers.length, 0);
  const head = `<div style="background:#1877f2;color:#fff;margin:-4px -4px 10px;padding:10px 12px;border-radius:10px;display:flex;align-items:center;gap:8px"><b style="font-size:20px">🛒 Marketplace</b><span style="opacity:.85;font-size:13px">Mud Valley · used rides</span></div>
    ${back}<div class="bank" style="margin-top:6px">${money(S.money)}</div>
    <div class="tabs"><button type="button" data-a="mkTab" data-v="buy" class="${mkTab === "buy" ? "on" : ""}">🔎 Browse</button><button type="button" data-a="mkTab" data-v="sell" class="${mkTab === "sell" ? "on" : ""}">🏷️ Sell</button><button type="button" data-a="mkTab" data-v="inbox" class="${mkTab === "inbox" ? "on" : ""}">💬 Inbox${offers ? " (" + offers + ")" : ""}</button></div>`;
  let body = "";
  if (mkTab === "buy") body = `<p class="note">Used rides from folks around the valley. The seller drops it off right next to you.</p><div class="list">${M.used.map((it, i) => { const v = vehicleById(it.car.id), nw = v.price; return `<div class="item"><span class="ico">${ICON[v.id] || "🚗"}</span><span class="nm"><b>${money(it.price)} · ${esc(v.name)}</b><small>${swatch(it.car.paint)}${esc(it.seller)}: “${esc(it.note)}”${it.car.rust > 0.3 ? " · 🟤 rusty" : ""}${it.car.engine ? " · ⚙️ Stage " + it.car.engine : ""}${it.car.lift ? " · ⬆️ lifted" : ""}${it.car.tires === "mud" ? " · mud tires" : ""}${nw ? " · new: " + money(nw) : ""}</small></span><button type="button" class="mid" data-a="mkBuy" data-v="${i}" ${S.money >= it.price ? "" : "disabled"}>Buy</button></div>`; }).join("") || '<p class="note">Nothing for sale right now. Check back soon!</p>'}</div>`;
  if (mkTab === "sell") {
    const listed = (u) => M.list.find((l) => l.uid === u);
    if (mkSel != null && GM.G.CARS.get(mkSel)) {
      const c = GM.G.CARS.get(mkSel), val = GM.marketValue(c.s), v = vehicleById(c.s.id); if (!mkPrice) mkPrice = val;
      body = `<h3>${ICON[v.id] || "🚗"} Sell your ${esc(v.name)}</h3><p class="note">Folks around here would pay about <b>${money(val)}</b> for it${rustOf(c.s) > 0.2 ? " (rust lowers the price: scrub it at Mud & Chrome!)" : ""}. Ask for more and fewer people will message you. Ask for less and it sells fast.</p>
        <h3>Your price: <span id="mkLbl">${money(mkPrice)}</span></h3><input type="range" min="${Math.round(val * 0.3 / 10) * 10}" max="${Math.round(val * 1.8 / 10) * 10}" step="10" value="${mkPrice}" data-a="mkPrice">
        <div class="btns"><button type="button" class="big" data-a="mkList" data-v="${mkSel}">📢 LIST IT</button><button type="button" class="small" data-a="mkCancel">Cancel</button></div>`;
    } else body = `<p class="note">Pick a ride to sell. Buyers send you offers while you play (watch for 💬). You need to keep at least one ride.</p><div class="list">${S.cars.map((s) => { const v = vehicleById(s.id), L = listed(s.uid); return `<div class="item"><span class="ico">${ICON[v.id] || "🚗"}</span><span class="nm"><b>${esc(v.name)}${L ? `<span class="tag">LISTED ${money(L.price)}</span>` : ""}</b><small>${swatch(s.paint)}worth about ${money(GM.marketValue(s))}${L ? " · " + L.offers.length + " offer" + (L.offers.length === 1 ? "" : "s") : ""}</small></span>${L ? `<button type="button" class="small" data-a="mkUnlist" data-v="${s.uid}">Take down</button>` : `<button type="button" class="small" data-a="mkSell" data-v="${s.uid}" ${S.cars.length > 1 ? "" : "disabled"}>Sell</button>`}</div>`; }).join("")}</div>`;
  }
  if (mkTab === "inbox") body = M.list.some((l) => l.offers.length) ? M.list.filter((l) => l.offers.length).map((L) => { const c = GM.G.CARS.get(L.uid); if (!c) return ""; const v = vehicleById(c.s.id); return `<h3>${ICON[v.id] || "🚗"} ${esc(v.name)} · asking ${money(L.price)}</h3><div class="list">${L.offers.map((o, i) => `<div class="item"><span class="ico">🧑</span><span class="nm"><b>${esc(o.name)}: ${money(o.amount)}</b><small>“${esc(o.line)} ${money(o.amount)}”</small></span><button type="button" class="mid" data-a="mkAccept" data-v="${L.uid}:${i}">✓ Sell</button><button type="button" class="small" data-a="mkDecline" data-v="${L.uid}:${i}">✕</button></div>`).join("")}</div>`; }).join("") : `<p class="note">No messages yet. List a ride in 🏷️ Sell and buyers will text you!</p>`;
  return head + body;
}
// ---------------------------------------------------------------- pawn shops + your backpack (npcs.js)
const packList = (sell) => S.backpack.length ? `<div class="list">${S.backpack.map((it, i) => { const I = itemById(it.id); return `<div class="item"><span class="ico">${I.icon}</span><span class="nm"><b>${esc(I.name)}</b></span><span class="pr">${money(it.v)}</span>${sell ? `<button type="button" class="small" data-a="sell" data-v="${i}">Sell</button>` : ""}</div>`; }).join("")}</div>` : `<p class="note">Your backpack is empty. Knock people out (they drop their stuff) and pick up their backpacks with E.</p>`;
const packValue = () => S.backpack.reduce((a, it) => a + it.v, 0);
function pawn() {
  const html = `<h2>💰 PAWN SHOP</h2><div class="bank">${money(S.money)}</div><p class="sub">“I’ll buy anything in that backpack of yours. No questions asked!” 🎒 ${S.backpack.length} / ${packCap()}</p>
    <div class="btns"><button type="button" class="big" data-a="all" ${S.backpack.length ? "" : "disabled"}>SELL EVERYTHING ${money(packValue())}</button></div>${packList(true)}
    <p class="note">Careful: if the cops bust you, they take everything in your backpack. If you get knocked out, it falls on the ground.</p>`;
  side(html, "shop");
  onAct = (a, val) => { if (a === "sell") { GM.sellItem(+val); pawn(); } if (a === "all") { GM.sellItem(-1); pawn(); } };
}
function police() {
  const rk = rankOf(), nx = nextRank(), cop = S.role === "cop";
  let html = `<h2>👮 POLICE STATION</h2><div class="bank">${money(S.money)}</div>`;
  if (!S.cop.joined) html += `<p class="sub">Want to keep Mud Valley safe? Join the police! You get a uniform, a <b>police cruiser</b>, handcuffs, a sidearm, a taser, spike strips and a radio. Catch robbers for cash. The more you catch, the higher your rank (and your pay).</p><div class="btns"><button type="button" class="big" data-a="join">${S.wanted ? "TURN YOURSELF IN + JOIN" : "JOIN THE POLICE"}</button>${S.wanted ? '<span class="note">You’re wanted: you’ll lose your stars' + (S.loot ? " and your loot" : "") + ".</span>" : ""}</div>`;
  else {
    html += `<p class="sub">Rank: <b>${rk.name}</b> · Arrests: <b>${S.cop.arrests}</b>${nx ? " · " + (nx.at - S.cop.arrests) + " more to become " + nx.name : ""} · Pay per arrest: <b>${money(Math.round(BOOK_PAY * rk.mult))}+</b></p>
      <div class="btns">${cop ? `<button type="button" class="small" data-a="off">End shift (go civilian)</button>` : `<button type="button" class="big" data-a="on">${S.wanted ? "TURN YOURSELF IN + START SHIFT" : "START SHIFT"}</button>${S.wanted ? '<span class="note">You’re wanted: you’ll lose your stars' + (S.loot ? " and your loot" : "") + ".</span>" : ""}`}</div>
      <h3>Gear</h3><div class="list">
      <div class="item"><span class="ico">⛓️</span><span class="nm"><b>Spike strips: ${S.cop.spikes} / 3</b><small>In your car press Q to drop one behind you. Getaway cars that hit it slow way down.</small></span><button type="button" class="small" data-a="spikes" ${S.cop.spikes >= 3 ? "disabled" : ""}>Refill (free)</button></div>
      <div class="item"><span class="ico">🚓</span><span class="nm"><b>Police Cruiser${S.cop.car !== "interceptor" ? '<span class="tag">USING</span>' : ""}</b><small>Tough and steady.</small></span>${S.cop.car === "interceptor" ? `<button type="button" class="small" data-a="car" data-v="cruiser">Use</button>` : ""}</div>
      <div class="item ${S.cop.interceptor ? "" : "lock"}"><span class="ico">🏎️</span><span class="nm"><b>Police Interceptor${S.cop.car === "interceptor" ? '<span class="tag">USING</span>' : ""}</b><small>Super fast! Unlocks free at Sergeant rank (8 arrests), or buy it now.</small></span>${S.cop.interceptor ? (S.cop.car === "interceptor" ? "" : `<button type="button" class="small" data-a="car" data-v="interceptor">Use</button>`) : `<button type="button" class="mid" data-a="buyInt" ${S.money >= 15000 ? "" : "disabled"}>${money(15000)}</button>`}</div></div>
      <h3>Ranks</h3><p class="note">${RANKS.map((r) => (r === rk ? "<b style='color:#ffd23a'>" + r.name + "</b>" : r.name) + " (" + r.at + ")").join(" → ")}</p>`;
    if (cop && !GM.policeCar()) html += `<p class="note">Your police car is missing? <button type="button" class="small" data-a="car" data-v="${S.cop.car}">Bring my police car here</button></p>`;
  }
  side(html, "shop");
  onAct = (a, val) => {
    if (a === "join" || a === "on") { GM.copAtStation(); police(); }
    if (a === "off") { GM.setRole("civ"); police(); }
    if (a === "spikes") { GM.refillSpikes(); police(); }
    if (a === "car") { GM.copCar(val); police(); }
    if (a === "buyInt") { GM.buyInterceptor(); police(); }
  };
}
function hideout() {
  const rob = S.role === "robber";
  let html = `<h2>🎭 ROBBER HIDEOUT</h2><div class="bank">${money(S.money)}</div>`;
  if (!rob) html += `<p class="sub">A creaky old shack in the woods... There’s a sign: “Robbers only! Become a robber in 📱 Phone → Career.”</p><div class="btns"><button type="button" class="mid" data-a="become" ${S.wanted ? "disabled" : ""}>Become a robber</button></div>`;
  else html += `<p class="sub">Your secret hideout. Stash your loot here to turn it into real money. (The cops must NOT be chasing you!)</p>
    <div class="list"><div class="item"><span class="ico">💰</span><span class="nm"><b>Loot in your bag: ${money(S.loot)}</b><small>Bag size: ${money(lootCap())}${S.gear.duffel ? "" : " (a Big Duffel Bag holds $5,000)"}</small></span><button type="button" class="big" data-a="stash" ${S.loot && !S.wanted ? "" : "disabled"}>STASH</button></div></div>
    ${S.wanted ? `<p class="note" style="color:#ff9a7a">The cops are after you! Hide and lose them first.</p>` : ""}
    <p class="note">Total stolen: ${money(S.stats.stolen)} · Robberies: ${S.stats.robberies} · Busted: ${S.stats.busted}</p>`;
  side(html, "shop");
  onAct = (a) => { if (a === "stash") { GM.crime.stash(); hideout(); } if (a === "become") { GM.setRole("robber"); hideout(); } };
}
function goHome() {
  const h = HOUSES.find((x) => x.id === S.home) || HOUSES[0];
  if (GM.G.race) { H.toast("Not during a race!", "", "warn"); return; }
  close(); GM.G.goHome(h);
}
// Settings → Graphics: Low / Medium / Good / Ultra
function gfxHtml() {
  const g = GM.gfx(), L = g.list[g.level];
  return `<h3>🖥️ Graphics</h3><div class="tabs gfx">${g.list.map((x, i) => `<button type="button" data-a="gfx" data-v="${i}" class="${i === g.level ? "on" : ""}">${["🐢", "🙂", "😎", "🔥"][i]} ${x.name}</button>`).join("")}</div><p class="note"><b>${L.name}:</b> ${L.note}${g.picked ? "" : " (Picked for you. The game lowers it if things get choppy, until you pick one yourself.)"}</p>`;
}
function helpHtml() {
  return `<div class="keys" style="margin-top:10px">
    <span><kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd></span><span>Drive / walk. The <b>arrow keys</b> (or dragging the mouse) turn the camera. <b>S</b> brakes, then backs up.</span>
    <span><kbd>Space</kbd></span><span>Handbrake (drift!) · Jump when walking</span>
    <span><kbd>E</kbd></span><span>Use things: dealership, shops, garage, job board, races, load a trailer</span>
    <span><kbd>F</kbd></span><span>Get in / out of a vehicle</span>
    <span><kbd>T</kbd></span><span>Hitch / unhitch a trailer (back your truck up to it)</span>
    <span><kbd>R</kbd></span><span>Flip back over / back to the race track</span>
    <span><kbd>H</kbd></span><span>Horn!</span>
    <span><kbd>X</kbd></span><span>Switch what you hold: empty hands, blaster, fishing rod, spike strips</span>
    <span><kbd>Q</kbd></span><span>Use it: shoot the blaster · cast / hook / hold to reel the fishing rod · drop a spike strip (cops, also in the car)</span>
    <span><kbd>E</kbd> hold</span><span>Rob things (robbers) · put on handcuffs (cops)</span>
    <span><kbd>G</kbd></span><span>Police siren (in a police car)</span>
    <span><kbd>M</kbd></span><span>Map (tap a spot to set your GPS)</span>
    <span><kbd>P</kbd></span><span>Phone: your 🤪 psycho meter + 💪 strength are on top</span>
    <span><kbd>C</kbd> / click</span><span>Punch (jab, cross, hook, uppercut) · <kbd>X</kbd> counters when you see the red ❗</span>
    <span><kbd>E</kbd></span><span>Pick up a knocked-out person · put them down · throw them in the water · put them in your trunk</span>
    <span>🖱️</span><span>Hold a mouse button + move to look around. Wheel to zoom.</span>
    <span>📱</span><span>On a phone: left thumb = stick, right side = look around, buttons for the rest.</span></div>
    <h3>Tips</h3><p class="note">📱 Phone → Career: be a 🧑 civilian, a 🦹 robber or a 👮 cop. 🎣 Fishing: Bait & Tackle at Lily Pond. ⛰️ Thunder Peak: drive up the Summit Sprint trail, or the steep Goat Trail in a 4x4. 🏙️ Copper Creek is up Route 9 from the Motocross Park. 💼 Jobs = money. 🛵 Buy an ATV or dirt bike for trails and mud. 🛒 Buy a trailer to carry them on your truck. 🔧 Mud tires help in mud. 🫧 Muddy? Use the car wash! 🏠 Every house you own adds more garage room. 🏁 Win races for big prizes.</p>`;
}

// ---------------------------------------------------------------- the big map
function map() {
  if (GM.G.mode === "map") return closeMap();
  GM.G.prevMode = GM.G.mode; GM.G.mode = "map"; $("mapView").classList.remove("hidden"); H.MAPV.recenter = true;
}
function closeMap() { $("mapView").classList.add("hidden"); GM.G.mode = GM.G.race ? "race" : "play"; }

// ---------------------------------------------------------------- 🆕 what's new (once per update: bump NEWS_V)
const NEWS_V = 1;
const NEWS = [
  ["😬", "Big money reset (sorry!)", "Some people got into the Dev menu and gave themselves crazy amounts of money, so EVERYONE's money went back to the start. The Dev menu is locked now. Sorry!"],
  ["👤", "Your own save on every account", "Each GunnerVerse account has its own Mud Valley progress. A new account starts fresh."],
  ["🏆", "LIVE leaderboards", "💰 Most money and 🏍️ longest wheelie, for everyone who plays (signed in). 📱 Phone → Leaderboards. It updates live!"],
  ["🏍️", "Never-ending wheelies", "T to pop a wheelie and it keeps going until YOU stop it (T again or brake). Go for the record!"],
  ["👊", "Way better fist fights", "Jab, cross, HOOK, UPPERCUT. You step into every punch, heads snap back, people stagger and fall. X counters."],
  ["🫳", "Pick people up", "Knocked-out people stay down. E to pick them up, carry them, throw them in the pond 💦 or put them in your trunk 🚗."],
  ["🤪", "Psycho meter", "Hurting people makes you more and more psycho. The top level, ☠️ IRREDEEMABLE, is really hard to get... and it never goes away. Press P to see it."],
  ["💪", "Gyms: get stronger", "Bench press (hold E) and punching bags at the Muscle Yard in town and the Fight Plaza gym. Stronger = harder punches + bigger arms. P shows your strength."],
  ["🏙️", "Crash City", "Giant towers you can crash into: real holes, fire and smoke. One big crash and the tower falls ~5 seconds later, and it can crush the building next to it!"],
  ["✈️", "Planes!", "The airfield (steal a jumbo jet), the Sky High Plane Shop + your own hangar, the Thunderhawk fighter jet, loops, barrel rolls, landing gear (G). Friends can ride along."],
  ["🚀", "Air Patrol + way more cops", "Fighter jets with homing missiles chase you when you're wanted. Only cops can take you out."],
  ["🚗", "New rides + parts", "4 new trucks and SUVs, the '89 hatchback, stoppies, water skimming at 90 mph, rim styles and the 🛒 Marketplace app."],
];
function newsHtml() { return `<div class="list" style="margin-top:8px">${NEWS.map(([i, t, d]) => `<div class="item" style="align-items:flex-start"><span class="ico">${i}</span><span class="nm"><b>${t}</b><small style="white-space:normal">${d}</small></span></div>`).join("")}</div>`; }
function news(auto) {
  if (auto && S.news === NEWS_V) return;
  S.news = NEWS_V; save();
  modal(`<div class="intro"><h2>🆕 WHAT'S NEW IN MUD VALLEY!</h2>${newsHtml()}<div class="btns" style="justify-content:center"><button type="button" class="big" data-a="go">LET'S GO!</button></div></div>`, "noX");
  onAct = (a) => { if (a === "go") { SFX.click(); close(); } };
}
// ---------------------------------------------------------------- 🏆 live leaderboards
let lbTab = "money", lbTimer = 0;
function lbRows(d) {
  if (!d) return `<p class="note">Loading the leaderboard...</p>`;
  const rows = d[lbTab] || [], me = lbMe();
  if (!rows.length) return `<p class="note">Nobody's on this board yet. Be the first!</p>`;
  return `<div class="list">${rows.map((r, i) => `<div class="item"${r.n.toLowerCase() === me ? ' style="outline:2px solid #ffd23a"' : ""}><span class="ico">${["🥇", "🥈", "🥉"][i] || "#" + (i + 1)}</span><span class="nm"><b>@${esc(r.n)}${r.n.toLowerCase() === me ? " (you)" : ""}</b></span><span class="pr">${lbTab === "money" ? money(r.v) : r.v.toFixed(1) + " s"}</span></div>`).join("")}</div>`;
}
function lbHtml(back) {
  clearInterval(lbTimer);
  lbTimer = setInterval(() => { const el = $("lbList"); if (!el) { clearInterval(lbTimer); return; } lbFetch((d) => { const e2 = $("lbList"); if (e2) e2.innerHTML = lbRows(d); }); }, 3000);
  lbFetch((d) => { const el = $("lbList"); if (el) el.innerHTML = lbRows(d); });
  return `<h2>🏆 LEADERBOARDS <small style="font-size:13px;color:#ff4a5a">● LIVE</small></h2>${back}
    <div class="btns" style="margin-top:8px"><button type="button" class="small${lbTab === "money" ? " on" : ""}" data-a="lbTab" data-v="money">💰 Most money</button><button type="button" class="small${lbTab === "wheelie" ? " on" : ""}" data-a="lbTab" data-v="wheelie">🏍️ Longest wheelie</button></div>
    <p class="note">${account() ? "You're on the board as <b>@" + esc(account().u) + "</b>." : "<b>Sign in</b> on the GunnerVerse home page to get on the board!"} ${lbTab === "wheelie" ? "Your best: " + (S.bestWheelie || 0).toFixed(1) + " s (T on a dirt bike or quad, it keeps going until you stop it)" : ""}</p>
    <div id="lbList">${lbRows(null)}</div>`;
}

// ---------------------------------------------------------------- welcome!
function intro() {
  modal(`<div class="intro"><h2>WELCOME TO MUD VALLEY!</h2><p class="sub">You just moved to town with an old pickup truck and <b style="color:#7aff5a">${money(S.money)}</b>. Time to build your dream garage!</p>
    <ol><li><b>🗺️ It’s a BIG valley:</b> Mud Valley town, Copper Creek, Thunder Peak, Lily Pond and lots of trails.</li><li><b>💼 Do jobs</b> at the Job Center (or on your 📱 phone) to make money.</li><li><b>🚗 Buy rides</b> at Valley Motors: ATVs, dirt bikes, 4x4s, sports cars, a monster truck...</li><li><b>🔧 Customize</b> them at Mud & Chrome: paint, mud tires, faster (or slower!) engines, lift kits, neon.</li><li><b>🛒 Get a trailer</b> to haul your ATV or dirt bike out to the trails.</li><li><b>🏠 Buy a house</b>, from a rusty camper all the way up to the Hilltop Mansion.</li><li><b>🏁 Race</b> at the Motocross Park, the Speedway and up the mountain!</li><li><b>👮 Be a cop or 🦹 a robber</b> (📱 Phone → Career), or go <b>🎣 fishing</b>.</li></ol>
    <p class="note" style="text-align:center">${document.body.classList.contains("touch") ? "🕹️ Left thumb drives · drag the right side to look around · <b>E</b> use · <b>F</b> get in/out · ⛔ brake · <b>T</b> trailer · ↻ flip · 📣 horn · 🎯 use item · 🔄 switch item" : "<b>WASD</b> drive · <b>Space</b> handbrake · <b>E</b> use things · <b>F</b> get in/out · <b>T</b> trailer · <b>R</b> flip · <b>H</b> horn · <b>X</b> switch item · <b>Q</b> use item · <b>G</b> siren · <b>M</b> map · <b>P</b> phone · hold the mouse to look around"}<br>(All the controls are in 📱 Phone → Help.)</p>
    <div class="btns" style="justify-content:center"><button type="button" class="big" data-a="go">LET'S DRIVE!</button></div></div>`, "noX");
  onAct = (a) => { if (a === "go") { S.intro = true; save(); close(); GM.setWaypoint({ x: PLACES.jobs.x, z: PLACES.jobs.z, name: "the Job Center" }); H.banner("MUD VALLEY", "Follow the purple arrow to the Job Center!"); setTimeout(() => { if (GM.G.mode === "play") news(true); }, 4000); } };
}

export const UI = { news, clothes: clothesShop, camp: campShop, close, dealer, customs, house, parts, builder, jobs: jobsPanel, raceInfo, raceResults, phone, map, closeMap, intro, gear, blasters, bait, police, hideout, mpChanged, pawn };
export function initMenus(game) {
  GM = game; wire();
  $("mapClose").addEventListener("click", () => { SFX.click(); closeMap(); });
  // the big map: tap = set your GPS, drag = move the map, scroll / + / - = zoom
  const bm = $("bigMap"); let drag = null;
  bm.addEventListener("pointerdown", (e) => { drag = { x: e.clientX, y: e.clientY, moved: false, cx: H.MAPV.cx, cz: H.MAPV.cz }; try { bm.setPointerCapture(e.pointerId); } catch {} });
  bm.addEventListener("pointermove", (e) => {
    if (!drag) return; const r = bm.getBoundingClientRect(), dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    if (Math.hypot(dx, dy) > 8) drag.moved = true;
    if (drag.moved) H.mapPan(drag.cx - (dx / r.width) * H.MAPV.span, drag.cz - (dy / r.height) * H.MAPV.span);
  });
  bm.addEventListener("pointerup", (e) => {
    const d = drag; drag = null; if (!d || d.moved) return;
    const p = H.mapToWorld(e), ic = H.nearestIcon(p.x, p.z, H.MAPV.span / 40);
    GM.setWaypoint(ic ? { x: ic.x, z: ic.z, name: ic.name } : { x: p.x, z: p.z, name: "the map pin" });
    closeMap();
  });
  bm.addEventListener("pointercancel", () => { drag = null; });
  bm.addEventListener("wheel", (e) => { e.preventDefault(); const p = H.mapToWorld(e); H.mapZoom(e.deltaY > 0 ? 1.25 : 0.8, p.x, p.z); }, { passive: false });
  $("mapIn").addEventListener("click", () => { SFX.click(); H.mapZoom(0.7); });
  $("mapOut").addEventListener("click", () => { SFX.click(); H.mapZoom(1.45); });
}
