/* The game itself: aiming, turns, the computer, and online rooms. */
import * as G from './physics.js';
import { plan } from './ai.js';
import { SHAPES, shapeName, onIce } from './shapes.js';
import { Scene, penguin, drawShape, TEAM } from './draw.js';
import { sound, play, wake } from './sound.js';
import { joinRoom } from './net.js';
import { makeChat } from './chat.js';
import { drawHowTo } from './howto.js';
import { drawMode } from './modes.js';

const $ = s => document.querySelector(s);
const sleep = ms => new Promise(r => setTimeout(r, ms));
const load = (box, k) => { try { return JSON.parse(box.getItem('pk-' + k)); } catch { return null; } };
const save = (box, k, v) => { try { box.setItem('pk-' + k, JSON.stringify(v)); } catch {} };
const prefs = { sound: true, shape: 'square', men: false, theme: null, ...load(localStorage, 'prefs') };
const keep = () => save(localStorage, 'prefs', prefs);
const okShape = x => SHAPES.includes(x);
if (!okShape(prefs.shape)) prefs.shape = 'square';
delete prefs.level; prefs.men = prefs.men === true;
const anySeed = () => crypto.getRandomValues(new Uint32Array(1))[0];
/* random icebergs: out of a dozen, the one least like the last three */
let recent = [];
const reach = (ways => ice => ways.map(([x, y]) => { let r = 0; while (r < 150 && onIce(x * r, y * r, 100, ice)) r += 5; return r; }))(Array.from({ length: 16 }, (_, i) => [Math.cos(i * Math.PI / 8), Math.sin(i * Math.PI / 8)]));
function newSeed(players = 2, shape = prefs.shape, men = prefs.men) {
  if (shape !== 'random') return anySeed();
  let best = null;
  for (let i = 0; i < 12; i++) {
    const seed = anySeed(), edge = reach(G.newGame(seed, players, shape, men).ice), unlike = Math.min(1e9, ...recent.map(o => o.reduce((n, r, k) => n + Math.abs(r - edge[k]), 0)));
    if (!best || unlike > best.unlike) best = { seed, edge, unlike };
  }
  recent = [best.edge, ...recent].slice(0, 3);
  return best.seed;
}
/* names people type: tidied here, and always escaped before they go into the page */
const tidyName = t => typeof t === 'string' ? t.replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202e\u2066-\u2069]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 14).trim() : '';
const esc = t => t.replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
prefs.nick = tidyName(prefs.nick); prefs.names = Array.from({ length: G.MOST }, (_, i) => tidyName(prefs.names?.[i]));
const blank = () => G.noAims(s), allBlank = () => Array.from({ length: s.players }, blank);

const cv = $('#ice'), scene = new Scene(cv);
let mode = 'cpu';                 // cpu, local or online
let s = G.newGame(newSeed(), 2, prefs.shape, prefs.men), iceH = s.h;
let phase = 'aim';                // lobby, aim, wait, watch, pass, show, slide, break, over
let seat = 0;                     // whose aims this screen is setting; -1 when only watching
let aims = allBlank(), bot = null, active = null, drag = null;
let game = 0;                     // goes up with each new game, so leftovers of an old one stop
let spin = [], cheer = null, grow = 1, acc = 0, slid = null;

/* ---------- running tally ----------
   Wins are kept on this device against the computer and for each number of players passing the screen.
   Online they belong to the room: see net.tally. */
let record = load(localStorage, 'record') || {};
/* scores used to be kept apart for easy, medium and hard: add them together */
for (const k of ['cpu easy', 'cpu medium', 'cpu hard']) if (record[k]) { record['cpu '] = [0, 1].map(i => (record['cpu ']?.[i] | 0) + (record[k][i] | 0)); delete record[k]; }
/* Pass and play scores follow the people, whatever order they sit in: kept in alphabetical order of name. */
const group = () => names().map(n => n.toLowerCase()).sort();
const recordKey = () => mode === 'cpu' ? 'cpu ' : 'pass ' + (group().every((n, i) => n === 'player ' + (i + 1)) ? s.players : group().join(', '));
const recordAt = t => mode === 'cpu' ? t : group().indexOf(names()[t].toLowerCase());
const count = v => Number.isInteger(v) && v > 0 ? v : 0;
function wins() {                   /* one number per player, or null before anyone has won */
  const w = Array.from({ length: s.players }, (_, t) => count(mode === 'online' ? net.tally.w[(net.g?.slots || present())[t]] : record[recordKey()]?.[recordAt(t)]));
  return w.some(Boolean) ? w : null;
}
const ahead = w => { if (!w) return -1; const top = Math.max(...w); return w.filter(v => v === top).length === 1 ? w.indexOf(top) : -1; };   /* level scores: nobody */
function addWin(t) {
  if (mode === 'online') {
    const best = tallies().find(x => x.n >= net.g.n);      /* someone has already counted this game */
    if (best) net.tally = best;
    else if (net.tally.n < net.g.n) { net.tally = { n: net.g.n, w: [...net.tally.w] }; if (t !== 'draw') net.tally.w[net.g.slots[t]]++; }
    share();
  } else if (t !== 'draw') { const w = Array.from({ length: s.players }, (_, i) => count(record[recordKey()]?.[i])); w[recordAt(t)]++; record[recordKey()] = w; save(localStorage, 'record', record); }
}
const CROWN = '<svg class="crown" viewBox="0 0 44 32" role="img" aria-label="in the lead"><path d="M5 27 2.5 9.5 13 16.5 22 3.5l9 13 10.5-7L39 27q-17 3.5-34 0Z"/></svg>';

/* ---------- words ---------- */
const names = () => {
  if (mode === 'cpu') return ['You', 'Computer'];
  const n = Array.from({ length: s.players }, (_, t) => {
    if (mode === 'local') return prefs.names[t] || 'Player ' + (t + 1);
    if (t === seat) return prefs.nick || 'You';
    return net.names[(net.g?.slots || present())[t]] || (s.players === 2 && seat >= 0 ? 'Friend' : 'Player ' + (t + 1));
  });
  if (mode === 'local') n.forEach((x, t) => { for (let k = 2; n.slice(0, t).some(y => y.toLowerCase() === n[t].toLowerCase()); k++) n[t] = x + ' ' + k; });   /* two Sams: Sam and Sam 2 */
  return n;
};
const say = t => { $('#msg').textContent = t; };
/* the card itself takes the focus: browsers otherwise pick its first button and draw a box around it */
const openCard = id => { $(id).showModal(); $(id).focus({ preventScroll: true }); };
const list = a => a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1];
function hud() {
  chat.turnOn(mode === 'online' && !!net.room && Object.keys(net.names).some(i => +i !== net.slot && net.seen.has(+i)));
  const box = $('#top .score'), n = s.players, round = $('#round'), many = n > 2;
  box.querySelectorAll('.side').forEach(e => e.remove());
  box.classList.toggle('many', many); box.style.setProperty('--n', n);
  const won = wins(), top = ahead(won);
  names().forEach((name, t) => {
    const el = document.createElement('div'), left = G.alive(s, t);
    el.className = 'side t' + t; el.setAttribute('role', 'group'); el.setAttribute('aria-label', `${name}: ${left} of ${s.each} penguins on the ice${won ? `, ${won[t]} ${won[t] === 1 ? 'win' : 'wins'}` : ''}`);
    el.innerHTML = `<span class="who">${t === top ? CROWN : ''}<span>${esc(name)}</span>${won ? `<b>${won[t]}</b>` : ''}</span><span class="pips">${Array.from({ length: s.each }, (_, i) => `<i class="${i < left ? '' : 'gone'}"></i>`).join('')}</span>`;
    if (t && !many) round.after(el); else round.before(el);
  });
  const lobby = phase === 'lobby', here = present().length;
  round.textContent = lobby ? 'Getting ready' : '';
  $('#invite').hidden = !lobby; $('#invite').textContent = leader() ? 'Room options' : 'Room code';
  $('#skip').hidden = !(mode === 'online' && s.players > 2 && phase !== 'over' && !lobby && missing().length && leader());
  $('#go').hidden = lobby && !leader();
  $('#go').disabled = lobby ? here < 2 : phase !== 'aim';
  $('#go').textContent = lobby ? 'Start game' : mode === 'local' && G.standing(s).some(t => t > seat) ? 'Done aiming' : 'Launch';
  const pick = mode === 'online' && (phase === 'over' || leader());
  $('#start').hidden = $('#room .shapes').hidden = $('#room .switch').hidden = !pick; $('#start').disabled = here < 2; showShapes();
  $('#who').textContent = here < 2 ? 'Waiting for friends to join.' : `${list([...names()].sort((a, b) => (b === 'You') - (a === 'You')))} are here.`;
}
const friend = first => { const n = names()[1 - seat]; return n === 'Friend' ? (first ? 'Your friend' : 'your friend') : n; };
function prompt() {
  const away = mode === 'online' && phase !== 'lobby' && phase !== 'over' ? missing() : [];
  const lost = () => say(`${list(away.map(t => names()[t]))} ${away.length > 1 ? 'are' : 'is'} offline. Waiting for them to come back.`.replace(/^Friend /, 'Your friend '));
  if (phase === 'lobby') {
    const n = present().length;
    say(leader() ? n < 2 ? 'Waiting for friends to join.' : `${n} players are here. Start when everyone’s in.` : `${n} players are here. Waiting for the host to start.`);
  } else if (phase === 'aim') {
    if (away.length) lost();
    else if (mode === 'online' && s.round && others().length && others().every(t => net.locks[t] > s.round)) say(s.players === 2 ? `${friend(true)} is ready.` : 'Everyone else is ready.');
    else if (mode === 'local') say(`${names()[seat]}, drag your penguins to aim.`);
    else say('Drag your penguins to aim.');
  } else if (phase === 'wait') { if (away.length) lost(); else say(mode === 'cpu' ? 'The computer is still thinking…' : `You’re all set. Waiting for ${s.players === 2 ? friend() : 'the others'}…`); }
  else if (phase === 'watch') { if (away.length) lost(); else say(seat < 0 ? 'You’re in for the next game. Watch this one!' : G.alive(s, seat) ? 'They carried on without you. You’re back in next game.' : 'You’re out, so enjoy the show.'); }
}

/* ---------- rounds ---------- */
function begin(state, m = mode) {
  game++; mode = m; s = state; iceH = s.h; scene.clear(); cheer = null; slid = null; bot = null; acc = 0;
  if (mode !== 'online') seat = 0;
  for (const d of document.querySelectorAll('dialog[open]')) d.close();
  nextRound();
}
function nextRound() {
  aims = allBlank(); spin = s.p.map(() => ({ wob: 0 })); active = drag = null; grow = 1; phase = 'aim';
  if (mode === 'local') seat = G.standing(s)[0];
  if (mode === 'cpu') bot = plan(s, 1);
  if (mode === 'online') return resume();
  hud(); prompt();
}
async function lockIn() {
  if (phase !== 'aim') return;
  wake(); drag = active = null; const id = game;
  const next = mode === 'local' ? G.standing(s).find(t => t > seat) : undefined;
  if (next !== undefined) {
    phase = 'pass'; hud(); say('');
    $('#passH').textContent = `${names()[next]}’s turn to aim`; $('#passP').textContent = 'Pass the screen over. Earlier aims are hidden until launch.'; openCard('#pass'); return;
  }
  if (mode === 'online') { net.my = aims[seat].map(G.tidyAim); net.lock = s.round + 1; phase = 'wait'; hud(); prompt(); share(); check(); return; }
  if (mode === 'cpu') { phase = 'wait'; hud(); prompt(); const a = await bot; if (id !== game) return; aims[1] = a; }
  resolve();
}
async function resolve() {
  const id = game, gone = () => id !== game;
  phase = 'show'; hud(); say(''); grow = 0; active = null;
  await sleep(850); if (gone()) return;
  const sent = aims; aims = allBlank();
  G.launch(s, sent); play.launch(); phase = 'slide'; acc = 0;
  await new Promise(r => slid = r); if (gone()) return;
  await sleep(450); if (gone()) return;
  if (G.result(s) === null) {
    phase = 'break'; say('The ice is breaking…'); play.crack(); scene.shake = 1; scene.crumble(s.h, s.ice);
    G.shrink(s, event);
    await sleep(1100); if (gone()) return;
  } else s.round++;
  const w = G.result(s);
  if (w === null) return nextRound();
  over(w);
}
async function over(w) {
  const id = game; phase = 'over'; addWin(w); hud(); say(''); if (w !== 'draw') cheer = w;
  const n = names(), mine = mode !== 'local' && w === seat, won = wins(), top = ahead(won);
  $('#endH').textContent = w === 'draw' ? 'It’s a draw!' : mine ? 'You win!' : n[w] + ' wins!';
  /* a win gets a cheering penguin and confetti; losing to someone, or a draw, stays quiet */
  const party = w !== 'draw' && (mode === 'local' || mine);
  $('#end').className = 'card ' + (party ? 'party' : 'quiet'); $('#confetti').replaceChildren();
  $('#tally').innerHTML = won ? won.map((v, t) => `<div class="t${t}"><b>${v}</b><span>${t === top ? CROWN : ''}<i>${esc(n[t])}</i></span></div>`).join('') : '';
  (mode === 'local' || mine ? play.win : w === 'draw' ? play.crack : play.lose)();
  await sleep(1500); if (id === game && !$('#end').open && !$('#setup').open) { if (mode === 'online') { const f = document.activeElement; $('#end').show(); (f?.id === 'say' ? f : $('#end')).focus({ preventScroll: true }); } else openCard('#end'); if (party) { confetti(); champ(w); } }   /* online it leaves the chat within reach */
}
/* the winner gives a small happy hop now and then */
function champ(team) {
  const cv = $('#champ'), c = cv.getContext('2d'), S = 76, FLOOR = 262, t0 = performance.now(); cv.width = 320; cv.height = 280;
  const still = matchMedia('(prefers-reduced-motion:reduce)').matches, mine = champ.run = {};
  const ease = x => x * x * (3 - 2 * x), bump = x => x <= 0 || x >= 1 ? 0 : 4 * x * (1 - x);
  const frame = now => {
    if (champ.run !== mine || !$('#end').open) return;
    const t = still ? 0 : Math.max(0, now - t0) / 1000 % 2.2, air = bump((t - 0.18) / 0.36);
    const squash = 0.04 * bump(t / 0.22) + 0.05 * bump((t - 0.52) / 0.26);
    c.clearRect(0, 0, 320, 280);
    c.fillStyle = `rgba(20,60,85,${0.2 - 0.05 * air})`; c.beginPath(); c.ellipse(160, FLOOR + 4, 66 - 8 * air, 11 - 2 * air, 0, 0, 7); c.fill();
    penguin(c, 160, FLOOR, S, team, { hop: 20 * air, squash, flap: 0.5 + 0.6 * ease(air) });
    if (!still) requestAnimationFrame(frame);
  };
  frame(t0);
}
function confetti() {
  const r = (a, b) => a + Math.random() * (b - a);
  $('#confetti').replaceChildren(...Array.from({ length: 70 }, (_, i) => {
    const e = document.createElement('i');
    e.style.cssText = `left:${r(0, 100)}%;width:${r(7, 12)}px;height:${r(10, 18)}px;background:${TEAM[i % 4].main};--x:${r(-70, 70)}px;--r:${r(300, 1000)}deg;animation-duration:${r(2.2, 3.8)}s;animation-delay:${r(0, 0.9)}s`;
    return e;
  }));
}
function event(kind, e) {
  if (kind === 'hit') { if (e.v > 4) play.hit(e.v); const w = Math.min(0.2, e.v / 500); spin[e.i].wob = Math.max(spin[e.i].wob, w); spin[e.j].wob = Math.max(spin[e.j].wob, w); }
  else if (kind === 'bump') { if (e.v > 4) play.thud(e.v); spin[e.i].wob = Math.max(spin[e.i].wob, Math.min(0.2, e.v / 500)); scene.knock(e.m, e.v, s.p[e.i].x < s.men[e.m].x ? -1 : 1); }
  else if (kind === 'smash') { play.crumble(); scene.melt(e.m, e.x, e.y); }
  else if (kind === 'topple') scene.fallIn({ ...e, man: true, dented: s.men[e.m].hits > 0 }, e.m);
  else { scene.fallIn({ ...e, team: s.p[e.i].team }, e.i); hud(); }
}

/* ---------- aiming ---------- */
const at = e => { const r = cv.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
function grab(px, py) {             /* the nearest of your penguins, or the tip of an arrow you've already drawn */
  let best = null, bd = Infinity;
  s.p.forEach((p, i) => {
    if (!p.alive || p.team !== seat) return;
    const a = aims[seat][i % s.each], reach = Math.max(26, G.R * 1.9 * scene.k);
    const d = Math.min(Math.hypot(px - scene.X(p.x), py - scene.Y(p.y)), Math.hypot(px - scene.X(p.x), py - scene.Y(p.y) + G.R * scene.k) + 4);
    if (d < reach && d < bd) { bd = d; best = { i, ox: 0, oy: 0, tip: false }; }
    if (a[0] || a[1]) { const tx = scene.X(p.x + a[0] / 10), ty = scene.Y(p.y + a[1] / 10), t = Math.hypot(px - tx, py - ty); if (t < 24 && t < bd) { bd = t; best = { i, ox: tx - px, oy: ty - py, tip: true }; } }
  });
  return best;
}
cv.addEventListener('pointerdown', e => {
  wake(); if (phase !== 'aim' || drag || e.button) return;
  const [x, y] = at(e), g = grab(x, y); if (!g) { active = null; return; }
  drag = { ...g, id: e.pointerId, x, y, moved: g.tip }; active = g.i; try { cv.setPointerCapture(e.pointerId); } catch {}
});
cv.addEventListener('pointermove', e => {
  const [x, y] = at(e);
  if (!drag) { cv.style.cursor = phase === 'aim' && grab(x, y) ? 'grab' : 'default'; return; }
  if (e.pointerId !== drag.id) return;
  if (!drag.moved && Math.hypot(x - drag.x, y - drag.y) < 7) return;
  drag.moved = true; cv.style.cursor = 'grabbing';
  const p = s.p[drag.i], [wx, wy] = scene.world(x + drag.ox, y + drag.oy), a = G.tidyAim([(wx - p.x) * 10, (wy - p.y) * 10]);
  aims[seat][drag.i % s.each] = Math.hypot(a[0], a[1]) < 70 ? [0, 0] : a;
});
const drop = e => {
  if (!drag || e.pointerId !== drag.id) return;
  if (!drag.moved) aims[seat][drag.i % s.each] = [0, 0]; else play.aim();   /* a plain tap clears that penguin's aim */
  drag = null; cv.style.cursor = 'default'; hud();
};
cv.addEventListener('pointerup', drop); cv.addEventListener('pointercancel', drop);
addEventListener('keydown', e => {
  if (phase !== 'aim' || document.querySelector('dialog[open]') || (e.target !== document.body && e.target !== cv)) return;
  const mine = s.p.map((p, i) => i).filter(i => s.p[i].team === seat);
  if (/^[1-4]$/.test(e.key)) { const i = mine[e.key - 1]; if (s.p[i]?.alive) active = i; }
  else if (e.key.startsWith('Arrow') && active != null) {
    const n = e.shiftKey ? 100 : 25, a = aims[seat][active % s.each], d = { ArrowLeft: [-n, 0], ArrowRight: [n, 0], ArrowUp: [0, -n], ArrowDown: [0, n] }[e.key];
    aims[seat][active % s.each] = G.tidyAim([a[0] + d[0], a[1] + d[1]]); hud(); e.preventDefault();
  } else if (e.key === 'Enter' && !e.repeat) { e.preventDefault(); lockIn(); }
});

/* ---------- online ----------
   Up to four people share a room, each in a numbered place (slot). A game lists the slots playing it; a player's
   seat is their position in that list. Everyone shares which round they have locked, and shows their aims for a
   round only once everybody still playing has locked it, so nobody can peek. The whole game is its seed plus the
   aims so far, and everyone passes on all they know, so a reload or a dropped connection can catch up. */
const net = { room: null, code: '', slot: 0, k: '', peers: new Map(), names: {}, seen: new Set(), g: null, h: [], locks: [], lock: 0, my: null, out: {}, tally: { n: 0, w: [0, 0, 0, 0] }, joining: 0 };   /* tally: wins for each slot, up to game n */
const slots = () => net.g?.slots || present();
const chat = makeChat({
  me: () => net.slot,
  team: i => Math.max(0, slots().includes(i) ? slots().indexOf(i) : i),
  name: i => net.names[i] || (s.players === 2 ? 'Friend' : 'Player ' + (i + 1)),
  plate: i => document.querySelectorAll('.side')[slots().indexOf(i)],
  moved: () => fit(),
  changed: onlyHeard => onlyHeard ? keepRoom() : share(),
});
const okAims = (a, n) => Array.isArray(a) && a.length === n && a.every(v => Array.isArray(v) && v.length === 2 && v.every(Number.isInteger));
const okSlot = x => Number.isInteger(x) && x >= 0 && x < G.MOST;
const okG = g => g && Number.isInteger(g.seed) && g.seed >= 0 && g.seed < 2 ** 32 && Number.isInteger(g.n) && g.n > 0 && g.n < 1e6
  && Array.isArray(g.slots) && g.slots.length >= 2 && g.slots.length <= G.MOST && g.slots.every(okSlot) && new Set(g.slots).size === g.slots.length && okShape(g.shape) && typeof g.men === 'boolean';
const cleanHist = (h, n) => { const o = []; if (Array.isArray(h)) for (const a of h.slice(0, 20)) { if (!okAims(a, n)) break; o.push(a.map(G.tidyAim)); } return o; };
const okTally = x => x && Number.isInteger(x.n) && x.n >= 0 && Array.isArray(x.w) && x.w.length === G.MOST ? { n: x.n, w: x.w.map(count) } : null;
const tallies = () => [...net.peers.values()].map(p => okTally(p.tally)).filter(Boolean).sort((a, b) => b.n - a.n);
const newer = (a, b) => !b || a.n > b.n || (a.n === b.n && a.seed > b.seed);
const same = (a, b) => !!a && !!b && a.seed === b.seed && a.n === b.n;
const present = () => mode === 'online' && net.room ? [net.slot, ...net.peers.keys()].sort() : [];
const leader = () => present()[0] === net.slot;
const needed = (st = s) => G.standing(st).filter(t => !(net.out[t] <= st.round));   /* whose aims this round waits for */
const others = () => needed().filter(t => t !== seat);
const missing = () => net.g ? others().filter(t => !net.peers.has(net.g.slots[t]) && !net.h[t]?.[s.round]) : [];
const gather = st => { const need = needed(st); return need.every(t => net.h[t][st.round]) ? Array.from({ length: st.players }, (_, t) => need.includes(t) ? net.h[t][st.round] : G.noAims(st)) : null; };
function keepRoom() {
  if (net.room) save(sessionStorage, 'room', { code: net.code, slot: net.slot, g: net.g, h: net.h, lock: net.lock, my: net.my, out: net.out, tally: net.tally, names: net.names, chat: chat.keep() });
}
function share() {
  if (!net.room) return;
  keepRoom();
  net.room.presence({ v: 10, k: net.k, shape: prefs.shape, men: prefs.men, name: prefs.nick, chat: chat.out, slot: net.slot, g: net.g, lock: net.lock, h: net.h, out: net.out, tally: net.tally }).catch(() => {});
}
function setGame(g, old = {}) {
  const n = g.slots.length, e = G.each(n), was = net.g;
  /* someone new in a place starts from nought, not from the last person's wins */
  if (was && g.n === was.n + 1) net.tally = { n: net.tally.n, w: net.tally.w.map((v, i) => was.slots.includes(i) ? v : 0) };
  Object.assign(net, { g, h: g.slots.map((_, t) => cleanHist(old.h?.[t], e)), locks: g.slots.map(() => 0), out: {}, my: okAims(old.my, e) ? old.my.map(G.tidyAim) : null, lock: old.lock | 0 });
  takeOut(old.out); seat = g.slots.indexOf(net.slot); if (seat >= 0) net.lock = Math.max(net.lock, net.h[seat].length);
  const st = G.newGame(g.seed, n, g.shape, g.men);
  for (let a; G.result(st) === null && (a = gather(st));) G.playRound(st, a);
  begin(st, 'online');
}
function takeOut(o) {
  let changed = false;
  if (o && typeof o === 'object') net.g.slots.forEach((_, t) => { const r = o[t]; if (Number.isInteger(r) && r >= 0 && r < 20 && !(net.out[t] <= r)) { net.out[t] = r; changed = true; } });
  return changed;
}
/* what this screen does at the start of a round: aim, go back to waiting after a reload, or watch */
function resume() {
  const w = G.result(s); if (w !== null) return over(w);
  if (!needed().includes(seat)) phase = 'watch';
  else if (net.lock > s.round && (net.h[seat][s.round] || net.my)) { aims[seat] = (net.h[seat][s.round] || net.my).map(a => [...a]); phase = 'wait'; }
  hud(); prompt(); check();
}
function check() {                  /* show my aims once all have locked, and play the round once all are shown */
  if (mode !== 'online' || !net.g || (phase !== 'wait' && phase !== 'watch' && phase !== 'aim')) return;
  const r = s.round, need = needed();
  if (phase === 'aim' && !need.includes(seat)) { phase = 'watch'; hud(); prompt(); }
  if (phase === 'aim') return;
  if (phase === 'wait' && net.my && net.h[seat].length === r && others().every(t => net.locks[t] > r || net.h[t][r])) { net.h[seat][r] = net.my; share(); }
  const all = gather(s); if (all) { aims = all; resolve(); }
}
function lobby() {
  const n = Math.max(2, Math.min(G.MOST, present().length));
  const host = present()[0], theirs = net.peers.get(host)?.shape, shape = host === net.slot ? prefs.shape : okShape(theirs) ? theirs : 'square', men = host === net.slot ? prefs.men : net.peers.get(host)?.men === true;
  if (phase !== 'lobby' || s.players !== n || s.shape !== shape || s.obstacles !== men) { game++; s = G.newGame(newSeed(n, shape, men), n, shape, men); iceH = s.h; scene.clear(); cheer = null; slid = null; aims = allBlank(); spin = s.p.map(() => ({ wob: 0 })); active = drag = null; }
  phase = 'lobby'; seat = present().indexOf(net.slot); hud(); prompt();
}
function startOnline(shape = prefs.shape, men = prefs.men) {
  if (!net.room || present().length < 2) return;
  setGame({ seed: newSeed(present().length, shape, men), n: (net.g?.n || 0) + 1, slots: present(), shape, men }); share();
}
function carryOn() { for (const t of missing()) net.out[t] = s.round; hud(); prompt(); share(); check(); }
function hear(list) {
  if (mode !== 'online' || !net.room) return;
  const ps = list.map(x => x.presence).filter(p => p?.v === 10 && okSlot(p.slot) && typeof p.k === 'string');
  /* two people who joined at the same moment can pick the same place: one of them moves */
  if (net.lock === 0 && !net.g?.slots.includes(net.slot) && ps.some(p => p.slot === net.slot && p.k < net.k)) {
    const free = [1, 2, 3].find(i => !ps.some(p => p.slot === i));
    if (!free) { offline('cpu'); return openSetup('That room is full.'); }
    net.slot = free; share();
  }
  net.peers = new Map(ps.filter(p => p.slot !== net.slot).map(p => [p.slot, p]));
  for (const [slot, p] of net.peers) { net.names[slot] = tidyName(p.name); net.seen.add(slot); }
  chat.hear(net.peers);
  let news = false, behind = false;
  /* catch up on the tally, but don't give away a game still being played out on this screen */
  const best = tallies().find(x => !net.g || phase === 'over' || x.n < net.g.n); if (best && best.n > net.tally.n) { net.tally = best; news = true; }
  for (const p of ps) {
    if (!okG(p.g)) { behind ||= !!net.g; continue; }
    const g = { seed: p.g.seed, n: p.g.n, slots: [...p.g.slots], shape: p.g.shape, men: p.g.men };
    if (newer(g, net.g)) { setGame(g, { h: p.h, out: p.out }); news = true; }
    if (!same(g, net.g)) { behind = true; continue; }
    const from = g.slots.indexOf(p.slot);
    if (from >= 0 && Number.isInteger(p.lock)) net.locks[from] = Math.max(net.locks[from], Math.min(p.lock, 20));
    g.slots.forEach((_, t) => { const h = cleanHist(p.h?.[t], s.each); if (net.g && h.length > net.h[t].length) { net.h[t] = h; news = true; } });
    if (takeOut(p.out)) news = true;
  }
  if (news || behind) share();
  if (!net.g) return lobby();
  hud(); if (['aim', 'wait', 'watch'].includes(phase)) prompt();
  check();
}
async function enter(code, host, saved) {
  const turn = ++net.joining; $('#err').textContent = ''; await leave(turn);
  say('Connecting…');
  const fail = why => { begin(G.newGame(newSeed(), 2, prefs.shape, prefs.men), 'cpu'); openSetup(why); };
  let room; try { room = await joinRoom(code); }
  catch { if (turn === net.joining) fail('Could not connect from this network. Try another wifi or mobile data.'); return; }
  if (turn !== net.joining) return room.leave();
  let slot = host ? 0 : saved && okSlot(saved.slot) ? saved.slot : null;
  if (slot === null) {              /* give friends already here a moment to be heard, then take a free place */
    for (let i = 0; i < 30 && !room.peers().length; i++) await sleep(100);
    await sleep(600);
    if (turn !== net.joining) return room.leave();
    slot = [1, 2, 3].find(i => !room.peers().some(p => p.presence?.slot === i));
    if (!slot) { room.leave(); return fail('That room is full.'); }
  }
  Object.assign(net, { room, code, slot, k: Array.from(crypto.getRandomValues(new Uint8Array(6)), b => b.toString(16).padStart(2, '0')).join(''), peers: new Map(), names: Object.fromEntries([0, 1, 2, 3].map(i => [i, tidyName(saved?.names?.[i])])), g: null, h: [], locks: [], lock: 0, my: null, out: {}, tally: okTally(saved?.tally) || { n: 0, w: [0, 0, 0, 0] } });
  chat.reset(saved?.chat); net.seen = new Set(chat.keep().log.map(e => e.slot));   /* a chat already under way stays open after a reload */
  mode = 'online'; history.replaceState(null, '', '#' + code);
  if (saved && okG(saved.g)) setGame(saved.g, saved); else { phase = ''; lobby(); }
  if (host && !saved) showRoom();
  share(); room.onPeers(hear);
}
const showRoom = () => { $('#roomCode').textContent = net.code; $('#roomCode').classList.remove('url'); $('#copy').textContent = 'Copy invite link'; if (!$('#room').open) openCard('#room'); };
async function leave(turn = ++net.joining) {
  chat.reset(); const r = net.room; net.room = null; net.g = null; net.peers = new Map(); try { sessionStorage.removeItem('pk-room'); } catch {}
  if (location.hash) history.replaceState(null, '', location.pathname + location.search);
  if (r) await r.leave().catch(() => {});
  return turn;
}
const LETTERS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
const makeCode = () => Array.from(crypto.getRandomValues(new Uint8Array(6)), b => LETTERS[b % LETTERS.length]).join('');
const tidyCode = c => { c = String(c).toUpperCase().replace(/[^A-Z0-9]/g, ''); return c.length === 6 ? c : ''; };

/* ---------- buttons ---------- */
/* first who you're playing, then only that choice's options */
const TITLES = { cpu: 'Play the computer', online: 'Play online', local: 'Pass & Play' };
function pickKind(k, invite = '') {
  $('#setup').classList.toggle('invited', !!invite); $('#code').value = invite;
  $('#setupH').textContent = invite ? 'Your friend invited you!' : TITLES[k] || 'New game'; $('#back').hidden = !k || !!invite; $('#kinds').hidden = !!k;
  for (const d of document.querySelectorAll('[data-for]')) d.hidden = d.dataset.for !== k;
  const of = { cpu: 'cpu ', local: 'pass ' }[k]; $('#reset').dataset.of = of; $('#reset').hidden = !of || !Object.keys(record).some(x => x.startsWith(of));
}
document.querySelectorAll('[data-kind]').forEach(b => {
  b.onclick = () => { $('#err').textContent = ''; pickKind(b.dataset.kind); };
  drawMode(b.querySelector('canvas'), b.dataset.kind);
});
/* two taps, so nobody loses their scores by accident */
let armed = 0;
$('#reset').onclick = () => {
  const b = $('#reset');
  if (!armed) { b.textContent = 'Tap again to reset'; armed = setTimeout(() => { armed = 0; b.textContent = 'Reset scores'; }, 3000); return; }
  clearTimeout(armed); armed = 0; b.textContent = 'Reset scores'; b.hidden = true;
  for (const k of Object.keys(record)) if (k.startsWith(b.dataset.of)) delete record[k];
  save(localStorage, 'record', record); hud();
};
$('#back').onclick = () => { $('#err').textContent = ''; pickKind(null); };
function openSetup(err = '') { pickKind(err ? 'online' : null); $('#err').textContent = err; if ($('#end').open) $('#end').close(); if (!$('#setup').open) openCard('#setup'); }
const offline = (m, players = 2) => { leave(); begin(G.newGame(newSeed(players), players, prefs.shape, prefs.men), m); };
$('#go').onclick = () => phase === 'lobby' ? startOnline() : lockIn();
$('#start').onclick = () => startOnline(); $('#skip').onclick = carryOn;
/* online: the host can pick another iceberg at any time, and anyone can between games, without leaving the room */
$('#new').onclick = $('#other').onclick = () => {
  if (!net.room || (phase === 'over' && present().length < 2)) return openSetup();
  if (phase === 'over') $('#end').close();
  if (net.g) { prefs.shape = net.g.shape; prefs.men = net.g.men; hud(); }
  showRoom();
};
$('#invite').onclick = showRoom; $('#leaveRoom').onclick = () => { offline('cpu'); openSetup(); };
/* no button is highlighted when these open, but Enter still presses the main one */
for (const id of ['#pass', '#end']) $(id).onkeydown = e => { if (e.key === 'Enter' && !e.repeat && e.target === $(id)) { e.preventDefault(); $(id + ' .main').click(); } };
$('#howBtn').onclick = () => { drawHowTo(document.querySelectorAll('#how canvas')); openCard('#how'); };
$('#again').onclick = () => {
  $('#end').close();
  if (mode === 'online') { if (present().length < 2) say('Everyone else has left. Press New game to play again.'); else startOnline(net.g.shape, net.g.men); }
  else begin(G.newGame(newSeed(s.players, s.shape, s.obstacles), s.players, s.shape, s.obstacles));
};
$('#passGo').onclick = () => $('#pass').close();
$('#pass').addEventListener('close', () => { if (phase === 'pass') { seat = G.standing(s).find(t => t > seat); phase = 'aim'; hud(); prompt(); } });
$('#setup').addEventListener('close', () => { if (phase === 'over') say('Press New game to play again.'); });
/* the iceberg buttons: against the computer one tap starts the game, elsewhere it only chooses */
for (const box of document.querySelectorAll('.shapes')) box.append(...SHAPES.map(shape => {
  const b = document.createElement('button'); b.type = 'button'; b.className = 'shape'; b.dataset.shape = shape; b.append(document.createElement('canvas'), document.createElement('span'));
  b.onclick = () => {
    prefs.shape = shape; keep();
    if (box.closest('[data-for=cpu]')) return offline('cpu');
    if (phase === 'lobby' && net.room) { lobby(); share(); }
    showShapes();
  };
  return b;
}));
/* the obstacles switch under each set of icebergs */
for (const box of document.querySelectorAll('.shapes')) {
  const l = document.createElement('label'), i = document.createElement('input'); l.className = 'switch'; i.type = 'checkbox'; i.setAttribute('role', 'switch'); l.append('Obstacles', i); box.after(l);
  i.onchange = () => { prefs.men = i.checked; keep(); if (phase === 'lobby' && net.room) { lobby(); share(); } showShapes(); };
}
function showShapes() {             /* the pictures match the number of players, as the shapes do */
  for (const i of document.querySelectorAll('.switch input')) i.checked = prefs.men;
  for (const box of document.querySelectorAll('.shapes')) {
    const n = box.closest('#room') ? Math.max(2, present().length) : box.closest('[data-for=local]') ? prefs.players || 2 : 2, starts = !!box.closest('[data-for=cpu]');
    for (const b of box.children) {
      if (!starts) b.setAttribute('aria-pressed', b.dataset.shape === prefs.shape);
      if (b.dataset.n !== String(n)) { b.dataset.n = n; b.lastChild.textContent = shapeName(b.dataset.shape, n); drawShape(b.firstChild, b.dataset.shape, n); }
    }
  }
}
document.fonts?.load('86px "Lilita One"').then(() => { for (const b of document.querySelectorAll('.shape')) delete b.dataset.n; showShapes(); }).catch(() => {});
const nameBoxes = [...document.querySelectorAll('#localF input')];
function pickPlayers(n) {
  prefs.players = [2, 3, 4].includes(n) ? n : 2;
  for (const b of document.querySelectorAll('[data-players]')) b.setAttribute('aria-pressed', +b.dataset.players === prefs.players);
  nameBoxes.forEach((e, i) => { e.hidden = i >= prefs.players; });
  showShapes();
}
for (const b of document.querySelectorAll('[data-players]')) b.onclick = () => { pickPlayers(+b.dataset.players); keep(); };
nameBoxes.forEach((e, i) => { e.value = prefs.names[i]; });
pickPlayers(prefs.players);
$('#localF').onsubmit = e => { e.preventDefault(); prefs.names = nameBoxes.map(b => b.value = tidyName(b.value)); keep(); offline('local', prefs.players); };
$('#nick').value = prefs.nick;
$('#nick').onchange = () => { prefs.nick = $('#nick').value = tidyName($('#nick').value); keep(); };
$('#nick').onkeydown = e => { if (e.key === 'Enter' && $('#code').value) { e.preventDefault(); $('#nick').onchange(); $('#joinF').requestSubmit(); } };
$('#host').onclick = () => { $('#setup').close(); enter(makeCode(), true); };
$('#joinF').onsubmit = e => { e.preventDefault(); const c = tidyCode($('#code').value); if (!c) { $('#err').textContent = 'Room codes have 6 letters and numbers.'; return; } $('#setup').close(); enter(c, false); };
$('#copy').onclick = async () => { const u = location.origin + location.pathname + '#' + net.code; try { await navigator.clipboard.writeText(u); $('#copy').textContent = 'Copied'; } catch { $('#roomCode').textContent = u; $('#roomCode').classList.add('url'); } };
for (const b of document.querySelectorAll('[data-close]')) b.onclick = () => b.closest('dialog').close();
const isNight = () => prefs.theme ? prefs.theme === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches;
function look() {
  if (prefs.theme) document.documentElement.dataset.theme = prefs.theme;
  sound.on = prefs.sound; $('#soundBtn').classList.toggle('mute', !prefs.sound); $('#soundBtn').setAttribute('aria-pressed', prefs.sound);
  scene.night = isNight(); fit();
}
$('#soundBtn').onclick = () => { prefs.sound = !prefs.sound; keep(); look(); play.aim(); };
$('#themeBtn').onclick = () => { prefs.theme = isNight() ? 'light' : 'dark'; keep(); look(); };
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', look);

/* ---------- drawing loop ---------- */
let last = 0;
function fit() {                    /* resizing wipes the canvas, so draw at once */
  const top = $('#top').offsetHeight + 4, bar = $('#bar').offsetHeight, w = cv.clientWidth, h = cv.clientHeight, box = $('#chat');
  let left = 0, under = 0;
  if (!box.hidden) {                /* the chat window goes beside the ice if there's room, moving it over a little if need be, or else underneath */
    const half = scene.half * scene.scale(w, h, top, bar + 8), spare = w - 2 * half - 42;
    if (spare >= 250) {
      const wide = Math.min(330, Math.max(260, w / 2 - half - 28), spare);
      left = Math.max(0, half + wide + 28 - w / 2);
      const right = Math.max(14, Math.min(w / 2 - 484, w / 2 - half - wide - 14));   /* under its button, if the ice allows */
      box.style.cssText = `right:max(${right}px,env(safe-area-inset-right));top:${top + 6}px;width:${wide}px;max-height:${Math.min(420, h - top - 24)}px`;
    } else {
      under = Math.max(180, Math.min(260, h - top - bar - 8 - scene.tall * (w - 28) / (2 * scene.half + 4)));
      box.style.cssText = `left:14px;right:14px;margin:auto;max-width:460px;bottom:${bar + 10}px;max-height:${under - 10}px`;
    }
  }
  $('#log').scrollTop = 1e6;
  document.body.style.setProperty('--under', under ? under + bar + 'px' : '0px');
  scene.resize(top, bar + 8 + under, left); paint(last);
}
{ const ro = new ResizeObserver(fit); for (const e of [document.body, $('#top'), $('#bar')]) ro.observe(e); } document.fonts?.ready.then(fit);
function paint(t) {
  if (scene.ice !== s.ice) { scene.ice = s.ice; return fit(); }   /* a different iceberg: fit it to the screen first */
  const both = phase === 'show', aiming = phase === 'aim' || phase === 'wait';
  scene.draw({ state: s, t, iceH, spin, active, cheer, grow, showNext: phase !== 'lobby' && phase !== 'over' && phase !== 'break', mine: phase === 'aim' ? seat : null,
    aims: aims.map((a, t) => both || (aiming && t === seat) ? a : null) });
}
function frame(ms) {
  const t = ms / 1000, dt = Math.min(0.05, t - last || 0); last = t;
  if (phase === 'show') grow = Math.min(1, grow + dt * 3.5);
  if (phase === 'slide' && slid) {
    acc += dt; let moving = true;
    while (acc >= G.STEP && moving) { acc -= G.STEP; moving = G.step(s, G.STEP, event); }
    if (!moving) { const f = slid; slid = null; f(); }
  }
  if (iceH > s.h) iceH = Math.max(s.h, iceH - dt * 11);
  scene.shake = Math.max(0, scene.shake - dt * 1.6);
  for (const q of spin) q.wob = Math.max(0, q.wob - dt * 0.3);
  scene.tick(dt, play.splash);
  paint(t);
  requestAnimationFrame(frame);
}

look();
const link = tidyCode(location.hash.slice(1)), saved = load(sessionStorage, 'room');
begin(s, 'cpu');
if (link && saved?.code === link) enter(link, saved.slot === 0, saved);
else if (link) { openSetup(); pickKind('online', link); history.replaceState(null, '', location.pathname + location.search); }
requestAnimationFrame(frame);
