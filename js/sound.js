/* All sounds are made here; there are no audio files. */
let ac = null, noise = null;
export const sound = { on: true };
/* anything but 'running' needs a nudge: Safari has an extra 'interrupted' state after a call, a lock or switching apps */
function ctx() {
  if (!sound.on) return null;
  try { ac ||= new (window.AudioContext || window.webkitAudioContext)(); if (ac.state !== 'running') ac.resume().catch(() => {}); return ac; } catch { return null; }
}
export const wake = () => { ctx(); };
function tone(f, to, dur, vol, type = 'sine', when = 0) {
  const a = ctx(); if (!a) return;
  const t = a.currentTime + when, o = a.createOscillator(), g = a.createGain();
  o.type = type; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(to, t + dur);
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(a.destination); o.start(t); o.stop(t + dur + 0.02);
}
function hiss(f, to, dur, vol, q = 0.8, when = 0) {
  const a = ctx(); if (!a) return;
  if (!noise) { noise = a.createBuffer(1, a.sampleRate, a.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
  const t = a.currentTime + when, s = a.createBufferSource(), b = a.createBiquadFilter(), g = a.createGain();
  s.buffer = noise; s.loop = true; b.type = 'bandpass'; b.Q.value = q; b.frequency.setValueAtTime(f, t); b.frequency.exponentialRampToValueAtTime(to, t + dur);
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + 0.015); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  s.connect(b).connect(g).connect(a.destination); s.start(t); s.stop(t + dur + 0.02);
}
export const play = {
  aim: () => tone(620, 700, 0.05, 0.04),
  launch: () => hiss(900, 2600, 0.7, 0.09),
  hit: v => { const k = Math.min(1, v / 110); tone(210 + 90 * k, 120, 0.09, 0.1 + 0.2 * k, 'triangle'); hiss(1800, 900, 0.05, 0.1 * k); },
  thud: v => { const k = Math.min(1, v / 110); tone(150, 75, 0.12, 0.12 + 0.18 * k, 'sine'); hiss(700, 300, 0.1, 0.05 + 0.13 * k); },   /* a chunk of ice */
  smash: () => { hiss(3200, 900, 0.16, 0.22, 1.2); [1500, 1950, 2500].forEach((f, i) => tone(f, f * 0.8, 0.09, 0.035, 'triangle', 0.03 + i * 0.05)); },
  splash: () => { hiss(1400, 350, 0.5, 0.28); tone(420, 160, 0.2, 0.08); tone(700, 1100, 0.09, 0.04, 'sine', 0.22); },
  crack: () => { [0, 0.07, 0.19].forEach((w, i) => hiss(2600 - i * 500, 700, 0.08, 0.2, 2, w)); tone(90, 50, 0.45, 0.16, 'triangle', 0.05); },
  win: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, f, 0.28, 0.1, 'triangle', i * 0.12)),
  lose: () => [440, 370, 294].forEach((f, i) => tone(f, f * 0.98, 0.32, 0.09, 'triangle', i * 0.17)),
};
