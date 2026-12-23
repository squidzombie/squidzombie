/* The Light Was On. The film is a function of time, so any moment can be asked for;
   afterwards the lantern is yours, and the room does what it likes where you are not looking. */
import { T, clamp, mix, smooth, rng } from './paper.js';
import { forest, house, path, DOOR, HOUSE, G, F, B, SEAT, SEALZ } from './places.js';
import { sound } from './sound.js';

const $ = q => document.querySelector(q), body = document.body, stage = $('#stage'), veil = $('#veil'), hint = $('#hint'), calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
// one continuous move through a list of moments: no stops except where two neighbours agree
function glide(t, k) {
  const n = k.length - 1; if (t <= k[0][0]) return k[0][1]; if (t >= k[n][0]) return k[n][1]; let i = 0; while (t > k[i + 1][0]) i++;
  const d = j => (k[j + 1][1] - k[j][1]) / (k[j + 1][0] - k[j][0]), m = j => { if (j === 0 || j === n) return 0; const a = d(j - 1), b = d(j); return a * b <= 0 ? 0 : 2 * a * b / (a + b); };
  const h = k[i + 1][0] - k[i][0], u = (t - k[i][0]) / h, u2 = u * u, u3 = u2 * u; return (2 * u3 - 3 * u2 + 1) * k[i][1] + (u3 - 2 * u2 + u) * h * m(i) + (3 * u2 - 2 * u3) * k[i + 1][1] + (u3 - u2) * h * m(i + 1);
}
//            seal and first walk, house, forest, house, forest, house
const CUT = [0, 20.5, 31, 42, 55, 69.5, 87], END = CUT[6];
let renderer, wood, home, mode = 'seal', m = 0, clock = 0, paused = false, prev = 0, slow = 16, quality = 1, mouse = null, soft = [0, 0], level = {}, foot = 0, hollow = false;
const cam = new T.PerspectiveCamera(40, 1, 0.05, 140);
function aim(at, to, fov = 40, need = 0.95) { cam.position.set(...at); cam.up.set(0, 1, 0); cam.lookAt(...to); const k = Math.tan(fov * Math.PI / 360); cam.fov = clamp(Math.atan(Math.max(k, k * need / cam.aspect)) * 360 / Math.PI, 10, 66); cam.updateProjectionMatrix(); }
const twelfth = t => Math.floor(t * 12) / 12, flicker = t => calm ? 1 : 0.95 + 0.05 * Math.sin(t * 11.3) * Math.sin(t * 7.1 + 1) + 0.03 * Math.sin(t * 23.7);
const way = z => mix(path(z), DOOR, smooth(-21, -25.3, z));

// ---------------------------------------------------------------- the forest, three times
function walk(v, u) {
  const o = wood, st = o.st, first = v === 1;
  const cz = first ? glide(u, [[0, 7.3], [2.3, 7.2], [5.5, 3.1], [7.5, 0.2], [18.4, -19.3], [20.5, -25.75]]) : v === 2 ? glide(u, [[0, -6.6], [8.9, -20.3], [11, -25.75]]) : glide(u, [[0, -6.6], [5, -12.4], [8.8, -14.0], [12.6, -21.4], [14.5, -25.75]]);
  const sz = first ? glide(u, [[4.2, 1.2], [7.5, -6.2], [17.6, -25.3], [18.2, -26.1]]) : v === 2 ? glide(u, [[0, -13.0], [8.2, -25.4], [8.8, -26.1]]) : glide(u, [[0, -12.8], [4.5, -18.4], [9.4, -18.4], [12, -25.5], [12.5, -26.1]]);
  const cx = way(cz) * (cz > 0 ? 0 : 1), sx = way(sz), step = -sz * 6.2, d = 0.04, was = first ? glide(u - d, [[4.2, 1.2], [7.5, -6.2], [17.6, -25.3]]) : v === 2 ? glide(u - d, [[0, -13.0], [8.2, -25.4]]) : glide(u - d, [[0, -12.8], [4.5, -18.4], [9.4, -18.4], [12, -25.5]]), amp = clamp((was - sz) / d / 1.4), seal = first && u < 7;
  st.amb.set(1, 1, 1); if (v === 3) st.amb.set(0.62, 0.67, 0.74); else if (v === 2) st.amb.set(0.80, 0.86, 0.92);
  o.trees.forEach((s, i) => { s.m.visible = s.z < cz - 0.08; s.m.material.uniforms.open.value = 1; }); o.gone.forEach(s => { s.m.visible = v === 3 && s.z < cz - 0.08; });
  // what is far is pale, and clears as we come up to it
  const air = (s, most, a = [0.10, 0.135, 0.18], b = [0.36, 0.43, 0.47]) => { const k = clamp((cz - s.z - 6) / 21), q = s.m.material.uniforms; q.fog.value = k * most; q.haze.value.set(mix(a[0], b[0], k), mix(a[1], b[1], k), mix(a[2], b[2], k)); };
  o.trees.forEach(s => air(s, 0.66)); o.gone.forEach(s => air(s, 0.5)); air(o.home, 0.5, [0.09, 0.115, 0.14], [0.22, 0.27, 0.30]); o.mist.forEach(s => { s.m.material.uniforms.open.value = smooth(2.5, 9, cz - s.z); });
  o.seal.m.visible = o.disc.m.visible = first && cz > SEALZ + 0.06; o.guest.m.visible = v < 3; o.guest.m.scale.setScalar(v === 2 ? 1.22 : 1);
  // the squid
  let lamp, hold = 1, glow = flicker(twelfth(clock)); const inside = sz < -25.75, w = o.who;
  if (first && u < 4.2) {                         // it lets go of the seal
    const loose = smooth(1.5, 2.5, u), f = clamp((u - 2.5) / 0.85), wob = Math.sin(twelfth(u) * 15) * 0.05 * loose * (1 - f), y = f <= 0 ? SEAT : mix(SEAT, G + 0.02, f * f), z = SEALZ + 0.004 - 0.06 * loose - 1.74 * Math.pow(f, 0.8), turn = Math.cos(smooth(3.42, 3.95, u) * Math.PI); hold = smooth(3.9, 4.0, u); glow *= smooth(3.95, 4.3, u);
    lamp = w.set({ x: Math.sin(f * 3) * 0.06, y, z, step: twelfth(u) * 5, amp: 0.5 * f * (1 - smooth(3.35, 3.6, u)), eyes: turn > 0, lid: u > 0.9 && u < 1.05 ? 1 : 0, tilt: wob + Math.sin(f * Math.PI) * 0.35, turn: turn > 0 ? turn : -turn, hold });
  } else {
    // its shadow: right at first, then late, then early, and then on its own
    const lag = v === 2 ? step - 2.2 * amp - (1 - amp) * 1.2 : v === 3 ? step + 2.6 : step, own = v === 3 && u > 4.4;
    lamp = w.set({ x: sx, y: G + 0.02 + Math.abs(Math.sin(step)) * 0.03 * amp, z: sz, step, amp, shade: lag, shadeAmp: v === 3 ? Math.max(amp, 0.6) : amp, tilt: Math.sin(step) * 0.03 * amp, casts: !own, glow });
    if (inside) { w.show(false); glow = Math.max(0, 1 - (-25.75 - sz) * 4); }
  }
  st.flame = hold * glow; o.lit.material.uniforms.k.value = 0.75 * (v === 3 && u > 6 && u < 9.4 ? (u % 0.9 < 0.06 ? 0.4 : 1) : 1);
  // the others
  const at = v === 2 ? [[0.32, -15.2], [-0.5, -20.6]] : v === 3 ? [null, [0.45, -12.6 - 2.2], [-0.55, -17.2], [0.5, -21.2], [-0.4, -23.4]] : []; o.none.forEach((s, i) => { const p = at[i]; s.m.visible = !!p; if (p) s.move(way(p[1]) + p[0], G, p[1]); });
  if (v === 3 && u > 4.4) { const go = clamp((twelfth(u) - 5.9) / 3.6), z = mix(-17.72, -14.9, go); o.none[0].m.visible = u < 9.6; o.none[0].move(mix(sx - 0.02, cx + 0.1, go) + Math.sin(go * 32) * 0.03, G + Math.abs(Math.sin(go * 32)) * 0.02, z); }
  st.light(...lamp);
  const near = smooth(-20, -25.5, cz), pan = soft[0] * 0.12, t = cz > 0 ? 0 : 1, eye = first ? glide(u, [[2.5, 0], [6.5, -0.12], [9, -0.35]]) : -0.35, up = mix(eye, G + 0.85, near);
  aim([cx + pan, up + soft[1] * 0.05, cz], [mix(way(cz - 5) * smooth(3, 0, cz), cx, near) + pan * 0.4, up - (first ? 0.07 * smooth(5, 9, u) : 0.07) * (1 - near) - (v === 3 ? 1.9 * smooth(5.4, 8.0, u) * (1 - smooth(9.0, 11, u)) : 0), cz - 8], 40, first && u < 5 ? 1.16 : 0.95);
  level = { wind: first ? 0.35 + 0.65 * smooth(2.4, 6, u) : v === 2 ? 0.75 : u > 4.6 ? 0 : 0.4, note: first ? 0.25 * smooth(7, 16, u) : v === 2 ? 0.6 : 1, bend: v === 1 ? 0 : v === 2 ? 28 : 28 + u * 7, breath: v === 3 ? smooth(4.6, 6, u) * 0.9 : 0, hum: 0 };
  foot = u < 4.2 && first || inside ? null : [step, amp, false]; return st;
}

// ---------------------------------------------------------------- the house, three times
function visit(v, u) {
  const o = home, st = o.st, w = o.who; let cz, cx, cy, look, s, lamp, glow = flicker(twelfth(clock)), door = 0.5; const len = CUT[v * 2] - CUT[v * 2 - 1];
  const Z = v === 1 ? [[0, -2.6], [7.9, -8.9], [8.6, -9.8]] : v === 2 ? [[0, -2.7], [2.5, -3.7], [6.8, -3.7], [11, -8.9], [11.6, -9.8]] : [[0, -2.7], [6, -8.2]], X = v === 1 ? [[0, -0.6], [3, 0.1], [6.2, 2.1], [7.9, 2.55]] : v === 2 ? [[0, -0.6], [2.5, -0.78], [6.8, -0.78], [9.2, 1.9], [11, 2.55]] : [[0, -0.6], [3, -1.35], [6, -2.02]];
  const sz = glide(u, Z), sx = glide(u, X), way = q => Math.hypot(glide(q, Z) - glide(q - 0.04, Z), glide(q, X) - glide(q - 0.04, X)) / 0.04, amp = clamp(way(u) / 0.75), step = -sz * 6.2 + sx * 3; let sit = 0, tilt = 0.06;
  o.you.m.visible = o.they.m.visible = false; o.jamb.m.visible = true; o.glass.m.visible = false; o.gap.material.uniforms.k.value = 0; st.amb.set(1, 1, 1); st.tight = 0; st.outer.set(1, 1, 1).multiplyScalar([0, 0.8, 0.5, 0.17][v]); st.power = 5.6; o.cord.m.visible = v === 3;
  if (v < 3) {
    o.dress(0); o.lights(0, 0, 1, 0); o.table(-1.35, v); o.family(v - 1);
    door = mix(0.5, 1, v === 1 ? smooth(4.4, 6, u) : smooth(8, 9.4, u));
    if (v === 1) o.chair({ x: 0.28, z: -6.1, face: 'aside' });
    else { tilt = glide(u, [[3.6, 0.05], [4.9, -0.2], [6.6, -0.2], [9, 0.16], [10, 0.2]]); sit = u < 9.9 ? 1 : 0; o.chair({ x: 0.72, z: -7, sit, tilt }); }
    lamp = w.set({ x: sx, y: F + 0.02 + Math.abs(Math.sin(step)) * 0.03 * amp, z: sz, step, amp, shade: v === 2 ? step - 2.2 : step, shadeAmp: v === 2 ? clamp(way(Math.max(0, u - 0.55)) / 0.75) : amp, tilt: Math.sin(step) * 0.03 * amp, glow }); if (sz < B - 0.1) { w.show(false); glow *= clamp(1 - (B - 0.1 - sz) * 2, 0.12); }
    cz = glide(u, v === 1 ? [[0, 1.2], [8.4, -6.9], [10.5, -9.55]] : [[0, 1.2], [2.6, 0.8], [6.8, 0.25], [11, -6.9], [13, -9.55]]); cx = glide(u, v === 1 ? [[0, 0.05], [3, 0.15], [8.4, 2.25], [10.5, 2.55]] : [[0, 0.05], [6.8, 0.15], [11, 2.25], [13, 2.55]]); cy = mix(0.22, -0.35, smooth(len * 0.55, len, u)); const k = smooth(len * 0.5, len * 0.85, u); look = [mix(0.1, 2.55, k), mix(-0.16, -0.35, k), Math.min(-8, cz - 3)];
    level = { wind: v === 1 ? 0.28 : 0.1, note: v === 1 ? 0.4 : 0.85, bend: v === 1 ? 8 : 40, breath: v === 2 ? 0.6 * smooth(2.8, 4.2, u) : 0, hum: v === 2 ? 0 : 0 };
  } else {
    // everything is mended. It has been expected
    o.dress(1); o.table(1.0, 2, true); o.family(2); door = 0; st.amb.set(2.5, 1.9, 1.35); st.power = 9;
    const up = smooth(6, 6.7, u), y = F + 0.02 + Math.abs(Math.sin(step)) * 0.03 * amp + up * 0.52; o.chair({ x: -2.02, z: -8.0, face: 'low', sit: 1, tilt: 0.03 + 0.02 * Math.sin(twelfth(u) * 0.9) });
    w.set({ x: sx, y, z: mix(sz, -8.2, up), step, amp, hold: 0, casts: false, hang: up * 0.7, tilt: u > 12.6 ? -0.05 * smooth(12.6, 13.4, u) : 0 });
    w.lantern.m.visible = w.core.visible = w.halo.visible = true; w.hang(-0.35, 0.95, -6.6, glow, 1.35); lamp = [-0.35, 0.95, -6.4];
    const c = smooth(7.5, 16.6, u), bob = calm ? 0 : Math.sin(twelfth(u) * 5) * 0.03 * (1 + c * 2); o.lights(mix(-3.5, -2.62, c), mix(0.75, 0.98, c) + bob, mix(0.22, 1.15, c * c), u > 16.7 ? 0 : smooth(7.5, 9, u) * (0.45 + 0.55 * c));
    o.glass.m.visible = u > 11.5; o.glass.move(-2.5, -0.62); o.glass.m.material.uniforms.open.value = 0.5 * smooth(11.5, 14.5, u);
    cz = glide(u, [[0, 1.2], [6.5, -1.9], [14.5, -5.9], [17.5, -6.7]]); cx = glide(u, [[0, 0.05], [6.5, -1.0], [14.5, -2.05], [17.5, -2.2]]); cy = mix(0.22, 0.42, smooth(3, 12, u)); const k = smooth(1.5, 9, u); look = [mix(0.1, -2.3, k), mix(-0.16, 0.36, k), B];
    level = { wind: 0, note: 0.5 * smooth(9, 16, u), bend: 70, breath: smooth(8.5, 11, u) * (u > 16.7 ? 0 : 1), hum: 1 - smooth(11.2, 11.6, u) };
  }
  o.door(door); st.flame = glow; st.light(...lamp); aim([cx + soft[0] * 0.08, cy + soft[1] * 0.04, cz], look, 40, v === 3 ? mix(1.05, 0.62, smooth(4, 13, u)) : 1.05); foot = w.body.m.visible ? [step, amp, true] : null; return st;
}

// ---------------------------------------------------------------- the lantern is yours
const lampAt = new T.Vector3(0, 0, -4.2), ray = new T.Vector3(); let room, done, ended;
const THINGS = {                                  // where each thing is, and what it becomes
  chair: { p: () => { const c = room.chair; return [[-2.02, -0.4, -8], [-1.1, -0.4, -7.3], [0.35, -0.4, -6.9], [-0.85, -0.5, -5.5]][c]; }, n: 3 },
  frames: { p: () => [-0.2, 0.85, B], n: 3 }, door: { p: () => [2.5, -0.3, B], n: 3 }, table: { p: () => [1.0, -0.75, -6.1], n: 3 }, window: { p: () => [-2.4, 0.42, B], n: 3 }, wall: { p: () => [-3.3, 0.4, -5.5], n: 2 }
};
function enter() { room = { t: 0, end: 0 }; for (const k in THINGS) { room[k] = 0; THINGS[k].seen = false; THINGS[k].dark = 0; } done = 0; ended = 0; lampAt.set(0, -0.1, -4.2); }
function hall(dt) {
  const o = home, st = o.st, w = o.who; room.t += dt; aim([soft[0] * 0.05, 0.12, -0.55], [0, -0.02, -8], 40, 1.02); cam.updateMatrixWorld();
  // the lantern follows the hand, a little behind it
  const a = mouse || [Math.sin(room.t * 0.5) * 0.35, -0.1 + Math.sin(room.t * 0.37) * 0.1]; ray.set(a[0], a[1], 0.5).unproject(cam).sub(cam.position); ray.multiplyScalar((-4.2 - cam.position.z) / ray.z).add(cam.position); ray.x = clamp(ray.x, -2.6, 2.6); ray.y = clamp(ray.y, -1.2, 1.25); const k = Math.min(1, dt * 5); lampAt.x += (ray.x - lampAt.x) * k; lampAt.y += (ray.y - lampAt.y) * k; lampAt.z = -4.2;
  const say = (p) => { ray.set(...p).project(cam); return [ray.x * cam.aspect, ray.y]; }, l = say([lampAt.x, lampAt.y, lampAt.z]), wide = Math.min(0.74, 0.3 + cam.aspect * 0.4);
  if (!ended) for (const n in THINGS) {
    const q = THINGS[n], p = say(q.p()), d = Math.hypot(p[0] - l[0], p[1] - l[1]); if (d < wide * 0.8) { q.seen = true; q.dark = 0; } else if (d > wide) q.dark += dt;
    if (q.seen && q.dark > 1.1 && room[n] < q.n && room.t > 3) { room[n]++; done++; q.seen = false; q.dark = 0; sound.shift(clamp(p[0], -1, 1)); }
  }
  if (!ended && done >= 15) { ended = room.t; sound.creak(1.6, 1.2, 0.6); }
  const e = ended ? room.t - ended : 0, blow = ended ? 1 - smooth(5.2, 5.5, e) : 1;
  o.jamb.m.visible = o.glass.m.visible = false; o.dress([1, 0, 2][room.wall]); st.amb.set(1, 1, 1).multiplyScalar(0.24 * blow); st.power = 6.4; st.tight = 0.30; st.outer.set(1, 1, 1).multiplyScalar(0.3); o.cord.m.visible = false; w.show(false); w.lantern.m.visible = w.core.visible = w.halo.visible = blow > 0.02; const glow = flicker(twelfth(clock)) * blow; w.hang(lampAt.x, lampAt.y, lampAt.z, glow, 1.15);
  const c = room.chair; o.chair([{ x: -2.02, z: -8, face: 'low', sit: 0 }, { x: -1.1, z: -7.3, sit: 1, tilt: 0.03 }, { x: 0.35, z: -6.9, sit: 1, tilt: clamp(lampAt.x * -0.12, -0.2, 0.2) }, { x: -0.85, z: -5.5, sit: c === 3 && ended ? 0 : 1, tilt: clamp(lampAt.x * -0.16, -0.25, 0.25) }][c]);
  o.table(1.0, room.table + 1); o.family([2, 3, 1, 4][room.frames]); o.door([0, 0.35, 0.8, 1][room.door]); o.gap.material.uniforms.k.value = 0; const wd = room.window; o.lights([-3.3, -2.9, -2.55, 0][wd], 0.55 + Math.sin(twelfth(clock) * 4) * 0.02, [0.3, 0.7, 1.4, 1][wd], wd === 3 ? 0 : 0.8); o.they.m.visible = wd === 3; if (wd === 3) o.they.move(-2.62, -0.72);
  // whoever is holding the lantern has started to have a shadow
  o.you.m.visible = done >= 6; o.you.move(mix(lampAt.x, 0, 0.35) - 0.35 * Math.sin(room.t * 0.23), F + 0.05 + Math.min(1, (done - 6) / 9) * 0.35, -5.0);
  st.flame = glow; st.light(lampAt.x, lampAt.y, lampAt.z + 0.3); level = { wind: 0, note: ended ? 1.2 * blow : 0.35 + done * 0.045, bend: 60 + done * 9, breath: blow < 0.5 ? 1.3 : 0.25 + done * 0.05, hum: 0 }; foot = null;
  body.classList.toggle('used', done > 1); veil.style.opacity = Math.max(1 - smooth(0, 1.4, room.t), ended ? smooth(8, 9, e) : 0); if (ended && e > 11) { hollow = true; setMode('seal'); }
  return st;
}

// ---------------------------------------------------------------- running it
const EXTRA = [[2.0, () => sound.tear()], [3.35, () => sound.flop()], [3.95, () => sound.strike()], [CUT[1] + 4.6, () => sound.creak(1.1)], [CUT[3] + 8.1, () => sound.creak(1.3)], [CUT[3] + 4.0, () => sound.creak(0.5, 0.5, 0.3)],
  // the feet that go on after the squid has stopped
  [CUT[4] + 4.95, () => sound.step(1, -0.3)], [CUT[4] + 5.5, () => sound.step(1, -0.5)], [CUT[4] + 7.0, () => sound.step(0.8, 0.7)], [CUT[3] + 3.05, () => sound.step(0.9, 0.5, true)], [CUT[5] + 6.4, () => sound.creak(0.7, 0.7, -0.2)], [CUT[5] + 16.7, () => sound.out()]].sort((a, b) => a[0] - b[0]);
function setMode(k) { mode = k; body.dataset.mode = k; if (k === 'room') enter(); if (k === 'seal') { hint.textContent = hollow ? 'The light is still on.' : calm ? 'Press to begin.' : 'Follow the light home. Sound on.'; clock = 0; } }
function play() { m = 0; hollow = false; tread = null; setMode('film'); }
function seek(t) { m = t; tread = null; if (t >= END) setMode('room'); else if (mode !== 'film') setMode('film'); }
let tread = null;
function draw(dt = 0) {
  let st;
  if (mode === 'room') st = hall(dt);
  else {
    const t = mode === 'seal' ? 0 : m; let i = 0; while (i < 5 && t >= CUT[i + 1]) i++; const u = t - CUT[i], left = CUT[i + 1] - t; st = i % 2 ? visit((i + 1) / 2, u) : walk(i / 2 + 1, u);
    if (mode === 'seal' && hollow) { wood.who.show(false); }
    veil.style.opacity = mode === 'seal' ? 0 : Math.max(i ? 1 - smooth(0, 0.7, u) : 0, 1 - smooth(0, i === 5 ? 0.7 : 0.3, left));
  }
  renderer.render(st.scene, cam);
}
function resize() { renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 1.75) * quality); renderer.setSize(innerWidth, innerHeight); cam.aspect = innerWidth / innerHeight; if (paused || calm) draw(); }
function frame(ms) {
  requestAnimationFrame(frame); const raw = ms - prev; prev = ms; if (paused) return; const dt = clamp(raw / 1000, 0, 0.25); clock += dt; slow += (Math.min(200, raw) - slow) * 0.05; if (slow > 30 && quality > 0.45) { quality *= 0.82; slow = 16; resize(); }
  const g = mouse || [0, 0]; for (const i of [0, 1]) soft[i] += (g[i] - soft[i]) * Math.min(1, dt * 3);
  if (mode === 'seal' && !calm && !hollow && clock > 8) play();
  if (mode === 'film') { const was = m; m += dt; EXTRA.forEach(c => { if (c[0] > was && c[0] <= m) c[1](); }); if (m >= END) setMode('room'); }
  draw(dt); if (foot && mode === 'film') { const n = Math.floor(foot[0] / Math.PI); if (tread !== null && n !== tread && foot[1] > 0.25) sound.step(1, n % 2 ? 0.12 : -0.12, foot[2]); tread = n; } else tread = null; sound.mix(mode === 'seal' ? { wind: 0.3, note: 0, bend: 0, breath: hollow ? 0.5 : 0, hum: 0 } : level);
}
const soundBtn = $('#sound'), pauseBtn = $('#pause'), setSound = v => { sound.toggle(v); soundBtn.textContent = v ? 'Sound off' : 'Sound on'; }, setPause = v => { paused = v; pauseBtn.textContent = v ? 'Play' : 'Pause'; if (v) sound.mix({ wind: 0, note: 0, bend: 0, breath: 0, hum: 0 }); };
soundBtn.onclick = () => setSound(!sound.on); pauseBtn.onclick = () => setPause(!paused); $('#skip').onclick = () => { setPause(false); seek(END); }; $('#again').onclick = () => play();
const put = e => { mouse = [e.clientX / innerWidth * 2 - 1, 1 - e.clientY / innerHeight * 2]; }; addEventListener('pointermove', put); stage.addEventListener('pointerdown', e => { put(e); if (mode === 'seal') { setSound(true); play(); } });
addEventListener('keydown', e => { if (e.target.closest('button, a')) return; const k = e.key; if (k === ' ' || k === 'Enter') { e.preventDefault(); if (mode === 'seal') { setSound(true); play(); } else if (mode === 'film') setPause(!paused); } const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] }[k]; if (d && mode === 'room') { e.preventDefault(); mouse = mouse || [0, 0]; mouse = [clamp(mouse[0] + d[0] * 0.14, -1, 1), clamp(mouse[1] + d[1] * 0.14, -1, 1)]; } });
addEventListener('resize', () => renderer && resize());
async function start() {
  await Promise.race([Promise.all([document.fonts.load('600 98px Fraunces')]), new Promise(r => setTimeout(r, 2500))]).catch(() => {});
  renderer = new T.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' }); renderer.outputColorSpace = 'srgb-linear'; renderer.setClearColor(0x000000); stage.append(renderer.domElement);
  wood = forest(); await new Promise(r => setTimeout(r)); home = house(); resize(); enter();
  setMode('room'); draw(0); setMode('film'); for (const c of [1, 3, 5]) { m = CUT[c] + 1; draw(); } m = 0; setMode('seal'); draw();       // touch every set once, so nothing stutters later
  body.classList.add('ready'); prev = performance.now(); requestAnimationFrame(frame);
  window.__film = { CUT, END, seek(t, c) { paused = true; clock = c ?? t; seek(t); draw(0); }, hollow() { paused = true; hollow = true; setMode('seal'); draw(); }, set(s) { Object.assign(room, s); done = s.done ?? done; mouse = s.mouse || mouse; paused = true; room.t = 5; for (let i = 0; i < 40; i++) draw(0.1); }, get m() { return m; }, get mode() { return mode; }, get room() { return { ...room, done, ended }; }, get quality() { return quality; }, get slow() { return slow; }, cam, wood, home, info: () => renderer.info };
}
start().catch(e => { console.error(e); $('#loading').textContent = 'This one needs WebGL, which this browser is not offering.'; });
