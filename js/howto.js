/* The four little pictures in How to play. Each is drawn on a 220 x 130 canvas. */
import { penguin, TEAM } from './draw.js';

function ice(c, x, y, w, h, r = 22) {
  c.fillStyle = '#86b9cf'; c.beginPath(); c.roundRect(x, y + 11, w, h, r); c.fill();
  c.fillStyle = '#f4fbfe'; c.beginPath(); c.roundRect(x, y, w, h, r); c.fill();
}
function arrow(c, x1, y1, x2, y2, color) {
  const d = Math.sqrt((x2 - x1) ** 2 + (y2 - y1) ** 2), ux = (x2 - x1) / d, uy = (y2 - y1) / d, bx = x2 - ux * 13, by = y2 - uy * 13;
  c.strokeStyle = c.fillStyle = color; c.lineWidth = 6; c.lineCap = 'round';
  c.beginPath(); c.moveTo(x1, y1); c.lineTo(bx, by); c.stroke();
  c.beginPath(); c.moveTo(x2, y2); c.lineTo(bx - uy * 10, by + ux * 10); c.lineTo(bx + uy * 10, by - ux * 10); c.fill();
}
function trail(c, x, y, dir) {
  c.strokeStyle = '#9cc7d8'; c.lineWidth = 3.5; c.lineCap = 'round';
  for (const [dy, l] of [[-28, 14], [-16, 22], [-4, 14]]) { c.beginPath(); c.moveTo(x, y + dy); c.lineTo(x + dir * l, y + dy); c.stroke(); }
}
function pointer(c, x, y) {
  c.save(); c.translate(x, y); c.fillStyle = '#fff'; c.strokeStyle = '#17364a'; c.lineWidth = 3; c.lineJoin = 'round';
  c.beginPath(); c.moveTo(0, 0); c.lineTo(0, 27); c.lineTo(7, 21); c.lineTo(12, 32); c.lineTo(18, 29); c.lineTo(13, 19); c.lineTo(21, 18); c.closePath(); c.fill(); c.stroke(); c.restore();
}
const PICS = [
  c => { ice(c, 14, 20, 192, 86); arrow(c, 76, 72, 158, 52, TEAM[0].main); penguin(c, 60, 92, 23, 0, { look: 0.6 }); pointer(c, 160, 54); },
  c => { ice(c, 14, 20, 192, 86); trail(c, 36, 86, -1); trail(c, 184, 86, 1); penguin(c, 66, 92, 23, 0, { look: 0.6, lean: 0.16 }); penguin(c, 154, 92, 23, 1, { look: -0.6, lean: -0.16 }); },
  c => {
    ice(c, -30, 20, 166, 86); trail(c, 62, 86, -1); penguin(c, 96, 92, 23, 0, { look: 0.6, lean: 0.14 });
    penguin(c, 172, 100, 23, 1, { lean: 0.6, flap: 1.5, look: 0.4 });
    c.strokeStyle = '#d9f1f8'; c.lineWidth = 4; c.lineCap = 'round';
    for (const [x, w] of [[150, 16], [178, 22], [204, 8]]) { c.beginPath(); c.moveTo(x, 118); c.quadraticCurveTo(x + w / 2, 110, x + w, 118); c.stroke(); }
  },
  c => {
    c.globalAlpha = 0.5; ice(c, 14, 10, 192, 100, 26); c.globalAlpha = 1; ice(c, 42, 26, 136, 64, 18);
    c.setLineDash([8, 7]); c.strokeStyle = '#3f8fae'; c.lineWidth = 3; c.beginPath(); c.roundRect(42, 26, 136, 64, 18); c.stroke(); c.setLineDash([]);
    penguin(c, 110, 84, 21, 0);
  },
];
export function drawHowTo(canvases) {
  canvases.forEach((cv, i) => {
    cv.width = 440; cv.height = 260; const c = cv.getContext('2d'); c.scale(2, 2);
    const sea = c.createLinearGradient(0, 0, 0, 130); sea.addColorStop(0, '#62a9be'); sea.addColorStop(1, '#3b7f9b');
    c.fillStyle = sea; c.fillRect(0, 0, 220, 130); PICS[i](c);
  });
}
