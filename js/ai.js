/* The computer player, for two-player games. It never sees your aims: it only guesses what you might do. */
import { noAims, copy, playRound, alive, tidyAim, SHRINK } from './physics.js';
import { onIce } from './shapes.js';

const SHOTS = 20, WOBBLE = 0.07;   // shots tried for each penguin, and how far its hand slips

/* how much room there is between a penguin and next round's edge, up to 40 */
function room(p, h, ice) {
  let r = 0;
  while (r < 40 && onIce(p.x, p.y, h - r - 4, ice)) r += 4;
  return r;
}
function score(s, me) {
  let v = 12 * (alive(s, me) - alive(s, 1 - me));
  if (!alive(s, 1 - me)) v += alive(s, me) ? 60 : 0;
  if (!alive(s, me)) v -= 60;
  for (const p of s.p) if (p.alive) v += (p.team === me ? 1 : -1) * room(p, s.h - SHRINK, s.ice) * 0.06;
  return v;
}

function ideas(s, i, n, rnd) {
  const me = s.p[i], out = [];
  for (const e of s.p) {
    if (!e.alive || e.team === me.team) continue;
    const dx = e.x - me.x, dy = e.y - me.y, d = Math.hypot(dx, dy), a = Math.atan2(dy, dx);
    for (const push of [35, 70, 120]) for (const off of [0, -0.09, 0.09]) {
      const t = a + off * Math.min(1.5, 60 / d), l = d + push;
      out.push([Math.cos(t) * l * 10, Math.sin(t) * l * 10]);
    }
  }
  out.push([-me.x * 5, -me.y * 5], [-me.x * 9, -me.y * 9]);
  for (let k = 0; k < 8; k++) { const t = rnd() * 7, l = 200 + rnd() * 900; out.push([Math.cos(t) * l, Math.sin(t) * l]); }
  for (let k = out.length - 1; k > 0; k--) { const j = Math.floor(rnd() * (k + 1)); [out[k], out[j]] = [out[j], out[k]]; }
  return out.slice(0, n).map(tidyAim);
}

export async function plan(state, team, rnd = Math.random) {
  const s = copy(state), aims = noAims(s), still = noAims(s);
  let last = performance.now();
  const value = a => score(playRound(copy(s), team ? [still, a] : [a, still], 1 / 120), team);
  let best = value(aims);
  for (let i = 0; i < s.each; i++) {
    const body = team * s.each + i;
    if (!s.p[body].alive) continue;
    for (const idea of ideas(s, body, SHOTS, rnd)) {
      const old = aims[i]; aims[i] = idea;
      const v = value(aims);
      if (v > best + 1e-6) best = v; else aims[i] = old;
      if (performance.now() - last > 9) { await new Promise(r => setTimeout(r)); last = performance.now(); }
    }
  }
  return aims.map(([x, y]) => {
    const t = (rnd() + rnd() - 1) * WOBBLE * 2, k = 1 + (rnd() * 2 - 1) * WOBBLE, c = Math.cos(t), n = Math.sin(t);
    return tidyAim([(x * c - y * n) * k, (x * n + y * c) * k]);
  });
}
