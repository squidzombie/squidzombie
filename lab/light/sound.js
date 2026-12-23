/* Paper, wind, feet, and one low note that will not stay in tune. All made here, no files. */
let ac, out, on = false, noise, L = {}; const now = () => ac.currentTime;
export const sound = {
  get on() { return on; },
  toggle(v) { on = v; if (v && !ac) build(); if (ac) { if (v) ac.resume(); out.gain.setTargetAtTime(v ? 0.9 : 0, now(), 0.08); } },
  // wind, note, bend (cents), breath, hum: how much of each is in the room
  mix(o) { if (!ac) return; const t = now(); L.wind.gain.setTargetAtTime(o.wind * 0.30, t, 0.5); L.note.gain.setTargetAtTime(o.note * 0.16, t, 0.9); L.low.forEach((q, i) => q.detune.setTargetAtTime(o.bend * [0, 1, -0.7][i], t, 1.2)); L.breath.gain.setTargetAtTime(o.breath, t, 0.6); L.hum.gain.setTargetAtTime(o.hum * 0.055, t, 0.8); },
  step(v = 1, where = 0, wood = false) { if (!on) return; const t = now(); puff(t, 0.045, 0.16 * v, wood ? 620 : 1500, 1.1, where); puff(t + 0.03, 0.07, 0.07 * v, 3600, 0.8, where); if (wood) knock(t, 105 + Math.random() * 18, 0.13 * v, 0.09, where); },
  tear() { if (!on) return; const t = now(); for (let i = 0; i < 26; i++) puff(t + i * 0.028 + Math.random() * 0.02, 0.03, 0.05 + 0.12 * Math.random(), 1800 + i * 90, 1.6, 0); },
  flop() { if (!on) return; const t = now(); puff(t, 0.14, 0.4, 520, 0.7, 0); puff(t + 0.05, 0.2, 0.12, 2600, 0.8, 0); },
  strike() { if (!on) return; const t = now(); puff(t, 0.06, 0.2, 5200, 2, 0.2); puff(t + 0.06, 0.5, 0.07, 1700, 0.6, 0.2); },
  creak(len = 1.2, v = 1, where = 0.4) { if (!on) return; const t = now(); let u = 0, g = 0.055; while (u < len) { knock(t + u, 260 + Math.sin(u * 3) * 70 + Math.random() * 30, 0.035 * v, 0.03, where); u += g; g *= 0.94 + Math.random() * 0.13; if (g < 0.014) g = 0.05; } },
  // something in the room is not where it was
  shift(where = 0) { if (!on) return; const t = now(); puff(t, 0.32, 0.05, 900, 0.9, where); if (Math.random() < 0.5) knock(t + 0.25, 90, 0.07, 0.1, where); },
  out() { if (!on) return; const t = now(); puff(t, 0.35, 0.16, 700, 0.6, 0); }
};
function pan(v) { const p = ac.createStereoPanner ? ac.createStereoPanner() : ac.createGain(); if (p.pan) p.pan.value = Math.max(-1, Math.min(1, v)); p.connect(L.near); return p; }
function puff(t, len, v, f, q, where) { const s = ac.createBufferSource(), b = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = noise; b.type = 'bandpass'; b.frequency.value = f * (0.88 + Math.random() * 0.24); b.Q.value = q; g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + len * 0.18); g.gain.exponentialRampToValueAtTime(0.0002, t + len); s.connect(b); b.connect(g); g.connect(pan(where)); s.start(t, Math.random() * 2, len + 0.05); }
function knock(t, f, v, len, where) { const o = ac.createOscillator(), g = ac.createGain(); o.type = 'triangle'; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f * 0.7, t + len); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.0002, t + len); o.connect(g); g.connect(pan(where)); o.start(t); o.stop(t + len + 0.02); }
function build() {
  ac = new (window.AudioContext || window.webkitAudioContext)(); out = ac.createGain(); out.gain.value = 0; const lim = ac.createDynamicsCompressor(); out.connect(lim); lim.connect(ac.destination);
  noise = ac.createBuffer(1, ac.sampleRate * 3, ac.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  // a small wooden room for the close sounds
  L.near = ac.createGain(); L.near.connect(out); const rv = ac.createConvolver(), ir = ac.createBuffer(2, ac.sampleRate * 1.6, ac.sampleRate); for (let c = 0; c < 2; c++) { const q = ir.getChannelData(c); for (let i = 0; i < q.length; i++) q[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / q.length, 5); } rv.buffer = ir; const wet = ac.createGain(); wet.gain.value = 0.22; L.near.connect(rv); rv.connect(wet); wet.connect(out);
  const lane = () => { const g = ac.createGain(); g.gain.value = 0; g.connect(out); return g; }, loop = (f, q, type) => { const s = ac.createBufferSource(); s.buffer = noise; s.loop = true; const b = ac.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; s.connect(b); s.start(); return b; }, lfo = (hz, amt, to) => { const o = ac.createOscillator(), g = ac.createGain(); o.frequency.value = hz; g.gain.value = amt; o.connect(g); g.connect(to); o.start(); };
  L.wind = lane(); const w = loop(330, 0.9, 'bandpass'); lfo(0.07, 150, w.frequency); lfo(0.19, 60, w.frequency); w.connect(L.wind);
  L.note = lane(); L.low = [55, 82.5, 110.4].map((f, i) => { const o = ac.createOscillator(), g = ac.createGain(); o.type = i ? 'sine' : 'triangle'; o.frequency.value = f; g.gain.value = [1, 0.5, 0.35][i]; o.connect(g); g.connect(L.note); o.start(); return o; });
  // breathing: in, and out, and a wait that is a little too long
  L.breath = lane(); const b = loop(850, 0.8, 'bandpass'), bg = ac.createGain(); bg.gain.value = 0; b.connect(bg); bg.connect(L.breath); const N = 512, curve = new Float32Array(N); for (let i = 0; i < N; i++) { const u = i / N; curve[i] = u < 0.26 ? 0.055 * Math.sin(u / 0.26 * Math.PI) : u > 0.32 && u < 0.7 ? 0.085 * Math.pow(Math.sin((u - 0.32) / 0.38 * Math.PI), 1.4) : 0; } const again = t => { bg.gain.setValueCurveAtTime(curve, t, 4.6); setTimeout(() => again(Math.max(now() + 0.02, t + 5.1)), Math.max(0, (t + 5.0 - now()) * 1000)); }; again(now() + 0.1);
  // someone humming, in another room
  L.hum = lane(); const v = ac.createOscillator(), vg = ac.createGain(), f = ac.createBiquadFilter(); v.type = 'triangle'; v.frequency.value = 196; f.type = 'lowpass'; f.frequency.value = 520; vg.gain.value = 0; v.connect(f); f.connect(vg); vg.connect(L.hum); lfo(5.1, 2.4, v.frequency);
  const tune = [[196, 0.9], [233.1, 0.9], [220, 1.6], [0, 0.5], [196, 0.9], [174.6, 0.9], [185, 2.2], [0, 1.4]]; let k = 0; const sing = t => { const [p, l] = tune[k++ % tune.length]; if (p) { v.frequency.setTargetAtTime(p, t, 0.05); vg.gain.setTargetAtTime(1, t, 0.12); vg.gain.setTargetAtTime(0.25, t + l * 0.75, 0.12); } else vg.gain.setTargetAtTime(0, t, 0.15); setTimeout(() => sing(Math.max(now() + 0.02, t + l)), Math.max(0, (t + l - now() - 0.05) * 1000)); }; sing(now() + 0.3);
}
