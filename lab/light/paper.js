/* Cut paper under a lantern. Every sheet knows the sheets around it, so shadows are thrown
   for real from one onto the next. A sheet may be given a different shape for its shadow. */
import * as T from '../sitdown/vendor/three.min.js';
import { MARK } from '../sitdown/mark.js';
export { T };
export const clamp = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v;
export const mix = (a, b, k) => a + (b - a) * k;
export const smooth = (a, b, v) => { v = clamp((v - a) / (b - a)); return v * v * (3 - 2 * v); };
export function rng(seed) { return () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }; }

// one tile of paper: height, long fibres, blotches
const fibre = (() => {
  const S = 1024, c = document.createElement('canvas'), g = c.getContext('2d'), r = rng(77); c.width = c.height = S;
  g.fillStyle = '#808080'; g.fillRect(0, 0, S, S);
  const wrap = f => { for (const x of [-S, 0, S]) for (const y of [-S, 0, S]) { g.save(); g.translate(x, y); f(); g.restore(); } };
  for (let i = 0; i < 70; i++) { const x = r() * S, y = r() * S, q = 60 + r() * 170, v = r() < 0.5 ? 0 : 255; wrap(() => { const k = g.createRadialGradient(x, y, 0, x, y, q); k.addColorStop(0, `rgba(${v},${v},${v},0.075)`); k.addColorStop(1, `rgba(${v},${v},${v},0)`); g.fillStyle = k; g.fillRect(x - q, y - q, q * 2, q * 2); }); }
  for (let i = 0; i < 2600; i++) { const x = r() * S, y = r() * S, a = r() * 7, l = 14 + r() * 60, b = (r() - 0.5) * 40, v = r() < 0.55 ? 255 : 0; g.strokeStyle = `rgba(${v},${v},${v},${0.08 + r() * 0.24})`; g.lineWidth = 0.6 + r() * 1.5; const X = x + Math.cos(a) * l, Y = y + Math.sin(a) * l; if (X < 0 || Y < 0 || X > S || Y > S) continue; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo((x + X) / 2 + b, (y + Y) / 2 - b, X, Y); g.stroke(); }
  const d = g.getImageData(0, 0, S, S); for (let i = 0; i < d.data.length; i += 4) { const n = (r() - 0.5) * 34; d.data[i] += n; d.data[i + 1] += n; d.data[i + 2] += n; } g.putImageData(d, 0, 0);
  const t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = 8; return t;
})();

const N = 7;                                      // how many sheets may stand between the lantern and this one
const shader = {
  vertexShader: 'varying vec2 u; varying vec3 w; void main(){ u = uv; vec4 p = modelMatrix * vec4(position, 1.0); w = p.xyz; gl_Position = projectionMatrix * viewMatrix * p; }',
  fragmentShader: `
  uniform sampler2D map, fib; uniform vec3 tone, haze, lamp, warm, face, amb; uniform vec2 px; uniform float fog, power, thru, fine, open, cut, tight; varying vec2 u; varying vec3 w;
  ${Array.from({ length: N }, (_, i) => `uniform sampler2D s${i}; uniform vec4 r${i}; uniform float z${i};`).join('\n')}
  float throwOn(sampler2D s, vec4 r, float z, vec3 l) {
    if (r.z <= 0.0) return 0.0; float k = (z - w.z) / (l.z - w.z); if (k < 0.004 || k > 0.985 || abs(l.z - w.z) < 0.02) return 0.0;
    vec2 q = (mix(w.xy, l.xy, k) - r.xy) / vec2(r.z, abs(r.w)) + 0.5; if (q.x < 0.0 || q.y < 0.0 || q.x > 1.0 || q.y > 1.0) return 0.0;
    float soft = clamp(k / (1.0 - k) * 0.9, 0.0, 9.0);
    return textureLod(s, q, clamp(log2(1.0 + soft * 1.6), 0.0, 3.6)).a * smoothstep(0.0, 0.05, k) * (1.0 - smoothstep(0.93, 0.985, k));
  }
  float under(sampler2D s, vec4 r, float z) {       // the soft dark a sheet leaves on the one just behind it
    float gap = z - w.z; if (r.z <= 0.0 || r.w < 0.0 || gap < 0.01 || gap > 4.0) return 0.0; vec2 q = (w.xy + vec2(-0.04, 0.09) * gap - r.xy) / r.zw + 0.5;
    return textureLod(s, q, 4.6).a * (1.0 - gap / 4.0);
  }
  void main() {
    vec4 t = texture(map, u); if (t.a < 0.02) discard;
    vec2 g = abs(face.y) > 0.5 ? w.xz : abs(face.x) > 0.5 ? w.zy : w.xy; g = g * fine + tone.xy * 7.0;
    vec3 f = texture(fib, g).rgb; float e = 1.0 / 700.0; vec2 bump = vec2(texture(fib, g + vec2(e, 0.0)).r - f.r, texture(fib, g + vec2(0.0, e)).r - f.r);
    float a1 = texture(map, u, 2.2).a, rim = smoothstep(0.98, 0.5, a1);
    vec2 slope = vec2(texture(map, u + vec2(px.x, 0.0), 2.3).a - texture(map, u - vec2(px.x, 0.0), 2.3).a, texture(map, u + vec2(0.0, px.y), 2.3).a - texture(map, u - vec2(0.0, px.y), 2.3).a);
    vec3 n = normalize(face + (abs(face.z) > 0.5 ? vec3(bump * -3.0 - slope * cut, 0.0) : vec3(bump.x, bump.y, bump.x) * -1.6));
    vec3 paper = tone * (t.rgb * 2.0) * (0.42 + 1.12 * f.r) * (0.90 + 0.20 * f.g);
    // the cold light that is always there
    float shade = 0.0; ${Array.from({ length: N }, (_, i) => `shade = max(shade, under(s${i}, r${i}, z${i}));`).slice(0, 3).join(' ')}
    vec3 cold = haze * amb * (0.62 + 0.5 * dot(n, normalize(vec3(-0.35, 0.8, 0.45)))) * (1.0 - 0.72 * shade * step(0.5, abs(face.z)));
    // the lantern
    vec3 L = lamp - w; float d = length(L), fall = power / (0.45 + d * d * 0.5) * exp(-dot(L.xy, L.xy) * tight), lit = 1.0; L /= d; float side = dot(L, face);
    if (fall > 0.01) { ${Array.from({ length: N }, (_, i) => `lit *= 1.0 - 0.97 * throwOn(s${i}, r${i}, z${i}, lamp);`).join(' ')} }
    float front = max(0.0, dot(n, L)) * step(0.0, side);
    float back = step(side, 0.0) * thru * (0.35 + 0.9 * f.g * f.g) * abs(side);
    vec3 c = paper * (cold + warm * fall * lit * (front + back));
    c += paper * rim * (haze * amb * 1.15 + warm * fall * lit * 0.75 * max(0.0, 0.4 + dot(normalize(slope + 1e-4), -L.xy)));       // the cut edge
    c = mix(c, haze * amb * vec3(0.92, 1.0, 1.06) * (0.55 + 0.25 * f.r) + warm * fall * 0.02, fog);
    c = 1.0 - exp(-c * 1.55); gl_FragColor = vec4(pow(c, vec3(0.80)), t.a * open);
    if (gl_FragColor.a < 0.02) discard;
  }`
};

const blank = new T.DataTexture(new Uint8Array(4), 1, 1); blank.needsUpdate = true;
function canvas(w, h, res, x, y, draw) {          // draw in world units, y up
  const c = document.createElement('canvas'); c.width = Math.round(w * res); c.height = Math.round(h * res); const g = c.getContext('2d');
  g.setTransform(res, 0, 0, -res, c.width / 2 - x * res, c.height / 2 + y * res); g.fillStyle = '#808080'; g.lineCap = g.lineJoin = 'round'; g.save(); draw(g); g.restore();
  const t = new T.CanvasTexture(c); t.anisotropy = 8; t.g = g; t.box = [x, y, w, h]; return t;
}
function repaint(t, draw) { const g = t.g, [x, y, w, h] = t.box; g.save(); g.clearRect(x - w / 2 - 1, y - h / 2 - 1, w + 2, h + 2); g.fillStyle = '#808080'; draw(g); g.restore(); t.needsUpdate = true; }

export class Stage {
  constructor(o) { Object.assign(this, { warm: [1.0, 0.60, 0.29], power: 5, haze: [0.2, 0.26, 0.33] }, o); this.scene = new T.Scene(); this.sheets = []; this.all = []; this.lamp = new T.Vector3(); this.amb = new T.Vector3(1, 1, 1); this.outer = new T.Vector3(1, 1, 1); this.flame = 1; }
  mat(map, o) {
    const u = { map: { value: map }, fib: { value: fibre }, tone: { value: new T.Vector3(...(o.tone || [0.5, 0.5, 0.5])) }, haze: { value: new T.Vector3(...(o.haze || this.haze)) }, lamp: { value: this.lamp }, warm: { value: new T.Vector3(...this.warm) }, face: { value: new T.Vector3(...(o.face || [0, 0, 1])) }, px: { value: new T.Vector2(4 / map.image.width, 4 / map.image.height) }, fog: { value: o.fog || 0 }, power: { value: this.power * (o.lit ?? 1) }, thru: { value: o.thru ?? 0.16 }, fine: { value: o.fine || 0.42 }, open: { value: 1 }, cut: { value: o.cut ?? 1.3 }, tight: { value: 0 }, amb: { value: o.outside ? this.outer : this.amb } };
    for (let i = 0; i < N; i++) { u['s' + i] = { value: blank }; u['r' + i] = { value: new T.Quaternion(0, 0, 0, 0) }; u['z' + i] = { value: 0 }; }
    return new T.ShaderMaterial({ uniforms: u, ...shader, transparent: true, depthWrite: false, side: T.DoubleSide });
  }
  // a standing sheet
  sheet(o) {
    const { x = 0, y = 0, z, w, h, res = 128 } = o, map = canvas(w, h, res, x, y, o.draw), m = new T.Mesh(new T.PlaneGeometry(w, h), this.mat(map, o)); m.position.set(x, y, z); m.renderOrder = 100 + z; this.scene.add(m);
    const s = { m, z, lit: o.lit ?? 1, ghost: o.ghost, base: [x, y], w, h, map, shadow: o.casts === false ? null : o.shadow ? canvas(w, h, Math.min(res, 128), x, y, o.shadow) : map }; s.move = (dx, dy, nz = s.z) => { m.position.set(x + dx, y + dy, nz); s.z = nz; m.renderOrder = 100 + nz + (o.over || 0); };
    s.paint = (draw, shadow) => { repaint(map, draw); if (shadow && s.shadow !== map) repaint(s.shadow, shadow); };
    this.all.push(s); if (s.shadow) this.sheets.push(s); return s;
  }
  // a floor, a ceiling, a side wall, a table top
  flat(o) {
    const { w, h, res = 96, face, at } = o, map = canvas(w, h, res, 0, 0, o.draw), m = new T.Mesh(new T.PlaneGeometry(w, h), this.mat(map, o)); m.position.set(...at);
    if (face[1]) m.rotation.x = -Math.PI / 2; else m.rotation.y = Math.PI / 2 * face[0]; m.renderOrder = o.order ?? 0; this.scene.add(m); const s = { m, z: null, lit: 1, map, paint: draw => repaint(map, draw) }; this.all.push(s); return s;
  }
  glow(size, color, at, k = 1, order = 101) {
    const m = new T.Mesh(new T.PlaneGeometry(size, size), new T.ShaderMaterial({ uniforms: { c: { value: new T.Vector3(...color) }, k: { value: k } }, transparent: true, depthWrite: false, blending: T.AdditiveBlending, vertexShader: 'varying vec2 u; void main(){ u = uv - 0.5; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', fragmentShader: 'uniform vec3 c; uniform float k; varying vec2 u; void main(){ float d = clamp(1.0 - length(u) * 2.0, 0.0, 1.0); gl_FragColor = vec4(c * k * d * d * d, 1.0); }' }));
    m.position.set(...at); m.renderOrder = order; this.scene.add(m); return m;
  }
  // who stands between the lantern and whom
  light(x, y, z) {
    this.lamp.set(x, y, z);
    for (const a of this.all) {
      if (!a.m.visible) continue; const u = a.m.material.uniforms, at = a.z; u.power.value = this.power * this.flame * a.lit; u.tight.value = this.tight || 0; let l = this.sheets.filter(s => s !== a && s.m.visible && !s.mute);
      if (at !== null) { l = l.filter(s => at < z ? s.z > at : s.z < at); l.sort((p, q) => Math.abs(p.z - at) - Math.abs(q.z - at)); if (at < z) l.sort((p, q) => (q.z < z) - (p.z < z) || p.z - q.z); else l = l.filter(s => s.z > z); }
      else l.sort((p, q) => Math.abs(p.z - z) - Math.abs(q.z - z));
      for (let i = 0; i < N; i++) { const s = l[i]; u['s' + i].value = s ? s.shadow : blank; if (s) { u['r' + i].value.set(s.m.position.x, s.m.position.y, s.w, s.ghost ? -s.h : s.h); u['z' + i].value = s.z; } else u['r' + i].value.set(0, 0, 0, 0); }
    }
  }
}

// ---- things cut with a knife ----
export const poly = (g, pts, close = true) => { g.beginPath(); pts.forEach((p, i) => i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])); if (close) g.closePath(); };
const parts = [...MARK.matchAll(/<path([^>]*?) d="([^"]+)"/g)].map(m => ({ p: new Path2D(m[2]), flip: m[1].includes('matrix'), eyes: m[1].includes('evenodd') }));
const headBack = new Path2D('M50 63.7C57.6 63.7 63.6 64.9 63.6 68.6C63.6 72 60 74.6 57.6 77.4L42.4 77.4C40 74.6 36.4 72 36.4 68.6C36.4 64.9 42.4 63.7 50 63.7Z');
// the squid from behind: no eyes. x, y is where its arms touch the ground; h its height
export function squid(g, x, y, h, o = {}) {
  g.save(); g.translate(x, y); g.rotate(o.tilt || 0); const s = h / 124; g.scale(s * (o.wide || 1), -s); g.translate(-50, -126);
  if (o.joined) g.fillRect(38.5, 58, 23, 8);
  for (const q of parts) { g.save(); if (q.flip) g.transform(-1, 0, 0, 1, 100, 0); if (q.eyes) o.eyes ? g.fill(q.p, 'evenodd') : g.fill(headBack); else { if (o.long && q.p !== parts[0].p) { g.translate(0, 77); g.scale(1, o.long); g.translate(0, -77); } g.fill(q.p); } g.restore(); }
  g.restore();
}
// the same squid, jointed like a paper puppet. Feet at 0, 0
export function puppet(g, h, o = {}) {
  const { step = 0, amp = 0, eyes = false, tilt = 0, lid = 0, hang = 0 } = o, s = h / 124; g.save(); g.rotate(tilt); g.scale(s, -s); g.translate(-50, -126);
  g.save(); g.translate(50, 64); g.rotate(Math.sin(step) * 0.05 * amp); g.translate(-50, -64); g.fill(parts[0].p); if (o.joined) g.fillRect(38.5, 58, 23, 8); g.restore();
  if (eyes && !lid) g.fill(parts[1].p, 'evenodd'); else g.fill(headBack);
  for (let i = 2; i < parts.length; i++) {
    const q = parts[i], k = (i - 2) % 4, side = q.flip ? -1 : 1, ph = step + (i % 2 ? Math.PI : 0) + k * 0.5, up = Math.max(0, Math.sin(ph)) * amp;
    g.save(); g.translate(50, 77); g.rotate(side * (Math.sin(ph) * 0.13 * amp - hang * 0.05 * (k + 1))); g.scale(1 - hang * 0.25, 1 - up * 0.13 + hang * 0.18); g.translate(-50, -77); if (q.flip) g.transform(-1, 0, 0, 1, 100, 0); g.fill(q.p); g.restore();
  }
  g.restore();
}
// a limb that thins as it goes, bending a little at every joint like a finger
export function limb(g, r, x, y, a, len, w, depth, crook = 0.5) {
  const n = 5, L = [], R = []; let X = x, Y = y, A = a; const kids = [];
  for (let i = 0; i <= n; i++) { const k = i / n, q = w * (1 - k * 0.86) * (i % 2 ? 1.12 : 0.92); L.push([X - Math.sin(A) * q, Y + Math.cos(A) * q]); R.unshift([X + Math.sin(A) * q, Y - Math.cos(A) * q]); if (i > 0 && i < n && depth && r() < 0.72) kids.push([X, Y, A + (r() < 0.5 ? -1 : 1) * (0.45 + r() * 0.6), len * (0.35 + r() * 0.35), q * 0.72]); A += (r() - 0.5) * crook; X += Math.cos(A) * len / n; Y += Math.sin(A) * len / n; }
  poly(g, [...L, ...R]); g.fill(); kids.forEach(k => limb(g, r, ...k, depth - 1, crook * 1.15));
}
export function tree(g, r, x, y0, y1, w, o = {}) {
  const n = 14, L = [], R = [], lean = (r() - 0.5) * w * 1.6, ph = r() * 7; const mid = [];
  for (let i = 0; i <= n; i++) { const k = i / n, y = mix(y0, y1, k), c = x + lean * k + Math.sin(k * 5 + ph) * w * 0.22, q = w * 0.5 * (1 + 0.9 * Math.pow(1 - k, 9)) * (1 - k * 0.3) * (0.93 + r() * 0.14); L.push([c - q, y]); R.unshift([c + q, y]); mid.push([c, y, q]); }
  poly(g, [...L, ...R]); g.fill();
  const b = o.limbs ?? 5; for (let i = 0; i < b; i++) { const m = mid[4 + Math.floor(r() * (n - 5))], s = r() < 0.5 ? -1 : 1; limb(g, r, m[0] + s * m[2] * 0.6, m[1], s > 0 ? 0.35 + r() * 0.7 : Math.PI - 0.35 - r() * 0.7, (o.reach || 2) * (0.5 + r() * 0.8), w * 0.13, 2); }
  // knife slits in the bark
  g.save(); g.globalCompositeOperation = 'destination-out'; for (let i = 0; i < (o.slits ?? 7); i++) { const m = mid[1 + Math.floor(r() * (n - 2))], q = (r() - 0.5) * m[2] * 1.2, l = w * (0.35 + r() * 1.3), t = w * (0.018 + r() * 0.03); g.beginPath(); g.moveTo(m[0] + q, m[1]); g.quadraticCurveTo(m[0] + q + t, m[1] + l / 2, m[0] + q, m[1] + l); g.quadraticCurveTo(m[0] + q - t, m[1] + l / 2, m[0] + q, m[1]); g.fill(); } g.restore();
}
// a torn edge, filled down to y1
export function torn(g, r, x0, x1, top, y1, rough = 0.03) { const p = [[x0, y1]]; for (let x = x0; x <= x1; x += rough * (0.5 + r())) p.push([x, top(x) + (r() - 0.5) * rough * 1.3]); p.push([x1, y1]); poly(g, p); g.fill(); }
