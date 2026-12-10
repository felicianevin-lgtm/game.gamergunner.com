// MUD VALLEY RP: what is saved in this browser. Your money, your rides (and their upgrades + where you parked them),
// trailers, houses, best race times and stats.
import { newCar } from "./vehicles.js";
import { HOUSES } from "./layout.js";
import { account } from "/create/js/net.js";

// Every GunnerVerse account has its OWN save (keyed by its sign-in name, not the name shown on the front), so a
// different account starts fresh. Playing signed out uses the old "gv_mudvalley" save (the guest save), and that one
// is never copied into an account.
const ACC = (() => { const a = account(); return a ? a.u.toLowerCase() : ""; })();
const KEY = ACC ? "gv_mudvalley:" + ACC : "gv_mudvalley";
export const saveOwner = () => ACC;
export const START_MONEY = 800;
// bump this to set EVERYONE's money back to START_MONEY once, the next time they load the game
// (1 = Dec 10 2026: the big money reset)
const MONEY_RESET = 1;

function fresh() {
  const truck = newCar("pickup", 1); Object.assign(truck, { x: -94, z: 32, yaw: Math.PI });
  return {
    v: 2, money: START_MONEY, moneyReset: MONEY_RESET, cars: [truck], trailers: [], houses: ["lot"], home: "lot", nextId: 2,
    driving: 1, px: -90, pz: 24, best: {}, wins: {}, stats: { jobs: 0, earned: 0, races: 0, bigAir: 0, played: 0, robberies: 0, stolen: 0, busted: 0, arrests: 0, fish: 0 }, intro: false, muted: false,
    // careers: "civ" (civilian), "robber" or "cop"
    role: "civ", gear: {}, blasters: [], blaster: null, rods: [], rod: null, equip: "none", loot: 0, wanted: 0,
    cop: { joined: false, arrests: 0, spikes: 3, car: "cruiser", interceptor: false },
    fish: [], fishLog: {},
    backpack: [], // stuff you picked up (npcs.js ITEMS: {id, v}); sell it at a Pawn Shop
    chatOn: true, chatV: 2, // typing to friends in a lobby (filtered by the relay; can be turned off in Settings)
  };
}
export const S = load();
function load() {
  let s = fresh();
  try {
    const j = JSON.parse(localStorage.getItem(KEY) || "null");
    // (version 1 saves are from before the big update: they load fine, the new stuff just starts empty)
    if (j && typeof j === "object" && (j.v === 1 || j.v === 2)) s = { ...s, ...j, v: 2, stats: { ...s.stats, ...(j.stats || {}) }, best: { ...(j.best || {}) }, wins: { ...(j.wins || {}) }, cop: { ...s.cop, ...(j.cop || {}) }, gear: { ...(j.gear || {}) }, fishLog: { ...(j.fishLog || {}) } };
  } catch {}
  if (!["civ", "robber", "cop"].includes(s.role)) s.role = "civ";
  for (const k of ["blasters", "rods", "fish", "backpack"]) if (!Array.isArray(s[k])) s[k] = [];
  s.loot = Math.max(0, Math.floor(+s.loot || 0)); s.wanted = 0; // (the cops forget about you when you leave the game)
  if (s.role === "cop" && !s.cop.joined) s.role = "civ";
  if (s.chatV !== 2) { s.chatOn = true; s.chatV = 2; } // (Nov 2026: typing is on for everyone by default)
  if (!Array.isArray(s.cars) || !s.cars.length) s.cars = fresh().cars;
  if (!Array.isArray(s.trailers)) s.trailers = [];
  if (!s.parts || typeof s.parts !== "object" || Array.isArray(s.parts)) s.parts = {}; // (car parts you own: id -> how many)
  if (!Array.isArray(s.cart)) s.cart = []; // (the SkyDrop app's shopping cart)
  if (!Array.isArray(s.drops)) s.drops = [];
  if (!s.camp || typeof s.camp !== "object") s.camp = {}; // (camping gear: have = id -> how many in your bag, set = set up in the world)
  if (!s.camp.have || typeof s.camp.have !== "object") s.camp.have = {};
  if (!Array.isArray(s.camp.set)) s.camp.set = [];
  if (!s.outfit || typeof s.outfit !== "object") s.outfit = {}; // (clothes you wear: character.js setOutfit)
  if (!Array.isArray(s.closet)) s.closet = []; // (clothing styles you bought: "top1", "hat2"...) // (delivery boxes on the ground you haven't opened yet)
  if (!Array.isArray(s.houses) || !s.houses.includes("lot")) s.houses = ["lot", ...(Array.isArray(s.houses) ? s.houses : [])];
  s.money = Math.max(0, Math.floor(+s.money || 0));
  if (s.moneyReset !== MONEY_RESET) { s.money = START_MONEY; s.moneyReset = MONEY_RESET; try { localStorage.setItem(KEY, JSON.stringify(s)); } catch {} }
  return s;
}
export function save() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch {} }
export function wipe() { try { localStorage.removeItem(KEY); } catch {} }
export const uid = () => S.nextId++;
// garage room: your best house decides how many vehicles you can own
// every house you own adds its garage room (own them all = room for a LOT of rides)
export const slots = () => S.houses.reduce((n, id) => n + (HOUSES.find((h) => h.id === id) || HOUSES[0]).slots, 0);
export const carByUid = (u) => S.cars.find((c) => c.uid === u);
export function pay(n) { S.money += Math.round(n); S.stats.earned += Math.max(0, Math.round(n)); }
export function spend(n) { if (S.money < n) return false; S.money -= n; return true; }
export const money = (n) => "$" + Math.floor(n).toLocaleString("en-US");
