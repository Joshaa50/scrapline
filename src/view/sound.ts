// Small synthesised sounds, so there are no audio files to load.
const TUNES = 2;
let ctx: AudioContext | null = null, out: GainNode, noise: AudioBuffer;
let muted = false, tunes: GainNode, quiet = false;
try { quiet = localStorage.getItem('scrapline.music') === 'off'; muted = localStorage.getItem('scrapline.sound') === 'off'; } catch { /* storage may be off */ }
const last: Record<string, number> = {};

export function startSound() {
  if (ctx) { void ctx.resume(); return; }
  try {
    ctx = new AudioContext();
    out = ctx.createGain(); out.gain.value = muted ? 0 : 0.3;
    // Evens things out when many guns fire at once.
    const squeeze = ctx.createDynamicsCompressor(); squeeze.threshold.value = -16; squeeze.ratio.value = 5;
    out.connect(squeeze).connect(ctx.destination);
    tunes = ctx.createGain(); tunes.gain.value = quiet ? 0 : TUNES; tunes.connect(out);
    noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const d = noise.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  } catch { ctx = null; }
}
export function toggleMute() {
  muted = !muted; if (ctx) out.gain.value = muted ? 0 : 0.3;
  try { localStorage.setItem('scrapline.sound', muted ? 'off' : 'on'); } catch { /* storage may be off */ }
  return muted;
}
/** What is switched on, for the buttons in the menu. */
export const hearing = () => ({ sound: !muted, music: !quiet });

function tone(type: OscillatorType, from: number, to: number, t: number, vol: number, delay = 0) {
  const o = ctx!.createOscillator(), g = ctx!.createGain(), s = ctx!.currentTime + delay;
  o.type = type; o.frequency.setValueAtTime(from, s); o.frequency.exponentialRampToValueAtTime(to, s + t);
  g.gain.setValueAtTime(vol, s); g.gain.exponentialRampToValueAtTime(0.001, s + t);
  o.connect(g).connect(out); o.start(s); o.stop(s + t);
}
function hiss(freq: number, t: number, vol: number) {
  const n = ctx!.createBufferSource(), f = ctx!.createBiquadFilter(), g = ctx!.createGain(), s = ctx!.currentTime;
  n.buffer = noise; f.type = 'lowpass'; f.frequency.value = freq;
  g.gain.setValueAtTime(vol, s); g.gain.exponentialRampToValueAtTime(0.001, s + t);
  n.connect(f).connect(g).connect(out); n.start(s, Math.random() * 0.5); n.stop(s + t);
}
let run = 0, lastBuild = -9;
const SOUNDS: Record<string, [number, () => void]> = {
  crew: [0.05, () => { hiss(2600, 0.16, 0.9); tone('square', 190, 50, 0.1, 0.35); }],
  turret: [0.07, () => { hiss(1800, 0.09, 0.35); tone('square', 150, 60, 0.06, 0.12); }],
  pistol: [0.05, () => { hiss(3600, 0.07, 0.55); tone('square', 340, 90, 0.05, 0.22); }],
  assault: [0.05, () => { hiss(2300, 0.07, 0.55); tone('square', 165, 60, 0.06, 0.26); }],
  // A boom, and then the pump.
  shotgun: [0.12, () => { hiss(1500, 0.34, 1.1); tone('sine', 130, 34, 0.26, 0.85); tone('square', 900, 520, 0.03, 0.09, 0.42); tone('square', 560, 940, 0.03, 0.09, 0.54); }],
  // A crack, and an echo off the trees.
  sniper: [0.1, () => { hiss(6500, 0.09, 1); tone('sine', 230, 40, 0.18, 0.6); hiss(800, 0.75, 0.35); tone('triangle', 120, 60, 0.4, 0.12, 0.22); }],
  flame: [0.1, () => { hiss(620 + Math.random() * 260, 0.3, 0.34); }],
  rocket: [0.12, () => { hiss(1300, 0.6, 0.6); tone('sawtooth', 110, 460, 0.4, 0.14); tone('sine', 150, 50, 0.14, 0.5); }],
  mortar: [0.12, () => { hiss(520, 0.14, 0.6); tone('sine', 190, 55, 0.18, 0.8); }],
  arc: [0.12, () => tone('sawtooth', 1400, 300, 0.12, 0.12)],
  hit: [0.06, () => hiss(500, 0.07, 0.25)],
  boom: [0.1, () => { hiss(420, 0.5, 0.9); tone('sine', 90, 30, 0.45, 0.7); }],
  launch: [0.2, () => tone('triangle', 180, 420, 0.5, 0.12)],
  levelup: [0.1, () => [523, 659, 784].forEach((f, n) => tone('triangle', f, f, 0.16, 0.25, n * 0.08))],
  fell: [1, () => tone('sawtooth', 220, 50, 1.4, 0.35)],
  smash: [0.12, () => { hiss(380, 0.16, 0.55); tone('triangle', 100, 45, 0.14, 0.4); }],
  loot: [0.05, () => { tone('triangle', 420, 640, 0.09, 0.35); tone('triangle', 640, 860, 0.1, 0.3, 0.08); }],
  build: [0.03, () => {
    // Placing several in a row climbs a scale.
    const t = ctx!.currentTime; run = t - lastBuild < 0.45 ? Math.min(run + 1, 14) : 0; lastBuild = t;
    const f = 196 * 2 ** ([0, 2, 4, 7, 9][run % 5] / 12 + Math.floor(run / 5));
    tone('triangle', f, f * 0.98, 0.13, 0.45); tone('sine', 120, 55, 0.09, 0.5); hiss(900, 0.05, 0.3);
  }],
  boss: [1, () => { tone('sawtooth', 70, 42, 1.6, 0.6); tone('sawtooth', 105, 60, 1.4, 0.35, 0.1); hiss(300, 1.2, 0.8); }],
  leap: [0.1, () => tone('triangle', 240, 560, 0.18, 0.25)],
  power: [0.1, () => { [392, 523, 659, 784].forEach((f, n) => tone('square', f, f * 1.02, 0.12, 0.13, n * 0.05)); hiss(3000, 0.3, 0.2); }],
  tap: [0.04, () => tone('sine', 620, 480, 0.045, 0.22)],
  heal: [0.1, () => { tone('sine', 440, 660, 0.18, 0.35); tone('sine', 660, 880, 0.2, 0.3, 0.12); }],
  deny: [0.15, () => tone('square', 140, 100, 0.12, 0.15)],
  night: [1, () => { for (const d of [0, 0.9]) { tone('sawtooth', 220, 330, 0.8, 0.22, d); tone('sawtooth', 223, 334, 0.8, 0.18, d); } }],
  wave: [1, () => { for (const d of [0, 0.35]) tone('sawtooth', 165, 175, 0.3, 0.25, d); }],
  dawn: [1, () => [392, 494, 587].forEach((f, i) => tone('sine', f, f * 1.01, 0.7, 0.25, i * 0.16))],
};
export function play(name: string) {
  if (!ctx || muted || !SOUNDS[name]) return;
  const [gap, f] = SOUNDS[name];
  if (ctx.currentTime - (last[name] ?? -9) < gap) return;
  last[name] = ctx.currentTime;
  f();
}

/** A zombie going down: a short soft puff, lower for a big one, and only a few a second. */
export function pop(big: boolean) {
  if (!ctx || muted || ctx.currentTime - (last.pop ?? -9) < 0.25) return;
  last.pop = ctx.currentTime;
  const f = (big ? 150 : 300) * (0.9 + Math.random() * 0.2);
  tone('sine', f, f * 0.4, big ? 0.2 : 0.11, big ? 0.32 : 0.2); hiss(big ? 350 : 700, 0.06, 0.12);
}

// -------------------------------------------------------------------- music
// Written as it plays, so it never loops the same way twice.

export type Mood = 'day' | 'night' | 'boss';
export function toggleMusic() {
  quiet = !quiet; if (ctx) tunes.gain.setTargetAtTime(quiet ? 0 : TUNES, ctx.currentTime, 0.1);
  try { localStorage.setItem('scrapline.music', quiet ? 'off' : 'on'); } catch { /* storage may be off */ }
  return quiet;
}
/** One soft note. `n` counts semitones from the A below middle C. */
function note(type: OscillatorType, n: number, at: number, len: number, vol: number, cut: number, attack = 0.01) {
  const o = ctx!.createOscillator(), f = ctx!.createBiquadFilter(), g = ctx!.createGain();
  o.type = type; o.frequency.value = 220 * 2 ** (n / 12); o.detune.value = Math.random() * 8 - 4;
  f.type = 'lowpass'; f.frequency.value = cut;
  g.gain.setValueAtTime(0.0001, at); g.gain.linearRampToValueAtTime(vol, at + attack); g.gain.exponentialRampToValueAtTime(0.0001, at + len);
  o.connect(f).connect(g).connect(tunes); o.start(at); o.stop(at + len + 0.02);
}
function thump(at: number, vol: number, from = 95) {
  const o = ctx!.createOscillator(), g = ctx!.createGain();
  o.frequency.setValueAtTime(from, at); o.frequency.exponentialRampToValueAtTime(38, at + 0.16);
  g.gain.setValueAtTime(vol, at); g.gain.exponentialRampToValueAtTime(0.0001, at + 0.3);
  o.connect(g).connect(tunes); o.start(at); o.stop(at + 0.32);
}
/** Four chords for each mood, as semitones from A: warm by day, uneasy by night. */
const CHORDS: Record<Mood, number[][]> = {
  day: [[0, 3, 7, 10], [-4, 0, 3, 7], [3, 7, 10, 14], [-2, 2, 5, 9]],
  night: [[-7, 0, 1, 5], [-7, 0, 3, 5], [-9, -2, 1, 5], [-8, -1, 1, 4]],
  boss: [[-7, 0, 1, 5], [-6, 1, 2, 6], [-7, 0, 3, 5], [-8, -1, 1, 4]],
};
const PACE: Record<Mood, number> = { day: 0.4, night: 0.32, boss: 0.23 };
let mood: Mood | null = null, step = 0, due = 0;

/** Call every frame. Plans the next few notes, and changes tune when the mood does. */
export function music(m: Mood | null) {
  if (!ctx || ctx.state !== 'running') return;
  const now = ctx.currentTime;
  if (m !== mood) { mood = m; step = 0; due = now + 0.4; }
  if (!m) return;
  // After the tab was hidden, carry on from here rather than catching up.
  if (due < now) due = now + 0.05;
  for (; due < now + 0.25; due += PACE[m], step++) if (!quiet && !muted) bar(m, step, due);
}
function bar(m: Mood, s: number, at: number) {
  const beat = s % 16, chord = CHORDS[m][Math.floor(s / 16) % 4], long = PACE[m] * 17;
  const any = () => chord[Math.floor(Math.random() * 4)];
  if (m === 'day') {
    if (!beat) { for (const n of chord) note('triangle', n, at, long, 0.1, 900, 1.6); note('sine', chord[0] - 12, at, long, 0.22, 400, 0.3); }
    if (beat % 2 === 0 ? Math.random() < 0.55 : Math.random() < 0.15) note('triangle', any() + 12, at, 1.3, 0.13, 2400);
    if (beat === 8) note('sine', chord[0] - 12, at, 1.8, 0.14, 400, 0.05);
    // Now and then, a bird.
    if (beat === 5 && Math.random() < 0.3) for (let i = 0, f = 40 + Math.random() * 6; i < 3; i++) note('sine', f + (i % 2) * 3, at + i * 0.11, 0.09, 0.05, 6000);
    return;
  }
  const boss = m === 'boss';
  if (!beat) for (const n of chord) note('sawtooth', n - 12, at, long, 0.06, boss ? 620 : 420, 0.9);
  if (beat % 8 === 0) thump(at, 0.5);
  if (beat % 8 === 1) thump(at, 0.28, 75);
  if (boss ? beat % 2 === 0 : beat % 4 === 2) note('triangle', chord[0] - 12 + (beat % 8 === 6 ? 1 : 0), at, 0.35, 0.3, 380);
  if (boss && beat % 4 === 2) thump(at, 0.35, 180);
  if (Math.random() < (boss ? 0.2 : 0.12)) note('triangle', any() + 12, at, 1.6, 0.09, 1500, 0.02);
}
