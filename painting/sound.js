// ── squidzombie.com — the living painting: its ears ─────────────────
// Sound goes from the microphone into an analyser and stops there. It is
// measured, a frame at a time, and the measurements are thrown away a frame
// later. Nothing is recorded, kept or sent anywhere; this file makes no
// network requests at all.
//
// Four things are listened for:
//   level  how loud, against the room's own background (voice thickens the paint)
//   clap   a sudden, bright, broadband crack (throws colour)
//   beat   a thump in the bass (the brushes kick, the wind sways)
//   quiet  nothing for a moment (everything settles to a drift)
//
// ?sound=voice|claps|music|quiet|tour plays synthesised sound through the
// very same analyser instead of the microphone, for testing without one.
// Add &hear to listen to it.

(() => {
'use strict';
const P = window.Painting;
if (!P || !P.ok) return;

const Q = new URLSearchParams(location.search);
const TEST = Q.get('sound');
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

let ctx = null, analyser = null, thump = null, input = null, stream = null, timer = 0;
let time = null, low = null, spec = null, last = null;
const S = { level: 0, kick: 0, sway: 0, quiet: 0, beat: false, bar: false, clap: false, clapPower: 0 };
const count = { beats: 0, claps: 0 };

// what the room sounds like, learned as it goes
let floor = -58, ceil = -32, recent = -60, silent = 0, side = 1, sinceBeat = 9, sinceClap = 9, bar = 0;
let bassMean = -80, bassDev = 6, bassWas = -80, hiMean = 0, hiDev = 0;

const loudness = (buf) => {
  let sum = 0;
  for (let i = 0; i < buf.length; i++) sum += buf[i] * buf[i];
  return 20 * Math.log10(Math.sqrt(sum / buf.length) + 1e-7);
};

function read(dt) {
  analyser.getFloatTimeDomainData(time);
  const db = loudness(time);

  // the quietest it gets is the room; the loudest it got lately is "loud"
  floor = db < floor ? Math.max(-75, floor + (db - floor) * Math.min(1, dt * 5)) : Math.min(-36, floor + dt * 0.3);
  ceil = db > ceil ? ceil + (db - ceil) * Math.min(1, dt * 12) : ceil - dt * 1.2;
  if (ceil < floor + 22) ceil = floor + 22;
  const raw = clamp((db - floor - 6) / (ceil - floor - 6), 0, 1);
  S.level += (raw - S.level) * Math.min(1, dt * (raw > S.level ? 16 : 3));
  const jump = db - recent;                    // how far above a moment ago
  recent += (db - recent) * Math.min(1, dt * 9);
  sinceBeat += dt; sinceClap += dt;
  S.beat = false; S.bar = false; S.clap = false;

  // beat: everything under about 80 Hz, on its own. A thump is a good part
  // of all the sound there is, and stands well clear of what the bass has
  // been doing for the last second or so. (A voice's pitch sits above it.)
  thump.getFloatTimeDomainData(low);
  const bass = loudness(low);
  if (bass - bassMean > Math.max(4, 1.7 * bassDev) && bass > bassWas && bass > ceil - 20 && raw > 0.15 && sinceBeat > 0.24) {
    S.beat = true; S.kick = 1; side = -side; sinceBeat = 0; count.beats++;
    S.bar = bar++ % 4 === 0;
  }
  const kb = Math.min(1, dt / 1.2);
  bassDev += (Math.abs(bass - bassMean) - bassDev) * kb; bassMean += (bass - bassMean) * kb; bassWas = bass;

  // clap: mostly hiss (above 4 kHz), arriving all at once, much louder than
  // a moment ago and as loud as anything lately. Speech and hi-hats fail at least one.
  analyser.getFloatFrequencyData(spec);
  const hz = ctx.sampleRate / analyser.fftSize;
  let rise = 0, top = 0, all = 0;
  for (let i = Math.ceil(150 / hz), n = Math.min(spec.length, Math.floor(12000 / hz)); i < n; i++) {
    const m = Math.pow(10, spec[i] / 20), d = m - last[i];
    last[i] = m; all += m;
    if (i * hz > 4000) { top += m; if (d > 0) rise += d; }
  }
  if (rise > hiMean + 4 * hiDev + 1e-5 && top > 0.3 * all && jump > 10 && db > ceil - 12 && sinceClap > 0.45) {
    S.clap = true; S.clapPower = clamp((jump - 10) / 14, 0, 1); sinceClap = 0; count.claps++;
  }
  hiDev += (Math.abs(rise - hiMean) - hiDev) * kb; hiMean += (rise - hiMean) * kb;

  S.kick *= Math.exp(-dt * 6.5);
  S.sway = sinceBeat < 1.4 ? side * Math.min(1, 0.4 + S.level) : 0;
  silent = raw < 0.06 ? silent + dt : 0;
  S.quiet = silent > 1.2 ? 1 : 0;
  return S;
}

// ── synthesised sound, for testing ───────────────────────────────────
function synth(kind) {
  const out = ctx.createGain();
  const noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
  const nd = noise.getChannelData(0);
  for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;

  const env = (g, t, peak, attack, decay) => {
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(peak, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + attack + decay);
  };
  const burstOf = (t, filterType, f, peak, attack, decay) => {
    const n = ctx.createBufferSource(), flt = ctx.createBiquadFilter(), g = ctx.createGain();
    n.buffer = noise; flt.type = filterType; flt.frequency.value = f;
    env(g, t, peak, attack, decay);
    n.connect(flt).connect(g).connect(out); n.start(t); n.stop(t + attack + decay + 0.05);
  };
  const tone = (t, type, f0, f1, peak, attack, decay, cutoff) => {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(f0, t);
    if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(f1, t + decay * 0.6);
    env(g, t, peak, attack, decay);
    if (cutoff) { const flt = ctx.createBiquadFilter(); flt.type = 'lowpass'; flt.frequency.value = cutoff; o.connect(flt).connect(g); } else o.connect(g);
    g.connect(out); o.start(t); o.stop(t + attack + decay + 0.05);
  };
  // a syllable: a buzzing pitch through three vowel-shaped filters
  const syllable = (t) => {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = 'sawtooth'; o.frequency.setValueAtTime(110 + Math.random() * 60, t);
    o.frequency.linearRampToValueAtTime(100 + Math.random() * 60, t + 0.2);
    env(g, t, 0.5, 0.04, 0.16 + Math.random() * 0.1);
    for (const f of [[600, 800], [1000, 1700], [2400, 2900]]) {
      const b = ctx.createBiquadFilter(); b.type = 'bandpass'; b.Q.value = 7;
      b.frequency.value = f[0] + Math.random() * (f[1] - f[0]);
      o.connect(b).connect(g);
    }
    g.connect(out); o.start(t); o.stop(t + 0.4);
  };
  const clap = (t) => { burstOf(t, 'highpass', 1100, 0.9, 0.002, 0.09); burstOf(t + 0.011, 'bandpass', 2400, 0.5, 0.002, 0.07); };
  const kick = (t) => tone(t, 'sine', 150, 46, 0.95, 0.004, 0.24);
  const hat = (t) => burstOf(t, 'highpass', 7500, 0.12, 0.002, 0.04);
  const bass = (t, f) => tone(t, 'sawtooth', f, f, 0.22, 0.01, 0.2, 500);
  const pad = (t, f) => tone(t, 'triangle', f, f, 0.08, 0.3, 1.6);

  // each part says what it plays in slot n; a slot is an eighth of a second
  const parts = {
    quiet() {},
    voice(t, n) { if (n % 20 < 14 && n % 2 === 0) syllable(t + Math.random() * 0.03); },   // phrases, with a breath between
    claps(t, n) { if (n % 20 === 4) clap(t); },
    music(t, n) {                                   // 120 bpm, four on the floor
      if (n % 2) return;
      const step = (n >> 1) % 16;
      if (step % 4 === 0) kick(t);
      if (step % 4 === 2) hat(t);
      if (step % 2 === 0) bass(t, [55, 55, 65.4, 49][(n >> 4) % 4] * (step % 8 === 6 ? 1.5 : 1));
      if (step === 0) [220, 261.6, 329.6].forEach((f) => pad(t, f));
    },
    tour(t, n) {                                    // 5s quiet, 8s voice, 5s claps, 10s music, round again
      const at = n % 224;
      if (at < 40) return;
      if (at < 104) parts.voice(t, at - 40);
      else if (at < 144) parts.claps(t, at - 104);
      else parts.music(t, at - 144);
    },
  };
  const play = parts[kind] || parts.tour;
  let n = 0, next = ctx.currentTime + 0.1;
  timer = setInterval(() => {
    while (next < ctx.currentTime + 0.3) { play(next, n++); next += 0.125; }
  }, 80);
  return out;
}

// ── on and off ───────────────────────────────────────────────────────
async function start() {
  if (ctx) return true;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) throw new Error('no audio');
  let media = null;
  if (!TEST) {
    // the plain signal: the browser's voice clean-up would scrub out claps and music
    media = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } });
  }
  ctx = new AC();
  if (ctx.state === 'suspended') await ctx.resume().catch(() => {});
  analyser = ctx.createAnalyser();
  analyser.fftSize = 2048; analyser.smoothingTimeConstant = 0;
  time = new Float32Array(analyser.fftSize);
  spec = new Float32Array(analyser.frequencyBinCount);
  last = new Float32Array(analyser.frequencyBinCount);
  // a second, muffled copy: only the thump of a beat gets through
  const m1 = ctx.createBiquadFilter(), m2 = ctx.createBiquadFilter();
  m1.type = m2.type = 'lowpass'; m1.frequency.value = m2.frequency.value = 80;
  thump = ctx.createAnalyser(); thump.fftSize = 1024;
  low = new Float32Array(thump.fftSize);
  m1.connect(m2).connect(thump);
  if (TEST) {
    input = synth(TEST);
    const speaker = ctx.createGain(); speaker.gain.value = Q.has('hear') ? 0.5 : 0;
    input.connect(speaker).connect(ctx.destination);       // keeps the graph running; silent unless &hear
  } else {
    stream = media;
    input = ctx.createMediaStreamSource(stream);           // into the analyser only: never to the speakers
    stream.getTracks().forEach((t) => t.addEventListener('ended', stop));
  }
  input.connect(analyser); input.connect(m1);
  floor = -58; ceil = -32; silent = 0; S.level = 0; S.kick = 0;
  P.listen = read;
  return true;
}

function stop() {
  P.listen = null;
  clearInterval(timer);
  if (stream) stream.getTracks().forEach((t) => t.stop());
  if (ctx) ctx.close().catch(() => {});
  ctx = analyser = thump = input = stream = null;
  if (P.onSoundEnd) P.onSoundEnd();
}

P.sound = {
  start, stop,
  get on() { return !!ctx; },
  test: TEST,
  // for tests and the level ring on the button
  peek: () => ({ level: +S.level.toFixed(2), kick: +S.kick.toFixed(2), quiet: S.quiet, floor: +floor.toFixed(1), ceil: +ceil.toFixed(1), beats: count.beats, claps: count.claps, state: ctx && ctx.state }),
};
})();
