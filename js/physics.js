/* The rules and the physics, with no drawing and no browser.
   Online, both players run this on their own device and must get exactly the same answer,
   so it uses only + - * / and Math.sqrt (which every browser rounds the same way) and a fixed time step. */

import { iceberg, onIce, holds, holeAt, puddle, within, room, covers } from './shapes.js';

export const MOST = 4;          // players in one game
export const each = n => n === 2 ? 4 : 3;   // penguins per player
export const R = 10;            // penguin radius; the ice starts 200 across
export const M = 9;             // radius of a snowman
export const SOFT = 0.12;       // snow soaks up a hit: this is all the bounce there is
export const SLICK = 40;        // a slippery patch speeds a sliding penguin up by this much, units per second squared...
export const TOP = 135;         // ...up to this speed, just over the fastest launch
export const BUSY = 0.085;     // how much of the ice the obstacles take up: snowmen first, then patches fill what is left
export const GRIP = 4;          // how far past the edge a penguin's middle can go before it falls
export const HARD = 20;         // how fast a penguin must hit a snowman to dent it; the second such hit makes it crumble
export const START = 100;       // half the width of the ice at the start
export const SHRINK = 7;        // how much comes off each side after a round
export const FRICTION = 75;     // steady slowing on ice, units per second squared
export const BOUNCE = 0.85;     // 1 would be a perfect billiard-ball bounce
export const MAX_AIM = 115;     // the farthest a penguin can be sent
export const STEP = 1 / 240;

/* small seeded random numbers, so a game can be rebuilt from its seed */
export function random(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/* Random but fair: player 1 gets random spots, and everyone else gets the same spots turned evenly round the middle
   (or mirrored, where the ice is).
   Every distance to the edge and to an opponent is therefore the same for all. The ice itself
   matches when turned the same way (see shapes.js). */
const TURN = { 2: [-1, 0], 3: [-0.5, 0.8660254037844386], 4: [0, 1] };   // cosine and sine of one player's turn
export function newGame(seed, players = 2, shape = 'square', obstacles = false) {
  /* with obstacles on, a game gets snowmen, slippery patches or both; naming one asks for just that */
  const kind = obstacles === true ? ['men', 'slick', 'both'][Math.floor(random(seed ^ 0x2f6e2b1)() * 3)] : obstacles, some = k => kind === k || kind === 'both';
  const rnd = random(seed), gap = 2 * R + 6, n = each(players), mould = random(seed ^ 0x5bd1e995), safe = START - 24, [c, d] = TURN[players];
  const turns = (x, y) => {
    if (ice.flip) return [[x, y], [x * ice.flip[0] + y * ice.flip[1], x * ice.flip[1] - y * ice.flip[0]]];   /* mirrored ice, for two players: mirrored spots */
    const o = [[x, y]]; while (o.length < players) { const [a, b] = o[o.length - 1]; o.push([a * c - b * d, a * d + b * c]); } return o; };
  const apart = (a, b) => (a[0] - b[0]) * (a[0] - b[0]) + (a[1] - b[1]) * (a[1] - b[1]) >= gap * gap;
  let ice, hole;
  const clear = ([x, y]) => onIce(x, y, safe, ice) && x * x + y * y >= hole * hole;
  for (let go = 0; ; go++) {
    if (go % 30 === 0) { ice = iceberg(shape, players, mould); hole = ice.hole ? holeAt(ice, START) + 14 : 0; }   /* too cramped for everyone: another iceberg */
    const spots = [];
    for (let tries = 0; tries < 400 && spots.length < n; tries++) {
      const all = turns((rnd() * 2 - 1) * START, (rnd() * 2 - 1) * START);
      if (all.every(clear) && all.slice(1).every(q => apart(all[0], q)) && spots.every(o => o.every(q => apart(all[0], q)))) spots.push(all);
    }
    if (spots.length < n) continue;
    /* one snowman for each player, matched the same way, with room for a penguin to get past */
    let men = [];
    for (let tries = 0; some('men') && !men.length && tries < 200; tries++) {
      const all = turns((rnd() * 2 - 1) * START, (rnd() * 2 - 1) * START), far = (a, b, d) => (a[0] - b[0]) * (a[0] - b[0]) + (a[1] - b[1]) * (a[1] - b[1]) >= d * d;
      if (all.every(clear) && all.slice(1).every(q => far(all[0], q, 2 * M + 2 * R + 4)) && spots.every(o => o.every(q => far(all[0], q, M + R + 4)))) men = all.map(([x, y]) => ({ x, y, alive: true, hits: 0 }));
    }
    if (some('men') && !men.length) continue;
    /* one slippery patch for each player, matched the same way, clear of the edge, the snowmen and each other */
    let slick = [];
    const spare = (BUSY * room(ice, START) - men.length * 3.14159 * M * M) / players;
    for (let tries = 0; some('slick') && !slick.length && tries < 300; tries++) {
      const o = puddle(rnd), r = Math.sqrt(spare / covers(o)), all = turns((rnd() * 2 - 1) * START, (rnd() * 2 - 1) * START), gapped = (a, x, y, d) => (a[0] - x) * (a[0] - x) + (a[1] - y) * (a[1] - y) >= d * d;
      if (!all.every(clear) || !all.slice(1).every(q => gapped(all[0], q[0], q[1], 2 * r + 4)) || !men.every(m => gapped(all[0], m.x, m.y, r + M))) continue;
      const seats = o.map(([x, y]) => turns(all[0][0] + x * r, all[0][1] + y * r));
      if (seats.every(o => onIce(o[0][0], o[0][1], START - 6, ice))) slick = all.map(([x, y], t) => ({ x, y, r, p: seats.map(o => o[t]) }));
    }
    if (some('slick') && !slick.length) continue;
    const p = [];
    for (let team = 0; team < players; team++) for (const o of spots) p.push({ x: o[team][0], y: o[team][1], vx: 0, vy: 0, team, alive: true });
    return { round: 0, h: START, shape, ice, players, each: n, p, obstacles, men, slick };
  }
}

export const copy = s => ({ ...s, p: s.p.map(p => ({ ...p })), men: s.men.map(m => ({ ...m })) });
export const alive = (s, team) => s.p.reduce((n, p) => n + (p.alive && p.team === team ? 1 : 0), 0);
export const standing = s => Array.from({ length: s.players }, (_, t) => t).filter(t => alive(s, t));

/* An aim is [dx, dy] in whole tenths of a unit: where the penguin would stop if it hit nothing. */
export function tidyAim(a) {
  const whole = v => Number.isFinite(+v) ? Math.max(-1e6, Math.min(1e6, Math.round(+v))) : 0;
  let x = whole(a?.[0]), y = whole(a?.[1]);
  const len = Math.sqrt(x * x + y * y), max = MAX_AIM * 10;
  if (len > max) { x = Math.trunc(x * max / len); y = Math.trunc(y * max / len); }
  return [x, y];
}
export const noAims = s => Array.from({ length: s.each }, () => [0, 0]);

/* everyone sets off at once; aims holds one list for each player */
export function launch(s, aims) {
  s.p.forEach((p, i) => {
    const [ax, ay] = tidyAim(aims[p.team]?.[i % s.each]);
    const x = ax / 10, y = ay / 10, d = Math.sqrt(x * x + y * y);
    p.vx = p.vy = 0;
    if (!p.alive || d === 0) return;
    const v = Math.sqrt(2 * FRICTION * d);   // just enough speed to slide that far
    p.vx = x / d * v; p.vy = y / d * v;
  });
}

/* is this spot on a slippery patch? patches shrink where they are, along with the ice */
export const slippery = (s, x, y) => s.h > 0 && s.slick.some(q => {
  const u = (x - q.x) * START / s.h, v = (y - q.y) * START / s.h;
  return u * u + v * v <= q.r * q.r && within(q.p, q.x + u, q.y + v);
});

/* move everything on by one tick; tells `on` about hits and falls; returns whether anything still moves */
export function step(s, dt = STEP, on) {
  const P = s.p;
  let moving = false;
  for (const p of P) {
    if (!p.alive) continue;
    const v = Math.sqrt(p.vx * p.vx + p.vy * p.vy);
    if (v === 0) continue;
    const w = slippery(s, p.x, p.y) ? Math.max(v, Math.min(TOP, v + SLICK * dt)) : Math.max(0, v - FRICTION * dt), mid = (v + w) / 2 * dt / v;
    p.x += p.vx * mid; p.y += p.vy * mid;
    p.vx *= w / v; p.vy *= w / v;
    if (w > 0) moving = true;
  }
  const hits = [];
  for (let i = 0; i < P.length; i++) if (P[i].alive) for (let j = i + 1; j < P.length; j++) {
    if (!P[j].alive) continue;
    const dx = P[j].x - P[i].x, dy = P[j].y - P[i].y, q = dx * dx + dy * dy;
    if (q >= 4 * R * R) continue;
    const d = Math.sqrt(q), nx = d ? dx / d : 1, ny = d ? dy / d : 0;
    hits.push({ i, j, nx, ny, deep: 2 * R - d, v: (P[i].vx - P[j].vx) * nx + (P[i].vy - P[j].vy) * ny });
  }
  hits.sort((a, b) => b.v - a.v);            // hardest first, so the order of the list doesn't matter
  for (const { i, j, nx, ny, deep } of hits) {
    const a = P[i], b = P[j];
    a.x -= nx * deep / 2; a.y -= ny * deep / 2; b.x += nx * deep / 2; b.y += ny * deep / 2;
    const v = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny;
    if (v <= 0) continue;
    const k = v * (1 + BOUNCE) / 2;          // equal weights
    a.vx -= k * nx; a.vy -= k * ny; b.vx += k * nx; b.vy += k * ny;
    moving = true;
    on?.('hit', { i, j, v, x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
  }
  /* snowmen stay put and soak up the hit: a penguin that runs straight in all but stops, and one that brushes past is slowed.
     The first hard hit dents the snowman, the second makes it crumble */
  for (let i = 0; i < P.length; i++) if (P[i].alive) for (let m = 0; m < s.men.length; m++) {
    const p = P[i], o = s.men[m], dx = p.x - o.x, dy = p.y - o.y, q = dx * dx + dy * dy;
    if (!o.alive || q >= (R + M) * (R + M)) continue;
    const d = Math.sqrt(q), nx = d ? dx / d : 1, ny = d ? dy / d : 0, v = p.vx * nx + p.vy * ny;
    p.x = o.x + nx * (R + M); p.y = o.y + ny * (R + M);
    if (v >= 0) continue;
    const tx = p.vx - v * nx, ty = p.vy - v * ny, t = Math.sqrt(tx * tx + ty * ty), keep = t ? Math.max(0, t + 0.6 * v) / t : 0;   /* v is below 0 here */
    p.vx = tx * keep - SOFT * v * nx; p.vy = ty * keep - SOFT * v * ny; moving = true;
    if (-v >= HARD) o.hits++;
    on?.('bump', { i, m, v: -v });
  }
  s.men.forEach((o, m) => { if (o.alive && o.hits > 1) { o.alive = false; on?.('smash', { m, x: o.x, y: o.y }); } });   // after everyone has bounced, so the order of the list doesn't matter
  sink(s, on);
  return moving;
}

function sink(s, on) {
  s.p.forEach((p, i) => {
    if (p.alive && !holds(p.x, p.y, s.h, s.ice, GRIP)) { p.alive = false; on?.('fall', { i, x: p.x, y: p.y, vx: p.vx, vy: p.vy }); }
  });
  s.men.forEach((o, m) => { if (o.alive && !holds(o.x, o.y, s.h, s.ice, GRIP)) { o.alive = false; on?.('topple', { m, x: o.x, y: o.y, vx: 0, vy: 0 }); } });
}

/* the edge breaks off, taking anyone standing on it */
export function shrink(s, on) {
  s.h = Math.max(0, s.h - SHRINK);
  s.round++;
  sink(s, on);
}

/* null while the game goes on, else the winner's number, or 'draw' */
export function result(s) {
  const left = standing(s);
  return left.length > 1 ? null : left.length ? left[0] : 'draw';
}

/* a whole round at once: used by the computer player, for rejoining, and by the tests */
export function playRound(s, aims, dt = STEP) {
  launch(s, aims);
  while (step(s, dt));
  if (result(s) === null) shrink(s); else s.round++;
  return s;
}
