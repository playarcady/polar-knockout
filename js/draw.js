/* Everything on the canvas. World units come from physics.js; the camera leans back a little, so up-down is squashed. */
import { R, SHRINK, START } from './physics.js';

const TILT = 0.84, THICK = 11, DROP = 0.42, SWIM = 2.1;   // seconds to fall in, and until a swimmer is out of view
const DAY = {
  sky: ['#8fcbd9', '#fbe3cd'], sun: '#fff6d8', glow: 'rgba(255,236,190,.75)', far: ['#c9dbe6', '#f3dfd8'], mid: ['#e9f4f8', '#9fc3d6'],
  sea: ['#4aa3ae', '#1d6f86', '#125268'], wave: 'rgba(225,250,250,.34)', ice: ['#ffffff', '#dff1f6'], side: ['#b9e0ea', '#7cbdd2'], foam: 'rgba(235,252,253,.6)', deep: 'rgba(8,60,82,.28)', rim: '#ffffff',
  next: 'rgba(64,140,168,.6)', under: 'rgba(170,230,235,.28)', shade: 'rgba(30,90,115,.3)', scratch: 'rgba(120,185,205,.4)', stars: false,
};
const NIGHT = {
  sky: ['#0b1233', '#35427a'], sun: '#f4f0dc', glow: 'rgba(210,220,255,.28)', far: ['#2c3869', '#3d4a80'], mid: ['#7f93c4', '#3d4f86'],
  sea: ['#1f4470', '#122c50', '#0a1c38'], wave: 'rgba(170,205,255,.2)', ice: ['#dfeaf9', '#aec6e4'], side: ['#7f9fcb', '#4a6ca3'], foam: 'rgba(190,215,250,.42)', deep: 'rgba(3,10,28,.36)', rim: '#f6faff',
  next: 'rgba(52,86,140,.65)', under: 'rgba(120,170,230,.18)', shade: 'rgba(15,35,80,.38)', scratch: 'rgba(90,125,175,.4)', stars: true,
};
export const TEAM = [
  { main: '#d8453e', dark: '#9e2a2c', body: '#27304a', edge: '#161c30' },
  { main: '#f2b32c', dark: '#b87a10', body: '#4a7ba3', edge: '#2d5678' },
  { main: '#3fa65a', dark: '#256e3a', body: '#5c5147', edge: '#3a322b' },
  { main: '#9a5fd0', dark: '#673a95', body: '#777f92', edge: '#4d5466' },
];

const wobble = n => { const s = Math.sin(n * 127.1) * 43758.5453; return s - Math.floor(s); };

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
  /* scarf: a band cut to the body's own outline so it wraps right round, then a knot with the end hanging from it */
  c.save(); egg(); c.clip();
  c.beginPath(); c.moveTo(-s, -1.3 * s); c.quadraticCurveTo(0, -0.84 * s, s, -1.3 * s); c.lineTo(s, -1.02 * s); c.quadraticCurveTo(0, -0.56 * s, -s, -1.02 * s); c.closePath();
  c.fillStyle = T.main; c.fill(); c.clip(); c.strokeStyle = T.dark; c.lineWidth = 0.07 * s; egg(); c.stroke(); c.restore();
  c.save(); c.translate(0.36 * s, -0.9 * s); c.rotate(-0.12 - flap * 0.22);
  c.fillStyle = T.main; c.strokeStyle = T.dark; c.lineWidth = 0.045 * s; c.lineCap = c.lineJoin = 'round';
  c.beginPath(); c.moveTo(-0.09 * s, 0); c.lineTo(-0.15 * s, 0.5 * s); c.lineTo(0.17 * s, 0.5 * s); c.lineTo(0.1 * s, 0); c.closePath(); c.fill(); c.stroke();
  c.beginPath(); c.ellipse(0, 0, 0.17 * s, 0.155 * s, 0, 0, 7); c.fill(); c.stroke(); c.restore(); c.lineCap = 'round';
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

export class Scene {
  constructor(canvas) {
    this.cv = canvas; this.c = canvas.getContext('2d'); this.night = false; this.bits = []; this.rings = []; this.swim = []; this.shake = 0;
    this.still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  }
  /* top and bottom: how many pixels the panels take */
  resize(top, bottom) {
    const w = this.cv.clientWidth, h = this.cv.clientHeight, d = Math.min(2, devicePixelRatio || 1);
    this.w = w; this.H = h; this.d = d; this.cv.width = Math.round(w * d); this.cv.height = Math.round(h * d);
    const head = 2.1 * R, room = h - top - bottom;
    this.k = Math.max(0.6, Math.min((w - 28) / (2 * START + 4), room / (2 * START * TILT + THICK + head + 8)));
    this.cx = w / 2; this.cy = top + (room + (head - THICK) * this.k) / 2;
    this.hor = Math.max(top * 0.55, Math.min(h * 0.32, this.cy - START * TILT * this.k - 34));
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

  slab(h, grow = 0, deep = 0, up = 0) {     /* the outline of ice of half width h, exactly where the physics says the edge is */
    const c = this.c, k = this.k, a = (h + grow) * k, r = Math.max(0, (h * this.corner + grow) * k);
    c.beginPath(); c.roundRect(this.cx - a, this.cy - a * TILT + up, 2 * a, 2 * a * TILT + deep, [{ x: r, y: r * TILT }]);
  }

  splash(x, y) {
    this.rings.push({ x, y, t: 0 });
    for (let i = 0; i < 18; i++) { const a = wobble(i + x) * 6.3, v = 14 + wobble(i + y) * 34; this.bits.push({ x, y, z: 2, vx: Math.cos(a) * v, vy: Math.sin(a) * v, vz: 50 + wobble(i * 3) * 75, r: 0.8 + wobble(i * 7) * 1.7, t: 0, life: 0.9, water: true }); }
  }
  crumble(h, corner) {                              /* lumps breaking off all round the edge */
    const n = 34;
    for (let i = 0; i < n; i++) {
      const a = i / n * 6.283, q = corner === 1 ? h : Math.pow(Math.abs(Math.cos(a)) ** 5 + Math.abs(Math.sin(a)) ** 5, -0.2) * h, x = Math.cos(a) * q, y = Math.sin(a) * q;
      this.bits.push({ x, y, z: 0, vx: Math.cos(a) * (7 + wobble(i) * 14), vy: Math.sin(a) * (7 + wobble(i + 9) * 14), vz: 0, r: 2.6 + wobble(i * 5) * 3, t: 0, life: 1.5 + wobble(i) * 0.8, water: false, turn: wobble(i * 2) * 6 });
    }
  }
  /* Up the screen is away from us, so off the far edge most of the motion has to be downward or it looks like a jump. */
  fallIn(p, i, o) {
    const v = Math.hypot(p.vx, p.vy), l = Math.max(Math.abs(p.x), Math.abs(p.y)) || 1, ux = v > 8 ? p.vx / v : p.x / l, uy = v > 8 ? p.vy / v : p.y / l;
    this.swim.push({ x: p.x, y: p.y, vx: ux * Math.max(20, v), vy: Math.max(-14, uy * Math.max(20, v)), ux, uy, t: 0, team: p.team, i, wet: false, lean: o?.lean || 0 });
  }
  clear() { this.bits = []; this.rings = []; this.swim = []; }

  tick(dt, onSplash) {
    for (const b of this.bits) { b.t += dt; b.x += b.vx * dt; b.y += b.vy * dt; if (b.water) { b.vz -= 210 * dt; b.z += b.vz * dt; if (b.z < -THICK) b.t = 9; } else { b.vx *= 1 - 1.6 * dt; b.vy *= 1 - 1.6 * dt; } }
    this.bits = this.bits.filter(b => b.t < b.life);
    for (const r of this.rings) r.t += dt; this.rings = this.rings.filter(r => r.t < 1.3);
    for (const s of this.swim) {
      s.t += dt; s.x += s.vx * dt; s.y += s.vy * dt;
      if (!s.wet && s.t > DROP) { s.wet = true; s.vx = s.ux * 36; s.vy = s.uy * 36; this.splash(s.x, s.y); onSplash?.(); }
      if (s.wet) { const f = 1 - 1.1 * dt; s.vx *= f; s.vy *= f; }
    }
    this.swim = this.swim.filter(s => s.t < SWIM);
  }

  swimmer(s, t) {
    const x = this.X(s.x), k = this.k, base = this.Y(s.y) + THICK * k * 0.8;
    this.c.globalAlpha = Math.min(1, Math.max(0, (SWIM - s.t) * 4));
    if (!s.wet) {                           /* tips over the edge, then drops faster and faster; no hop */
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
    this.corner = v.state.corner;
    const { c, k, P } = this, s = v.state, h = v.iceH, t = this.still ? 0 : v.t;
    c.setTransform(1, 0, 0, 1, 0, 0); c.drawImage(this.back, 0, 0); c.scale(this.d, this.d);
    /* waves */
    c.strokeStyle = P.wave; c.lineCap = 'round';
    for (let i = 0; i < 46; i++) {
      const f = wobble(i + 0.11), y = this.hor + 12 + (this.H - this.hor) * f, near = 0.45 + f, x = (wobble(i + 0.53) * (this.w + 160) + t * 5 * near) % (this.w + 160) - 80, l = 11 * near * (1 + wobble(i));
      c.lineWidth = 1.2 + near; c.beginPath(); c.moveTo(x - l, y); c.quadraticCurveTo(x - l / 2, y - 4 * near, x, y); c.quadraticCurveTo(x + l / 2, y - 4 * near, x + l, y); c.stroke();
    }
    const shift = this.shake > 0 && !this.still ? Math.sin(v.t * 70) * this.shake * 3 : 0; c.translate(shift, 0);
    const behind = o => o.y < 0 && Math.abs(o.y) > Math.abs(o.x) * 0.8;
    const ring = r => { c.strokeStyle = P.wave; c.lineWidth = 2.5 * (1.3 - r.t); c.beginPath(); c.ellipse(this.X(r.x), this.Y(r.y) + THICK * k * 0.8, (8 + r.t * 30) * k, (8 + r.t * 30) * k * 0.4, 0, 0, 7); c.stroke(); };
    const bit = b => {
      const x = this.X(b.x), y = this.Y(b.y) - b.z * k + (b.water ? THICK * k * 0.6 : THICK * k * Math.min(0.75, b.t * 2.5)), r = b.r * k; c.globalAlpha = Math.min(1, (b.life - b.t) * 2);
      if (b.water) { c.fillStyle = '#e4fafc'; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); }
      else { c.save(); c.translate(x, y); c.rotate(b.turn); c.fillStyle = P.side[0]; c.beginPath(); c.moveTo(-r, r * 0.5); c.lineTo(-r * 0.5, -r * 0.7); c.lineTo(r * 0.7, -r * 0.6); c.lineTo(r, r * 0.4); c.lineTo(0, r * 0.8); c.fill(); c.fillStyle = P.ice[0]; c.beginPath(); c.moveTo(-r * 0.8, r * 0.1); c.lineTo(-r * 0.4, -r * 0.7); c.lineTo(r * 0.7, -r * 0.6); c.lineTo(r * 0.4, r * 0.1); c.fill(); c.restore(); }
      c.globalAlpha = 1;
    };
    this.rings.filter(behind).forEach(ring); this.swim.filter(behind).forEach(q => this.swimmer(q, v.t)); this.bits.filter(behind).forEach(bit);

    /* the block of ice */
    if (h > 0) {
      const T = THICK * k, top = this.cy - h * k * TILT, bot = this.cy + h * k * TILT;
      const base = grow => { this.slab(h, grow, 0, T); };          /* where the block meets the water */
      base(0); c.save(); c.translate(0, 3.5 * k); c.fillStyle = P.deep; c.fill(); c.restore();
      base(0); c.strokeStyle = P.foam; c.lineWidth = 1.5 * k; c.stroke();
      this.slab(h, 0, T); let g = c.createLinearGradient(0, bot - h * s.corner * k * TILT * 0.5, 0, bot + T); g.addColorStop(0, P.side[0]); g.addColorStop(1, P.side[1]); c.fillStyle = g; c.fill();
      this.slab(h); g = c.createLinearGradient(0, top, 0, bot); g.addColorStop(0, P.ice[0]); g.addColorStop(1, P.ice[1]); c.fillStyle = g; c.fill();
      c.save(); c.clip(); c.strokeStyle = P.scratch; c.lineWidth = 1.4;
      for (let i = 0; i < 15; i++) { const x = this.X((wobble(i + 0.2) * 2 - 1) * 92), y = this.Y((wobble(i + 0.6) * 2 - 1) * 92), l = (8 + wobble(i) * 20) * k; c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + l * 0.5, y - l * 0.28, x + l, y - l * 0.3); c.stroke(); }
      c.restore();
      this.slab(h, -0.6); c.strokeStyle = P.rim; c.lineWidth = 1.6 * k * 0.8; c.stroke();
      if (v.showNext && s.h > SHRINK) { this.slab(s.h - SHRINK); c.setLineDash([5 * k * 0.8, 4.5 * k * 0.8]); c.strokeStyle = P.next; c.lineWidth = 1.5; c.stroke(); c.setLineDash([]); }
    }
    /* standing room: the exact circle that bumps */
    const up = s.p.map((p, i) => ({ p, i })).filter(q => q.p.alive).sort((a, b) => a.p.y - b.p.y);
    for (const { p, i } of up) {
      const x = this.X(p.x), y = this.Y(p.y), on = v.mine === p.team;
      c.fillStyle = P.shade; c.beginPath(); c.ellipse(x, y, R * k, R * k * TILT, 0, 0, 7); c.fill();
      c.strokeStyle = TEAM[p.team].main; c.lineWidth = (on ? 2.6 : 1.6); c.stroke();
      if (on) { const q = this.still ? 0.5 : (v.t * 0.8 + i * 0.13) % 1; c.globalAlpha = (1 - q) * 0.7; c.beginPath(); c.ellipse(x, y, R * k * (1 + q * 0.5), R * k * TILT * (1 + q * 0.5), 0, 0, 7); c.stroke(); c.globalAlpha = 1; }
      if (v.active === i) { c.strokeStyle = '#fff'; c.lineWidth = 2; c.beginPath(); c.ellipse(x, y, R * k * 1.22, R * k * 1.22 * TILT, 0, 0, 7); c.stroke(); }
    }
    const aimOf = i => { const a = v.aims[s.p[i].team]; return a ? a[i % s.each] : null; };
    for (const { p, i } of up) {
      const a = aimOf(i), m = v.spin[i] || {}, moving = Math.hypot(p.vx, p.vy);
      let lx = 0, ly = 0;
      if (moving > 1) { lx = p.vx / moving; ly = p.vy / moving; } else if (a && (a[0] || a[1])) { const l = Math.hypot(a[0], a[1]); lx = a[0] / l; ly = a[1] / l; }
      const fast = Math.min(1, moving / 90), idle = this.still ? 0 : Math.sin(v.t * 2.2 + i * 1.7) * 0.012;
      penguin(c, this.X(p.x), this.Y(p.y) + R * k * 0.3, R * k * 0.92, p.team, {
        look: lx, lookY: ly, lean: lx * fast * 0.32 + (m.wob || 0) * Math.sin(v.t * 26), flap: fast * 1.1 + (m.wob || 0), squash: idle + (m.wob || 0) * 0.25,
        blink: !this.still && (v.t + i * 1.31) % 4.3 < 0.13, hop: v.cheer === p.team && !this.still ? Math.abs(Math.sin(v.t * 6 + i)) * 7 * k : 0 });
    }
    for (const { p, i } of up) { const a = aimOf(i); if (a && (a[0] || a[1])) this.arrow(p, a, p.team, v.grow ?? 1); }
    this.rings.filter(r => !behind(r)).forEach(ring); this.swim.filter(q => !behind(q)).forEach(q => this.swimmer(q, v.t)); this.bits.filter(b => !behind(b)).forEach(bit);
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
