/* The outfit: a pufferfish, a crab, an eel, and the one nobody noticed standing in the dark. */
import { T, toon, flat, mesh, group, tube, sculpt, smoothLathe, lathe, paint, glow, clamp, mix, rng, weld, kf } from './kit.js';
import { fedora } from './squid.js';
const PI = Math.PI;

// a suit is a turned torso with the tailoring painted on it. u = 0.5 is the front
function suit(o) {
  const g = group(), map = paint(2048, 1024, (c, w, h) => {
    const X = u => w * u, Y = v => h * v;
    c.fillStyle = o.cloth; c.fillRect(0, 0, w, h);
    if (o.stripe) { c.fillStyle = o.stripe; for (let x = 0; x < w; x += 30) c.fillRect(x, 0, 3, h); }
    c.fillStyle = o.shirt; c.beginPath(); c.moveTo(X(0.40), 0); c.lineTo(X(0.60), 0); c.lineTo(X(0.5), Y(o.vee)); c.fill();
    if (o.vest) { c.fillStyle = o.vest; c.beginPath(); c.moveTo(X(0.43), Y(0.34)); c.lineTo(X(0.5), Y(0.56)); c.lineTo(X(0.57), Y(0.34)); c.lineTo(X(0.55), h); c.lineTo(X(0.45), h); c.fill(); c.fillStyle = '#e4c069'; for (let i = 0; i < 4; i++) { c.beginPath(); c.arc(X(0.5), Y(0.64 + i * 0.08), 8, 0, 7); c.fill(); } }
    if (o.tie) { c.fillStyle = o.tie; c.beginPath(); c.moveTo(X(0.490), 0); c.lineTo(X(0.510), 0); c.lineTo(X(0.506), Y(0.2)); c.lineTo(X(0.516), Y(o.vee * 0.86)); c.lineTo(X(0.5), Y(o.vee * 0.99)); c.lineTo(X(0.484), Y(o.vee * 0.86)); c.lineTo(X(0.494), Y(0.2)); c.fill(); }
    for (const s of [-1, 1]) {
      const p = [[0.075, 0], [0.135, 0], [0.128, 0.2], [0.150, 0.235], [0.112, 0.27], [0.012, o.vee + 0.06], [0, o.vee]];
      c.fillStyle = o.lapel; c.strokeStyle = '#07050a'; c.lineWidth = 6; c.beginPath(); p.forEach(([u, v], i) => c[i ? 'lineTo' : 'moveTo'](X(0.5 + s * u), Y(v))); c.closePath(); c.fill(); c.stroke();
    }
    c.beginPath(); c.moveTo(X(0.5), Y(o.vee)); c.lineTo(X(0.507), h); c.stroke();
    c.fillStyle = o.button || '#0a0709'; for (let i = 0; i < 2; i++) { c.beginPath(); c.arc(X(0.515), Y(o.vee + 0.1 + i * 0.13), 11, 0, 7); c.fill(); }
    c.fillStyle = o.square; c.beginPath(); c.moveTo(X(0.625), Y(0.40)); c.lineTo(X(0.638), Y(0.33)); c.lineTo(X(0.652), Y(0.375)); c.lineTo(X(0.664), Y(0.335)); c.lineTo(X(0.672), Y(0.40)); c.fill(); c.fillStyle = '#07050a'; c.fillRect(X(0.615), Y(0.40), X(0.065), 7);
  });
  const w = o.w || 1, geo = smoothLathe([[0.01, 0], [0.86, 0], [1.02, 0.3], [1.06, 0.8], [1.03, 1.3], [0.98, 1.62], [0.78, 1.92], [0.46, 2.1], [0.36, 2.2], [0.3, 2.22]], 96, 70, PI);
  sculpt(geo, v => { const b = Math.exp(-Math.pow((v.y - 0.75) / 0.6, 2)) * (o.belly || 0); if (v.z > 0) v.z += b * v.z; v.x *= w; v.z *= 0.74; });
  // painted v runs down from the shoulders
  const uv = geo.attributes.uv, p = geo.attributes.position; for (let i = 0; i < uv.count; i++) uv.setY(i, clamp(p.getY(i) / 2.15));
  mesh(geo, toon(0xffffff, { map }), { in: g, ink: 0.022 });
  const cloth = toon(new T.Color(o.cloth)), cuff = toon(0xe9e2d2);
  g.arms = [-1, 1].map(s => {
    const a = group(g), hands = o.hands || [0.62, 0.95, 1.5];
    const pts = [[s * 0.78 * w, 1.72, 0], [s * 1.06 * w, 1.42, 0.12], [s * 1.2 * w, 0.98, 0.55], [s * mix(1.2 * w, hands[0], 0.55), hands[1] + 0.02, 1.0], [s * hands[0], hands[1], hands[2] - 0.28]];
    mesh(tube(pts, u => u < 0.02 ? 0.12 : mix(0.33, 0.2, u) + Math.sin(u * 34) * 0.008, 56, 20), cloth, { in: a, ink: 0.02 });
    const q = pts[4], d = group(a, q); d.lookAt(s * hands[0], hands[1] - 0.05, hands[2] + 1); mesh(new T.TorusGeometry(0.17, 0.055, 12, 28), cuff, { in: d, ink: 0.015 }); a.hand = d; return a;
  });
  return g;
}

function eye(o) {                                 // an eyeball that can look, under a lid that can close
  const g = group(o.in, o.at), ball = group(g), r = o.r;
  mesh(new T.SphereGeometry(r, 32, 24), toon(o.white || 0xf3ead0, { emissive: o.shine || 0x3a3428 }), { in: ball, ink: r * 0.09, cast: false });
  mesh(new T.SphereGeometry(r * 1.012, 32, 16, 0, PI * 2, 0, o.iris || 0.62), toon(o.color, { emissive: o.color, emissiveIntensity: 0.25 }), { in: ball, rot: [PI / 2, 0, 0], cast: false });
  const pupil = mesh(new T.SphereGeometry(r * 1.03, 28, 14, 0, PI * 2, 0, o.pupil || 0.34), flat(0x050306), { in: ball, rot: [PI / 2, 0, 0], cast: false }); if (o.slit) pupil.scale.set(0.42, 1, 1.1);
  mesh(new T.SphereGeometry(r * 0.17, 10, 8), flat(0xffffff), { at: [-r * 0.36, r * 0.42, r * 0.86], in: ball, cast: false });
  const lidG = new T.SphereGeometry(r * 1.1, 32, 14, 0, PI * 2, 0, PI / 2), upper = mesh(lidG, toon(o.lid), { in: g, ink: r * 0.07, cast: false }), lower = mesh(lidG, toon(o.lid), { in: g, ink: r * 0.07, cast: false });
  const want = new T.Quaternion(), rest = new T.Quaternion(), v = new T.Vector3();
  return { g, ball, set(target, close, slant = 0) {
    g.updateWorldMatrix(true, false); v.copy(target); g.worldToLocal(v); const yaw = clamp(Math.atan2(v.x, Math.max(0.01, v.z)), -0.62, 0.62), pitch = clamp(-Math.atan2(v.y, Math.hypot(v.x, v.z)), -0.5, 0.5);
    ball.rotation.set(pitch, yaw, 0, 'YXZ'); upper.rotation.set(mix(-1.15, 0.32, close), 0, slant); lower.rotation.set(PI - mix(-0.95, 0.18, close), 0, slant * 0.4);
  } };
}
const cigar = (parent, at, rot, k = 1) => { const g = group(parent, at, rot); g.scale.setScalar(k); mesh(new T.CylinderGeometry(0.055, 0.045, 0.62, 18), toon(0x5a3116), { in: g, rot: [PI / 2, 0, 0], at: [0, 0, 0.31], ink: 0.014 }); mesh(new T.CylinderGeometry(0.058, 0.058, 0.07, 18), toon(0xc9a24a), { in: g, rot: [PI / 2, 0, 0], at: [0, 0, 0.14] }); mesh(new T.CylinderGeometry(0.052, 0.056, 0.09, 18), toon(0x8d8680), { in: g, rot: [PI / 2, 0, 0], at: [0, 0, 0.65] }); g.tip = mesh(new T.CylinderGeometry(0.047, 0.05, 0.03, 16), flat(0xff6a22), { in: g, rot: [PI / 2, 0, 0], at: [0, 0, 0.7] }); glow(0xff5a1c, 0.42, [0, 0, 0.72], g, 0.8); return g; };
function fin(color, parent, at, rot, k = 1) {     // a fin doing the work of a hand
  const g = sculpt(new T.SphereGeometry(0.34, 48, 24), v => { const a = Math.atan2(v.x, v.z), f = clamp(v.z / 0.34 * 0.5 + 0.5); v.y *= 0.24; v.z *= 1.15; v.x *= 0.62 + f * 0.62; v.y += Math.cos(a * 11) * 0.022 * f; if (v.z > 0.2) v.z += Math.cos(a * 11) * 0.04; });
  const m = mesh(g, toon(color), { in: parent, at, rot, ink: 0.016 }); m.scale.setScalar(k); return m;
}
const bow = (parent, at, color) => { const g = group(parent, at); for (const s of [-1, 1]) mesh(sculpt(new T.SphereGeometry(0.17, 24, 16), v => { v.x = v.x * 1.15 + 0.16; const k = clamp(v.x / 0.34); v.y *= 0.35 + k * 0.85; v.z *= 0.45; }), toon(color), { in: g, rot: [0, 0, s < 0 ? PI : 0], ink: 0.014 }); mesh(new T.SphereGeometry(0.07, 16, 12), toon(color), { in: g, ink: 0.012 }); return g; };

// ---- the Don: a pufferfish ----
export function makeDon() {
  const g = group(), s = suit({ cloth: '#2a2336', stripe: '#4d4260', lapel: '#352c45', shirt: '#e8dfca', tie: '#9c1f22', square: '#c8282a', vest: '#5a1a20', vee: 0.52, belly: 0.5, w: 1.16, hands: [0.7, 0.93, 1.62] }); s.position.y = 0.72; g.add(s);
  const skin = paint(1024, 512, (c, w, h) => {
    const k = c.createLinearGradient(0, 0, 0, h); k.addColorStop(0, '#7a6a2e'); k.addColorStop(0.46, '#a8924a'); k.addColorStop(0.54, '#ead9a6'); k.addColorStop(1, '#f4e8c4'); c.fillStyle = k; c.fillRect(0, 0, w, h);
    const r = rng(9); for (let i = 0; i < 190; i++) { const y = r() * h * 0.5, x = r() * w, q = (5 + r() * 15) * (1 - y / h); c.fillStyle = r() < 0.7 ? '#4a3d17' : '#c9b464'; c.beginPath(); c.ellipse(x, y, q * 1.2, q, r() * 3, 0, 7); c.fill(); }
  });
  const head = group(g, [0, 3.5, 0.1]), bodyShape = v => { const n = v.y; v.x *= 1.14; v.z *= 0.98; if (n < 0) { v.x *= 1 + n * -0.16; v.y *= 0.92; } if (v.z > 0.5) v.z += 0.06 * Math.exp(-n * n * 9); };
  mesh(sculpt(new T.SphereGeometry(0.92, 96, 64), bodyShape), toon(0xffffff, { map: skin }), { in: head, ink: 0.024 });
  // spines
  const spots = [], N = 150; for (let i = 0; i < N; i++) { const y = 1 - 2 * (i + 0.5) / N, a = i * 2.39996, q = Math.sqrt(1 - y * y), v = new T.Vector3(Math.cos(a) * q, y, Math.sin(a) * q); if (v.z > 0.62 && Math.abs(v.y) < 0.62) continue; if (v.y > 0.8) continue; const n = v.clone(); v.multiplyScalar(0.9); bodyShape(v); spots.push([v, n]); }
  const cone = new T.ConeGeometry(0.052, 0.34, 9); cone.translate(0, 0.15, 0); const spines = new T.InstancedMesh(cone, toon(0xf3e6bd), spots.length); spines.castShadow = true; spines.frustumCulled = false; head.add(spines);
  // brow, eyes, lips
  const eyes = [-1, 1].map(k => eye({ in: head, at: [k * 0.47, 0.22, 0.75], r: 0.27, color: 0xd98a1e, lid: 0x8a7634 }));
  const brows = [-1, 1].map(k => mesh(tube([[-0.27, 0, 0], [0, 0.07, 0.05], [0.27, 0.0, 0]], u => 0.02 + Math.sin(u * PI) * 0.055, 20, 10), toon(0x2e240e), { in: head, at: [k * 0.47, 0.6, 0.86], ink: 0.01, cast: false }));
  const mouth = group(head, [0, -0.3, 0.96]); const lipU = mesh(tube([[-0.34, -0.05, -0.08], [-0.17, 0.08, 0.07], [0, 0.045, 0.1], [0.17, 0.08, 0.07], [0.34, -0.05, -0.08]], u => 0.03 + Math.sin(u * PI) * 0.075, 36, 14), toon(0xb4574a), { in: mouth, ink: 0.013, cast: false });
  const lipL = mesh(tube([[-0.33, 0.02, -0.08], [0, -0.09, 0.08], [0.33, 0.02, -0.08]], u => 0.03 + Math.sin(u * PI) * 0.09, 36, 14), toon(0x9d443a), { in: mouth, ink: 0.013, cast: false });
  mesh(sculpt(new T.SphereGeometry(0.24, 24, 16), v => { v.z *= 0.35; v.y *= 0.8; }), flat(0x1a0508), { in: mouth, at: [0, -0.05, -0.02], cast: false }); const beak = mesh(new T.BoxGeometry(0.2, 0.09, 0.05), toon(0xf5ecd2), { in: mouth, at: [0, 0.0, 0.07], cast: false }); mesh(new T.BoxGeometry(0.012, 0.09, 0.055), flat(0x20100a), { in: beak, cast: false });
  const smoke = cigar(mouth, [0.24, -0.03, 0.04], [0.15, 0.42, 0]);
  const fins = [-1, 1].map(k => { const f = group(head, [k * 0.98, -0.1, 0.1], [0, k * 0.5, 0]); mesh(sculpt(new T.SphereGeometry(0.34, 40, 20), v => { v.z *= 0.16; v.x = v.x * 0.9 + k * 0.28; const a = Math.atan2(v.y, v.x * k); v.x += k * Math.cos(a * 9) * 0.035; }), toon(0xc58b35), { in: f, ink: 0.014 }); return f; });
  const hat = fedora(0x2b2438, 0x8f1d20, 1.05); hat.scale.setScalar(1.02); const hatG = group(head, [0, 0.74, -0.04], [-0.1, 0, 0.05]); hatG.add(hat);
  s.arms.forEach((a, i) => { fin(0xa8924a, a.hand, [0, -0.02, 0.22], [0.12, 0, 0], 0.9); if (i) mesh(new T.TorusGeometry(0.07, 0.024, 10, 24), toon(0xe9bd4b, { emissive: 0x3a2a08 }), { in: a.hand, at: [0.08, 0.04, 0.36] }); });
  const M = new T.Matrix4(), Q = new T.Quaternion(), Y = new T.Vector3(0, 1, 0), S = new T.Vector3();
  return { g, head, name: 'The Don', tip: smoke.tip, update(t, o) {
    const p = o.puff || 0, talk = o.talk || 0; head.scale.setScalar(1 + p * 0.42 + Math.sin(t * 1.9) * 0.008); head.position.y = 3.5 + p * 0.34 + Math.sin(t * 1.9) * 0.015; head.rotation.set((o.nod || 0) + talk * 0.05, clamp(o.turn || 0, -0.6, 0.6), Math.sin(t * 1.1) * 0.02 + p * Math.sin(t * 31) * 0.012);
    spots.forEach(([v, n], i) => { Q.setFromUnitVectors(Y, n); const k = 0.38 + p * 1.0; S.set(1, k, 1); spines.setMatrixAt(i, M.compose(v, Q, S)); }); spines.instanceMatrix.needsUpdate = true;
    eyes.forEach((e, i) => e.set(o.look, o.blink || mix(0.52, 0, clamp((o.fear || 0) * 1.2)), (i ? 1 : -1) * 0.16 * (1 - (o.fear || 0)))); brows.forEach((b, i) => { b.rotation.z = (i ? -1 : 1) * mix(-0.26, 0.42, o.fear || 0); b.position.y = 0.6 + (o.fear || 0) * 0.1; });
    lipL.position.y = -talk * 0.15 - p * 0.04; lipU.position.y = talk * 0.03; smoke.rotation.x = 0.15 + talk * 0.2 + (o.fear || 0) * 0.55; fins.forEach((f, i) => { f.rotation.y = (i ? 1 : -1) * (0.5 + Math.sin(t * (2 + p * 20)) * 0.2); }); hatG.position.y = 0.74 + (o.hop || 0) * 0.5; hatG.rotation.z = 0.05 + (o.hop || 0) * 0.3; s.scale.x = 1 + p * 0.05;
  } };
}

// ---- Knuckles: a crab ----
export function makeCrab() {
  const g = group(), s = suit({ cloth: '#4c3426', lapel: '#5d4231', shirt: '#d9d2bd', vest: '#26333a', square: '#3f8a83', vee: 0.5, w: 1.08, belly: 0.2, hands: [0.86, 0.98, 1.36] }); s.position.y = 0.72; g.add(s); bow(g, [0, 2.7, 0.52], 0x24666a);
  const head = group(g, [0, 3.28, 0.1]), shell = paint(1024, 512, (c, w, h) => { const k = c.createLinearGradient(0, 0, 0, h); k.addColorStop(0, '#8d2b18'); k.addColorStop(0.5, '#c24a24'); k.addColorStop(0.62, '#e9a86a'); k.addColorStop(1, '#f0c592'); c.fillStyle = k; c.fillRect(0, 0, w, h); const r = rng(4); for (let i = 0; i < 260; i++) { c.fillStyle = r() < 0.6 ? 'rgba(90,20,12,0.65)' : 'rgba(245,170,110,0.55)'; c.beginPath(); c.arc(r() * w, r() * h * 0.52, 2 + r() * 7, 0, 7); c.fill(); } });
  mesh(sculpt(new T.SphereGeometry(1, 120, 56), v => { const a = Math.atan2(v.x, v.z), side = Math.abs(v.x); v.x *= 1.24; v.y *= v.y > 0 ? 0.56 : 0.44; v.z *= 0.78; const rim = Math.exp(-Math.pow(v.y / 0.15, 2)); const k = 1 + rim * (0.045 + 0.045 * Math.cos(a * 22)) * (side > 0.2 ? 1 : 0.4); v.x *= k; v.z *= k; v.y += Math.cos(v.x * 5) * 0.02 * (v.y > 0.2 ? 1 : 0); }), toon(0xffffff, { map: shell }), { in: head, ink: 0.022 });
  const stalks = [-1, 1].map(k => { const st = group(head, [k * 0.36, 0.34, 0.5]); mesh(tube([[0, -0.1, 0], [k * 0.03, 0.2, 0.05], [k * 0.05, 0.44, 0.08]], u => 0.1 - u * 0.025, 20, 14), toon(0xb5431f), { in: st, ink: 0.014 }); st.eye = eye({ in: st, at: [k * 0.05, 0.56, 0.1], r: 0.2, color: 0x31211a, iris: 0.5, pupil: 0.4, lid: 0xc24a24 }); return st; });
  const mouth = group(head, [0, -0.12, 0.78]); mesh(sculpt(new T.SphereGeometry(0.2, 20, 14), v => { v.z *= 0.3; v.x *= 1.5; v.y *= 0.7; }), flat(0x1f0705), { in: mouth, at: [0, -0.06, -0.02], cast: false });
  const plates = [-1, 1].map(k => mesh(sculpt(new T.SphereGeometry(0.19, 24, 16), v => { v.x *= 0.62; v.y *= 0.72; v.z *= 0.45; v.x += k * v.y * v.y * 1.6; }), toon(0xa83c1c), { in: mouth, at: [k * 0.14, -0.1, 0.05], ink: 0.012, cast: false })); for (const k of [-1, 1]) for (let i = 0; i < 2; i++) mesh(tube([[k * 0.12, 0.08, 0], [k * (0.34 + i * 0.1), 0.2 + i * 0.12, 0.16], [k * (0.6 + i * 0.12), 0.1 + i * 0.3, 0.2]], u => 0.022 * (1 - u) + 0.004, 24, 8), toon(0xd9743c), { in: mouth, cast: false });
  const stub = cigar(mouth, [-0.27, -0.1, 0.06], [0.16, -0.55, 0], 0.8);
  const hat = group(head, [0, 0.5, -0.1], [-0.12, 0, -0.09]); { const m = toon(0x201a1c, { side: T.DoubleSide }); mesh(smoothLathe([[0, 0.5], [0.2, 0.49], [0.4, 0.38], [0.49, 0.18], [0.5, 0]], 64, 30), m, { in: hat, ink: 0.018 }); mesh(smoothLathe([[0.48, 0.02], [0.62, 0], [0.74, 0.06], [0.77, 0.12], [0.73, 0.04], [0.6, -0.04], [0.48, -0.02]], 72, 40), m, { in: hat, ink: 0.016 }); mesh(lathe([[0.512, 0.02], [0.505, 0.13]], 48), toon(0x7b2a1c, { side: T.DoubleSide }), { in: hat }); }
  const claws = s.arms.map((a, i) => {            // big ones
    const k = i ? 1 : -1, c = group(a.hand, [0, 0.04, 0.18], [0, k * -0.25, k * 0.12]), col = toon(0xc24a24), big = i ? 1.22 : 0.98; c.scale.setScalar(big);
    mesh(sculpt(new T.SphereGeometry(0.3, 40, 28), v => { v.z = v.z * 1.25 + 0.2; v.y *= 0.72; v.x += Math.sin(v.z * 3) * 0.03; }), col, { in: c, ink: 0.018 });
    const finger = (sx, r0) => { const f = tube([[0, 0, 0], [sx * 0.12, 0.02, 0.24], [sx * 0.07, 0.01, 0.5], [sx * -0.06, 0, 0.66]], u => r0 * Math.pow(1 - u, 0.6) + 0.006, 30, 14, 0.8); const q = mesh(f, col, { ink: 0.016 }); for (let j = 0; j < 4; j++) mesh(new T.SphereGeometry(0.036 - j * 0.004, 10, 8), toon(0xf2d2a4), { in: q, at: [sx * (0.0 - j * 0.012), 0.02, 0.17 + j * 0.105] }); return q; };
    const f1 = finger(-1, 0.15), f2 = finger(1, 0.11), j1 = group(c, [-0.13, 0, 0.42]), j2 = group(c, [0.14, 0, 0.42]); j1.add(f1); j2.add(f2); return { c, j1, j2 };
  });
  return { g, head, name: 'Knuckles', tip: stub.tip, update(t, o) {
    const talk = o.talk || 0, f = o.fear || 0; head.position.y = 3.28 + Math.sin(t * 2.2 + 1) * 0.018 - f * 0.16; head.rotation.set(o.nod || 0, clamp(o.turn || 0, -0.5, 0.5), Math.sin(t * 1.3) * 0.03 + f * Math.sin(t * 34) * 0.01);
    stalks.forEach((st, i) => { st.rotation.z = (i ? -1 : 1) * (0.1 + f * 0.12) + Math.sin(t * 1.7 + i * 2) * 0.05; st.scale.y = 1 + f * 0.35; st.eye.set(o.look, o.blink || mix(0.42, 0, f)); });
    plates.forEach((p, i) => { p.position.x = (i ? 1 : -1) * (0.115 + talk * 0.1); p.rotation.z = (i ? -1 : 1) * talk * 0.5; }); claws.forEach((c, i) => { const w = 0.16 + Math.max(0, Math.sin(t * 1.3 + i * 2.4)) * 0.16 * (1 - f) + talk * 0.16 + f * Math.abs(Math.sin(t * 24 + i)) * 0.14; c.j1.rotation.y = -w; c.j2.rotation.y = w; c.c.position.y = 0.04 + talk * (i ? 0.1 : 0) + (o.hop || 0) * 0.3; }); hat.position.y = 0.5 + (o.hop || 0) * 0.55;
  } };
}

// ---- Slick: a moray eel ----
export function makeEel() {
  const g = group(), s = suit({ cloth: '#1d3a3c', stripe: '#2f5a58', lapel: '#25494a', shirt: '#dcd3e6', tie: '#5a3b86', square: '#b99be0', vee: 0.56, w: 0.88, hands: [0.5, 0.9, 1.5] }); s.position.y = 0.72; s.scale.set(0.94, 1.02, 0.94); g.add(s);
  const spots = paint(1024, 1024, (c, w, h) => { c.fillStyle = '#b8a83c'; c.fillRect(0, 0, w, h); const r = rng(21); for (let i = 0; i < 620; i++) { const x = r() * w, y = r() * h, q = 9 + r() * 17; c.fillStyle = '#4b3f17'; c.beginPath(); c.ellipse(x, y, q, q * 0.8, r() * 3, 0, 7); c.fill(); if (r() < 0.4) { c.fillStyle = '#8f7f2c'; c.beginPath(); c.arc(x, y, q * 0.4, 0, 7); c.fill(); } } }, { wrap: true }), skin = toon(0xffffff, { map: spots });
  const neck = group(g, [0, 2.72, 0]); mesh(tube([[0, -0.15, -0.02], [0.03, 0.3, -0.12], [0.02, 0.75, -0.2], [0, 1.15, -0.08], [0, 1.38, 0.16]], u => mix(0.33, 0.37, u), 70, 32), skin, { in: neck, ink: 0.02 });
  mesh(sculpt(new T.PlaneGeometry(1, 1, 60, 6), v => { const u = v.x + 0.5, h = v.y + 0.5, y = -0.05 + u * 1.5, z = -0.3 - Math.sin(u * PI) * 0.2 + Math.max(0, u - 0.75) * 1.1; v.set(Math.sin(u * 26) * 0.035 * h, y, z - h * (0.26 + 0.03 * Math.cos(u * 60))); }), toon(0x6d5f1f, { side: T.DoubleSide }), { in: neck });
  const head = group(neck, [0, 1.42, 0.12]), jawSh = (top) => v => { const f = clamp((v.z + 0.4) / 1.4); v.z = v.z * 1.05 + 0.25; v.x *= mix(0.94, 0.5, f * f); v.y *= mix(top ? 0.95 : 0.6, top ? 0.52 : 0.4, f); };
  mesh(sculpt(new T.SphereGeometry(0.46, 64, 40), v => { if (v.y < 0) v.y *= 0.32; v.multiplyScalar(1); jawSh(true)(v); v.z = v.z > 0.25 ? 0.25 + (v.z - 0.25) * 1.75 : v.z; if (v.z > 0.95) v.y += 0.05; }), skin, { in: head, ink: 0.02 });
  const jaw = group(head, [0, -0.1, 0.05]); mesh(sculpt(new T.SphereGeometry(0.42, 56, 32), v => { if (v.y > 0) v.y *= 0.12; jawSh(false)(v); v.z = v.z > 0.2 ? 0.2 + (v.z - 0.2) * 1.75 : v.z; }), skin, { in: jaw, ink: 0.018 }); mesh(sculpt(new T.SphereGeometry(0.3, 28, 12), v => { v.y *= 0.12; v.x *= 0.62; v.z = v.z * 1.9 + 0.36; }), flat(0x5c1626), { in: jaw, at: [0, 0.035, 0], cast: false });
  for (let i = 0; i < 9; i++) for (const k of [-1, 1]) { const u = i / 8, x = k * mix(0.3, 0.1, u * u), z = mix(0.3, 0.92, u); mesh(new T.ConeGeometry(0.02, 0.1 + (i % 3) * 0.03, 7), toon(0xf7f0dc), { in: head, at: [x, -0.13, z + 0.02], rot: [PI, 0, 0], cast: false }); mesh(new T.ConeGeometry(0.018, 0.09 + (i % 2) * 0.03, 7), toon(0xf7f0dc), { in: jaw, at: [x * 0.86, 0.09, z - 0.02], cast: false }); }
  const eyes = [-1, 1].map(k => eye({ in: head, at: [k * 0.25, 0.25, 0.5], r: 0.17, color: 0x8fd14a, iris: 0.95, pupil: 0.42, slit: true, lid: 0x9c8d30 })); const mono = group(eyes[1].g, [0, 0, 0.07]); mesh(new T.TorusGeometry(0.205, 0.02, 10, 40), toon(0xe9bd4b, { emissive: 0x4a3408 }), { in: mono }); mesh(tube([[0.19, -0.08, 0], [0.24, -0.5, -0.02], [0.14, -1.1, 0.02], [0.02, -1.42, 0.12]], () => 0.008, 40, 6), toon(0xe9bd4b), { in: mono });
  for (const k of [-1, 1]) { mesh(tube([[k * 0.02, 0, 0], [k * 0.14, 0.0, -0.02], [k * 0.27, 0.07, -0.12]], u => 0.026 * (1 - u) + 0.004, 24, 8), flat(0x120c08), { in: head, at: [0, -0.02, 1.12], cast: false }); mesh(new T.SphereGeometry(0.024, 10, 8), flat(0x1c1408), { in: head, at: [k * 0.07, 0.1, 1.05], cast: false }); }
  const hatG = group(head, [0, 0.42, -0.08], [-0.16, 0, 0.13]); const hat = fedora(0x16292b, 0x6b4a9a, 0.86); hat.scale.setScalar(0.66); hatG.add(hat); s.arms.forEach(a => fin(0xb8a83c, a.hand, [0, -0.02, 0.2], [0.1, 0, 0], 0.72));
  const drops = [0, 1, 2, 3].map(i => mesh(sculpt(new T.SphereGeometry(0.045, 14, 12), v => { if (v.y > 0) { v.y *= 2; v.x *= 1 - v.y * 6; v.z *= 1 - v.y * 6; } }), flat(0x9fe6ff), { in: head, cast: false }));
  return { g, head, name: 'Slick', update(t, o) {
    const talk = o.talk || 0, f = o.fear || 0; neck.rotation.set(Math.sin(t * 0.9) * 0.05 - f * 0.14, Math.sin(t * 0.7) * 0.06, Math.sin(t * 1.1) * 0.06); neck.scale.y = 1 - f * 0.1 + (o.hop || 0) * 0.2; head.rotation.set((o.nod || 0) + 0.12 - neck.rotation.x, clamp(o.turn || 0, -0.8, 0.8), f * Math.sin(t * 36) * 0.012 - neck.rotation.z); jaw.rotation.x = 0.07 + talk * 0.42 + f * 0.1; eyes.forEach(e => e.set(o.look, o.blink || mix(0.46, 0, f))); hatG.position.y = 0.42 + (o.hop || 0) * 0.6;
    drops.forEach((d, i) => { const u = (t * 0.7 + i * 0.27) % 1; d.visible = f > 0.35 && !o.dry; d.position.set((i % 2 ? 1 : -1) * (0.36 + 0.03 * i), 0.3 - u * u * 0.9, 0.35 + (i > 1 ? 0.25 : 0)); d.scale.setScalar(clamp(u * 6) * clamp((1 - u) * 5)); });
  } };
}

// ---- Tiny: an anglerfish, and it works for the boss ----
export function makeTiny() {
  const g = group(), s = suit({ cloth: '#15131c', lapel: '#1c1a26', shirt: '#2a2a36', tie: '#101016', square: '#3dfbd8', vee: 0.5, w: 1.3, belly: 0.3, hands: [0.4, 0.75, 0.95] }); s.position.y = 0.2; s.scale.setScalar(1.12); g.add(s);
  const head = group(g, [0, 3.35, 0.15]), hide = paint(512, 512, (c, w, h) => { c.fillStyle = '#4a3f4d'; c.fillRect(0, 0, w, h); const r = rng(6); for (let i = 0; i < 420; i++) { c.fillStyle = r() < 0.5 ? '#352b39' : '#665767'; c.beginPath(); c.arc(r() * w, r() * h, 2 + r() * 9, 0, 7); c.fill(); } }), m = toon(0xffffff, { map: hide }), r = rng(12);
  const lump = v => { v.multiplyScalar(1 + Math.sin(v.x * 9) * Math.sin(v.y * 8) * Math.sin(v.z * 7) * 0.035); };
  mesh(sculpt(new T.SphereGeometry(1.15, 80, 56), v => { if (v.y < 0) v.y *= 0.35; v.y *= 0.92; lump(v); }), m, { in: head, ink: 0.026 }); const jaw = group(head, [0, -0.32, 0.0]); mesh(sculpt(new T.SphereGeometry(1.2, 80, 48), v => { if (v.y > 0) v.y *= 0.1; else v.y *= 0.72; v.z *= 1.1; lump(v); }), m, { in: jaw, ink: 0.026 });
  mesh(sculpt(new T.SphereGeometry(1.08, 40, 20), v => { v.y *= 0.16; }), flat(0x1c0711), { in: head, at: [0, -0.26, 0.06], cast: false });
  for (let i = 0; i < 17; i++) { const a = mix(-1.25, 1.25, i / 16), big = 0.24 + r() * 0.42; mesh(new T.ConeGeometry(0.055, big, 9), toon(0xe9efe2), { in: jaw, at: [Math.sin(a) * 1.12, big / 2 + 0.06, Math.cos(a) * 1.22], rot: [-0.12, a, 0], ink: 0.01, cast: false }); if (i % 2) { const b = 0.18 + r() * 0.26; mesh(new T.ConeGeometry(0.045, b, 9), toon(0xe9efe2), { in: head, at: [Math.sin(a) * 1.04, -0.22 - b / 2, Math.cos(a) * 1.06], rot: [PI, a, 0], ink: 0.01, cast: false }); } }
  const eyes = [-1, 1].map(k => eye({ in: head, at: [k * 0.52, 0.42, 0.82], r: 0.17, white: 0xcfe9e0, shine: 0x2f6a60, color: 0x9ed8cc, iris: 0.5, pupil: 0.2, lid: 0x3a303d }));
  const rod = group(head, [0, 0.95, 0.35]); mesh(tube([[0, 0, 0], [0.02, 0.6, 0.2], [0.2, 0.72, 1.0], [0.42, -0.28, 1.5]], u => mix(0.06, 0.018, u), 50, 10), m, { in: rod, ink: 0.012 }); const bulb = mesh(new T.SphereGeometry(0.14, 28, 20), flat(0x3dfbd8), { in: rod, at: [0.42, -0.4, 1.52], cast: false }), halo = glow(0x3dfbd8, 3.2, [0.42, -0.4, 1.52], rod, 0), light = new T.PointLight(0x3dfbd8, 0, 9, 1.4); light.position.set(0.42, -0.4, 1.75); rod.add(light);
  const bowler = fedora(0x0e0d13, 0x3dfbd8, 0.9); bowler.scale.setScalar(0.42); bowler.position.set(0.3, 0.92, -0.05); bowler.rotation.z = -0.24; head.add(bowler);
  return { g, head, name: 'Tiny', update(t, o) { const on = o.on || 0, fl = on > 0 && on < 1 ? (Math.sin(on * 60) > 0.1 ? 1 : 0.15) : on; bulb.material.color.setRGB(mix(0.03, 0.24, fl), mix(0.05, 0.98, fl), mix(0.06, 0.85, fl)); halo.material.opacity = fl * 0.75; light.intensity = fl * 13; rod.rotation.z = Math.sin(t * 1.4) * 0.07; jaw.rotation.x = 0.1 + Math.sin(t * 1.2) * 0.03 + (o.talk || 0) * 0.2; eyes.forEach(e => e.set(o.look, 0.3)); g.visible = on > 0; head.rotation.x = 0.1 + (o.nod || 0); } };
}
