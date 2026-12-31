/* Everything on the canvas. World units come from physics.js; the camera leans back a little, so up-down is squashed. */
import { R, M, HARD, SHRINK, START, random } from './physics.js';
import { iceberg, holeAt, onIce, CIRCLE } from './shapes.js';

const TILT = 0.84, THICK = 11, DROP = 0.42, SWIM = 2.1, MELT = 1;   // seconds to fall in, and until a swimmer is out of view
const DAY = {
  sky: ['#8fcbd9', '#fbe3cd'], sun: '#fff6d8', glow: 'rgba(255,236,190,.75)', far: ['#c9dbe6', '#f3dfd8'], mid: ['#e9f4f8', '#9fc3d6'],
  sea: ['#4aa3ae', '#1d6f86', '#125268'], wave: 'rgba(225,250,250,.34)', ice: ['#ffffff', '#dff1f6'], side: ['#b9e0ea', '#7cbdd2'], foam: 'rgba(235,252,253,.6)', deep: 'rgba(8,60,82,.28)', rim: '#ffffff',
  next: 'rgba(64,140,168,.6)', under: 'rgba(170,230,235,.28)', shade: 'rgba(30,90,115,.3)', scratch: 'rgba(120,185,205,.4)', slick: ['#b4e3f1', '#8fd0e6', '#a6dcec'], stars: false,
};
const NIGHT = {
  sky: ['#0b1233', '#35427a'], sun: '#f4f0dc', glow: 'rgba(210,220,255,.28)', far: ['#2c3869', '#3d4a80'], mid: ['#7f93c4', '#3d4f86'],
  sea: ['#1f4470', '#122c50', '#0a1c38'], wave: 'rgba(170,205,255,.2)', ice: ['#dfeaf9', '#aec6e4'], side: ['#7f9fcb', '#4a6ca3'], foam: 'rgba(190,215,250,.42)', deep: 'rgba(3,10,28,.36)', rim: '#f6faff',
  next: 'rgba(52,86,140,.65)', under: 'rgba(120,170,230,.18)', shade: 'rgba(15,35,80,.38)', scratch: 'rgba(90,125,175,.4)', slick: ['#86a9e0', '#6489cb', '#7a9fd9'], stars: true,
};
export const TEAM = [
  { main: '#d8453e', dark: '#9e2a2c', body: '#27304a', edge: '#161c30' },
  { main: '#f2b32c', dark: '#b87a10', body: '#4a7ba3', edge: '#2d5678' },
  { main: '#3fa65a', dark: '#256e3a', body: '#5c5147', edge: '#3a322b' },
  { main: '#9a5fd0', dark: '#673a95', body: '#777f92', edge: '#4d5466' },
];

const wobble = n => { const s = Math.sin(n * 127.1) * 43758.5453; return s - Math.floor(s); };

/* The outline of a block of ice, exactly where the physics says the edge is. X and Y turn world units into pixels.
   With `deep`, the sides that face us are added, reaching down that many pixels. */
function trace(c, ice, h, X, Y, inset = 0, deep = 0) {
  const o = holeAt(ice, h) + inset, a = h - inset, rings = [ice.p.map(([x, y]) => [X(x * a), Y(y * a)])];
  if (ice.hole) rings.push(CIRCLE.map(([x, y]) => [X(x * o), Y(y * o)]).reverse());
  c.beginPath();
  for (const p of rings) { p.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y)); c.closePath(); }
  if (deep) for (const p of rings) p.forEach(([x, y], i) => {
    const [u, v] = p[(i + 1) % p.length];
    if (u < x) { c.moveTo(x, y); c.lineTo(x, y + deep); c.lineTo(u, v + deep); c.lineTo(u, v); c.closePath(); }
  });
}
const hasIce = (ice, h) => h > holeAt(ice, h) + 1;

/* One penguin standing with its feet at (x, y); s is its radius in pixels. */
export function penguin(c, x, y, s, team, o = {}) {
  const T = TEAM[team], { lean = 0, look = 0, lookY = 0, flap = 0, hop = 0, sink = 0, squash = 0, blink = false } = o;
  c.save(); c.translate(x, y - hop);
  if (sink) { c.beginPath(); c.rect(-3 * s, -4 * s, 6 * s, 4 * s); c.clip(); c.translate(0, sink * s); }
  c.rotate(lean); c.scale(1 + squash, 1 - squash);
  const el = (ex, ey, rx, ry, f, rot = 0) => { c.fillStyle = f; c.beginPath(); c.ellipse(ex * s, ey * s, rx * s, ry * s, rot, 0, 7); c.fill(); };
  c.lineWidth = Math.max(1, s * 0.07); c.strokeStyle = T.edge;
  el(-0.38, -0.04, 0.34, 0.16, '#f08a2c'); el(0.38, -0.04, 0.34, 0.16, '#f08a2c');
  for (const d of [-1, 1]) { c.save(); c.translate(d * 0.78 * s, -1.05 * s); c.rotate(-d * (0.25 + flap)); el(0, 0.36, 0.2, 0.52, T.body); c.stroke(); c.restore(); }
  /* body: a soft egg */
  const egg = () => {
    c.beginPath(); c.moveTo(0, -2.3 * s);
    c.bezierCurveTo(0.86 * s, -2.3 * s, 0.98 * s, -1.1 * s, 0.95 * s, -0.7 * s);
    c.bezierCurveTo(0.92 * s, -0.12 * s, 0.5 * s, 0, 0, 0);
    c.bezierCurveTo(-0.5 * s, 0, -0.92 * s, -0.12 * s, -0.95 * s, -0.7 * s);
    c.bezierCurveTo(-0.98 * s, -1.1 * s, -0.86 * s, -2.3 * s, 0, -2.3 * s);
  };
  c.fillStyle = T.body; egg(); c.fill(); c.stroke();
  const f = look * 0.16, g = lookY * 0.07;
  el(f * 0.5, -0.62, 0.64, 0.56, '#fbf6ea');
  el(-0.27 + f, -1.6 + g, 0.36, 0.38, '#fbf6ea'); el(0.27 + f, -1.6 + g, 0.36, 0.38, '#fbf6ea'); el(f, -1.42 + g, 0.4, 0.28, '#fbf6ea');
  if (blink) { c.strokeStyle = '#1b1a22'; for (const d of [-1, 1]) { c.beginPath(); c.arc((d * 0.28 + f * 1.5) * s, (-1.62 + g) * s, 0.09 * s, 0.2, 2.9); c.stroke(); } }
  else for (const d of [-1, 1]) { el(d * 0.28 + f * 1.5, -1.61 + g * 1.5, 0.095, 0.12, '#1b1a22'); el(d * 0.28 + f * 1.5 + 0.03, -1.65 + g * 1.5, 0.035, 0.04, '#fff'); }
  el(-0.48 + f, -1.4 + g, 0.12, 0.08, 'rgba(240,120,120,.55)'); el(0.48 + f, -1.4 + g, 0.12, 0.08, 'rgba(240,120,120,.55)');
  c.fillStyle = '#f08a2c'; c.beginPath(); c.moveTo((f * 1.7 - 0.14) * s, (-1.47 + g) * s); c.lineTo((f * 1.7 + 0.14) * s, (-1.47 + g) * s); c.lineTo(f * 1.9 * s, -1.27 * s + g * s); c.fill();
  /* scarf: two loose ends hang from under a band that is cut to the body's own outline, so it wraps right round */
  const end = (turn, len, f) => {
    c.save(); c.translate(0.42 * s, -0.95 * s); c.rotate(turn - flap * 0.22); c.fillStyle = f;
    c.beginPath(); c.moveTo(-0.12 * s, 0); c.lineTo(-0.16 * s, len * s); c.quadraticCurveTo(0, (len + 0.07) * s, 0.16 * s, len * s); c.lineTo(0.12 * s, 0); c.closePath(); c.fill(); c.restore();
  };
  end(-0.42, 0.5, T.dark); end(0.1, 0.62, T.main);
  c.save(); egg(); c.clip();
  c.beginPath(); c.moveTo(-s, -1.3 * s); c.quadraticCurveTo(0, -0.84 * s, s, -1.3 * s); c.lineTo(s, -1 * s); c.quadraticCurveTo(0, -0.54 * s, -s, -1 * s); c.closePath();
  c.fillStyle = T.main; c.fill(); c.clip(); c.strokeStyle = T.dark; c.lineWidth = 0.07 * s; egg(); c.stroke(); c.restore(); c.lineCap = 'round';
  if (team === 0) {                         /* bobble hat */
    c.fillStyle = T.main; c.beginPath(); c.moveTo(-0.66 * s, -1.96 * s); c.bezierCurveTo(-0.6 * s, -2.75 * s, 0.6 * s, -2.75 * s, 0.66 * s, -1.96 * s); c.fill();
    c.strokeStyle = '#fbf1e4'; c.lineWidth = 0.22 * s; c.beginPath(); c.moveTo(-0.62 * s, -1.97 * s); c.quadraticCurveTo(0, -2.14 * s, 0.62 * s, -1.97 * s); c.stroke();
    el(0, -2.66, 0.2, 0.2, '#fbf1e4');
  } else if (team === 2) {                  /* party hat */
    c.fillStyle = T.main; c.beginPath(); c.moveTo(-0.5 * s, -2.08 * s); c.lineTo(0, -3.05 * s); c.lineTo(0.5 * s, -2.08 * s); c.quadraticCurveTo(0, -2.26 * s, -0.5 * s, -2.08 * s); c.fill();
    c.strokeStyle = '#fbf1e4'; c.lineWidth = 0.1 * s; c.beginPath(); c.moveTo(-0.3 * s, -2.5 * s); c.lineTo(0.38 * s, -2.32 * s); c.moveTo(-0.13 * s, -2.8 * s); c.lineTo(0.22 * s, -2.66 * s); c.stroke();
    el(0, -3.05, 0.17, 0.17, '#fbf1e4');
  } else if (team === 3) {                  /* big bow */
    c.fillStyle = T.main; for (const d of [-1, 1]) { c.beginPath(); c.moveTo(0, -2.24 * s); c.bezierCurveTo(d * 0.3 * s, -2.85 * s, d * 0.85 * s, -2.8 * s, d * 0.72 * s, -2.28 * s); c.bezierCurveTo(d * 0.7 * s, -1.85 * s, d * 0.3 * s, -1.95 * s, 0, -2.24 * s); c.fill(); }
    el(0, -2.24, 0.17, 0.19, T.dark);
  } else {                                  /* earmuffs */
    c.strokeStyle = T.dark; c.lineWidth = 0.13 * s; c.beginPath(); c.arc(0, -1.68 * s, 0.76 * s, Math.PI * 1.08, Math.PI * 1.92); c.stroke();
    el(-0.77, -1.68, 0.22, 0.29, T.main); el(0.77, -1.68, 0.22, 0.29, T.main);
  }
  c.restore();
}

/* A snowball in pixels: no outline, just shade underneath, soft blue at the sides and light on top, so it shows on white ice. */
function snowball(c, x, y, rx, ry, [light, side, shade]) {
  const oval = (f, dx, dy, k) => { c.fillStyle = f; c.beginPath(); c.ellipse(x + rx * dx, y + ry * dy, rx * k, ry * k, 0, 0, 7); c.fill(); };
  c.save(); c.beginPath(); c.ellipse(x, y, rx, ry, 0, 0, 7); c.clip();
  oval(shade, 0, 0, 1.05); oval(side, -0.05, -0.12, 0.98); oval(light, -0.1, -0.1, 0.8); c.restore();
}
const SNOW = night => night ? ['#f7faff', '#d3dff3', '#93abd4'] : ['#ffffff', '#c0dde9', '#8dbccf'];

/* A snowman standing with its feet at (x, y); s is its radius in pixels. Drawn like the penguins: flat colours,
   the same eyes and cheeks, but no outline, so it stays in the background. `hit` is how far it is pushed in just now, from 0 to 1, and `from` is the
   side it was hit on. After one hard hit it stays slumped: squat and wide, its head sunk and
   tipped away from `side`, with a drooping nose. */
export function snowman(c, x, y, s, o = {}) {
  const { lean = 0, night = false, dented = false, hit = 0, from = 1, side = 1 } = o, C = SNOW(night), low = dented ? 0.34 : 0;
  const el = (ex, ey, rx, ry, f) => { c.fillStyle = f; c.beginPath(); c.ellipse(ex * s, ey * s, rx * s, ry * s, 0, 0, 7); c.fill(); };
  const ball = (bx, by, rx, ry) => snowball(c, bx * s, by * s, rx * s, ry * s, C);
  c.save(); c.translate(x, y); c.rotate(lean - from * hit * 0.13); c.lineCap = 'round'; c.lineWidth = Math.max(1, s * 0.08);
  c.scale(1 + hit * 0.09, 1 - hit * 0.13);  /* soft snow gives, then eases back */
  ball(0, -0.72 + low / 2, 0.98 + low / 2, 0.76 - low / 2);
  el(0, -0.86 + low, 0.085, 0.085, '#2b3040'); el(0, -0.5 + low / 2, 0.085, 0.085, '#2b3040');
  if (dented) { c.translate(-side * 0.16 * s, (0.42 - 1.78) * s); c.rotate(-side * 0.2); c.translate(0, 1.78 * s); }
  ball(0, -1.78, 0.72, dented ? 0.58 : 0.64);
  if (hit > 0.15) { c.strokeStyle = '#1b1a22'; c.lineWidth = Math.max(1, s * 0.08); for (const d of [-1, 1]) { c.beginPath(); c.arc(d * 0.28 * s, -1.9 * s, 0.1 * s, 0.2, 2.9); c.stroke(); } }
  else for (const d of [-1, 1]) { el(d * 0.27, -1.88, 0.095, 0.12, '#1b1a22'); el(d * 0.27 + 0.03, -1.92, 0.035, 0.04, '#fff'); }
  el(-0.46, -1.66, 0.12, 0.08, 'rgba(240,120,120,.5)'); el(0.46, -1.66, 0.12, 0.08, 'rgba(240,120,120,.5)');
  c.save(); c.translate(-0.06 * s, -1.69 * s); if (dented) c.rotate(0.32);
  c.fillStyle = '#f08a2c'; c.beginPath(); c.moveTo(-0.04 * s, -0.1 * s); c.quadraticCurveTo(0.26 * s, -0.11 * s, 0.48 * s, 0.07 * s); c.quadraticCurveTo(0.18 * s, 0.13 * s, -0.02 * s, 0.09 * s); c.closePath(); c.fill(); c.restore();
  c.restore();
}

/* The same snowman melting, m going from 0 to 1: the head sinks into the body, the body spreads into a low mound,
   and the mound soaks away into the ice. */
export function melting(c, x, y, s, m, o = {}) {
  const C = SNOW(o.night), ease = (a, b) => { const t = Math.max(0, Math.min(1, (m - a) / (b - a))); return t * t * (3 - 2 * t); };
  const slump = ease(0, 0.6), sink = ease(0.02, 0.5), soak = ease(0.45, 1), w = (1.15 + 0.03 * slump) * (1 - 0.5 * soak), h = (0.61 - 0.13 * slump) * (1 - 0.72 * soak);
  const mix = (a, b, t) => a + (b - a) * t, ball = (bx, by, rx, ry) => snowball(c, bx * s, by * s, rx * s, ry * s, C);
  const el = (ex, ey, rx, ry, f) => { c.fillStyle = f; c.beginPath(); c.ellipse(ex * s, ey * s, rx * s, ry * s, 0, 0, 7); c.fill(); };
  const hw = mix(0.72, 0.62, sink), hh = mix(0.58, 0.34, sink), hy = mix(-1.36, 0.06 - h, sink), hx = mix(-(o.side || 1) * 0.16, 0, sink), face = 1 - ease(0, 0.3);
  c.save(); c.translate(x, y);
  ball(0, 0.06 - h, w, h);
  /* once the head is down inside the body, one smooth mound is left */
  if (sink < 1) { c.save(); c.beginPath(); c.rect(-3 * s, -4 * s, 6 * s, (4 + mix(-1, 0.06 - h, sink)) * s); c.clip(); c.globalAlpha *= 1 - ease(0.28, 0.42); ball(hx, hy, hw, hh); c.restore(); }
  if (face > 0) {                           /* the face goes soft as it sinks */
    c.globalAlpha *= face; const k = hh / 0.64;
    for (const d of [-1, 1]) { el(hx + d * 0.27, hy - 0.1 * k, 0.095, 0.12 * k, '#1b1a22'); el(hx + d * 0.46, hy + 0.12 * k, 0.12, 0.08 * k, 'rgba(240,120,120,.5)'); }
    el(0, -h - 0.02, 0.085, 0.085 * h / 0.68, '#2b3040');
    c.translate((hx - 0.06) * s, (hy + 0.09 * k + 0.25 * sink) * s); c.rotate(0.32 + 0.6 * sink); c.fillStyle = '#f08a2c';
    c.beginPath(); c.moveTo(-0.04 * s, -0.1 * s); c.quadraticCurveTo(0.26 * s, -0.11 * s, 0.48 * s, 0.07 * s); c.quadraticCurveTo(0.18 * s, 0.13 * s, -0.02 * s, 0.09 * s); c.closePath(); c.fill();
  }
  c.restore();
}

export class Scene {
  constructor(canvas) {
    this.cv = canvas; this.c = canvas.getContext('2d'); this.night = false; this.bits = []; this.rings = []; this.swim = []; this.rock = []; this.gone = []; this.side = []; this.shake = 0;
    this.still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  }
  /* the ice in world units: half its width, and from top to bottom with room for a penguin's head */
  get half() { return START * (this.ice?.size || 1); }
  get tall() { return 2 * this.half * TILT + THICK + 2.1 * R; }
  /* how many pixels each world unit gets when the panels take this much of the top and bottom */
  scale(w, h, top, bottom) { return Math.max(0.6, Math.min((w - 28) / (2 * this.half + 4), (h - top - bottom) / (this.tall + 8))); }
  /* left: how far to move the ice over */
  resize(top, bottom, left = 0) {
    const w = this.cv.clientWidth, h = this.cv.clientHeight, d = Math.min(2, devicePixelRatio || 1);
    this.w = w; this.H = h; this.d = d; this.cv.width = Math.round(w * d); this.cv.height = Math.round(h * d);
    const head = 2.1 * R, room = h - top - bottom;
    this.k = this.scale(w, h, top, bottom);
    this.cx = w / 2 - left; this.cy = top + (room + (head - THICK) * this.k) / 2;
    this.hor = Math.max(top * 0.55, Math.min(h * 0.32, this.cy - this.half * TILT * this.k - 34));
    this.paint();
  }
  X(x) { return this.cx + x * this.k; }
  Y(y) { return this.cy + y * this.k * TILT; }
  world(px, py) { return [(px - this.cx) / this.k, (py - this.cy) / this.k / TILT]; }

  paint() {                                 /* sky, icebergs and sea: drawn once, then reused */
    const P = this.P = this.night ? NIGHT : DAY, { w, H, hor } = this, b = this.back = document.createElement('canvas');
    b.width = this.cv.width; b.height = this.cv.height;
    const c = b.getContext('2d'); c.scale(this.d, this.d);
    const grad = (y0, y1, s) => { const g = c.createLinearGradient(0, y0, 0, y1); s.forEach((q, i) => g.addColorStop(i / (s.length - 1), q)); return g; };
    c.fillStyle = grad(0, hor, P.sky); c.fillRect(0, 0, w, hor + 1);
    const sx = w * 0.5, sr = Math.max(15, Math.min(34, hor * 0.13)), sy = hor * 0.98 - sr * 1.5;
    const g = c.createRadialGradient(sx, sy, sr * 0.5, sx, sy, sr * 6); g.addColorStop(0, P.glow); g.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = g; c.fillRect(0, 0, w, hor);
    if (P.stars) {
      for (let i = 0; i < 90; i++) { c.fillStyle = `rgba(255,255,255,${0.25 + wobble(i) * 0.6})`; c.beginPath(); c.arc(wobble(i + 0.3) * w, wobble(i + 0.7) * hor * 0.85, 0.5 + wobble(i + 0.5), 0, 7); c.fill(); }
      for (const [hue, y, a] of [['120,240,190', 0.3, 0.3], ['140,170,255', 0.42, 0.22]]) {   /* northern lights */
        for (let x = 0; x < w; x += 3) {
          const yy = hor * y + Math.sin(x / 90 + y * 9) * hor * 0.09 + Math.sin(x / 37) * 5, l = hor * (0.3 + 0.12 * Math.sin(x / 51));
          const q = c.createLinearGradient(0, yy - l, 0, yy + 8); q.addColorStop(0, `rgba(${hue},0)`); q.addColorStop(0.85, `rgba(${hue},${a})`); q.addColorStop(1, `rgba(${hue},0)`);
          c.fillStyle = q; c.fillRect(x, yy - l, 3, l + 8);
        }
      }
    }
    c.fillStyle = P.sun; c.beginPath(); c.arc(sx, sy, sr, 0, 7); c.fill();
    if (P.stars) { c.fillStyle = 'rgba(190,195,205,.35)'; for (const [x, y, r] of [[-0.3, -0.2, 0.2], [0.3, 0.25, 0.26], [0.2, -0.45, 0.12]]) { c.beginPath(); c.arc(sx + x * sr, sy + y * sr, r * sr, 0, 7); c.fill(); } }
    /* far snowy hills */
    c.fillStyle = grad(hor * 0.55, hor, P.far); c.beginPath(); c.moveTo(0, hor);
    for (let x = 0; x <= w + 20; x += 20) c.lineTo(x, hor - hor * (0.13 + 0.09 * Math.sin(x / 130 + 1) + 0.05 * Math.sin(x / 47)));
    c.lineTo(w, hor); c.fill();
    c.fillStyle = grad(hor, H, P.sea); c.fillRect(0, hor, w, H - hor);
    /* icebergs with a lit side and a shaded side */
    const berg = (x, base, s, flip) => {
      c.save(); c.translate(x, base); c.scale(flip ? -s : s, s);
      c.fillStyle = P.under; c.beginPath(); c.ellipse(0, 3, 72, 9, 0, 0, 7); c.fill();
      const poly = (f, p) => { c.fillStyle = f; c.beginPath(); p.forEach(([a, e], i) => i ? c.lineTo(a, e) : c.moveTo(a, e)); c.closePath(); c.fill(); };
      poly(P.mid[0], [[-60, 2], [-46, -26], [-30, -30], [-12, -66], [6, -72], [22, -40], [40, -34], [58, 2]]);
      poly(P.mid[1], [[6, -72], [22, -40], [40, -34], [58, 2], [14, 2], [20, -24], [4, -42]]);
      poly(P.mid[1], [[-30, -30], [-20, -14], [-28, 2], [-40, 2], [-36, -16]]);
      c.restore();
    };
    const s = Math.max(0.5, Math.min(1.25, w / 900));
    berg(w * 0.1, hor + 8, s, false); berg(w * 0.9, hor + 12, s * 1.15, true); if (w > 760) { berg(w * 0.27, hor + 2, s * 0.45, true); berg(w * 0.79, hor + 2, s * 0.4, false); }
  }

  slab(h, inset = 0, deep = 0) { trace(this.c, this.ice, h, x => this.X(x), y => this.Y(y), inset, deep); }

  splash(x, y) {
    this.rings.push({ x, y, t: 0 });
    for (let i = 0; i < 18; i++) { const a = wobble(i + x) * 6.3, v = 14 + wobble(i + y) * 34; this.bits.push({ x, y, z: 2, vx: Math.cos(a) * v, vy: Math.sin(a) * v, vz: 50 + wobble(i * 3) * 75, r: 0.8 + wobble(i * 7) * 1.7, t: 0, life: 0.9, water: true }); }
  }
  crumble(h, ice) {                                 /* lumps breaking off all round the edge */
    const n = 34;
    for (let i = 0; i < n; i++) {
      const [px, py] = ice.p[Math.floor(i / n * ice.p.length)], l = Math.hypot(px, py), ux = px / l, uy = py / l;
      this.bits.push({ x: px * h, y: py * h, z: 0, vx: ux * (7 + wobble(i) * 14), vy: uy * (7 + wobble(i + 9) * 14), vz: 0, r: 2.6 + wobble(i * 5) * 3, t: 0, life: 1.5 + wobble(i) * 0.8, water: false, turn: wobble(i * 2) * 6 });
    }
  }
  /* Up the screen is away from us, so off the far edge most of the motion has to be downward or it looks like a jump. */
  fallIn(p, i, o) {
    const hole = !!this.ice && Math.hypot(p.x, p.y) < holeAt(this.ice, this.h), ox = hole ? -p.x : p.x, oy = hole ? -p.y : p.y;   /* into a hole is towards its middle */
    const v = Math.hypot(p.vx, p.vy), l = Math.max(Math.abs(ox), Math.abs(oy)) || 1, ux = v > 8 ? p.vx / v : ox / l, uy = v > 8 ? p.vy / v : oy / l;
    this.swim.push({ x: p.x, y: p.y, vx: ux * Math.max(20, v), vy: Math.max(-14, uy * Math.max(20, v)), ux, uy, t: 0, team: p.team, man: p.man, dented: p.dented, i, wet: false, hole, lean: o?.lean || 0 });
  }
  /* a snowman that has taken its second hard hit melts away, faintly enough not to draw the eye */
  melt(m, x, y) { this.gone.push({ x, y, t: 0, side: this.side[m] }); }
  fading(q) {
    const m = q.t / MELT, z = this.k * this.d, n = Math.ceil(4 * M * z), cv = this.wisp ||= document.createElement('canvas'), c = cv.getContext('2d'); cv.width = cv.height = n;   /* drawn aside first, so it fades as one */
    c.translate(n / 2, n * 0.75); c.fillStyle = this.P.shade; c.beginPath(); c.ellipse(0, M * z * 0.3 * m, M * z * (1 - 0.3 * m), M * z * TILT * (1 - 0.6 * m), 0, 0, 7); c.fill();
    if (!this.still) melting(c, 0, M * z * 0.62, M * z, m, { night: this.night, side: q.side });
    this.c.save(); this.c.globalAlpha = (1 - m) * (1 - m); this.c.drawImage(cv, this.X(q.x) - n / 2 / this.d, this.Y(q.y) - n * 0.75 / this.d, n / this.d, n / this.d); this.c.restore();
  }
  /* a snowman gives way where a penguin runs into it, then eases back */
  knock(m, v, from) { if (v >= HARD) this.side[m] ||= from; const hit = Math.min(1, v / 70); if (hit > (this.rock[m]?.hit || 0)) this.rock[m] = { hit, from }; }
  clear() { this.bits = []; this.rings = []; this.swim = []; this.rock = []; this.gone = []; this.side = []; }

  tick(dt, onSplash) {
    for (const q of this.gone) q.t += dt; this.gone = this.gone.filter(q => q.t < MELT);
    for (const r of this.rock) if (r) r.hit = r.hit < 0.01 ? 0 : r.hit * Math.max(0, 1 - 7 * dt);
    for (const b of this.bits) { b.t += dt; b.x += b.vx * dt; b.y += b.vy * dt; if (b.water) { b.vz -= 210 * dt; b.z += b.vz * dt; if (b.z < -THICK) b.t = 9; } else { b.vx *= 1 - 1.6 * dt; b.vy *= 1 - 1.6 * dt; } }
    this.bits = this.bits.filter(b => b.t < b.life);
    for (const r of this.rings) r.t += dt; this.rings = this.rings.filter(r => r.t < 1.3);
    for (const s of this.swim) {
      s.t += dt;
      /* never slide back under the ice: stop at the far side of a gap */
      const nx = s.x + s.vx * dt, ny = s.y + s.vy * dt, l = Math.hypot(s.vx, s.vy) || 1, room = s.wet ? R * 0.8 : 0;
      if (this.ice && onIce(nx + s.vx / l * room, ny + s.vy / l * room, this.h, this.ice)) s.vx = s.vy = 0; else { s.x = nx; s.y = ny; }
      if (!s.wet && s.t > DROP) { s.wet = true; s.vx = s.hole ? -s.x * 1.2 : s.ux * 36; s.vy = s.hole ? -s.y * 1.2 : s.uy * 36; this.splash(s.x, s.y); onSplash?.(); }
      if (s.wet) { const f = 1 - 1.1 * dt; s.vx *= f; s.vy *= f; }
    }
    this.swim = this.swim.filter(s => s.t < SWIM);
  }

  swimmer(s, t) {
    const x = this.X(s.x), k = this.k, base = this.Y(s.y) + THICK * k * 0.8;
    this.c.globalAlpha = Math.min(1, Math.max(0, (SWIM - s.t) * 4));
    if (s.man) {                            /* a snowman just slips under */
      const q = Math.min(1, s.t / DROP); if (!s.wet) snowman(this.c, x, this.Y(s.y) + M * k * 0.62 + THICK * k * 0.9 * q * q, M * k, { dented: s.dented, side: this.side[s.i], lean: q * 0.35 * (Math.sign(s.ux) || 1), night: this.night });
    } else if (!s.wet) {                    /* tips over the edge, then drops faster and faster; no hop */
      const q = s.t / DROP, side = Math.abs(s.ux) > 0.25 ? Math.sign(s.ux) : 0;
      penguin(this.c, x, this.Y(s.y) + R * k * 0.3 + THICK * k * 0.9 * q * q, R * k * 0.92, s.team, { lean: s.lean + side * q * 0.95, look: s.ux, lookY: s.uy, flap: 0.35, squash: side ? 0 : q * 0.2 });
    }
    else {
      /* pops up smiling, paddles off, then ducks under */
      const up = Math.min(1, Math.max(0, (s.t - DROP - 0.06) * 6)), duck = Math.max(0, (s.t - SWIM + 0.35) / 0.35), bob = this.still ? 0 : Math.sin(t * 9 + s.i) * 0.07, way = Math.sign(s.vx) * Math.min(1, Math.abs(s.vx) / 12);
      this.c.fillStyle = this.P.wave; this.c.beginPath(); this.c.ellipse(x, base, R * k * 1.5, R * k * 0.45, 0, 0, 7); this.c.fill();
      if (up) penguin(this.c, x, base, R * k, s.team, { sink: 2.6 - 1.9 * up + 1.9 * duck + bob, look: way, lean: this.still ? 0 : Math.sin(t * 9 + s.i) * 0.1, flap: this.still ? 0.8 : 0.8 + Math.sin(t * 18) * 0.5 });
    }
    this.c.globalAlpha = 1;
  }

  /* v: { state, t, iceH, aims: one list per player, or null for hidden, mine, active, spin, reveal, showNext } */
  draw(v) {
    this.ice = v.state.ice; this.h = v.state.h;
    const { c, k, P } = this, s = v.state, h = v.iceH, t = this.still ? 0 : v.t;
    c.setTransform(1, 0, 0, 1, 0, 0); c.drawImage(this.back, 0, 0); c.scale(this.d, this.d);
    /* waves */
    c.strokeStyle = P.wave; c.lineCap = 'round';
    for (let i = 0; i < 46; i++) {
      const f = wobble(i + 0.11), y = this.hor + 12 + (this.H - this.hor) * f, near = 0.45 + f, x = (wobble(i + 0.53) * (this.w + 160) + t * 5 * near) % (this.w + 160) - 80, l = 11 * near * (1 + wobble(i));
      c.lineWidth = 1.2 + near; c.beginPath(); c.moveTo(x - l, y); c.quadraticCurveTo(x - l / 2, y - 4 * near, x, y); c.quadraticCurveTo(x + l / 2, y - 4 * near, x + l, y); c.stroke();
    }
    const shift = this.shake > 0 && !this.still ? Math.sin(v.t * 70) * this.shake * 3 : 0; c.translate(shift, 0);
    /* where the ice is, seen from something in the water: nearer to us, farther away, or both (in a gap) */
    const beside = (o, d) => { for (let y = o.y + d; Math.abs(y) < START * s.ice.size; y += d) if (onIce(o.x, y, h, s.ice)) return true; return false; };
    const place = o => beside(o, 5) ? beside(o, -5) ? 'gap' : 'behind' : 'front';
    const behind = o => place(o) === 'behind', swim = this.swim.map(q => [q, place(q)]);
    const ring = r => { c.strokeStyle = P.wave; c.lineWidth = 2.5 * (1.3 - r.t); c.beginPath(); c.ellipse(this.X(r.x), this.Y(r.y) + THICK * k * 0.8, (8 + r.t * 30) * k, (8 + r.t * 30) * k * 0.4, 0, 0, 7); c.stroke(); };
    const bit = b => {
      const x = this.X(b.x), y = this.Y(b.y) - b.z * k + (b.water ? THICK * k * 0.6 : THICK * k * Math.min(0.75, b.t * 2.5)), r = b.r * k; c.globalAlpha = Math.min(1, (b.life - b.t) * 2);
      if (b.water) { c.fillStyle = '#e4fafc'; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); }
      else { c.save(); c.translate(x, y); c.rotate(b.turn); c.fillStyle = P.side[0]; c.beginPath(); c.moveTo(-r, r * 0.5); c.lineTo(-r * 0.5, -r * 0.7); c.lineTo(r * 0.7, -r * 0.6); c.lineTo(r, r * 0.4); c.lineTo(0, r * 0.8); c.fill(); c.fillStyle = P.ice[0]; c.beginPath(); c.moveTo(-r * 0.8, r * 0.1); c.lineTo(-r * 0.4, -r * 0.7); c.lineTo(r * 0.7, -r * 0.6); c.lineTo(r * 0.4, r * 0.1); c.fill(); c.restore(); }
      c.globalAlpha = 1;
    };
    const far = this.bits.map(behind);
    this.rings.forEach(ring); for (const [q, w] of swim) if (w === 'behind') this.swimmer(q, v.t); this.bits.filter((_, i) => far[i]).forEach(bit);

    /* the block of ice */
    if (hasIce(s.ice, h)) {
      const T = THICK * k, top = this.cy - h * k * TILT, bot = this.cy + h * k * TILT;
      this.slab(h, 0, T); c.save(); c.translate(0, 3.5 * k); c.fillStyle = P.deep; c.fill(); c.restore();
      c.lineJoin = 'round'; c.strokeStyle = P.foam; c.lineWidth = 3 * k; c.stroke();     /* foam: only the outer half shows */
      let g = c.createLinearGradient(0, bot - h * k * TILT * 0.22, 0, bot + T); g.addColorStop(0, P.side[0]); g.addColorStop(1, P.side[1]); c.fillStyle = g; c.fill();
      this.slab(h); g = c.createLinearGradient(0, top, 0, bot); g.addColorStop(0, P.ice[0]); g.addColorStop(1, P.ice[1]); c.fillStyle = g; c.fill();
      c.save(); c.clip(); c.strokeStyle = P.scratch; c.lineWidth = 1.4;
      for (let i = 0; i < 15; i++) { const x = this.X((wobble(i + 0.2) * 2 - 1) * 92), y = this.Y((wobble(i + 0.6) * 2 - 1) * 92), l = (8 + wobble(i) * 20) * k; c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + l * 0.5, y - l * 0.28, x + l, y - l * 0.3); c.stroke(); }
      c.restore();
      this.slab(h, 0.6); c.strokeStyle = P.rim; c.lineWidth = 1.6 * k * 0.8; c.stroke();
      if (v.showNext && hasIce(s.ice, s.h - SHRINK)) { this.slab(s.h - SHRINK); c.setLineDash([5 * k * 0.8, 4.5 * k * 0.8]); c.strokeStyle = P.next; c.lineWidth = 1.5; c.stroke(); c.setLineDash([]); }
    }
    /* swimmers in a gap: the ice nearer to us hides whatever is behind it */
    for (const [q, w] of swim) if (w === 'gap') {
      const line = Math.round(this.Y(q.y) * this.d) / this.d, big = 4000;
      c.save(); c.beginPath(); c.rect(-big, line - big, 2 * big, big); c.clip(); this.swimmer(q, v.t); c.restore();
      c.save(); c.beginPath(); c.rect(-big, line, 2 * big, big); c.clip(); if (hasIce(s.ice, h)) { this.slab(h); c.rect(-big, -big, 2 * big, 2 * big); c.clip('evenodd'); } this.swimmer(q, v.t); c.restore();
    }
    /* standing room: the exact circle that bumps */
    const up = s.p.map((p, i) => ({ p, i })).filter(q => q.p.alive).sort((a, b) => a.p.y - b.p.y);
    /* slippery patches: smooth, glassy ice with a shine on it */
    if (s.slick.length && hasIce(s.ice, h)) {
      c.save(); trace(c, s.ice, h, x => this.X(x), y => this.Y(y)); c.clip();
      for (const q of s.slick) {
        const f = h / 100, r = q.r * f;   /* patches shrink with the ice */
        const path = (z, dy) => { c.beginPath(); q.p.forEach(([x, y], i) => { const a = this.X(q.x + (x - q.x) * z * f), b = this.Y(q.y + (y - q.y) * z * f) + dy; i ? c.lineTo(a, b) : c.moveTo(a, b); }); c.closePath(); };
        const at = (a, b) => [this.X(q.x + a * r), this.Y(q.y + b * r)], g = c.createLinearGradient(...at(-0.7, -0.8), ...at(0.7, 0.8));
        P.slick.forEach((col, i) => g.addColorStop(i / (P.slick.length - 1), col));
        c.save(); path(1, 0); c.fillStyle = g; c.fill(); c.clip(); c.lineCap = c.lineJoin = 'round';
        /* wide bands of light across it, and a frosted edge */
        c.fillStyle = '#fff'; c.globalAlpha = P.stars ? 0.2 : 0.42;
        for (const [a, w] of [[-0.62, 0.34], [-0.16, 0.1]]) { c.beginPath(); [[a, 1.1], [a + w, 1.1], [a + w + 1, -1.1], [a + 1, -1.1]].forEach((p, i) => i ? c.lineTo(...at(...p)) : c.moveTo(...at(...p))); c.fill(); }
        c.strokeStyle = '#fff';
        path(1, 0); c.globalAlpha = P.stars ? 0.3 : 0.5; c.lineWidth = 7 * k * f; c.stroke(); c.globalAlpha = P.stars ? 0.5 : 0.85; c.lineWidth = 3 * k * f; c.stroke();
        c.restore();
      }
      c.restore();
    }
    for (const o of s.men) if (o.alive) { c.fillStyle = P.shade; c.beginPath(); c.ellipse(this.X(o.x), this.Y(o.y), M * k, M * k * TILT, 0, 0, 7); c.fill(); }
    c.save(); if (hasIce(s.ice, h)) { this.slab(h); c.clip('evenodd'); }   /* shadows and rings lie on the ice, never on the water */
    for (const { p, i } of up) {
      const x = this.X(p.x), y = this.Y(p.y), on = v.mine === p.team;
      c.fillStyle = P.shade; c.beginPath(); c.ellipse(x, y, R * k, R * k * TILT, 0, 0, 7); c.fill();
      c.strokeStyle = TEAM[p.team].main; c.lineWidth = (on ? 2.6 : 1.6); c.stroke();
      if (on) { const q = this.still ? 0.5 : (v.t * 0.8 + i * 0.13) % 1; c.globalAlpha = (1 - q) * 0.7; c.beginPath(); c.ellipse(x, y, R * k * (1 + q * 0.5), R * k * TILT * (1 + q * 0.5), 0, 0, 7); c.stroke(); c.globalAlpha = 1; }
      if (v.active === i) { c.strokeStyle = '#fff'; c.lineWidth = 2; c.beginPath(); c.ellipse(x, y, R * k * 1.22, R * k * 1.22 * TILT, 0, 0, 7); c.stroke(); }
    }
    c.restore();
    const aimOf = i => { const a = v.aims[s.p[i].team]; return a ? a[i % s.each] : null; };
    for (const q of this.gone) if (onIce(q.x, q.y, h, s.ice)) this.fading(q);
    const men = s.men.map((o, m) => ({ o, m })).filter(q => q.o.alive).sort((a, b) => a.o.y - b.o.y);
    const stand = below => { while (men.length && men[0].o.y <= below) { const { o, m } = men.shift(); snowman(c, this.X(o.x), this.Y(o.y) + M * k * 0.62, M * k, { dented: o.hits > 0, side: this.side[m], hit: this.still ? 0 : this.rock[m]?.hit, from: this.rock[m]?.from, night: this.night }); } };
    for (const { p, i } of up) {
      stand(p.y);
      const a = aimOf(i), m = v.spin[i] || {}, moving = Math.hypot(p.vx, p.vy);
      let lx = 0, ly = 0;
      if (moving > 1) { lx = p.vx / moving; ly = p.vy / moving; } else if (a && (a[0] || a[1])) { const l = Math.hypot(a[0], a[1]); lx = a[0] / l; ly = a[1] / l; }
      const fast = Math.min(1, moving / 90), idle = this.still ? 0 : Math.sin(v.t * 2.2 + i * 1.7) * 0.012;
      /* hanging over the edge: the feet keep to the ice and the body tips outward */
      const d = Math.hypot(p.x, p.y) || 1, way = d < holeAt(s.ice, h) + 1 ? -1 : 1, ox = p.x / d * way, oy = p.y / d * way; let over = 0;
      while (over < 9 && hasIce(s.ice, h) && !onIce(p.x - ox * over, p.y - oy * over, h, s.ice)) over += 0.25;
      penguin(c, this.X(p.x - ox * over * 0.6), this.Y(p.y - oy * over * 0.6) + R * k * 0.3, R * k * 0.92, p.team, {
        look: lx, lookY: ly, lean: ox * Math.min(1, over / 3) * 0.2 + lx * fast * 0.32 + (m.wob || 0) * Math.sin(v.t * 26), flap: fast * 1.1 + (m.wob || 0), squash: idle + (m.wob || 0) * 0.25,
        blink: !this.still && (v.t + i * 1.31) % 4.3 < 0.13, hop: v.cheer === p.team && !this.still ? Math.abs(Math.sin(v.t * 6 + i)) * 7 * k : 0 });
    }
    stand(Infinity);
    for (const { p, i } of up) { const a = aimOf(i); if (a && (a[0] || a[1])) this.arrow(p, a, p.team, v.grow ?? 1); }
    for (const [q, w] of swim) if (w === 'front') this.swimmer(q, v.t); this.bits.filter((_, i) => !far[i]).forEach(bit);
  }

  arrow(p, a, team, grow) {                 /* the tip is where the penguin would stop if nothing got in the way */
    const c = this.c, k = this.k, x0 = this.X(p.x), y0 = this.Y(p.y), x1 = this.X(p.x + a[0] / 10 * grow), y1 = this.Y(p.y + a[1] / 10 * grow);
    const l = Math.hypot(x1 - x0, y1 - y0); if (l < 6) return;
    const ux = (x1 - x0) / l, uy = (y1 - y0) / l, hd = Math.min(l * 0.7, 6.5 * k), w = 1.7 * k, st = Math.min(l * 0.25, R * k * 0.55), T = TEAM[team];
    const pt = (q, n) => [x0 + ux * q - uy * n, y0 + uy * q + ux * n];
    c.beginPath(); [pt(st, -w * 0.55), pt(l - hd, -w), pt(l - hd, -w * 2.5), pt(l, 0), pt(l - hd, w * 2.5), pt(l - hd, w), pt(st, w * 0.55)].forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y)); c.closePath();
    c.lineJoin = 'round'; c.strokeStyle = '#fff'; c.lineWidth = 3.5; c.stroke(); c.fillStyle = T.main; c.fill();
  }
}

/* The little pictures on the shape buttons */
const looks = {};
export function drawShape(cv, shape, players) {
  cv.width = 220; cv.height = 180; const c = cv.getContext('2d'), ice = looks[shape + players] ||= iceberg(shape, players, random(players + 4));
  const z = 0.84 / ice.size, X = x => 110 + x * z, Y = y => 82 + y * z * TILT;
  trace(c, ice, 100, X, Y, 0, 13); c.fillStyle = '#86b9cf'; c.fill();
  trace(c, ice, 100, X, Y); c.fillStyle = '#f4fbfe'; c.fill();
  if (shape === 'random') { c.fillStyle = '#1d6f86'; c.font = '86px "Lilita One",sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('?', 110, 86); }
}
