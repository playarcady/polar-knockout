/* The computer player, for two-player games. It never sees your aims: it only guesses what you might do. */
import { noAims, copy, playRound, alive, tidyAim, onIce, SHRINK } from './physics.js';

export const LEVELS = {
  easy:   { shots: 4,  guesses: 0, passes: 1, wobble: 0.3 },
  medium: { shots: 20, guesses: 0, passes: 1, wobble: 0.07 },
  hard:   { shots: 48, guesses: 4, passes: 2, wobble: 0 },
};

/* how much room there is between a penguin and next round's edge, up to 40 */
function room(p, h, corner) {
  let r = 0;
  while (r < 40 && onIce(p.x, p.y, h - r - 4, corner)) r += 4;
  return r;
}
function score(s, me) {
  let v = 12 * (alive(s, me) - alive(s, 1 - me));
  if (!alive(s, 1 - me)) v += alive(s, me) ? 60 : 0;
  if (!alive(s, me)) v -= 60;
  for (const p of s.p) if (p.alive) v += (p.team === me ? 1 : -1) * room(p, s.h - SHRINK, s.corner) * 0.06;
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

async function improve(s, team, replies, shots, passes, rnd, breathe) {
  const aims = noAims(s);
  const value = a => {
    let sum = 0, worst = Infinity;
    for (const r of replies) {
      const v = score(playRound(copy(s), team ? [r, a] : [a, r], 1 / 120), team);
      sum += v; worst = Math.min(worst, v);
    }
    return sum / replies.length * 0.8 + worst * 0.2;
  };
  let best = value(aims);
  for (let pass = 0; pass < passes; pass++) for (let i = 0; i < s.each; i++) {
    const body = team * s.each + i;
    if (!s.p[body].alive) continue;
    for (const idea of ideas(s, body, shots, rnd)) {
      const old = aims[i]; aims[i] = idea;
      const v = value(aims);
      if (v > best + 1e-6) best = v; else aims[i] = old;
      await breathe();
    }
  }
  return aims;
}

export async function plan(state, team, level, rnd = Math.random) {
  const L = LEVELS[level] || LEVELS.medium, s = copy(state);
  let last = performance.now();
  const breathe = async () => { if (performance.now() - last > 9) { await new Promise(r => setTimeout(r)); last = performance.now(); } };
  const replies = [noAims(s)];
  for (let g = 0; g < L.guesses; g++) replies.push(await improve(s, 1 - team, [noAims(s)], 14, 1, rnd, breathe));
  const aims = await improve(s, team, replies, L.shots, L.passes, rnd, breathe);
  return aims.map(([x, y]) => {
    const t = (rnd() + rnd() - 1) * L.wobble * 2, k = 1 + (rnd() * 2 - 1) * L.wobble, c = Math.cos(t), n = Math.sin(t);
    return tidyAim([(x * c - y * n) * k, (x * n + y * c) * k]);
  });
}
