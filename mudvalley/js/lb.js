// MUD VALLEY RP: 🏆 live leaderboards for EVERY player: 💰 most money and 🏍️ longest wheelie.
// Signed-in players send their money (when it changes, at most every 8 s) and every wheelie over 2 s. The relay checks
// the sign-in token, so the name on the board is the real account name. The phone's Leaderboards app refreshes every
// 3 seconds while it's open (that's the "live" part). Playing signed out = you can see the boards but you're not on them.
import { RELAY, account } from "/create/js/net.js";
import { S } from "./save.js";

let sentMoney = -1, sendT = 0, best = null, lastGet = 0, getting = null;
export const lbData = () => best;

function post(body) {
  const a = account(); if (!a) return;
  fetch(RELAY + "/mv/lb", { method: "POST", body: JSON.stringify({ t: a.t, ...body }) }).catch(() => {});
}
// every step (main.js): your money, when it changed
export function lbTick(dt) {
  sendT -= dt; if (sendT > 0) return; sendT = 8;
  const m = Math.floor(S.money); if (m === sentMoney || !account()) return;
  sentMoney = m; post({ money: m });
}
// you came down from a wheelie (seconds)
export function lbWheelie(sec) {
  if (!(sec > 2)) return;
  S.bestWheelie = Math.max(S.bestWheelie || 0, sec);
  post({ wheelie: Math.round(sec * 10) / 10, money: Math.floor(S.money) }); sentMoney = Math.floor(S.money);
}
// the boards (cached for 2.5 s). Calls back with { money: [{n, v}], wheelie: [{n, v}] } or null
export function lbFetch(cb) {
  if (best && performance.now() - lastGet < 2500) return cb(best);
  if (getting) { getting.push(cb); return; }
  getting = [cb];
  fetch(RELAY + "/mv/lb", { cache: "no-store" }).then((r) => r.json()).then((r) => { if (r && r.ok) { best = r; lastGet = performance.now(); } }).catch(() => {})
    .finally(() => { const g = getting; getting = null; for (const f of g) f(best); });
}
export const lbMe = () => { const a = account(); return a ? a.u.toLowerCase() : ""; };
