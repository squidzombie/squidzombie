/* Shared tools: toon materials, ink outlines, tubes, and time helpers. */
import * as T from './vendor/three.min.js';
export { T };
export const clamp = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v;
export const mix = (a, b, k) => a + (b - a) * k;
export const smooth = (a, b, v) => { v = clamp((v - a) / (b - a)); return v * v * (3 - 2 * v); };
export function rng(seed) { return () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }; }
// keyframes: kf(t, [[time, value], ...]), eased between neighbours; values may be arrays
export function kf(t, k) {
  if (t <= k[0][0]) return k[0][1];
  for (let i = 1; i < k.length; i++) if (t < k[i][0]) {
    const a = k[i - 1], b = k[i], e = smooth(a[0], b[0], t);
    return Array.isArray(a[1]) ? a[1].map((v, j) => mix(v, b[1][j], e)) : mix(a[1], b[1], e);
  }
  return k[k.length - 1][1];
}
// a spring that was struck at t0
export const ring = (t, t0, freq, decay) => t < t0 ? 0 : Math.exp(-(t - t0) * decay) * Math.sin((t - t0) * freq);

// hard bands of light, like cel paint
const ramp = new T.DataTexture(new Uint8Array([30, 30, 105, 105, 190, 190, 255, 255]), 8, 1, T.RedFormat);
ramp.minFilter = ramp.magFilter = T.NearestFilter; ramp.needsUpdate = true;
export const toon = (color, o = {}) => new T.MeshToonMaterial({ color, gradientMap: ramp, ...o });
export const flat = (color, o = {}) => new T.MeshBasicMaterial({ color, ...o });

const inks = {};
export function inkMat(w) {                       // an outline: the same shape, pushed out and seen from inside
  const key = w.toFixed(4);
  if (!inks[key]) {
    const m = inks[key] = flat(0x050308, { side: T.BackSide });
    m.onBeforeCompile = s => { s.vertexShader = s.vertexShader.replace('#include <begin_vertex>', 'vec3 transformed = position + normalize(normal) * ' + key + ';'); };
    m.customProgramCacheKey = () => 'ink' + key;
  }
  return inks[key];
}
export function mesh(geo, mat, o = {}) {
  const m = new T.Mesh(geo, mat);
  if (o.at) m.position.set(...o.at);
  if (o.rot) m.rotation.set(...o.rot);
  if (o.size) m.scale.set(...[].concat(o.size, o.size, o.size).slice(0, 3));
  m.castShadow = o.cast !== false; m.receiveShadow = o.receive !== false;
  if (o.ink) { const l = new T.Mesh(geo, inkMat(o.ink)); l.raycast = () => {}; m.add(l); }
  if (o.in) o.in.add(m);
  return m;
}
export function group(parent, at, rot) { const g = new T.Group(); if (at) g.position.set(...at); if (rot) g.rotation.set(...rot); if (parent) parent.add(g); return g; }

// a tube whose thickness changes along its length. r(u, angle) may return a number
export function tube(pts, r, seg = 40, rad = 16, squash = 1) {
  const c = new T.CatmullRomCurve3(pts.map(p => new T.Vector3(...p))), f = c.computeFrenetFrames(seg), pos = [], uv = [], idx = [], p = new T.Vector3();
  for (let i = 0; i <= seg; i++) {
    const u = i / seg; c.getPointAt(u, p);
    for (let j = 0; j <= rad; j++) {
      const a = j / rad * Math.PI * 2, q = r(u, a), s = Math.sin(a) * q, k = Math.cos(a) * q * squash;
      pos.push(p.x + f.normals[i].x * k + f.binormals[i].x * s, p.y + f.normals[i].y * k + f.binormals[i].y * s, p.z + f.normals[i].z * k + f.binormals[i].z * s); uv.push(j / rad, u);
      if (i < seg && j < rad) { const n = i * (rad + 1) + j; idx.push(n, n + 1, n + rad + 1, n + 1, n + rad + 2, n + rad + 1); }
    }
  }
  return build(pos, uv, idx);
}
export function build(pos, uv, idx) {
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); return weld(g);
}
// one normal along seams, so outlines and shading do not split there
export function weld(g) {
  const p = g.attributes.position, n = g.attributes.normal, m = new Map(), key = i => p.getX(i).toFixed(4) + ',' + p.getY(i).toFixed(4) + ',' + p.getZ(i).toFixed(4);
  for (let i = 0; i < p.count; i++) { const k = key(i), v = m.get(k) || [0, 0, 0]; v[0] += n.getX(i); v[1] += n.getY(i); v[2] += n.getZ(i); m.set(k, v); }
  for (let i = 0; i < p.count; i++) { const v = m.get(key(i)), l = Math.hypot(...v) || 1; n.setXYZ(i, v[0] / l, v[1] / l, v[2] / l); }
  return g;
}
export function sculpt(g, fn) { const p = g.attributes.position, v = new T.Vector3(); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); fn(v); p.setXYZ(i, v.x, v.y, v.z); } g.computeVertexNormals(); return weld(g); }
export const lathe = (pts, n = 64, start = 0) => new T.LatheGeometry(pts.map(p => new T.Vector2(p[0], p[1])), n, start);
export function smoothLathe(pts, n = 64, steps = 48, start = 0) { const c = new T.CatmullRomCurve3(pts.map(p => new T.Vector3(p[0], p[1], 0))); return weld(lathe(c.getPoints(steps).map(p => [Math.max(0, p.x), p.y]), n, start)); }

export function paint(w, h, fn, o = {}) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; fn(c.getContext('2d'), w, h);
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; if (o.wrap) t.wrapS = t.wrapT = T.RepeatWrapping; return t;
}
const glowTex = {};
export function glow(color, size, at, parent, opacity = 1) {
  glowTex.t = glowTex.t || paint(128, 128, g => { const r = g.createRadialGradient(64, 64, 0, 64, 64, 64); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.25, 'rgba(255,255,255,0.35)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 128, 128); });
  const s = new T.Sprite(new T.SpriteMaterial({ map: glowTex.t, color, blending: T.AdditiveBlending, depthWrite: false, transparent: true, opacity })); s.scale.set(size, size, 1); s.position.set(...at); s.raycast = () => {}; if (parent) parent.add(s); return s;
}
// a visible shaft of light: a cone along -y from the origin, brightest at the source
export function beam(color, r0, r1, len, strength) {
  const g = new T.CylinderGeometry(r0, r1, len, 64, 1, true); g.translate(0, -len / 2, 0);
  const m = new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending, uniforms: { c: { value: new T.Color(color) }, k: { value: strength } },
    vertexShader: 'varying float v; varying vec3 n, e; void main(){ v = uv.y; vec4 p = modelViewMatrix * vec4(position, 1.0); n = normalMatrix * normal; e = -p.xyz; gl_Position = projectionMatrix * p; }',
    fragmentShader: 'uniform vec3 c; uniform float k; varying float v; varying vec3 n, e; void main(){ float f = abs(dot(normalize(n), normalize(e))); gl_FragColor = vec4(c, k * v * v * smoothstep(0.0, 0.55, f)); }' });
  const b = new T.Mesh(g, m); b.raycast = () => {}; b.renderOrder = 5; return b;
}
