/* The Sit-Down. A short film.
   Everything on screen is worked out from one number, the film's time m, so it
   can be paused, skipped or started anywhere. B is the cut to the back room. */
import { T, kf, clamp, mix, smooth, ring, paint } from './kit.js';
import { makeSquid } from './squid.js';
import { makeCity, TOP, CZ, R } from './city.js';
import { makeRoom, TABLE } from './room.js';
import { makeDon, makeCrab, makeEel, makeTiny } from './cast.js';
import { sound } from './sound.js';

const $ = q => document.querySelector(q), stage = $('#stage'), cap = $('#caption'), ui = $('#controls'), hint = $('#hint');
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches, B = 11.8, V = (x, y, z) => new T.Vector3(x, y, z);
const CRASH = B + 9.75, LAND = B + 10.22, POP = B + 11.95, SWAP = B + 29.5, OUT = B + 33.1, END = B + 36.5;          // OUT: "Deal." is said, and the table opens up

// who says what: start, end (in room time), who, line
const LINES = [
  [0.5, 3.5, 'don', 'So it’s settled. The boss is gone. I run this table now.'],
  [3.9, 5.7, 'crab', 'Nobody’s seen the boss in weeks.'],
  [6.0, 7.8, 'eel', 'Sleeping with the fishes, I heard.'],
  [8.1, 9.6, 'don', 'Slick. We are the fishes.'],
  [16.9, 18.7, 'don', 'B… boss!'],
  [19.0, 20.9, 'crab', 'We were just saying how much we missed you.'],
  [21.2, 22.6, 'eel', 'So, so much.'],
  [24.2, 26.0, 'boss', 'You’re in my chair.'],
  [31.6, 33.0, 'boss', 'Deal.']
].map(l => [l[0] + B, l[1] + B, l[2], l[3]]);
const NAMES = { don: 'The Don', crab: 'Knuckles', eel: 'Slick', boss: 'The Boss', tiny: 'Tiny' };
const CHAT = {
  don: ['I was keeping it warm for you, boss.', 'I like this stool. It’s a good stool.', 'I’m not swollen. This is my regular head.'],
  crab: ['I only ever move sideways, boss. Never up.', 'I had a hand in nothing. I don’t have hands.', 'Whatever Slick told you, it was Slick.'],
  eel: ['I never said fishes.', 'I can’t sweat, boss. I’m an eel. This is the ceiling.', 'You look well. Very flat.'],
  tiny: ['…', 'Boss is home.'], boss: ['…', 'Who left the skylight closed?', 'I’m waiting.']
};

let renderer;
try { renderer = new T.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' }); }
catch (e) { document.body.classList.add('no-gl'); $('#loading').textContent = 'This one needs 3D graphics, and this browser has them turned off.'; throw e; }
renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFShadowMap; stage.appendChild(renderer.domElement);
const cam = new T.PerspectiveCamera(40, 1, 0.1, 2200), look = V(0, 0, 0);
let city, room, boss, don, crab, eel, tiny, tips, quality = 1;
let mode = 'seal', m = 0, clock = 0, paused = false, prev = 0, slow = 16, mouse = [0, 0], soft = [0, 0], chat = null, chatT = -9, hop = {}, turn = 0;

const ringText = () => paint(2048, 2048, (g, w) => {    // the lettering round the seal, set as on the homepage
  const s = w / 300, text = [...'SQUIDZOMBIE ✦ MADE IN THE DEEP ✦ EST. 2026 ✦ ']; g.scale(s, s); g.translate(150, 150); g.font = '600 14.5px Fraunces, Georgia, serif'; g.textAlign = 'center';
  const w1 = text.map(c => g.measureText(c).width), gap = (Math.PI * 236 - w1.reduce((a, b) => a + b)) / text.length; let at = 0;
  text.forEach((c, i) => { const a = (at + w1[i] / 2) / 118 - Math.PI / 2; at += w1[i] + gap; g.save(); g.rotate(a); g.fillStyle = c === '✦' ? '#8aff5a' : '#dff7ef'; g.fillText(c, 0, -118); g.restore(); });
});

function resize() { const w = innerWidth, h = innerHeight; renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2) * quality); renderer.setSize(w, h); cam.aspect = w / h; }
function aim(pos, at, fov, need = 1) {            // need: how much of the width a tall phone must still show
  cam.position.set(...pos); look.set(...at); cam.up.set(0, 1, 0); cam.lookAt(look);
  const k = Math.tan(fov * Math.PI / 360); cam.fov = clamp(Math.atan(Math.max(k, k * need / cam.aspect)) * 360 / Math.PI, 10, 92); cam.updateProjectionMatrix();
}

// ---------------------------------------------------------------- the fall
const HINGE = 3.55, th0 = 1.92;
const swing = t => t < 1.5 ? ring(t, 0.55, 26, 6) * 0.02 : t < 3 ? kf(t, [[1.5, 0], [1.85, 0.13], [2.35, 0.17], [3, 0.3]]) + ring(t, 1.85, 22, 5) * 0.02 : mix(0.3, th0, Math.pow(clamp((t - 3) / (HINGE - 3)), 2.1));
function drop(t) { const u = clamp((t - HINGE) / (B - 0.05 - HINGE)); return Math.pow(u, 1.55) * (TOP - 46 - 15); }        // the cut comes while it is still above the glass
function fall(t, idle) {
  const th = swing(t), r = city.dr, free = Math.max(0, t - HINGE), out = smooth(HINGE, HINGE + 1.7, t), s = boss.root, bob = Math.sin(idle * Math.PI / 3) * 0.03 * (1 - smooth(0, 0.6, t));
  // the disc slips back to the far lip of the hole, then tips over that
  const lip = -0.22 - 0.13 * smooth(0.55, 0.7, t), cy = TOP - r + Math.cos(th) * r + Math.sin(th) * 0.22, cz = lip + Math.cos(th) * 0.22 - Math.sin(th) * r, y = cy - drop(t), z = mix(cz, CZ, out);
  city.wall.visible = t < 5.6; city.door.visible = true; city.leak.material.opacity = smooth(1.5, 3.2, t) * 0.8 * (1 - smooth(3.6, 4.3, t));
  if (t < HINGE) { city.door.position.set(0, TOP - r, lip); city.slab.position.set(0, r, 0.22); city.door.rotation.set(-th, 0, 0); city.slab.rotation.set(0, 0, 0); }
  else { city.door.position.set(0, 0, 0); city.door.rotation.set(0, 0, 0); const off = Math.max(0, t - 3.7), away = Math.max(0, t - 5.0), gap = 3.3 * Math.pow(off, 1.7); city.door.visible = t < 8; city.slab.position.set(away * away * 0.6, y - 0.1 * smooth(HINGE, HINGE + 0.2, t) - gap, z - away * 0.8); city.slab.rotation.set(-th0 - away * 2.3, away * 1.2, 0); }
  const n = 0.11, spin = smooth(4.9, 8.2, t);
  s.scale.setScalar(R * 1.32); s.position.set(Math.sin(free * 1.1) * 0.7 * out, y, z); s.rotation.set(-th, 0, 0);
  if (t < HINGE) { s.position.y += Math.sin(th) * n + Math.cos(th) * (bob - 0.031 * 0); s.position.z += Math.cos(th) * n - Math.sin(th) * bob; }
  else { const k = smooth(4.55, 5.6, t); s.position.y += n + k * 0.5; s.rotation.set(-th0 + k * 0.35 - spin * Math.PI * 2 + Math.sin(free * 2.1) * 0.22 * k, Math.sin(free * 1.3) * 0.5 * k, Math.sin(free * 0.9) * 0.6 * k + smooth(9, 11.6, t) * 1.2); }
  boss.hat.visible = false; const e = t > 0.2 && t < 1.5 ? [kf(t, [[0.2, 0], [0.6, -1], [1, 1], [1.4, 0.2]]), 0] : [soft[0], soft[1]];
  boss.pose({ t: t + idle, puff: 0, wave: 0.12 * smooth(4.4, 5, t) + 0.55 * smooth(4.6, 6, t), up: 0.55 * smooth(4.6, 6, t), look: t < 1.5 ? e : [Math.sin(t * 5) * 0.7, -0.6], lid: idle % 4.3 < 0.12 && t < 1 ? 1 : 0 });
  city.shaft.material.uniforms.k.value = 0.2 * (1 - smooth(9.6, 10.8, t));
  // the blimp crosses the gap as it goes by, and picks it out
  const by = 212, bx = -70, bz = CZ + kf(t, [[5, 34], [10.5, -30]]); city.blimp.position.set(bx, by, bz); city.blimp.rotation.y = Math.PI / 2 - 0.35; const from = V(bx + 1, by - 6, bz); city.search.position.copy(from); const dir = s.position.clone().sub(from).normalize(), sweep = 1 - smooth(7.7, 8.75, t) + smooth(9.3, 10.2, t), caught = smooth(8.45, 8.75, t) * (1 - smooth(9.25, 9.7, t)); dir.y -= sweep * 1.1; dir.z += sweep * 0.35; boss.face.emissive.setHex(0x118a78).lerp(new T.Color(0xf6e9a8), caught * 0.75); city.flare.scale.setScalar(9 + caught * 26); dir.normalize(); city.search.quaternion.setFromUnitVectors(V(0, -1, 0), dir); city.flare.position.copy(from);

  // one unbroken move: back off, lean in, go through, look down, swing round, look down again
  const el = kf(t, [[3.5, 0], [5.5, 1.36], [6.6, 1.30], [8.2, 0.10], [9.1, 0.02], [10.4, 1.38], [11.8, 1.44]]), az = kf(t, [[5.6, 0], [8.1, 1.32], [9.2, 1.62], [10.8, 2.3]]), D = kf(t, [[3.6, 9], [5.2, 7.2], [6.4, 8.6], [8.2, 9.4], [9.4, 11], [10.6, 13], [11.6, 8]]);
  const q = [s.position.x + Math.sin(az) * Math.cos(el) * D, y + Math.sin(el) * D, z + Math.cos(az) * Math.cos(el) * D], go = smooth(3.0, 5.3, t), start = [soft[0] * 0.35 * (1 - go), TOP + soft[1] * 0.2 * (1 - go), kf(t, [[0, 13], [1.4, 13.2], [3.2, 9.4]])];
  let p = go >= 1 ? q : [mix(start[0], q[0], go), go < 1 ? mix(TOP, q[1], smooth(4.25, 5.3, t)) + start[1] - TOP : q[1], mix(start[2], q[2], go)];
  const tgt = smooth(3.1, 4.6, t); aim(p, [s.position.x * tgt, mix(TOP, y, tgt), mix(-4, z, tgt)], kf(t, [[3, 39], [5.4, 56], [8.2, 48], [10.4, 56], [11.7, 66]]), kf(t, [[3, 0.72], [5, 0.85]]));
}

// ---------------------------------------------------------------- the room
const SHOTS = [                                   // from, camera from → to, looking at from → to, lens
  [0, [1.9, 2.6, 6.4], [1.1, 2.45, 5.3], [0, 2.7, -1], [0, 2.8, -1.2], 45],
  [2.0, [-0.55, 2.45, 0.7], [-0.35, 2.5, 0.35], [0, 3.35, -3], [0, 3.35, -3], 44],
  [3.8, [-0.35, 2.75, 2.1], [-0.55, 2.75, 1.9], [-2.95, 3.4, -0.65], [-2.95, 3.4, -0.65], 44],
  [5.85, [0.95, 3.75, 2.3], [1.1, 3.75, 2.0], [2.85, 3.85, -0.5], [2.85, 3.85, -0.5], 44],
  [7.95, [0.55, 2.8, -0.2], [0.45, 2.85, -0.45], [0, 3.45, -3], [0, 3.45, -3], 42],
  [9.62, [-2.7, 2.1, 5.1], [-2.0, 3.7, 4.3], [0, 3.9, -0.4], [0, 1.9, 0.2], 58],
  [11.2, [0.5, 4.1, 4.9], [0, 2.7, 5.9], [0, 2.05, 0], [0, 2.95, -1], 46],
  [14.25, [0.9, 2.4, 4.2], [0.7, 2.4, 3.8], [0, 2.78, 0.6], [0, 2.78, 0.6], 46],
  [16.6, [0.75, 2.5, 0.2], [0.65, 2.5, 0.0], [0, 3.75, -3], [0, 3.75, -3], 54],
  [18.85, [-0.95, 2.55, 2.1], [-1.05, 2.55, 2.0], [-2.95, 3.65, -0.65], [-2.95, 3.65, -0.65], 50],
  [21.05, [1.1, 3.6, 2.1], [1.25, 3.6, 1.8], [2.85, 3.75, -0.5], [2.85, 3.75, -0.5], 44],
  [22.75, [1.5, 1.85, 3.7], [1.2, 1.85, 3.2], [0, 2.8, 0.6], [0, 2.8, 0.6], 50],
  [26.1, [-0.95, 2.2, 0.1], [-0.8, 2.15, -0.1], [0.1, 3.75, -3.2], [0.1, 4.05, -4], 66],
  [29.5, [0, 2.7, 4.7], [0, 2.75, 3.0], [0, 3.05, -2], [0, 3.1, -2.4], 46]
];
const at = { don: V(0, 3.5, -2.6), crab: V(-2.8, 3.4, -0.5), eel: V(2.7, 4, -0.4), boss: V(0, 2.85, 0.6), splat: V(0, 1.6, 0.6), seat: V(0, 3.3, -2.6), sky: V(0, 7.5, 0.3), up: V(0, 6, -3.4) };
const spare = V(0, 0, 0);
function acting(t) {                              // everything that depends on where we are in the scene
  const b = t - B, live = mode === 'table', free = live ? 1 : smooth(OUT, END - 0.1, t), f = x => smooth(x, x + 0.18, b), swapped = t >= SWAP, crashd = t > CRASH;
  const say = {}; LINES.forEach(l => { if (t > l[0] && t < l[1] - 0.25) say[l[2]] = l[3]; }); if (live && chat && clock - chatT < chat.len) say[chat.who] = chat.text;
  const talk = w => say[w] && say[w] !== '…' ? Math.pow(Math.abs(Math.sin(clock * 11) * Math.sin(clock * 6.3 + 1)), 0.7) : 0, blink = o => (clock + o) % 3.9 < 0.13 ? 1 : 0;
  const speaker = Object.keys(say)[0], bossAt = swapped ? at.seat : t < POP + 0.2 ? at.splat : at.boss, jump = ring(t, CRASH + 0.1, 9, 3.2) + ring(t, POP + 0.25, 9, 3.6) * 0.6;
  let focus = !crashd ? at[speaker] || at.don : t < LAND ? at.sky : bossAt; const cursor = spare.copy(bossAt).lerp(V(soft[0] * 3.4, 2.6 + soft[1] * 2, 3.6), free);     // free: how far the scene has been handed to whoever is watching
  const fear = crashd ? (swapped ? 0.35 : 1) : 0, tinyOn = kf(b, [[26.9, 0], [27.7, 1]]);
  // the Don
  const puff = clamp(smooth(CRASH + 0.12, CRASH + 0.42, t) * 1 - smooth(27.9 + B, 29 + B, t) * 1.25 + ring(t, CRASH + 0.42, 22, 5) * 0.12, -0.3, 1.2), sink = Math.pow(smooth(28.1, 29.3, b), 1.4);
  if (swapped) { don.g.position.set(2.05, -0.72, -3.2); don.g.rotation.y = -0.32; don.g.scale.setScalar(0.8); } else { don.g.position.set(0, -sink * 2.9 + Math.max(0, jump) * 0.25, -3.05); don.g.rotation.y = 0; don.g.scale.setScalar(1); }
  don.update(clock, { talk: talk('don'), puff: swapped ? hop.don || 0 : puff, look: b > 27.5 && !swapped ? at.up : free && !hop.don ? cursor : speaker === 'don' && !crashd ? (b < 8 ? at.crab : at.eel) : focus, fear: Math.max(fear, 0), blink: blink(0), turn: !crashd ? (b < 3.6 ? Math.sin(b * 1.6) * 0.25 : b > 8 ? 0.25 : 0) : 0, nod: b > 27.4 && !swapped ? -0.3 * f(27.4) : crashd && t < LAND ? -0.25 : swapped ? 0.06 : 0, hop: Math.max(0, jump) });
  crab.g.position.y = Math.max(0, jump) * 0.22; crab.update(clock, { talk: talk('crab'), look: free && !hop.crab ? cursor : focus, fear, blink: blink(1.3), turn: crashd ? 0.1 : speaker === 'don' ? 0.2 : 0, hop: Math.max(0, jump) + (hop.crab || 0) * 0.5, nod: crashd && t < LAND ? -0.3 : swapped ? 0.16 * (1 - free) : 0 });
  eel.g.position.y = Math.max(0, jump) * 0.2; eel.update(clock, { talk: talk('eel'), look: free && !hop.eel ? cursor : focus, fear, dry: swapped && !live, blink: blink(2.4), turn: crashd ? 0.3 : speaker === 'don' ? 0.1 : 0.42, hop: Math.max(0, jump) + (hop.eel || 0) * 0.5, nod: crashd && t < LAND ? -0.35 : swapped ? 0.16 * (1 - free) : 0 });
  tiny.update(clock, { on: swapped ? 1 : tinyOn, look: swapped ? cursor : at.don, talk: talk('tiny') });
  // the boss
  boss.face.emissive.setHex(0x159482);
  const s = boss.root, SC = 0.02; s.scale.setScalar(SC); s.visible = t > CRASH;
  if (!swapped) {
    // flat as a playing card all the way down, and flat on the felt. Then it gets up, and fills out as it does
    const u = clamp((t - CRASH) / (LAND - CRASH)), FLAT = TABLE + 0.075, e = smooth(POP, POP + 0.55, t), puff = t < POP + 0.06 ? 0 : mix(0.24, 1, smooth(POP + 0.06, POP + 0.42, t)) + ring(t, POP + 0.42, 15, 5) * 0.3, slap = ring(t, LAND, 26, 7), up = e + ring(t, POP + 0.55, 12, 5) * 0.08;
    s.position.set(0, t < LAND ? mix(7.95, FLAT, u * u) : mix(FLAT, TABLE + 0.9, e) + Math.sin(e * Math.PI) * 0.85, 0.6); s.rotation.set(-Math.PI / 2 * (1 - up) + (t < LAND ? Math.sin(u * 9) * 0.1 * (1 - u) : 0), t > POP + 0.6 ? Math.sin(clock * 0.8) * 0.12 : 0, t < LAND ? (1 - u) * 0.5 : 0); s.scale.set(SC * (1 + slap * 0.1), SC * (1 - slap * 0.08), SC);
    const lx = kf(b, [[14.35, 0], [14.7, -1], [15.2, -1], [15.6, 1], [16.1, 1], [16.45, 0]]);
    boss.pose({ t: clock, puff, bend: e, wave: t < LAND ? 0.5 : 0.05, up: t < LAND ? 0.45 * (1 - u) : 0, squash: t < POP + 0.5 ? 0 : ring(t, POP + 0.5, 14, 5) * 0.3, look: [lx, b > 22.7 ? -0.1 : 0], lid: b > 22.7 ? 0.42 : b > 14 ? (blink(0.7) || 0.3) : blink(0.7) });
  } else {
    const h = hop.boss || 0; s.position.set(0, 3.0 + Math.sin(clock * 1.6) * 0.012 + h * 0.18, -2.35); s.rotation.set(0, soft[0] * 0.12 * free, Math.sin(clock * 0.9) * 0.015); boss.pose({ t: clock, puff: 1, bend: 0.0, wave: 0.12, look: [soft[0] * free, mix(-0.1, soft[1], free)], lid: blink(0.7) || mix(0.36, 0.22, free), squash: h * 0.2 });
  }
  // a fedora comes down after it, in its own time
  const hf = clamp((b - 12.5) / 1.5), hat = boss.hat; hat.visible = b > 12.5; const sway = Math.sin(hf * 13) * (1 - hf), top = 49;
  hat.position.set(sway * 48, top + (1 - hf) * 240, 0); hat.rotation.set((1 - hf) * 0.4, (1 - hf) * 3, -sway * 0.55 - 0.1 * hf + ring(b, 14, 14, 5) * 0.12); hat.position.y += (swapped ? (hop.boss || 0) * 22 : 0); hat.scale.setScalar(21);
  // five cards, held facing the boss, so we see the backs
  room.hand.forEach((c, i) => { const k = live ? 1 : smooth(30.1 + i * 0.2, 30.7 + i * 0.2, b); c.visible = swapped && k > 0.01; const a = (i - 2) * 0.24; c.position.set(mix(0, Math.sin(a) * 0.8 - 0.02, k), mix(TABLE + 0.05, TABLE - 0.28 + Math.cos(a) * 0.8, k), mix(-0.4, -1.92 + i * 0.012, k)); c.rotation.set(mix(0, -Math.PI / 2 + 0.18, k), 0, 0); c.rotateY(a * k); c.scale.setScalar(1.12); });
  tips = [[don, 0], [crab, 1]].map(([w]) => w.tip.getWorldPosition(V(0, 0, 0))); tips.push(V(0.62, TABLE + 0.1, -1.95));
  room.tick(live ? t + clock - turn : t, CRASH, LAND, tips);

  // camera
  const open = [[soft[0] * 0.9, 3.0 + soft[1] * 0.5, 5.3], [soft[0] * 0.2, 2.95, -1.6], 50, cam.aspect < 1 ? 1.09 : 1.15]; if (live) return aim(...open);
  let i = SHOTS.length - 1; while (i && b < SHOTS[i][0]) i--; const S = SHOTS[i], end = i < SHOTS.length - 1 ? SHOTS[i + 1][0] : 33.6; let e = clamp((b - S[0]) / (end - S[0])); if (i === SHOTS.length - 1) e = e * (2 - e); else if (i === 5) e = smooth(9.95, 10.35, b); else if (i === 6) e = smooth(11.9, 12.7, b);
  const p = S[1].map((v, j) => mix(v, S[2][j], e)), l = S[3].map((v, j) => mix(v, S[4][j], e)), sh = t > LAND && !calm ? Math.exp(-(t - LAND) * 5) * 0.13 : 0; p[0] += Math.sin(t * 71) * sh + soft[0] * 0.06; p[1] += Math.sin(t * 93) * sh + soft[1] * 0.04; const need = i === 0 || i === 6 || i === 13 ? 1.05 : 0.85, to = (a, b) => a.map((v, j) => mix(v, b[j], free));
  aim(to(p, open[0]), to(l, open[1]), mix(S[5], open[2], free), mix(need, open[3], free));       // the last shot eases back into your seat at the table
}

// ---------------------------------------------------------------- sounds that happen once, at a moment
const CUES = [[0.55, () => sound.clunk(0.5)], [1.5, () => sound.creak(0.6)], [1.86, () => sound.clunk(0.6)], [2.4, () => sound.creak(1.1, 70)], [HINGE, () => sound.snap()], [3.8, () => sound.whoosh(0.9)], [7.4, () => sound.whoosh(0.8)], [9.6, () => sound.whoosh(0.6)],
  [CRASH, () => { sound.crash(); }], [CRASH + 0.14, () => sound.inflate()], [LAND, () => sound.thud()], ...[1.4, 2.9, 4.4, 5.9].map(d => [LAND + d, () => sound.squeak()]), [B + 14, () => sound.pat()], [LAND + 0.01, () => sound.splat()], [POP, () => sound.pop()], [B + 22.75, () => sound.sting()], [B + 26.95, () => sound.hum()], [B + 28.05, () => sound.deflate()], ...[0, 1, 2, 3, 4].map(i => [B + 30.15 + i * 0.2, () => sound.card()]), ...LINES.map(l => [l[0], () => sound.mumble(l[3], l[2])])].sort((a, b) => a[0] - b[0]);

let shown = '';
function caption() {
  let l = mode === 'film' ? LINES.find(l => m >= l[0] && m < l[1]) : null; if (mode === 'table' && chat && clock - chatT < chat.len + 0.8) l = [0, 0, chat.who, chat.text];
  const key = l ? l[2] + l[3] : ''; if (key === shown) return; shown = key; cap.classList.toggle('on', !!l); if (l) { cap.firstElementChild.textContent = NAMES[l[2]]; cap.lastElementChild.textContent = l[3]; }
}
function setMode(k) { mode = k; document.body.dataset.mode = k; if (k === 'table') { turn = clock; } }
function play() { m = 0; chat = null; setMode('film'); }
function seek(t) { m = t; if (t >= END) { m = END; setMode('table'); } else setMode('film'); }

function render() {
  if (mode === 'seal') fall(0, clock); else if (m < B) fall(m, clock); else acting(m);
  const inCity = mode === 'seal' || m < B, sc = inCity ? city.scene : room.scene; if (boss.root.parent !== sc) sc.add(boss.root); if (inCity) { boss.root.visible = true; city.tick(clock); }
  document.body.classList.toggle('opening', mode === 'film' && m > OUT + 0.4); document.body.classList.toggle('dark', mode === 'film' && (m > SWAP - 0.16 && m < SWAP + 0.1 || m > B - 0.05 && m < B + 0.08));
  caption(); renderer.render(sc, cam);
}
let sealT = 0;
function frame(ms) {
  requestAnimationFrame(frame); const raw = ms - prev; prev = ms; if (paused) return;
  const dt = clamp(raw / 1000, 0, 0.25); clock += dt; slow += (Math.min(200, raw) - slow) * 0.05; if (slow > 34 && quality > 0.5) { quality *= 0.8; slow = 16; resize(); }
  soft[0] += (mouse[0] - soft[0]) * Math.min(1, dt * 5); soft[1] += (mouse[1] - soft[1]) * Math.min(1, dt * 5); for (const k in hop) hop[k] = Math.max(0, hop[k] - dt * 1.4);
  if (mode === 'seal') { sealT += dt; if (sealT > 7 && !calm) play(); }
  if (mode === 'film') { const was = m; m += dt; if (calm && m > 3 && m < B) m = B; CUES.forEach(c => { if (c[0] > was && c[0] <= m) c[1](); }); if (m >= END) { m = END; setMode('table'); } }
  const f = mode === 'film', falling = f && m > HINGE && m < B; sound.mix(falling ? smooth(HINGE, 6, m) : 0, falling ? smooth(HINGE, B, m) : 0, f && m > 1.6 && m < B ? smooth(1.6, 4, m) : 0, mode === 'table' ? 0.8 : f && m > OUT ? mix(1, 0.8, smooth(OUT, END, m)) : f && m >= B ? (m < CRASH ? 0.7 : m < SWAP + 1.4 ? 0 : smooth(SWAP + 1.4, SWAP + 2.4, m)) : 0);
  render();
}

// ---------------------------------------------------------------- the visitor
const soundBtn = $('#sound'), pauseBtn = $('#pause');
const setSound = v => { v ? sound.start() : sound.stop(); soundBtn.textContent = v ? 'Sound off' : 'Sound on'; };
const setPause = v => { paused = v; sound.hush(v); pauseBtn.textContent = v ? 'Play' : 'Pause'; };
soundBtn.onclick = () => setSound(!sound.on); pauseBtn.onclick = () => setPause(!paused); $('#skip').onclick = () => { setPause(false); seek(END); }; $('#again').onclick = () => play();
addEventListener('pointermove', e => { mouse = [e.clientX / innerWidth * 2 - 1, 1 - e.clientY / innerHeight * 2]; }, { passive: true });
const ray = new T.Raycaster(), who = () => [['boss', boss.root], ['don', don.g], ['crab', crab.g], ['eel', eel.g], ['tiny', tiny.g]];
function hit(e) { ray.setFromCamera(new T.Vector2(e.clientX / innerWidth * 2 - 1, 1 - e.clientY / innerHeight * 2), cam); let best = null, d = 1e9; for (const [k, g] of who()) { const h = ray.intersectObject(g, true)[0]; if (h && h.distance < d) { d = h.distance; best = k; } } return best; }
const turnOf = {}; function speak(k) { const l = CHAT[k], text = l[(turnOf[k] = (turnOf[k] || 0) + 1, turnOf[k] - 1) % l.length]; chat = { who: k, text, len: 1 + text.length * 0.045 }; chatT = clock; hop[k] = 1; sound.mumble(text, k); if (k === 'don') sound.inflate(); }
stage.addEventListener('click', e => { if (mode === 'seal') { setSound(true); play(); } else if (mode === 'film') setPause(!paused); else { const k = hit(e); if (k) speak(k); } });
stage.addEventListener('pointermove', e => { stage.style.cursor = mode === 'table' ? (hit(e) ? 'pointer' : '') : mode === 'seal' ? 'pointer' : ''; });
addEventListener('keydown', e => { if (e.target.closest('button, a')) return; if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); if (mode === 'seal') { setSound(true); play(); } else if (mode === 'film') setPause(!paused); } else if (mode === 'table' && '12345'.includes(e.key)) speak(['boss', 'don', 'crab', 'eel', 'tiny'][e.key - 1]); });
document.addEventListener('visibilitychange', () => { sound.hush(document.hidden || paused); prev = performance.now(); }); addEventListener('resize', () => { resize(); if (paused) render(); });

(async () => {
  await Promise.race([Promise.all(['600 14px Fraunces', '700 60px Fraunces'].map(f => document.fonts.load(f, 'SQUID✦'))).catch(() => {}), new Promise(r => setTimeout(r, 2500))]);
  await new Promise(r => setTimeout(r, 30));
  city = makeCity(ringText()); room = makeRoom(); boss = makeSquid(); don = makeDon(); crab = makeCrab(); eel = makeEel(); tiny = makeTiny();
  crab.g.position.set(-3.05, 0, -0.75); crab.g.rotation.y = 0.95; eel.g.position.set(3.05, 0, -0.75); eel.g.rotation.y = -0.95; tiny.g.position.set(0, 0.8, -6.02); tiny.g.scale.setScalar(1.25); room.scene.add(don.g, crab.g, eel.g, tiny.g);
  resize(); setMode('seal'); m = B + 1; acting(m); renderer.compile(room.scene, cam); room.scene.add(boss.root); m = 0; render(); document.body.classList.add('ready');   // warm up both sets, so the cut does not stutter
  if (calm) hint.textContent = 'Press to open it. Reduced motion is on, so the fall is cut short.';
  window.__film = { T, city, room, boss, don, tiny, cam, seek(t, c) { paused = true; clock = c === undefined ? t : c; seek(t); render(); }, seal() { paused = true; setMode('seal'); render(); }, get m() { return m; }, get mode() { return mode; }, info: () => renderer.info.render, speak, END, B, frame: () => slow, get quality() { return quality; } };
  prev = performance.now(); requestAnimationFrame(frame);
})();
