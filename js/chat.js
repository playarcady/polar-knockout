/* Chat and quick reactions for online games, working as they do in Woodland Mancala.
   Each player's last few messages travel with everything else they share, so one that gets lost
   on the way arrives with the next update. A message is [id, 0 for words or 1 for a reaction, the words or the reaction's name]. */
const $ = s => document.querySelector(s);
const line = (d, w = 6) => `<path d="${d}" fill="none" stroke="#1b1a22" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
const head = (eyes, beak = '<path d="M48 67h24L60 82Z" fill="#f08a2c"/>') => `<path d="M60 8C94 8 110 36 110 66S90 112 60 112 10 96 10 66 26 8 60 8Z" fill="#27304a"/><circle cx="41" cy="58" r="25" fill="#fbf6ea"/><circle cx="79" cy="58" r="25" fill="#fbf6ea"/><ellipse cx="60" cy="77" rx="36" ry="24" fill="#fbf6ea"/><ellipse cx="29" cy="74" rx="8" ry="5" fill="#f3a7a2"/><ellipse cx="91" cy="74" rx="8" ry="5" fill="#f3a7a2"/>${eyes}${beak}`;
const dot = (x, y, r) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#1b1a22"/><circle cx="${x + r * 0.3}" cy="${y - r * 0.35}" r="${r * 0.32}" fill="#fff"/>`;
const REACT = {
  heart: ['Heart', '<path d="M60 106C24 82 10 62 13 41C17 18 46 13 60 38C74 13 103 18 107 41C110 62 96 82 60 106Z" fill="#d8453e"/><path d="M27 45Q28 32 40 29" fill="none" stroke="#f6aaa2" stroke-width="7" stroke-linecap="round"/>'],
  laugh: ['Laughing', head(line('M30 58Q40 44 50 58M70 58Q80 44 90 58'), '<path d="M42 68H78Q76 96 60 96T42 68Z" fill="#f08a2c"/><path d="M50 76H70Q68 89 60 89T50 76Z" fill="#8f2527"/>')],
  wow: ['Surprised', head(dot(41, 53, 10) + dot(79, 53, 10), '<ellipse cx="60" cy="79" rx="11" ry="13" fill="#f08a2c"/><ellipse cx="60" cy="80" rx="5" ry="7" fill="#8f2527"/>')],
  cry: ['Crying', head(dot(41, 58, 8) + dot(79, 58, 8) + line('M28 45L44 40M92 45L76 40', 5) + '<path d="M90 64Q104 84 90 91Q76 84 90 64Z" fill="#6cc3e0"/>')],
  grr: ['Grumpy', head(dot(41, 60, 8) + dot(79, 60, 8) + line('M26 43L51 53M94 43L69 53', 7))],
  cool: ['Cool', head('<path d="M20 47H100V53Q98 71 82 71T62 55H58Q54 71 38 71T20 53Z" fill="#1b1a22"/><path d="M30 53L40 63M70 53L80 63" stroke="#7fd0e6" stroke-width="5" stroke-linecap="round"/>')],
};
const face = (k, label) => `<svg viewBox="0 0 120 120" ${label ? `role="img" aria-label="${REACT[k][0]}"` : 'aria-hidden="true"'}>${REACT[k][1]}</svg>`;
const clean = t => t.replace(/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g, ' ').trim().slice(0, 140);
const ok = c => Array.isArray(c) && typeof c[0] === 'string' && c[0].length > 0 && c[0].length < 20 && typeof c[2] === 'string' && (c[1] === 1 ? Object.hasOwn(REACT, c[2]) : c[1] === 0);
const list = x => Array.isArray(x) ? x : [];

/* look: { me() -> my slot, team(slot), name(slot), plate(slot) -> their score plate, changed() -> share and save, moved() -> opened or closed } */
export function makeChat(look) {
  let log = [], out = [], got = [], heard = new Set(), unread = false, live = false;
  const box = $('#chat'), btn = $('#chatBtn'), open = () => !box.hidden;
  $('#react').innerHTML = Object.keys(REACT).map(k => `<button type="button" data-r="${k}" aria-label="${REACT[k][0]}" title="${REACT[k][0]}">${face(k)}</button>`).join('');

  function draw() {
    const l = $('#log');
    l.replaceChildren(...log.map(({ slot, c }, i) => {
      const e = document.createElement('div'), b = document.createElement('span'), mine = slot === look.me();
      e.className = `t${look.team(slot)}${mine ? ' mine' : ''}`;
      if (!mine && log[i - 1]?.slot !== slot) { const n = document.createElement('b'); n.textContent = look.name(slot); e.append(n); }
      if (c[1]) { b.className = 'pic'; b.innerHTML = face(c[2], true); } else b.textContent = c[2];
      e.append(b); return e;
    }));
    l.scrollTop = l.scrollHeight;
  }
  function pop(slot, k) {           /* a reaction floats up beside that player's score */
    const p = look.plate(slot); if (!p) return;
    const r = p.getBoundingClientRect(), e = document.createElement('div');
    e.className = 'pop'; e.innerHTML = face(k); e.style.left = r.left + r.width / 2 + 'px'; e.style.top = r.bottom + 6 + 'px';
    document.body.append(e); setTimeout(() => e.remove(), 2600);
  }
  function add(slot, c) { log = [...log, { slot, c }].slice(-60); if (open()) draw(); }
  function send(kind, x) {
    if (!live || !x) return;
    const c = [Math.random().toString(36).slice(2, 10), kind, x];
    out = [...out, c].slice(-10); while (new TextEncoder().encode(JSON.stringify(out)).length > 2200) out.shift();
    add(look.me(), c); if (kind) pop(look.me(), x); look.changed();
  }
  function show(on) {
    const was = open(); box.hidden = !on; btn.setAttribute('aria-expanded', on); if (was !== on) look.moved();
    if (!on) return;
    unread = false; button(); draw(); if (matchMedia('(pointer:fine)').matches) $('#say').focus({ preventScroll: true });
  }
  function button() { btn.hidden = !live; btn.classList.toggle('new', unread); btn.setAttribute('aria-label', unread ? 'Chat, new message' : 'Chat'); }

  btn.onclick = () => show(!open());
  $('#chatX').onclick = () => { show(false); btn.focus({ preventScroll: true }); };
  $('#react').onclick = e => { const b = e.target.closest('[data-r]'); if (b) send(1, b.dataset.r); };
  box.onsubmit = e => { e.preventDefault(); const i = $('#say'), t = clean(i.value); i.value = ''; send(0, t); i.focus({ preventScroll: true }); };
  box.onkeydown = e => { if (e.key === 'Escape') { show(false); btn.focus({ preventScroll: true }); } };

  return {
    get out() { return out; },
    keep: () => ({ log, out, got, unread }),
    /* start afresh in a room, or carry on after a reload */
    reset(o) {
      log = list(o?.log).filter(e => e && Number.isInteger(e.slot) && ok(e.c)).slice(-60); out = list(o?.out).filter(ok).slice(-10);
      got = list(o?.got).filter(x => typeof x === 'string').slice(-120); unread = !!o?.unread; heard = new Set(); live = false; show(false); button(); $('#say').value = '';
    },
    /* on once someone else has been in the room */
    turnOn(on) { if (on !== live) { live = on; if (!on) show(false); button(); } },
    hear(peers) {
      let any = false;
      for (const [slot, p] of peers) {
        for (const c of list(p.chat).slice(-10)) {
          if (!ok(c) || got.includes(c[0])) continue;
          got = [...got, c[0]].slice(-120);
          const x = c[1] ? c[2] : clean(c[2]); if (!x) continue;
          add(slot, [c[0], c[1], x]); any = true;
          if (c[1] && heard.has(p.k)) pop(slot, x);
          if (!open()) unread = true;
        }
        heard.add(p.k);
      }
      if (any) { button(); look.changed(true); }
    },
  };
}
