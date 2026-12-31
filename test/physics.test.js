import test from 'node:test';
import assert from 'node:assert/strict';
import * as G from '../js/physics.js';
import { SHAPES, area, BIG, LEAST_ICE, iceberg, onIce, holeAt } from '../js/shapes.js';
import { plan } from '../js/ai.js';

const near = (a, b, e, m) => assert.ok(Math.abs(a - b) <= e, `${m || ''} ${a} vs ${b}`);
const body = (x, y, team) => ({ x, y, vx: 0, vy: 0, team, alive: true });
const lone = (...p) => ({ round: 0, h: 100, ice: iceberg('square', 2), players: 2, each: 4, men: [], slick: [], p });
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
      assert.ok(onIce(s.p[i].x, s.p[i].y, G.START - 24, s.ice));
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
      assert.ok(onIce(p.x, p.y, G.START - 23.999, s.ice));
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

test('every shape matches when turned from seat to seat, fits the screen, and is wide enough to stand on', () => {
  for (const shape of SHAPES) for (const n of [2, 3, 4]) for (let k = 0; k < (shape === 'random' ? 200 : 1); k++) {
    const ice = iceberg(shape, n, G.random(k)), t = 2 * Math.PI / n, r = G.random(k + 1);
    assert.ok(ice.p.every(([x, y]) => Math.abs(x) <= BIG + 1e-9 && Math.abs(y) <= BIG + 1e-9));
    assert.ok(Math.sqrt(ice.near) > 0.3, shape + n + ' ' + Math.sqrt(ice.near));
    const room = area(ice.p) - Math.PI * ice.hole * ice.hole, square = area(iceberg('square', 2).p);
    assert.ok(room >= LEAST_ICE && room <= square && room > 0.83 * square, shape + n + ' starts with ' + Math.round(room / square * 100) + '% of the square');
    let differ = 0;
    for (let q = 0; q < 400; q++) {
      const x = r() * 240 - 120, y = r() * 240 - 120;
      const [u, v] = ice.flip ? [x * ice.flip[0] + y * ice.flip[1], x * ice.flip[1] - y * ice.flip[0]] : [x * Math.cos(t) - y * Math.sin(t), x * Math.sin(t) + y * Math.cos(t)];
      if (onIce(x, y, 100, ice) !== onIce(u, v, 100, ice)) differ++;
      if (shape !== 'ring' && onIce(x, y, 93, ice)) assert.ok(onIce(x, y, 100, ice), 'shrunken ice lies within the old ice');
    }
    assert.equal(differ, 0, shape + n);
  }
});

test('every shape gives fair, safe starts for two, three and four, and every game ends', () => {
  const r = G.random(6);
  for (const shape of SHAPES) for (const n of [2, 3, 4]) for (let seed = 0; seed < (shape === 'random' ? 300 : 40); seed++) {
    const s = G.newGame(seed, n, shape), e = s.each, t = 2 * Math.PI / n;
    s.p.forEach((p, i) => {
      const q = s.p[(i + e) % s.p.length];
      const f = s.ice.flip;
      near(q.x, f ? p.x * f[0] + p.y * f[1] : p.x * Math.cos(t) - p.y * Math.sin(t), 1e-9); near(q.y, f ? p.x * f[1] - p.y * f[0] : p.x * Math.sin(t) + p.y * Math.cos(t), 1e-9);
      assert.ok(onIce(p.x, p.y, G.START, s.ice) && onIce(p.x, p.y, G.START - G.SHRINK, s.ice), 'nobody is lost to the first shrink');
      for (let j = 0; j < i; j++) assert.ok(Math.hypot(p.x - s.p[j].x, p.y - s.p[j].y) >= 2 * G.R + 5.999);
    });
    const again = G.newGame(seed, n, shape); assert.deepEqual(again, s);
    while (G.result(s) === null) { G.playRound(s, Array.from({ length: n }, () => rndAims(r))); assert.ok(s.round < 16); }
  }
});

test('no seat has an advantage on a random shape, turned or mirrored', () => {
  const r = G.random(8);
  let mirrored = 0;
  for (let seed = 0; seed < 400; seed++) {
    const s = G.newGame(seed, 2, 'random'), t = G.newGame(seed, 2, 'random'), f = s.ice.flip; if (f) mirrored++;
    /* swap the players: each penguin gets the matching slide of its opposite number */
    const other = (x, y) => f ? [x * f[0] + y * f[1], x * f[1] - y * f[0]] : [-x, -y];
    G.launch(s, [rndAims(r), rndAims(r)]);
    t.p.forEach((p, i) => { const q = s.p[(i + 4) % 8]; [p.vx, p.vy] = other(q.vx, q.vy); });
    while (G.step(s)); while (G.step(t));
    s.p.forEach((p, i) => { const q = t.p[(i + 4) % 8], [x, y] = other(p.x, p.y); assert.equal(p.alive, q.alive, 'seed ' + seed); near(q.x, x, 1e-3, 'seed ' + seed); near(q.y, y, 1e-3, 'seed ' + seed); });
  }
  assert.ok(mirrored > 100 && mirrored < 220);
});

test('a snowman soaks up the hit and stays put, and slows a penguin that brushes past', () => {
  const s = { ...lone(body(-60, 0, 0), body(0, 80, 1)), men: [{ x: 0, y: 0, alive: true, hits: 0 }] };
  let bumps = 0;
  G.launch(s, aims([1000, 0]));
  while (G.step(s, G.STEP, k => { if (k === 'bump') bumps++; }));
  assert.equal(bumps, 1); assert.ok(s.p[0].x <= -(G.R + G.M) && s.p[0].x > -(G.R + G.M) - 3, 'all but stopped'); assert.deepEqual(s.men[0], { x: 0, y: 0, alive: true, hits: 1 });
  const go = men => { const q = { ...lone(body(-60, 16, 0), body(0, 80, 1)), men }; G.launch(q, aims([1000, 0])); while (G.step(q)); return q.p[0].x; };
  const free = go([]), brushed = go([{ x: 0, y: 0, alive: true, hits: 0 }]);
  assert.ok(brushed > 0 && brushed < free - 5, 'brushed past, but slower: ' + brushed + ' against ' + free);
});

test('the second hard hit makes a snowman crumble, and gentle ones never do', () => {
  const at = (v, times) => {
    const s = { ...lone(body(-40, 0, 0), body(0, 80, 1)), men: [{ x: 0, y: 0, alive: true, hits: 0 }] }; let smashed = 0;
    for (let k = 0; k < times; k++) {
      s.p[0].x = -(G.R + G.M) - 0.01; s.p[0].y = 0; s.p[0].vx = v; s.p[0].vy = 0;
      while (G.step(s, G.STEP, q => { if (q === 'smash') smashed++; }));
    }
    return [s.men[0].hits, s.men[0].alive, smashed, s.p[0].x < 0];
  };
  assert.deepEqual(at(60, 1), [1, true, 0, true]); assert.deepEqual(at(60, 2), [2, false, 1, true]);
  assert.deepEqual(at(G.HARD - 5, 6), [0, true, 0, true]);
});

test('snowmen are fair, spaced, fall in with the ice, and every game still ends', () => {
  const r = G.random(12); let slow = 0;
  for (const shape of SHAPES) for (const n of [2, 3, 4]) for (let seed = 0; seed < 120; seed++) {
    const t0 = performance.now(), s = G.newGame(seed, n, shape, 'both'), a = 2 * Math.PI / n, f = s.ice.flip; slow = Math.max(slow, performance.now() - t0);
    const next = (x, y) => f ? [x * f[0] + y * f[1], x * f[1] - y * f[0]] : [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a)];
    assert.equal(s.men.length, n); assert.equal(s.slick.length, n); assert.equal(G.newGame(seed, n, shape).men.length, 0);
    for (const [list, e] of [[s.p, s.each], [s.men, 1], [s.slick, 1]]) list.forEach((p, i) => { const q = list[(i + e) % list.length], [x, y] = next(p.x, p.y); near(q.x, x, 1e-9); near(q.y, y, 1e-9); });
    s.men.forEach((m, i) => {
      for (const p of s.p) assert.ok(Math.hypot(p.x - m.x, p.y - m.y) >= G.R + G.M + 3.999);
      for (let j = 0; j < i; j++) assert.ok(Math.hypot(m.x - s.men[j].x, m.y - s.men[j].y) >= 2 * G.R + 2 * G.M + 3.999);
    });
    while (G.result(s) === null) {
      let e = Infinity, ticks = 0; G.launch(s, Array.from({ length: n }, () => rndAims(r)));
      for (let moving = true; moving;) { moving = G.step(s); const now = s.p.reduce((v, p) => v + p.vx * p.vx + p.vy * p.vy, 0); if (!s.slick.length) assert.ok(now <= e + 1e-6); e = now; assert.ok(++ticks < 240 * 20, 'everyone stops'); }
      if (G.result(s) === null) G.shrink(s); else s.round++;
      assert.ok(s.round < 16);
    }
  }
  assert.ok(slow < 60, 'slowest start ' + slow);
  for (const shape of SHAPES) {
    const s = G.newGame(3, 4, shape, 'men'); let sank = 0;
    while (s.h > 0) G.shrink(s, k => { if (k === 'topple') sank++; });
    assert.equal(sank, 4); assert.ok(s.men.every(m => !m.alive));
  }
});

test('obstacles are snowmen, slippery patches or both, about equally often', () => {
  const n = { men: 0, slick: 0, both: 0 };
  for (let seed = 0; seed < 600; seed++) { const s = G.newGame(seed, 2, 'square', true); n[s.men.length ? s.slick.length ? 'both' : 'men' : 'slick']++; assert.ok(s.men.length || s.slick.length); }
  for (const k in n) assert.ok(n[k] > 150, k + ' ' + n[k]);
  const plain = G.newGame(5, 2, 'square'); assert.equal(plain.men.length + plain.slick.length, 0);
});

test('slippery patches are matched, clear of the edge, and speed a penguin up', () => {
  for (const shape of SHAPES) for (const n of [2, 3, 4]) for (let seed = 0; seed < 60; seed++) {
    const s = G.newGame(seed, n, shape, 'slick'), t = 2 * Math.PI / n, f = s.ice.flip;
    for (const q of s.slick) for (const [x, y] of q.p) assert.ok(onIce(x, y, 95, s.ice) && Math.hypot(x - q.x, y - q.y) <= q.r + 1e-9);
    s.slick.forEach((q, i) => q.p.forEach(([x, y], j) => { const [u, v] = f ? [x * f[0] + y * f[1], x * f[1] - y * f[0]] : [x * Math.cos(t) - y * Math.sin(t), x * Math.sin(t) + y * Math.cos(t)], w = s.slick[(i + 1) % n].p[j]; near(w[0], u, 1e-9); near(w[1], v, 1e-9); }));
  }
  const box = [{ x: -20, y: 0, r: 30, p: [[-35, -15], [-5, -15], [-5, 15], [-35, 15]] }];
  const go = (slick, aim) => { const s = { ...lone(body(-60, 0, 0), body(0, 80, 1)), slick }; let into = 0, out = 0; G.launch(s, aims([aim, 0])); while (G.step(s)) { if (s.p[0].x < -35) into = s.p[0].vx; if (s.p[0].x < -5) out = s.p[0].vx; } return [s.p[0].x, into, out]; };
  near(go([], 600)[0], 0, 0.5);
  const [end, into, out] = go(box, 600); assert.ok(out > into + 10, `in at ${into}, out at ${out}`); assert.ok(end > 35, 'and farther: ' + end);
  assert.ok(go(box, 1150)[2] <= G.TOP);
});

test('obstacles take up the same share of any iceberg, and patches shrink with it', () => {
  const size = p => Math.abs(p.reduce((t, [x, y], i) => { const [u, v] = p[(i + 1) % p.length]; return t + x * v - u * y; }, 0)) / 2;
  for (const shape of SHAPES) for (const n of [2, 3, 4]) for (const kind of ['slick', 'both']) for (let seed = 0; seed < 25; seed++) {
    const s = G.newGame(seed, n, shape, kind), hole = holeAt(s.ice, 100), ice = size(s.ice.p) * 1e4 - Math.PI * hole * hole;
    near((s.slick.reduce((t, q) => t + size(q.p), 0) + s.men.length * Math.PI * G.M * G.M) / ice, G.BUSY, 1e-4);
  }
  const s = { ...lone(), slick: [{ x: 10, y: 0, r: 30, p: [[-10, -20], [30, -20], [30, 20], [-10, 20]] }] };
  assert.ok(G.slippery(s, 28, 0)); s.h = 50; assert.ok(!G.slippery(s, 28, 0)); assert.ok(G.slippery(s, 18, 0)); s.h = 0; assert.ok(!G.slippery(s, 10, 0));
});

test('a penguin hangs on a little way past the edge, all the way round, and then falls', () => {
  for (const shape of SHAPES) for (const h of [100, 72]) { const ice = iceberg(shape, 2, G.random(4)), n = ice.p.length;
    ice.p.forEach(([x, y], i) => { const [u, v] = ice.p[(i + 1) % n], dx = u - x, dy = v - y, l = Math.hypot(dx, dy); if (l * h < 1) return;
      const at = g => { const s = { ...lone(body((x + u) / 2 * h + dy / l * g, (y + v) / 2 * h - dx / l * g, 0), body(0, 30, 1)), h, ice }; G.step(s); return s.p[0].alive; };
      assert.ok(at(G.GRIP - 0.1)); if (shape === 'square') assert.ok(!at(G.GRIP + 0.1)); }); }
  const ring = iceberg('ring', 2), o = holeAt(ring, 100), at = x => { const s = { ...lone(body(x, 0, 0), body(0, 60, 1)), ice: ring }; G.step(s); return s.p[0].alive; };
  assert.ok(at(o - G.GRIP + 0.1)); assert.ok(!at(o - G.GRIP - 0.1));
});

test('no seat has an advantage with snowmen and slippery patches', () => {
  const r = G.random(13);
  for (const shape of SHAPES) for (let seed = 0; seed < 100; seed++) {
    const s = G.newGame(seed, 2, shape, 'both'), t = G.copy(s), f = s.ice.flip, other = (x, y) => f ? [x * f[0] + y * f[1], x * f[1] - y * f[0]] : [-x, -y];
    G.launch(s, [rndAims(r), rndAims(r)]);
    t.p.forEach((p, i) => { const q = s.p[(i + 4) % 8]; [p.vx, p.vy] = other(q.vx, q.vy); });
    while (G.step(s)); while (G.step(t));
    s.p.forEach((p, i) => { const q = t.p[(i + 4) % 8], [x, y] = other(p.x, p.y); assert.equal(p.alive, q.alive, shape + seed); near(q.x, x, 1e-3); near(q.y, y, 1e-3); });
  }
});

test('the hole in the ring is sea', () => {
  const s = { ...lone(body(50, 0, 0), body(-60, 0, 1)), ice: iceberg('ring', 2) };
  assert.ok(!onIce(0, 0, 100, s.ice)); assert.ok(holeAt(s.ice, 50) > holeAt(s.ice, 100));
  G.launch(s, aims([500, 0].map(v => -v))); while (G.step(s));
  assert.equal(s.p[0].alive, false);
});

test('the computer plays sensibly on every shape', async () => {
  let won = 0, games = 0, slow = 0;
  for (const shape of SHAPES) for (let k = 0; k < 8; k++) {
    const r = G.random(k + 100), s = G.newGame(k, 2, shape, k > 3), flip = k % 2;
    while (G.result(s) === null) {
      const t = performance.now(), A = await plan(s, flip, r), B = rndAims(r).map(([x, y]) => [x * 0.3, y * 0.3]).map(G.tidyAim);
      slow = Math.max(slow, performance.now() - t); G.playRound(s, flip ? [B, A] : [A, B]);
    }
    games++; const o = G.result(s); won += o === 'draw' ? 0.5 : o === flip ? 1 : 0;
  }
  console.log(`computer won ${won} of ${games}, slowest turn ${Math.round(slow)}ms`);
  assert.ok(won / games > 0.85);
});

test('files are tagged with the current version (if not: npm run stamp)', async () => {
  const { before, after } = await import('../stamp.mjs');
  assert.ok(before === after, 'run: npm run stamp');
});
