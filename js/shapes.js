/* The iceberg shapes. An outline is a list of points around the middle, scaled up by the half width of the ice. The square
   reaches from -1 to 1, and the others reach a little farther, up to BIG, so that they start with about as much ice.
   Every shape is matched between the players, turned or mirrored, so none of them favours anyone.
   Online, both players build it on their own device, so like physics.js this uses only + - * / and Math.sqrt. */
export const SHAPES = ['square', 'plus', 'ring', 'random'];
export const shapeName = (shape, players) => players === 3 && { square: 'Hexagon', plus: 'Propeller' }[shape] || shape[0].toUpperCase() + shape.slice(1);

const B = Math.sqrt(0.75);
const TWELVE = [[1, 0], [B, 0.5], [0.5, B], [0, 1], [-0.5, B], [-B, 0.5], [-1, 0], [-B, -0.5], [-0.5, -B], [0, -1], [0.5, -B], [B, -0.5]];
const at = (dirs, radius) => dirs.map(([x, y], i) => [x * radius(i), y * radius(i)]);

/* round off every corner of a polygon with a true arc, starting `cut` along each side (or halfway, if that is nearer) */
function rounded(v, cut, steps = 14) {
  const out = [];
  v.forEach((p, i) => {
    const way = q => { const dx = q[0] - p[0], dy = q[1] - p[1], l = Math.sqrt(dx * dx + dy * dy); return [dx / l, dy / l, l / 2]; };
    const a = way(v[(i + v.length - 1) % v.length]), b = way(v[(i + 1) % v.length]), t = Math.min(cut, a[2], b[2]);
    const w = Math.sqrt(Math.max(0, 1 - a[0] * b[0] - a[1] * b[1]) / 2);
    for (let k = 0; k <= steps; k++) {
      const q = k / steps, e = (1 - q) * (1 - q), m = 2 * q * (1 - q) * w, f = q * q, d = e + m + f;
      out.push([0, 1].map(j => (e * (p[j] + a[j] * t) + m * p[j] + f * (p[j] + b[j] * t)) / d));
    }
  });
  return out;
}

/* the arms of a plus, or of a propeller for three; w is half the width of an arm */
const arms = (n, w, cut) => {
  if (n !== 3) return rounded([[1, -w], [1, w], [w, w], [w, 1], [-w, 1], [-w, w], [-1, w], [-1, -w], [-w, -w], [-w, -1], [w, -1], [w, -w]], cut);
  const arm = [[1, -w], [1, w], [w / Math.sqrt(3), w]], v = [];   /* two outer corners and the inner corner after them */
  for (const [c, s] of [[1, 0], [-0.5, B], [-0.5, -B]]) for (const [x, y] of arm) v.push([x * c - y * s, x * s + y * c]);
  return rounded(v, cut);
};
const SQUARE = [[1, 1], [-1, 1], [-1, -1], [1, -1]];
export const CIRCLE = rounded(at(TWELVE, () => 1), 9, 10);   // even for two, three and four players

/* ---------- random icebergs ----------
   A lumpy blob, made from one player's share of the edge and repeated for the others: spun round to the next seat or,
   for two players, sometimes mirrored instead. It can be stretched, and it can lean any way at all. */
const TURN = { 2: [-1, 0], 3: [-0.5, B], 4: [0, 1] };
/* the direction a share of the way round one player's part of the edge */
const dir = (n, u) => {
  const far = n === 2 && u >= 0.5, [a, b] = n === 3 ? [[1, 0], [-0.5, B]] : far ? [[0, 1], [-1, 0]] : [[1, 0], [0, 1]], t = n === 2 ? u * 2 - (far ? 1 : 0) : u;
  const x = a[0] * (1 - t) + b[0] * t, y = a[1] * (1 - t) + b[1] * t, l = Math.sqrt(x * x + y * y); return [x / l, y / l];
};
function blob(n, rnd) {
  const mirror = n === 2 && rnd() < 0.4, k = (n === 2 ? 5 : n === 3 ? 4 : 3) + Math.floor(rnd() * 2), wide = n === 2 ? 0.65 + 0.35 * rnd() : 1;
  let p = Array.from({ length: k }, (_, i) => { const [x, y] = dir(n, (i + 0.2 + 0.6 * rnd()) / k), r = 0.68 + 0.5 * rnd(); return [x * r, y * r * wide]; });
  const all = [...p], [c, s] = TURN[n];
  if (mirror) all.push(...p.map(([x, y]) => [x, -y]).reverse());
  else for (let i = 1; i < n; i++) all.push(...(p = p.map(([x, y]) => [x * c - y * s, x * s + y * c])));
  /* lean: anything from a quarter turn one way to a quarter turn the other, and maybe upside down */
  const t = rnd() * 2 - 1, up = rnd() < 0.5 ? 1 : -1, C = up * (1 - t * t) / (1 + t * t), S = up * 2 * t / (1 + t * t);
  let v = rounded(all, 9);
  if (mirror) { let lo = 9, hi = -9; for (const [x] of v) { lo = Math.min(lo, x); hi = Math.max(hi, x); } v = v.map(([x, y]) => [x - (lo + hi) / 2, y]); }   /* one end can be heavier */
  /* flip: how to get from one player's spot to the other's on mirrored ice, as [a, b]: x, y becomes ax + by, bx - ay */
  return { p: v.map(([x, y]) => [x * C - y * S, x * S + y * C]), flip: mirror ? [C * C - S * S, 2 * C * S] : null };
}
/* the outline of a slippery patch around 0, 0: lumpy, and reaching at most 1 */
export function puddle(rnd) {
  const wide = 0.72 + 0.28 * rnd(), up = rnd() < 0.5;
  return rounded(at(TWELVE.filter((_, i) => i % 3 !== 1), () => 0.62 + 0.38 * rnd()), 0.26, 4).map(([x, y]) => up ? [x * wide, y] : [x, y * wide]);
}
const fill = p => { const big = p.reduce((m, [x, y]) => Math.max(m, Math.abs(x), Math.abs(y)), 0); return p.map(([x, y]) => [x / big, y / big]); };
/* how much ice an outline has */
export const area = p => p.reduce((sum, [x, y], i) => { const [u, v] = p[(i + 1) % p.length]; return sum + x * v - y * u; }, 0) / 2;
const HOLE = 0.24;                      // the ring's hole, for a ring that reaches 1
export const BIG = 1.12, MOST_ICE = 3.55, LEAST_ICE = 3.2;   // the square has 3.8: aim for the first, and never go below the second
/* grow or shrink an outline to the amount of ice we want, as far as the screen allows */
const sized = (p, hole = 0) => { const s = Math.min(BIG, Math.sqrt((MOST_ICE + 3.14159 * hole * hole) / area(p))); return p.map(([x, y]) => [x * s, y * s]); };
/* every bit of the edge must be in view of the middle, so that shrunken ice always lies within the ice it came from */
const inView = p => p.every(([x, y], i) => { const [u, v] = p[(i + 1) % p.length]; return x * v - y * u > -1e-9; });

const MAKE = {
  square: n => n === 3 ? rounded(at(TWELVE.filter((_, i) => i % 2 === 0), () => 1), 0.28) : rounded(SQUARE, 0.45, 24),
  ring: () => CIRCLE,
  plus: n => arms(n, n === 3 ? 0.56 : 0.52, n === 3 ? 0.3 : 0.24),
};

export function iceberg(shape, players, rnd) {
  if (shape !== 'random') { const p = fill(MAKE[shape](players)), hole = shape === 'ring' ? HOLE : 0; return finish(shape === 'square' && players !== 3 ? p : sized(p, hole), hole); }
  for (;;) { const { p, flip } = blob(players, rnd), ice = finish(sized(fill(p)), 0, flip); if (ice.near > 0.2 && area(ice.p) >= LEAST_ICE && inView(ice.p)) return ice; }
}
function finish(p, hole, flip = null) {
  p = p.filter(([x, y], i, all) => { const q = all[(i + 1) % all.length]; return Math.abs(x - q[0]) + Math.abs(y - q[1]) > 1e-9; });
  /* the nearest and farthest the edge gets from the middle: most checks need nothing more */
  let near = 9, far = 0;
  p.forEach(([x, y], i) => {
    const [u, v] = p[(i + 1) % p.length], dx = u - x, dy = v - y, t = Math.max(0, Math.min(1, -(x * dx + y * dy) / (dx * dx + dy * dy))), a = x + t * dx, b = y + t * dy;
    near = Math.min(near, a * a + b * b); far = Math.max(far, x * x + y * y);
  });
  return { p, near, far, hole, flip, size: p.reduce((m, [x, y]) => Math.max(m, Math.abs(x), Math.abs(y)), 1) };   /* size: how far it reaches, for the view */
}
/* how much ice there is at size h, less any hole; and how much an outline drawn at full size covers */
export const room = (ice, h) => area(ice.p) * h * h - 3.14159 * holeAt(ice, h) * holeAt(ice, h);
export const covers = p => area(p);
/* the ring's hole opens up a little as the outside breaks away */
export const holeAt = (ice, h) => ice.hole ? ice.hole * 100 + (100 - h) * 0.25 : 0;

/* is this point on ice of half width h? */
export function onIce(x, y, h, ice) {
  const d = x * x + y * y, o = holeAt(ice, h);
  if (h <= 0 || d < o * o) return false;
  if (d <= ice.near * h * h) return true;
  if (d > ice.far * h * h) return false;
  return within(ice.p, x / h, y / h);
}
/* the same, but good for a little way past the edge too */
export function holds(x, y, h, ice, grip) {
  if (onIce(x, y, h, ice)) return true;
  const d = x * x + y * y, o = holeAt(ice, h), out = Math.sqrt(ice.far) * h + grip;
  if (h <= 0 || d > out * out) return false;
  if (d < o * o) return o - Math.sqrt(d) <= grip;
  const P = ice.p, reach = grip * grip;      /* plain loop: the computer asks this a great many times */
  for (let i = 0, j = P.length - 1; i < P.length; j = i++) {
    const ax = P[j][0] * h, ay = P[j][1] * h, dx = P[i][0] * h - ax, dy = P[i][1] * h - ay, px = x - ax, py = y - ay;
    const l = dx * dx + dy * dy, t = l ? Math.max(0, Math.min(1, (px * dx + py * dy) / l)) : 0, ex = px - t * dx, ey = py - t * dy;
    if (ex * ex + ey * ey <= reach) return true;
  }
  return false;
}
/* is u, v inside this outline? */
export function within(p, u, v) {
  let inside = false;
  for (let i = 0, j = p.length - 1; i < p.length; j = i++) {
    const a = p[i], b = p[j];
    if ((a[1] > v) !== (b[1] > v) && u < (b[0] - a[0]) * (v - a[1]) / (b[1] - a[1]) + a[0]) inside = !inside;
  }
  return inside;
}
