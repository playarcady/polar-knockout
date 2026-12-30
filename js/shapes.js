/* The iceberg shapes. An outline is a list of points that fits a square from -1 to 1, scaled up by the half width of the ice.
   Every shape looks the same from each player's seat, so none of them favours anyone.
   Online, both players build it on their own device, so like physics.js this uses only + - * / and Math.sqrt. */
export const SHAPES = ['square', 'round', 'star', 'plus', 'ring', 'random'];
export const shapeName = (shape, players) => players === 3 && { square: 'Hexagon', plus: 'Propeller' }[shape] || shape[0].toUpperCase() + shape.slice(1);

const A = Math.sqrt(0.5), B = Math.sqrt(0.75);
const EIGHT = [[1, 0], [A, A], [0, 1], [-A, A], [-1, 0], [-A, -A], [0, -1], [A, -A]];
const TWELVE = [[1, 0], [B, 0.5], [0.5, B], [0, 1], [-0.5, B], [-B, 0.5], [-1, 0], [-B, -0.5], [-0.5, -B], [0, -1], [0.5, -B], [B, -0.5]];
const SIXTEEN = EIGHT.flatMap((p, i) => { const q = EIGHT[(i + 1) % 8], x = p[0] + q[0], y = p[1] + q[1], l = Math.sqrt(x * x + y * y); return [p, [x / l, y / l]]; });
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

const MAKE = {
  square: n => n === 3 ? rounded(at(TWELVE.filter((_, i) => i % 2 === 0), () => 1), 0.28) : rounded([[1, 1], [-1, 1], [-1, -1], [1, -1]], 0.45, 24),
  round: () => rounded([[1, 1], [-1, 1], [-1, -1], [1, -1]], 1, 36),
  star: n => n === 4 ? rounded(at(EIGHT, i => i % 2 ? 1.5 : 0.46), 9, 24) : rounded(at(TWELVE, i => i % 2 ? 0.66 : 1.2), 9, 18),
  plus: n => {
    if (n !== 3) { const a = 0.44; return rounded([[1, -a], [1, a], [a, a], [a, 1], [-a, 1], [-a, a], [-1, a], [-1, -a], [-a, -a], [-a, -1], [a, -1], [a, -a]], 0.24); }
    /* three arms: each is a pair of outer corners and the inner corner after it */
    const w = 0.46, arm = [[1, -w], [1, w], [w / Math.sqrt(3), w]], v = [];
    for (const [c, s] of [[1, 0], [-0.5, B], [-0.5, -B]]) for (const [x, y] of arm) v.push([x * c - y * s, x * s + y * c]);
    return rounded(v, 0.26);
  },
  random: (n, rnd) => { const d = n === 4 ? SIXTEEN : TWELVE, r = Array.from({ length: d.length / n }, () => 0.5 + 0.7 * rnd()); return rounded(at(d, i => r[i % r.length]), 9); },
};

export function iceberg(shape, players, rnd) {
  let p = shape === 'ring' ? MAKE.round() : MAKE[shape](players, rnd);
  const big = p.reduce((m, [x, y]) => Math.max(m, Math.abs(x), Math.abs(y)), 0);
  p = p.map(([x, y]) => [x / big, y / big]).filter(([x, y], i, all) => { const q = all[(i + 1) % all.length]; return Math.abs(x - q[0]) + Math.abs(y - q[1]) > 1e-9; });
  /* the nearest and farthest the edge gets from the middle: most checks need nothing more */
  let near = 9, far = 0;
  p.forEach(([x, y], i) => {
    const [u, v] = p[(i + 1) % p.length], dx = u - x, dy = v - y, t = Math.max(0, Math.min(1, -(x * dx + y * dy) / (dx * dx + dy * dy))), a = x + t * dx, b = y + t * dy;
    near = Math.min(near, a * a + b * b); far = Math.max(far, x * x + y * y);
  });
  return { p, near, far, hole: shape === 'ring' };
}
/* the ring's hole opens up a little as the outside breaks away */
export const holeAt = (ice, h) => ice.hole ? 24 + (100 - h) * 0.25 : 0;

/* is this point on ice of half width h? */
export function onIce(x, y, h, ice) {
  if (h <= 0) return false;
  const d = x * x + y * y, o = holeAt(ice, h);
  if (o && d < o * o) return false;
  if (d <= ice.near * h * h) return true;
  if (d > ice.far * h * h) return false;
  const u = x / h, v = y / h, p = ice.p;
  let inside = false;
  for (let i = 0, j = p.length - 1; i < p.length; j = i++) {
    const a = p[i], b = p[j];
    if ((a[1] > v) !== (b[1] > v) && u < (b[0] - a[0]) * (v - a[1]) / (b[1] - a[1]) + a[0]) inside = !inside;
  }
  return inside;
}
