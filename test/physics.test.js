import test from 'node:test';
import assert from 'node:assert/strict';
import * as G from '../js/physics.js';
import { plan } from '../js/ai.js';

const near = (a, b, e, m) => assert.ok(Math.abs(a - b) <= e, `${m || ''} ${a} vs ${b}`);
const body = (x, y, team) => ({ x, y, vx: 0, vy: 0, team, alive: true });
const lone = (...p) => ({ round: 0, h: 100, corner: 0.45, players: 2, each: 4, p });
const aims = (...a) => [a, []];
const rndAims = r => Array.from({ length: 4 }, () => G.tidyAim([(r() * 2 - 1) * 1700, (r() * 2 - 1) * 1700]));

test('starts are random, spaced out, safe and exactly mirrored', () => {
  const seen = new Set();
  for (let seed = 0; seed < 3000; seed++) {
    const s = G.newGame(seed);
    assert.equal(s.p.length, 8);
    seen.add(s.p[0].x);
    for (let i = 0; i < 4; i++) {
      assert.equal(s.p[i].x, -s.p[i + 4].x); assert.equal(s.p[i].y, -s.p[i + 4].y);
      assert.ok(G.onIce(s.p[i].x, s.p[i].y, G.START - 24));
    }
    for (let i = 0; i < 8; i++) for (let j = 0; j < i; j++)
      assert.ok(Math.hypot(s.p[i].x - s.p[j].x, s.p[i].y - s.p[j].y) >= 2 * G.R + 6 - 1e-9);
  }
  assert.ok(seen.size > 2990);
});

test('a penguin that hits nothing stops where it was aimed', () => {
  for (const d of [5, 40, 90, 110]) {
    const s = lone(body(-70, 0, 0));
    G.launch(s, aims([d * 10, 0]));
    while (G.step(s));
    near(s.p[0].x, -70 + d, 0.05); near(s.p[0].y, 0, 1e-9);
  }
});

test('a hit passes momentum on and never adds energy', () => {
  const r = G.random(5);
  let hits = 0;
  for (let seed = 0; seed < 200; seed++) {
    const s = G.newGame(seed);
    G.launch(s, [rndAims(r), rndAims(r)]);
    let e = Infinity;
    for (let moving = true; moving;) {
      moving = G.step(s, G.STEP, k => { if (k === 'hit') hits++; });
      const now = s.p.reduce((n, p) => n + p.vx * p.vx + p.vy * p.vy, 0);
      assert.ok(now <= e + 1e-6); e = now;
    }
  }
  assert.ok(hits > 200);
  const s = lone(body(-30, 0, 0), body(0, 0, 1));
  s.p[0].vx = 100;
  while (s.p[1].vx === 0) G.step(s);
  assert.ok(s.p[0].vx < 10 && s.p[1].vx > 80, 'head on, the mover stops and the other goes');
});

test('aiming through an opponent near the edge knocks it in', () => {
  const s = lone(body(20, 0, 0), body(75, 0, 1));
  G.launch(s, aims([1000, 0]));
  while (G.step(s));
  assert.equal(s.p[1].alive, false); assert.equal(s.p[0].alive, true);
  assert.equal(G.result(s), 0);
});

test('mirrored aims give mirrored results: neither seat has an advantage', () => {
  const r = G.random(9);
  for (let seed = 0; seed < 300; seed++) {
    const a = rndAims(r), b = rndAims(r), neg = v => v.map(([x, y]) => [-x, -y]);
    const s = G.playRound(G.newGame(seed), [a, b]), t = G.playRound(G.newGame(seed), [neg(b), neg(a)]);
    for (let i = 0; i < 4; i++) {
      assert.equal(s.p[i].alive, t.p[i + 4].alive, 'seed ' + seed);
      near(s.p[i].x, -t.p[i + 4].x, 1e-3, 'seed ' + seed);
    }
  }
});

test('the same seed and aims always replay the same way', () => {
  const run = () => { const r = G.random(3), s = G.newGame(77); for (let k = 0; k < 6; k++) G.playRound(s, [rndAims(r), rndAims(r)]); return JSON.stringify(s); };
  assert.equal(run(), run());
});

test('ice shrinks a little each round, drops those on the rim, and every game ends', () => {
  const s = lone(body(98, 0, 0), body(0, 0, 0), body(0, 30, 1));
  G.playRound(s, []);
  assert.equal(s.h, 93); assert.equal(s.p[0].alive, false); assert.equal(s.p[1].alive, true);
  for (let seed = 0; seed < 50; seed++) {
    const g = G.newGame(seed);
    while (G.result(g) === null) { G.playRound(g, []); assert.ok(g.round < 16); }
  }
});

test('three and four player starts are turned evenly, spaced, safe, and finish with one winner or a draw', () => {
  const r = G.random(2);
  for (const n of [3, 4]) for (let seed = 0; seed < 400; seed++) {
    const s = G.newGame(seed, n), t = 2 * Math.PI / n;
    assert.equal(s.p.length, 3 * n);
    s.p.forEach((p, i) => {
      const q = s.p[(i + 3) % s.p.length];
      near(q.x, p.x * Math.cos(t) - p.y * Math.sin(t), 1e-9); near(q.y, p.x * Math.sin(t) + p.y * Math.cos(t), 1e-9);
      assert.ok(G.onIce(p.x, p.y, G.START - 23.999, s.corner));
      for (let j = 0; j < i; j++) assert.ok(Math.hypot(p.x - s.p[j].x, p.y - s.p[j].y) >= 2 * G.R + 5.999);
    });
    while (G.result(s) === null) { G.playRound(s, Array.from({ length: n }, () => rndAims(r))); assert.ok(s.round < 16); }
    const w = G.result(s); assert.ok(w === 'draw' ? G.standing(s).length === 0 : G.alive(s, w) > 0);
  }
});

test('turning everyone\'s aims with their seats turns the result: no seat has an advantage with four', () => {
  const r = G.random(4), turn = v => v.map(([x, y]) => [-y, x]);
  for (let seed = 0; seed < 200; seed++) {
    const a = Array.from({ length: 4 }, () => rndAims(r).slice(0, 3));
    const s = G.playRound(G.newGame(seed, 4), a), t = G.playRound(G.newGame(seed, 4), [turn(a[3]), turn(a[0]), turn(a[1]), turn(a[2])]);
    s.p.forEach((p, i) => assert.equal(p.alive, t.p[(i + 3) % 12].alive, 'seed ' + seed));
  }
});

test('bad or oversized aims are made safe', () => {
  assert.deepEqual(G.tidyAim(undefined), [0, 0]); assert.deepEqual(G.tidyAim(['x', NaN]), [0, 0]);
  assert.deepEqual(G.tidyAim([Infinity, 3]), [0, 3]);
  const [x, y] = G.tidyAim([9e5, 9e5]); assert.ok(Math.hypot(x, y) <= G.MAX_AIM * 10);
});

test('harder computer players beat easier ones', async () => {
  const match = async (a, b, n) => {
    let w = 0, rounds = 0;
    for (let k = 0; k < n; k++) {
      const r = G.random(k + 100), s = G.newGame(k), flip = k % 2;
      while (G.result(s) === null) { const A = await plan(s, flip, a, r), B = await plan(s, 1 - flip, b, r); G.playRound(s, flip ? [B, A] : [A, B]); }
      const o = G.result(s); w += o === 'draw' ? 0.5 : o === flip ? 1 : 0; rounds += s.round;
    }
    return { w: w / n, rounds: rounds / n };
  };
  const t = performance.now(), hm = await match('hard', 'medium', 60), me = await match('medium', 'easy', 40);
  console.log('hard v medium', hm, 'medium v easy', me, Math.round(performance.now() - t) + 'ms');
  assert.ok(hm.w > 0.5); assert.ok(me.w > 0.5);
});
