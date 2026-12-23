/* All of the sound is made here, from oscillators and noise. No files. */
let ac = null, out = null, noise = null, rumble = null, wind = null, band = null, on = false, step = 0, nextBeat = 0, playing = '';
const now = () => ac.currentTime;
export const sound = {
  get on() { return on; },
  start() {
    if (!ac) {
      const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
      ac = new AC(); out = ac.createGain(); const comp = ac.createDynamicsCompressor(); out.connect(comp); comp.connect(ac.destination);
      const b = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; noise = b;
      const loop = (type, f, q) => { const s = ac.createBufferSource(), l = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = b; s.loop = true; l.type = type; l.frequency.value = f; l.Q.value = q; g.gain.value = 0; s.connect(l); l.connect(g); g.connect(out); s.start(); return { l, g }; };
      wind = loop('bandpass', 500, 0.8); rumble = loop('lowpass', 110, 0.4); band = ac.createGain(); band.gain.value = 0; band.connect(out);
    }
    ac.resume(); on = true; out.gain.setTargetAtTime(0.8, now(), 0.05);
  },
  stop() { on = false; if (ac) out.gain.setTargetAtTime(0, now(), 0.05); },
  hush(paused) { if (ac && on) paused ? ac.suspend() : ac.resume(); },
  // the beds: wind while falling, street rumble, and the trio next door
  mix(w, speed, city, jazz) {
    if (!ac || !on) return; wind.g.gain.setTargetAtTime(w * 0.55, now(), 0.12); wind.l.frequency.setTargetAtTime(320 + speed * 900, now(), 0.15); rumble.g.gain.setTargetAtTime(city * 0.5, now(), 0.3); band.gain.setTargetAtTime(jazz * 0.5, now(), 0.06);
    if (jazz > 0.02 || playing) this.trio(jazz);
  },
  trio(jazz) {                                    // walking bass, brushes, and a few vibraphone chords
    if (nextBeat < now()) nextBeat = now() + 0.05; if (jazz < 0.02) { playing = ''; return; } playing = 'y';
    while (nextBeat < now() + 0.25) {
      const walk = [38, 41, 45, 47, 48, 47, 45, 41, 43, 46, 50, 52, 53, 52, 50, 46, 45, 49, 52, 55, 57, 55, 52, 49, 38, 45, 44, 43, 42, 41, 40, 39], n = walk[step % walk.length], t = nextBeat + (step % 2 ? 0.02 : 0);
      tone('triangle', hz(n), t, 0.42, 0.5, band, 700); tone('sine', hz(n), t, 0.5, 0.5, band);
      hiss(t, 0.16, 0.05, 5200, band); if (step % 2) hiss(t, 0.07, 0.11, 7400, band); hiss(t + 0.29, 0.05, 0.035, 8000, band);
      if (step % 8 === 3 || step % 16 === 14) [[62, 65, 69, 72], [62, 65, 70, 74], [61, 64, 67, 70], [60, 65, 69, 74]][(step >> 3) % 4].forEach((m, i) => tone('sine', hz(m), t + 0.2 + i * 0.012, 1.5, 0.07, band));
      step++; nextBeat += 0.43;
    }
  },
  creak(len = 1, base = 90) { if (!on) return; const t = now(), o = ac.createOscillator(), f = ac.createBiquadFilter(), g = ac.createGain(); o.type = 'sawtooth'; f.type = 'bandpass'; f.frequency.value = 900; f.Q.value = 5; for (let i = 0; i <= 24; i++) o.frequency.linearRampToValueAtTime(base * (1 + i / 30) + Math.random() * 40, t + i / 24 * len); f.frequency.linearRampToValueAtTime(1700, t + len); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.4, t + 0.05); for (let i = 1; i < 14; i++) g.gain.linearRampToValueAtTime(0.1 + Math.random() * 0.4, t + 0.05 + i / 14 * (len - 0.1)); g.gain.linearRampToValueAtTime(0, t + len); o.connect(f); f.connect(g); g.connect(out); o.start(t); o.stop(t + len); },
  clunk(v = 1) { if (!on) return; const t = now(); drop(150, 48, t, 0.28, 0.9 * v); hiss(t, 0.06, 0.4 * v, 1300, out); tone('square', 310, t, 0.05, 0.08 * v, out, 1400); },
  snap() { if (!on) return; const t = now(); hiss(t, 0.05, 0.7, 3000, out); drop(420, 70, t, 0.2, 0.5); },
  whoosh(v = 1) { if (!on) return; const t = now(), s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = noise; f.type = 'bandpass'; f.Q.value = 1.4; f.frequency.setValueAtTime(250, t); f.frequency.exponentialRampToValueAtTime(1900, t + 0.35); f.frequency.exponentialRampToValueAtTime(260, t + 0.9); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.6 * v, t + 0.35); g.gain.linearRampToValueAtTime(0, t + 0.95); s.connect(f); f.connect(g); g.connect(out); s.start(t); s.stop(t + 1); },
  crash() { if (!on) return; const t = now(); hiss(t, 0.5, 1, 3800, out); hiss(t + 0.03, 0.9, 0.5, 6500, out); for (let i = 0; i < 34; i++) tone('sine', 1700 + Math.random() * 5200, t + Math.pow(Math.random(), 2) * 1.5, 0.12 + Math.random() * 0.25, 0.07, out); },
  thud() { if (!on) return; const t = now(); drop(130, 34, t, 0.7, 1.3); hiss(t, 0.16, 0.7, 420, out); for (let i = 0; i < 18; i++) tone('triangle', 2100 + Math.random() * 1700, t + 0.1 + Math.random() * 0.9, 0.05, 0.07, out); },
  splat() { if (!on) return; const t = now(); hiss(t, 0.22, 0.9, 900, out); hiss(t + 0.02, 0.12, 0.5, 2400, out); },
  pop() { if (!on) return; const t = now(), o = ac.createOscillator(), g = ac.createGain(); o.frequency.setValueAtTime(70, t); o.frequency.exponentialRampToValueAtTime(540, t + 0.3); g.gain.setValueAtTime(0.01, t); g.gain.linearRampToValueAtTime(0.7, t + 0.22); g.gain.exponentialRampToValueAtTime(0.0008, t + 0.42); o.connect(g); g.connect(out); o.start(t); o.stop(t + 0.44); hiss(t + 0.27, 0.05, 0.8, 1800, out); drop(330, 90, t + 0.27, 0.2, 0.6); },
  squeak() { if (!on) return; const t = now(); tone('sine', 1150, t, 0.14, 0.035, out); tone('sine', 980, t + 0.16, 0.12, 0.03, out); },
  pat() { if (!on) return; hiss(now(), 0.08, 0.25, 700, out); }, card() { if (!on) return; hiss(now(), 0.05, 0.3, 4200, out); },
  sting() { if (!on) return; const t = now(); [38, 45, 50, 53, 56].forEach((m, i) => { tone('sawtooth', hz(m), t + i * 0.02, 1.9, 0.12, out, 900); }); drop(90, 40, t, 1, 0.8); },
  inflate() { if (!on) return; const t = now(), o = ac.createOscillator(), g = ac.createGain(); o.type = 'sawtooth'; o.frequency.setValueAtTime(120, t); o.frequency.exponentialRampToValueAtTime(620, t + 0.28); g.gain.setValueAtTime(0.14, t); g.gain.linearRampToValueAtTime(0, t + 0.32); o.connect(g); g.connect(out); o.start(t); o.stop(t + 0.34); },
  deflate() { if (!on) return; const t = now(), o = ac.createOscillator(), g = ac.createGain(); o.type = 'sawtooth'; o.frequency.setValueAtTime(520, t); for (let i = 0; i < 16; i++) o.frequency.linearRampToValueAtTime(520 - i * 27 + (i % 2) * 60, t + i * 0.06); g.gain.setValueAtTime(0.11, t); g.gain.linearRampToValueAtTime(0, t + 1); o.connect(g); g.connect(out); o.start(t); o.stop(t + 1); },
  hum() { if (!on) return; const t = now(); tone('sine', 98, t, 1.4, 0.4, out); tone('sine', 196.5, t, 1.4, 0.15, out); hiss(t, 0.05, 0.2, 5000, out); },
  // nobody says words. They mumble, each in their own register
  mumble(text, v) { if (!on) return; const p = { don: [92, 'sawtooth', 620], crab: [150, 'square', 900], eel: [230, 'sawtooth', 1500], boss: [55, 'sawtooth', 420], tiny: [44, 'square', 300] }[v]; let t = now() + 0.02; text.split(/\s+/).forEach(w => { const n = Math.max(1, Math.round(w.length / 3)); for (let i = 0; i < n; i++) { const f = p[0] * (0.88 + Math.random() * 0.3) * (w.endsWith('?') ? 1.3 : 1), o = ac.createOscillator(), l = ac.createBiquadFilter(), g = ac.createGain(); o.type = p[1]; o.frequency.setValueAtTime(f * 1.06, t); o.frequency.linearRampToValueAtTime(f * 0.9, t + 0.12); l.type = 'bandpass'; l.Q.value = 2.5; l.frequency.setValueAtTime(p[2] * 0.6, t); l.frequency.linearRampToValueAtTime(p[2] * (1 + Math.random()), t + 0.06); l.frequency.linearRampToValueAtTime(p[2] * 0.6, t + 0.13); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v === 'boss' ? 1.4 : 0.5, t + 0.025); g.gain.linearRampToValueAtTime(0, t + 0.13); o.connect(l); l.connect(g); g.connect(out); o.start(t); o.stop(t + 0.15); t += v === 'boss' ? 0.17 : 0.115; } t += w.match(/[.,?!]/) ? 0.16 : 0.03; }); }
};
const hz = m => 440 * Math.pow(2, (m - 69) / 12);
function tone(type, f, t, len, v, to, cut) { const o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.value = f; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0008, t + len); if (cut) { const l = ac.createBiquadFilter(); l.type = 'lowpass'; l.frequency.value = cut; o.connect(l); l.connect(g); } else o.connect(g); g.connect(to); o.start(t); o.stop(t + len + 0.02); }
function hiss(t, len, v, f, to) { const s = ac.createBufferSource(), l = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = noise; l.type = 'bandpass'; l.frequency.value = f; l.Q.value = 0.7; g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.0008, t + len); s.connect(l); l.connect(g); g.connect(to); s.start(t, Math.random()); s.stop(t + len + 0.02); }
function drop(a, b, t, len, v) { const o = ac.createOscillator(), g = ac.createGain(); o.frequency.setValueAtTime(a, t); o.frequency.exponentialRampToValueAtTime(b, t + len * 0.6); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.0008, t + len); o.connect(g); g.connect(out); o.start(t); o.stop(t + len + 0.02); }
