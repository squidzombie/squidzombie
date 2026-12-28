// IM HIT! — sound. Every sound is synthesised here from noise and sine waves; there are no audio files.
//
// The top half is plain maths with no browser in it: each recipe returns an array of samples. That lets
// spikes/sound-check.mjs render them to disk and measure them. The bottom half plays them.
//
// Recipes are built from three things: filtered noise, tones that glide in pitch, and envelopes that
// rise fast and die away. A thud is a low gliding tone plus a muffled noise burst; a gunshot is a bright
// noise crack, a low thump and a few echoes; glass is a hiss plus dozens of short high pings.

const TAU = Math.PI * 2;
export const RATE = 44100;

function rng(seed) { // mulberry32
  return () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
}
const n = (sec) => Math.max(1, Math.round(sec * RATE));

// Biquad filter (RBJ cookbook), applied to a whole array.
function filt(x, type, f, q = 0.707) {
  const w = TAU * Math.min(f, RATE * 0.45) / RATE, c = Math.cos(w), al = Math.sin(w) / (2 * q);
  let b0, b1, b2;
  if (type === 'lp') { b0 = (1 - c) / 2; b1 = 1 - c; b2 = b0; }
  else if (type === 'hp') { b0 = (1 + c) / 2; b1 = -(1 + c); b2 = b0; }
  else { b0 = al; b1 = 0; b2 = -al; } // bp
  const a0 = 1 + al, a1 = -2 * c, a2 = 1 - al;
  const y = new Float32Array(x.length);
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
  for (let i = 0; i < x.length; i++) {
    const v = (b0 * x[i] + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2) / a0;
    x2 = x1; x1 = x[i]; y2 = y1; y1 = v; y[i] = v;
  }
  return y;
}
// White noise, optionally filtered, shaped by a linear attack and an exponential decay (both in seconds).
function noise(r, sec, { attack = 0.001, decay = 0.05, lp, hp, bp, q } = {}) {
  let x = new Float32Array(n(sec));
  for (let i = 0; i < x.length; i++) x[i] = r() * 2 - 1;
  if (hp) x = filt(x, 'hp', hp, q);
  if (lp) x = filt(x, 'lp', lp, q);
  if (bp) x = filt(x, 'bp', bp, q || 1);
  return shape(x, attack, decay);
}
// A tone gliding from f0 toward f1 (time constant `glide`), with the same kind of envelope.
function tone(sec, f0, { f1 = f0, glide = 0.05, attack = 0.001, decay = 0.08, wave = 'sine' } = {}) {
  const x = new Float32Array(n(sec));
  let ph = 0;
  for (let i = 0; i < x.length; i++) {
    const f = f1 + (f0 - f1) * Math.exp(-(i / RATE) / glide);
    ph += f / RATE;
    const p = ph % 1;
    x[i] = wave === 'saw' ? 2 * p - 1 : wave === 'tri' ? 1 - 4 * Math.abs(p - 0.5) : Math.sin(TAU * p);
  }
  return shape(x, attack, decay);
}
function shape(x, attack, decay) {
  const a = Math.max(1, attack * RATE);
  for (let i = 0; i < x.length; i++) x[i] *= Math.min(1, i / a) * Math.exp(-Math.max(0, i - a) / (decay * RATE));
  return x;
}
function mix(out, x, at = 0, gain = 1) {
  const o = n(at) - 1;
  for (let i = 0; i < x.length && o + i < out.length; i++) out[o + i] += x[i] * gain;
  return out;
}
// `presence` lifts everything above 250 Hz before levelling. Phone speakers play almost nothing below that,
// and a thud or a gunshot is mostly below it, so without this they shrink to a click on a phone.
function finish(out, { drive = 1, peak = 0.9, fade = 0.02, presence = 2 } = {}) {
  if (presence) { const hi = filt(out, 'hp', 250); for (let i = 0; i < out.length; i++) out[i] += presence * hi[i]; }
  let m = 0;
  for (let i = 0; i < out.length; i++) { if (drive !== 1) out[i] = Math.tanh(out[i] * drive); m = Math.max(m, Math.abs(out[i])); }
  const f = n(fade);
  for (let i = 0; i < out.length; i++) out[i] *= (peak / (m || 1)) * Math.min(1, (out.length - i) / f);
  return out;
}
const blank = (sec) => new Float32Array(n(sec));

// ---- recipes ---------------------------------------------------------------------------------------
// Each takes a random source and returns samples. Listed with how many variants to make, so repeats differ.
function bodyThud(r, weight = 1) {
  const o = blank(0.5), v = 0.9 + r() * 0.2;
  mix(o, tone(0.45, 100 * v, { f1: 46 * v, glide: 0.05, decay: 0.09 * weight }), 0, 1);
  mix(o, tone(0.2, 210 * v, { f1: 90, glide: 0.03, decay: 0.04 }), 0, 0.6);
  mix(o, noise(r, 0.25, { lp: 620, decay: 0.045 }), 0, 0.6);
  mix(o, noise(r, 0.2, { bp: 480 * v, q: 0.9, decay: 0.05 }), 0, 0.8);   // the part a phone speaker can actually play
  mix(o, noise(r, 0.4, { lp: 170, decay: 0.12 * weight }), 0, 0.4);
  return o;
}
const RECIPES = {
  // -- the body meeting the ground
  thud: [3, (r) => finish(bodyThud(r), { drive: 1.4, presence: 6 })],
  limb: [3, (r) => { const o = blank(0.26), v = 0.85 + r() * 0.3;
    mix(o, tone(0.2, 155 * v, { f1: 70, glide: 0.03, decay: 0.05 }), 0, 0.7);
    mix(o, noise(r, 0.12, { bp: 1200 * v, q: 0.8, decay: 0.025 }), 0, 0.7);
    mix(o, noise(r, 0.2, { lp: 500, decay: 0.05 }), 0, 0.4);
    return finish(o, { drive: 1.2 }); }],
  knock: [3, (r) => { const o = blank(0.26), v = 0.9 + r() * 0.2; // a head on something hard
    mix(o, tone(0.2, 320 * v, { f1: 240 * v, glide: 0.02, decay: 0.035 }), 0, 0.8);
    mix(o, tone(0.1, 640 * v, { decay: 0.02 }), 0, 0.3);
    mix(o, noise(r, 0.06, { bp: 1800, q: 1.2, decay: 0.012 }), 0, 0.5);
    mix(o, tone(0.22, 110, { f1: 60, glide: 0.04, decay: 0.06 }), 0, 0.5);
    return finish(o, { drive: 1.3 }); }],
  step: [4, (r) => { const o = blank(0.14), v = 0.85 + r() * 0.3;
    mix(o, noise(r, 0.1, { lp: 900 * v, decay: 0.018 }), 0, 0.8);
    mix(o, noise(r, 0.1, { bp: 700 * v, q: 1, decay: 0.02 }), 0, 0.7);
    mix(o, tone(0.12, 120 * v, { f1: 70, glide: 0.02, decay: 0.03 }), 0, 0.5);
    return finish(o); }],
  scuff: [3, (r) => { const o = blank(0.32); // a dragged foot, a shuffle, cloth
    mix(o, noise(r, 0.3, { bp: 1300 + r() * 500, q: 0.6, attack: 0.03, decay: 0.07 }), 0, 1);
    mix(o, noise(r, 0.3, { lp: 400, attack: 0.02, decay: 0.06 }), 0, 0.4);
    return finish(o); }],
  knees: [2, (r) => { const o = blank(0.5);
    mix(o, RECIPES.limb[1](r), 0, 1); mix(o, RECIPES.limb[1](r), 0.07 + r() * 0.03, 0.8);
    mix(o, noise(r, 0.3, { bp: 1500, q: 0.6, attack: 0.02, decay: 0.08 }), 0.05, 0.25);
    return finish(o, { drive: 1.2 }); }],
  // -- what the player does
  poke: [2, (r) => { const o = blank(0.1), v = 0.9 + r() * 0.2;
    mix(o, tone(0.09, 270 * v, { f1: 180, glide: 0.02, decay: 0.02 }), 0, 0.7);
    mix(o, noise(r, 0.03, { hp: 2500, decay: 0.004 }), 0, 0.3);
    return finish(o); }],
  shove: [2, (r) => { const o = blank(0.42);
    mix(o, noise(r, 0.35, { lp: 520, attack: 0.012, decay: 0.07 }), 0, 0.9);
    mix(o, tone(0.4, 78, { f1: 50, glide: 0.06, attack: 0.005, decay: 0.09 }), 0, 0.7);
    mix(o, noise(r, 0.3, { bp: 620, q: 0.8, attack: 0.008, decay: 0.06 }), 0, 0.7);
    mix(o, noise(r, 0.25, { bp: 3500, q: 0.7, attack: 0.01, decay: 0.05 }), 0, 0.12);
    return finish(o, { drive: 1.3, presence: 5 }); }],
  bat: [2, (r) => { const o = blank(0.55), v = 0.93 + r() * 0.14; // the crack of wood, then the body
    mix(o, noise(r, 0.05, { bp: 2400 * v, q: 2, attack: 0.0003, decay: 0.006 }), 0, 1);
    mix(o, tone(0.12, 880 * v, { f1: 820 * v, decay: 0.018 }), 0, 0.6);
    mix(o, tone(0.06, 1900 * v, { decay: 0.01 }), 0, 0.3);
    mix(o, bodyThud(r, 1.1), 0.008, 0.9);
    return finish(o, { drive: 1.6, presence: 4 }); }],
  ram: [1, (r) => { const o = blank(1.1);
    mix(o, tone(1, 115, { f1: 36, glide: 0.08, decay: 0.28 }), 0, 1);
    mix(o, noise(r, 0.9, { lp: 250, decay: 0.3 }), 0, 0.7);
    mix(o, noise(r, 0.2, { lp: 1500, decay: 0.03 }), 0, 0.6);
    mix(o, tone(0.5, 230, { f1: 70, glide: 0.05, decay: 0.12 }), 0, 0.6);
    mix(o, noise(r, 0.5, { bp: 520, q: 0.7, decay: 0.14 }), 0, 0.7);
    return finish(o, { drive: 2.2, fade: 0.1, presence: 8 }); }],
  pistol: [2, (r) => { const o = blank(1.15); // crack, thump, and the report coming back off the walls
    const crack = () => { const c = blank(0.3);
      mix(c, noise(r, 0.25, { hp: 900, bp: 2200, q: 0.7, attack: 0.0002, decay: 0.022 }), 0, 1);
      mix(c, tone(0.3, 175, { f1: 55, glide: 0.02, decay: 0.06 }), 0, 0.9);
      mix(c, noise(r, 0.3, { lp: 1200, decay: 0.18 }), 0.01, 0.25);
      return c; };
    mix(o, crack(), 0, 1);
    for (const [at, g] of [[0.09, 0.22], [0.17, 0.12], [0.31, 0.07]]) mix(o, filt(crack(), 'lp', 1400), at, g);
    mix(o, noise(r, 1, { lp: 700, attack: 0.02, decay: 0.45 }), 0.02, 0.08);
    return finish(o, { drive: 2.5, fade: 0.15, presence: 3.5 }); }],
  shotgun: [2, (r) => { const o = blank(1.7);
    const boom = () => { const c = blank(0.6);
      mix(c, noise(r, 0.5, { bp: 1100, q: 0.6, attack: 0.0003, decay: 0.05 }), 0, 1);
      mix(c, noise(r, 0.1, { hp: 2500, decay: 0.012 }), 0, 0.6);
      mix(c, tone(0.6, 115, { f1: 38, glide: 0.03, decay: 0.12 }), 0, 1);
      mix(c, noise(r, 0.6, { lp: 800, decay: 0.3 }), 0.01, 0.35);
      return c; };
    mix(o, boom(), 0, 1);
    for (const [at, g] of [[0.11, 0.25], [0.23, 0.14], [0.4, 0.08]]) mix(o, filt(boom(), 'lp', 1000), at, g);
    mix(o, noise(r, 1.5, { lp: 500, attack: 0.03, decay: 0.7 }), 0.03, 0.1);
    return finish(o, { drive: 3, fade: 0.2, presence: 5 }); }],
  // -- what comes out of him, one pair per edition
  woundBlood: [3, (r) => { const o = blank(0.3); // a wet slap
    mix(o, noise(r, 0.03, { hp: 3000, decay: 0.006 }), 0, 0.5);
    mix(o, noise(r, 0.25, { lp: 900, attack: 0.003, decay: 0.05 }), 0, 0.8);
    mix(o, tone(0.2, 145, { f1: 90, glide: 0.03, decay: 0.04 }), 0, 0.4);
    for (let k = 0; k < 3; k++) mix(o, noise(r, 0.05, { bp: 1500 + r() * 900, q: 3, decay: 0.01 }), 0.03 + r() * 0.07, 0.25);
    return finish(o, { drive: 1.3 }); }],
  woundSand: [3, (r) => { const o = blank(0.36); // a bag being punctured: a thump and a rush of grains
    mix(o, noise(r, 0.3, { bp: 4300 + r() * 600, q: 0.8, attack: 0.002, decay: 0.09 }), 0, 0.8);
    mix(o, noise(r, 0.15, { lp: 500, decay: 0.03 }), 0, 0.5);
    return finish(o); }],
  squirtBlood: [3, (r) => { const o = blank(0.3), v = 0.85 + r() * 0.3; // one pulse of it: a wet push, then it lands
    mix(o, noise(r, 0.2, { bp: 1100 * v, q: 1.6, attack: 0.012, decay: 0.045 }), 0, 0.9);
    mix(o, noise(r, 0.14, { bp: 2600 * v, q: 2.2, attack: 0.02, decay: 0.03 }), 0.01, 0.4);
    mix(o, tone(0.12, 240 * v, { f1: 130, glide: 0.04, attack: 0.008, decay: 0.03 }), 0, 0.3);
    for (let k = 0; k < 2; k++) mix(o, noise(r, 0.04, { lp: 1800, decay: 0.008 }), 0.13 + r() * 0.09, 0.25);
    return finish(o, { drive: 1.2 }); }],
  squirtSand: [3, (r) => { const o = blank(0.32); // one pour of grains
    mix(o, noise(r, 0.28, { bp: 4800 + r() * 800, q: 0.9, attack: 0.02, decay: 0.07 }), 0, 0.8);
    mix(o, noise(r, 0.2, { hp: 7000, attack: 0.03, decay: 0.06 }), 0.02, 0.3);
    return finish(o); }],
  // -- something giving way inside him
  snapBone: [3, (r) => { const o = blank(0.2), v = 0.85 + r() * 0.3; // a dry crack, and a second smaller one right behind it
    mix(o, noise(r, 0.03, { bp: 2400 * v, q: 1.6, decay: 0.006 }), 0, 1);
    mix(o, tone(0.05, 900 * v, { f1: 260, glide: 0.012, decay: 0.012 }), 0, 0.7);
    mix(o, noise(r, 0.03, { bp: 3300 * v, q: 1.4, decay: 0.005 }), 0.028 + r() * 0.02, 0.6);
    mix(o, tone(0.12, 150, { f1: 80, glide: 0.03, decay: 0.03 }), 0, 0.35);
    return finish(o, { drive: 1.5 }); }],
  snapSeam: [3, (r) => { const o = blank(0.3), v = 0.85 + r() * 0.3; // stitching going: a short tearing run
    for (let k = 0; k < 7; k++) mix(o, noise(r, 0.02, { bp: (1500 + r() * 900) * v, q: 1.1, decay: 0.006 }), k * 0.016 + r() * 0.006, 0.5 + r() * 0.5);
    mix(o, noise(r, 0.16, { lp: 700, decay: 0.05 }), 0, 0.3);
    return finish(o, { drive: 1.2 }); }],
  // -- the world
  glass: [2, (r) => { const o = blank(1.9); // the break, a spray of ringing pieces, then pieces landing
    mix(o, noise(r, 0.3, { hp: 2500, attack: 0.0005, decay: 0.05 }), 0, 1);
    mix(o, noise(r, 0.5, { bp: 5000, q: 1, decay: 0.15 }), 0, 0.5);
    for (let k = 0; k < 28; k++) mix(o, tone(0.5, 1800 + r() * 7200, { decay: 0.02 + r() * 0.14 }), r() * 0.12, 0.05 + r() * 0.2);
    for (let k = 0; k < 36; k++) mix(o, tone(0.1, 2500 + r() * 7500, { decay: 0.008 + r() * 0.022 }), 0.15 + Math.pow(r(), 1.6) * 1.4, 0.03 + r() * 0.09);
    return finish(o, { drive: 1.2, fade: 0.1 }); }],
  whoosh: [1, (r) => { const o = blank(0.6); // time slowing down
    mix(o, noise(r, 0.5, { lp: 900, attack: 0.08, decay: 0.12 }), 0, 0.5);
    mix(o, noise(r, 0.6, { lp: 260, attack: 0.15, decay: 0.2 }), 0, 0.8);
    return finish(o, { peak: 0.6, fade: 0.1 }); }],
  // -- him. A buzzy source through two resonances, roughly an "uh", with breath on top.
  grunt: [4, (r) => { const o = blank(0.4), v = 0.85 + r() * 0.35;
    let s = tone(0.3, 128 * v, { f1: 84 * v, glide: 0.12, attack: 0.012, decay: 0.07, wave: 'saw' });
    mix(o, filt(s, 'bp', 520 * v, 4), 0, 1.0);
    mix(o, filt(s, 'bp', 980 * v, 5), 0, 0.5);
    mix(o, noise(r, 0.3, { bp: 1700, q: 1, attack: 0.02, decay: 0.08 }), 0, 0.14);
    return finish(filt(o, 'lp', 2600), { drive: 1.5 }); }],
  groan: [3, (r) => { const o = blank(0.9), v = 0.85 + r() * 0.3; // going down
    let s = tone(0.8, 112 * v, { f1: 62 * v, glide: 0.35, attack: 0.05, decay: 0.3, wave: 'saw' });
    mix(o, filt(s, 'bp', 480 * v, 4), 0, 1.0);
    mix(o, filt(s, 'bp', 860 * v, 5), 0, 0.4);
    mix(o, noise(r, 0.8, { bp: 1500, q: 0.8, attack: 0.08, decay: 0.3 }), 0, 0.2);
    return finish(filt(o, 'lp', 2200), { drive: 1.4, fade: 0.1 }); }],
  // -- the interface
  click: [1, (r) => { const o = blank(0.04);
    mix(o, tone(0.03, 1200, { decay: 0.006 }), 0, 0.7); mix(o, noise(r, 0.01, { hp: 4000, decay: 0.002 }), 0, 0.4);
    return finish(o, { peak: 0.5, fade: 0.005 }); }],
  deny: [1, () => { const o = blank(0.16);
    mix(o, tone(0.15, 300, { f1: 220, glide: 0.05, decay: 0.05, wave: 'tri' }), 0, 1);
    return finish(o, { peak: 0.6 }); }],
  buy: [1, (r) => { const o = blank(0.45);
    mix(o, tone(0.2, 880, { decay: 0.07, wave: 'tri' }), 0, 0.7);
    mix(o, tone(0.35, 1320, { decay: 0.1, wave: 'tri' }), 0.07, 0.8);
    mix(o, noise(r, 0.2, { bp: 7000, q: 2, decay: 0.05 }), 0.07, 0.25);
    return finish(o, { peak: 0.6 }); }],
  goal: [1, () => { const o = blank(0.8);
    [660, 880, 1320].forEach((f, k) => mix(o, tone(0.5, f, { decay: 0.16, wave: 'tri' }), k * 0.09, 0.7));
    return finish(o, { peak: 0.6, fade: 0.1 }); }],
  stamp: [1, (r) => { const o = blank(0.3); // the take is called
    mix(o, noise(r, 0.1, { lp: 1500, decay: 0.02 }), 0, 0.8);
    mix(o, tone(0.25, 140, { f1: 80, glide: 0.03, decay: 0.06 }), 0, 0.9);
    mix(o, tone(0.2, 420, { f1: 300, glide: 0.03, decay: 0.04 }), 0, 0.5);
    return finish(o, { peak: 0.7 }); }],
};
export const NAMES = Object.keys(RECIPES);

// Render every variant of every sound. Pure: used by the browser and by the Node check.
export function renderAll() {
  const out = {};
  NAMES.forEach((name, k) => {
    const [count, make] = RECIPES[name], r = rng(1000 + k * 77);
    out[name] = Array.from({ length: count }, () => make(r));
  });
  return out;
}

// ---- playback ----------------------------------------------------------------------------------------
export function createSound() {
  const raw = renderAll(); // done at load, before there is anything to play it on
  const turn = {};         // round-robin through variants
  const played = {};       // how many times each sound has been started, for tests
  let ctx = null, bus, tilt, master, buffers = {}, muted = false, slow = 1, bed = null, bedGain = null, bedFilter = null;

  // Browsers only allow sound after a tap, so this is called from tap handlers. On an iPhone the ring/silent
  // switch also silences web pages; that is the phone, not the game.
  function unlock() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
    try {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
    } catch { ctx = null; return; }
    bus = ctx.createGain();
    tilt = ctx.createBiquadFilter(); tilt.type = 'lowpass'; tilt.frequency.value = 20000; // closes when time slows
    const comp = ctx.createDynamicsCompressor(); // keeps a gunshot over a thud over glass from clipping
    comp.threshold.value = -14; comp.ratio.value = 6; comp.attack.value = 0.003; comp.release.value = 0.2;
    master = ctx.createGain(); master.gain.value = muted ? 0 : 0.9;
    bus.connect(tilt).connect(comp).connect(master).connect(ctx.destination);
    for (const name of NAMES) buffers[name] = raw[name].map((x) => { const b = ctx.createBuffer(1, x.length, RATE); b.getChannelData(0).set(x); return b; });
    // a quiet bed of moving air, so silence is not dead
    const len = RATE * 4, bedBuf = ctx.createBuffer(1, len, RATE), d = bedBuf.getChannelData(0), r = rng(5);
    for (let i = 0; i < len; i++) d[i] = (r() * 2 - 1) * (0.6 + 0.4 * Math.sin(TAU * i / len) * Math.sin(TAU * 3 * i / len));
    for (let i = 0; i < 2000; i++) { const k = i / 2000; d[i] = d[i] * k + d[len - 2000 + i] * (1 - k); } // hide the loop point
    bed = ctx.createBufferSource(); bed.buffer = bedBuf; bed.loop = true;
    bedFilter = ctx.createBiquadFilter(); bedFilter.type = 'lowpass'; bedFilter.frequency.value = 400;
    bedGain = ctx.createGain(); bedGain.gain.value = 0.035;
    bed.connect(bedFilter).connect(bedGain).connect(bus); bed.start();
  }

  // vol 0..1, rate is pitch and speed, pan -1 (left) .. 1 (right), delay in seconds. Interface sounds pass ui: true
  // so slow motion does not drag them down.
  function play(name, { vol = 1, rate = 1, pan = 0, delay = 0, ui = false } = {}) {
    if (!ctx || muted || !buffers[name] || vol <= 0.003) return;
    const set = buffers[name]; turn[name] = ((turn[name] || 0) + 1) % set.length;
    played[name] = (played[name] || 0) + 1;
    const src = ctx.createBufferSource(); src.buffer = set[turn[name]];
    src.playbackRate.value = rate * (ui ? 1 : 0.55 + 0.45 * Math.sqrt(slow)) * (0.97 + Math.random() * 0.06);
    const g = ctx.createGain(); g.gain.value = Math.min(1, vol);
    let node = src.connect(g);
    if (pan && ctx.createStereoPanner) { const p = ctx.createStereoPanner(); p.pan.value = Math.max(-1, Math.min(1, pan)); node = node.connect(p); }
    node.connect(ui ? master : bus);
    src.start(ctx.currentTime + delay);
  }

  return {
    unlock, play, played, names: NAMES,
    get ready() { return !!ctx; },
    get muted() { return muted; },
    setMuted(m) { muted = !!m; if (master) master.gain.setTargetAtTime(muted ? 0 : 0.9, ctx.currentTime, 0.02); },
    // 1 = normal speed. Slower time lowers every sound and closes the top end, the way slow motion is usually heard.
    setSlow(s) {
      if (Math.abs(s - slow) < 0.02) return;
      slow = Math.max(0.05, Math.min(1, s));
      if (ctx) { tilt.frequency.setTargetAtTime(slow > 0.9 ? 20000 : 1400 + 9000 * slow, ctx.currentTime, 0.06); bed.playbackRate.setTargetAtTime(0.5 + 0.5 * slow, ctx.currentTime, 0.1); }
    },
    // each level's air: open yard, enclosed stairwell, wind at a high window
    setPlace(key) { if (ctx) bedFilter.frequency.setTargetAtTime({ yard: 420, stairs: 190, window: 750 }[key] || 400, ctx.currentTime, 0.3); },
  };
}
