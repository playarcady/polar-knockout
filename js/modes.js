/* The New game pictures: one penguin at a computer, two on their own screens, two sharing one. Drawn on 220 x 190. */
import { penguin } from './draw.js';

const box = (c, x, y, w, h, r, f, line) => { c.fillStyle = f; c.beginPath(); c.roundRect(x, y, w, h, r); c.fill(); if (line) { c.strokeStyle = line; c.lineWidth = 4; c.stroke(); } };
const CASE = '#4c6194', EDGE = '#7489bb', GLASS = '#a9e0ee';

const PICS = {
  cpu(c) {
    box(c, 146, 134, 18, 30, 2, EDGE); box(c, 122, 158, 66, 12, 6, CASE, EDGE);
    box(c, 98, 46, 114, 92, 12, CASE, EDGE); box(c, 109, 57, 92, 70, 6, GLASS);
    c.fillStyle = '#17364a'; for (const x of [134, 166]) c.fillRect(x, 76, 11, 17);
    c.strokeStyle = '#17364a'; c.lineWidth = 6; c.lineCap = c.lineJoin = 'round'; c.beginPath(); c.moveTo(137, 105); c.lineTo(145, 112); c.lineTo(166, 112); c.lineTo(174, 105); c.stroke();
    penguin(c, 50, 172, 42, 0, { look: 1 });
  },
  online(c) {
    for (const [x, team, look] of [[8, 0, 0.7], [128, 1, -0.7]]) {
      box(c, x, 62, 84, 118, 14, CASE, EDGE);
      c.save(); c.beginPath(); c.roundRect(x + 8, 72, 68, 98, 7); c.clip(); c.fillStyle = GLASS; c.fillRect(x, 62, 84, 118); penguin(c, x + 42, 178, 33, team, { look }); c.restore();
    }
    c.strokeStyle = '#3fa65a'; c.fillStyle = '#3fa65a'; c.lineWidth = 7; c.lineCap = 'round';
    c.beginPath(); c.arc(110, 50, 6, 0, 7); c.fill();
    for (const r of [20, 36]) { c.beginPath(); c.arc(110, 50, r, Math.PI * 1.25, Math.PI * 1.75); c.stroke(); }
  },
  local(c) {
    penguin(c, 60, 172, 42, 0, { look: 0.8, lookY: 1, lean: 0.06 }); penguin(c, 160, 172, 42, 1, { look: -0.8, lookY: 1, lean: -0.06 });
    c.save(); c.translate(110, 146); box(c, -44, -29, 88, 58, 10, CASE, EDGE); box(c, -35, -20, 70, 40, 5, GLASS); box(c, -24, -12, 48, 24, 8, '#fff');
    for (const [x, y, f] of [[-12, -3, '#d8453e'], [3, 4, '#d8453e'], [12, -4, '#f2b32c'], [-3, 4, '#f2b32c']]) { c.fillStyle = f; c.beginPath(); c.arc(x, y, 4, 0, 7); c.fill(); }
    c.restore();
  },
};
export function drawMode(cv, kind) { cv.width = 220; cv.height = 190; PICS[kind](cv.getContext('2d')); }
