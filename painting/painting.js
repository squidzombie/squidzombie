// ── squidzombie.com — the living painting ───────────────────────────
// A painting that never finishes. A few hundred brushes travel across the
// canvas at once; each takes its colour from a source painting underneath
// and lays it down as a ribbon of oil paint. Brushes go to wherever the
// canvas is furthest from the source: broad strokes first, finer ones as it
// closes in. To change scene the source is swapped and the same brushes
// paint the next picture over the old one. The canvas is never cleared.
//
// Two layers are kept on the GPU: the colour of the paint, and how thickly
// it sits. The second one is what makes it read as oil: the page is lit
// from the top left, so every ridge a bristle leaves catches the light.
//
// Sound, the pointer and the time of day only ever change how the brushes
// move and how the finished picture is tinted. See sound.js for the ears.

(() => {
'use strict';

const Q = new URLSearchParams(location.search);
const canvas = document.getElementById('painting');
const SCENES = window.PAINTING_SCENES || [];
const BASE = new URL('.', document.currentScript.src).href;

const MANUAL = Q.has('manual');            // tests step the clock by hand
const SMALL = Math.min(screen.width, screen.height) < 700 || matchMedia('(pointer: coarse)').matches;
const mqCalm = matchMedia('(prefers-reduced-motion: reduce)');
let CALM = mqCalm.matches || Q.has('calm');

const listeners = {};
const emit = (ev, data) => (listeners[ev] || []).forEach((fn) => fn(data));
const api = window.Painting = {
  ok: false,
  on(ev, fn) { (listeners[ev] ||= []).push(fn); return api; },
};

const gl = canvas.getContext('webgl2', {
  alpha: false, antialias: false, depth: false, stencil: false,
  powerPreference: 'high-performance',
});
if (!gl || !SCENES.length) { document.documentElement.classList.add('no-paint'); return; }
api.ok = true;

// ── small maths ──────────────────────────────────────────────────────
const rnd = (a, b) => a + Math.random() * (b - a);
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

// 3D value noise in -1..1: the wind
const PERM = new Uint8Array(512);
{
  const p = Array.from({ length: 256 }, (_, i) => i);
  for (let i = 255; i > 0; i--) { const j = (Math.random() * (i + 1)) | 0; [p[i], p[j]] = [p[j], p[i]]; }
  for (let i = 0; i < 512; i++) PERM[i] = p[i & 255];
}
const lat = (x, y, z) => PERM[PERM[PERM[x & 255] + (y & 255)] + (z & 255)] / 127.5 - 1;
function noise3(x, y, z) {
  const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z);
  let fx = x - xi, fy = y - yi, fz = z - zi;
  fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy); fz = fz * fz * (3 - 2 * fz);
  const a = lat(xi, yi, zi), b = lat(xi + 1, yi, zi), c = lat(xi, yi + 1, zi), d = lat(xi + 1, yi + 1, zi);
  const e = lat(xi, yi, zi + 1), f = lat(xi + 1, yi, zi + 1), g = lat(xi, yi + 1, zi + 1), h = lat(xi + 1, yi + 1, zi + 1);
  const ab = a + (b - a) * fx, cd = c + (d - c) * fx, ef = e + (f - e) * fx, gh = g + (h - g) * fx;
  const lo = ab + (cd - ab) * fy, hi = ef + (gh - ef) * fy;
  return lo + (hi - lo) * fz;
}

// ── shaders ──────────────────────────────────────────────────────────
const HASH = `
float hash(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float vnoise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }`;

const VS_QUAD = `#version 300 es
layout(location=0) in vec2 a_pos;
uniform float u_flip;
out vec2 v_uv;
void main(){ v_uv = a_pos * 0.5 + 0.5; if (u_flip > 0.5) v_uv.y = 1.0 - v_uv.y; gl_Position = vec4(a_pos, 0.0, 1.0); }`;

// One instance is one short piece of a stroke: a ribbon from where the
// brush was to where it is, sharing its end edges with its neighbours.
const VS_STROKE = `#version 300 es
layout(location=0) in vec2 a_corner;   // x: side -1/+1, y: end 0/1
layout(location=1) in vec4 a_p;        // from xy, to xy (pixels, y down)
layout(location=2) in vec4 a_n;        // normal at from, normal at to
layout(location=3) in vec4 a_ws;       // half-width at from/to, distance along at from/to
layout(location=4) in vec4 a_col;      // rgb, opacity
layout(location=5) in vec4 a_misc;     // seed, thickness, bristles across, dryness
layout(location=6) in vec4 a_more;     // layer: later strokes lie over earlier ones
uniform vec2 u_res;
out vec2 v_us; out vec4 v_col; out vec4 v_misc; out float v_w;
void main(){
  float e = a_corner.y;
  vec2 p = mix(a_p.xy, a_p.zw, e);
  vec2 n = mix(a_n.xy, a_n.zw, e);
  float w = mix(a_ws.x, a_ws.y, e);
  v_us = vec2(a_corner.x, mix(a_ws.z, a_ws.w, e));
  v_col = a_col; v_misc = a_misc; v_w = w;
  gl_Position = vec4((p + n * w * a_corner.x) / u_res * 2.0 - 1.0, a_more.x * 2.0 - 1.0, 1.0);
}`;

const FS_STROKE = `#version 300 es
precision highp float;
in vec2 v_us; in vec4 v_col; in vec4 v_misc; in float v_w;
layout(location=0) out vec4 o_col;
layout(location=1) out vec4 o_hgt;
${HASH}
void main(){
  float u = v_us.x, s = v_us.y, au = abs(u);
  float seed = v_misc.x, thick = v_misc.y, dens = v_misc.z, dry = v_misc.w;
  float feather = clamp(2.4 / max(v_w, 1.0), 0.1, 0.6);
  float edge = 1.0 - smoothstep(1.0 - feather, 1.0, au);
  // bristles: streaks that run the length of the stroke
  // (three widths of streak, so no two strokes comb the paint the same way)
  float b = vnoise(vec2(u * dens * 0.55 + seed * 91.7, s * 0.05 + seed * 13.1)) * 0.5
          + vnoise(vec2(u * dens * 1.35 + seed * 17.3, s * 0.09 + seed * 5.0)) * 0.32
          + vnoise(vec2(u * dens * 3.1 + seed * 43.1, s * 0.22 + seed * 29.0)) * 0.18;
  // a brush running dry leaves gaps, at its edges first
  float d = dry + 0.3 * smoothstep(0.5, 1.0, au);
  float cover = smoothstep(d - 0.34, d + 0.14, b);
  float a = v_col.a * edge * cover;
  if (a < 0.004) discard;
  vec3 c = v_col.rgb * (0.94 + 0.12 * b);
  // paint piles up along the bristle lines and where the brush pushed it aside
  float h = thick * (0.58 + 0.42 * b) * (0.88 + 0.12 * smoothstep(0.45, 0.9, au));
  o_col = vec4(c * a, a);
  o_hgt = vec4(vec3(h) * a, a);
}`;

const FS_GROUND = `#version 300 es
precision highp float;
uniform vec3 u_ground;
layout(location=0) out vec4 o_col;
layout(location=1) out vec4 o_hgt;
${HASH}
void main(){
  float n = vnoise(gl_FragCoord.xy * 0.035) * 0.6 + hash(gl_FragCoord.xy) * 0.4;
  o_col = vec4(u_ground * (0.9 + 0.2 * n), 1.0);
  o_hgt = vec4(vec3(0.05 * n), 1.0);
}`;

const FS_COPY = `#version 300 es
precision highp float;
uniform sampler2D u_col, u_hgt;
in vec2 v_uv;
layout(location=0) out vec4 o_col;
layout(location=1) out vec4 o_hgt;
void main(){ o_col = texture(u_col, v_uv); o_hgt = texture(u_hgt, v_uv); }`;

// What you see: the paint, lit from the top left, then tinted for the hour.
const FS_SHOW = `#version 300 es
precision highp float;
uniform sampler2D u_col, u_hgt;
uniform vec2 u_px;
uniform vec3 u_lo, u_hi;
uniform float u_bump, u_flash;
in vec2 v_uv; out vec4 o;
${HASH}
void main(){
  vec3 c = texture(u_col, v_uv).rgb;
  vec2 e = u_px * 1.5;       // between texels: a slightly soft edge to every ridge
  float hl = texture(u_hgt, v_uv - vec2(e.x, 0.0)).r, hr = texture(u_hgt, v_uv + vec2(e.x, 0.0)).r;
  float hu = texture(u_hgt, v_uv - vec2(0.0, e.y)).r, hd = texture(u_hgt, v_uv + vec2(0.0, e.y)).r;
  vec3 n = normalize(vec3((hl - hr) * u_bump, (hu - hd) * u_bump, 1.0));
  vec3 L = normalize(vec3(-0.52, -0.6, 0.6));
  float diff = dot(n, L) - L.z;
  vec3 hv = normalize(L + vec3(0.0, 0.0, 1.0));
  float spec = max(pow(max(dot(n, hv), 0.0), 36.0) - pow(hv.z, 36.0), 0.0);
  vec3 col = c * (1.0 + 0.85 * diff) + spec * vec3(1.0, 0.97, 0.9) * 0.3;
  // time of day: shadows and lights are tinted separately, the scene stays readable
  float lum = dot(col, vec3(0.299, 0.587, 0.114));
  col *= mix(u_lo, u_hi, smoothstep(0.05, 0.75, lum));
  col *= 1.0 + u_flash;
  vec2 q = v_uv - 0.5;
  col *= 1.0 - 0.22 * dot(q, q) * 2.0;
  col += (hash(gl_FragCoord.xy) - 0.5) / 255.0;
  o = vec4(col, 1.0);
}`;

function compile(type, src) {
  const s = gl.createShader(type);
  gl.shaderSource(s, src); gl.compileShader(s);
  if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
  return s;
}
function program(vs, fs) {
  const p = gl.createProgram();
  gl.attachShader(p, compile(gl.VERTEX_SHADER, vs)); gl.attachShader(p, compile(gl.FRAGMENT_SHADER, fs));
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
  const u = {};
  for (let i = 0, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i < n; i++) {
    const name = gl.getActiveUniform(p, i).name; u[name] = gl.getUniformLocation(p, name);
  }
  return { p, u };
}

const P_STROKE = program(VS_STROKE, FS_STROKE);
const P_GROUND = program(VS_QUAD, FS_GROUND);
const P_COPY = program(VS_QUAD, FS_COPY);
const P_SHOW = program(VS_QUAD, FS_SHOW);

const vaoQuad = gl.createVertexArray();
gl.bindVertexArray(vaoQuad);
gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

const MAX_BRUSH = 1100;
const FLOATS = 24;
const MAX_SEG = MAX_BRUSH * 5;
const inst = new Float32Array(MAX_SEG * FLOATS);
let nSeg = 0;
const vaoStroke = gl.createVertexArray();
gl.bindVertexArray(vaoStroke);
gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, 0, 1, 0, -1, 1, 1, 1]), gl.STATIC_DRAW);
gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
const instBuf = gl.createBuffer();
gl.bindBuffer(gl.ARRAY_BUFFER, instBuf);
gl.bufferData(gl.ARRAY_BUFFER, inst.byteLength, gl.DYNAMIC_DRAW);
for (let i = 0; i < 6; i++) {
  gl.enableVertexAttribArray(i + 1);
  gl.vertexAttribPointer(i + 1, 4, gl.FLOAT, false, FLOATS * 4, i * 16);
  gl.vertexAttribDivisor(i + 1, 1);
}
gl.bindVertexArray(null);

function texture(w, h) {
  const t = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, t);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  return t;
}
function makePaint(w, h) {
  const col = texture(w, h), hgt = texture(w, h), fbo = gl.createFramebuffer();
  gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, col, 0);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT1, gl.TEXTURE_2D, hgt, 0);
  gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1]);
  const depth = gl.createRenderbuffer();
  gl.bindRenderbuffer(gl.RENDERBUFFER, depth);
  gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, w, h);
  gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, depth);
  gl.clearDepth(0); gl.clear(gl.DEPTH_BUFFER_BIT);
  return { col, hgt, fbo, depth, w, h };
}
function bindTex(unit, tex, loc) {
  gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, tex); gl.uniform1i(loc, unit);
}
function drawQuad() { gl.bindVertexArray(vaoQuad); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); }

// ── sizes ────────────────────────────────────────────────────────────
// W×H: the painting, in its own pixels. D: its "size", for anything that
// should look the same on a phone and a wall. GW×GH: the grid the page
// thinks in (the finest of four, each half the one before).
let W = 0, H = 0, D = 1, paint = null;
let GW = 0, GH = 0;
const FS_ = 3;                 // the sharpest copy of a source is 3× the grid
let quality = 1;               // lowered if the frame rate can't hold
const LV = [];                 // per level: {w, h, the canvas as the page believes it to be, its error}
let ground = [0.2, 0.16, 0.12];

function measure() {
  const cw = canvas.clientWidth || innerWidth, ch = canvas.clientHeight || innerHeight;
  const cap = (SMALL ? 0.85e6 : 1.7e6) * quality;
  let s = Math.min(devicePixelRatio || 1, 2);
  if (cw * ch * s * s > cap) s = Math.sqrt(cap / (cw * ch));
  return [Math.max(64, Math.round(cw * s)), Math.max(64, Math.round(ch * s))];
}

function resize() {
  const [w, h] = measure();
  if (paint && w === W && h === H) return;
  if (changing) finishChange();
  if (steps.length) {                           // caught mid-hybrid: go straight to the picture it was heading for
    A = steps[steps.length - 1].to; steps = []; blended = false;
    emit('scene', { scene: A.scene, index });
    nextAt = clock + holdTime(); preload((index + 1) % SCENES.length);
  }
  const old = paint;
  W = w; H = h; D = Math.sqrt(W * H);
  canvas.width = W; canvas.height = H;
  paint = makePaint(W, H);
  gl.viewport(0, 0, W, H);
  gl.disable(gl.BLEND);
  if (old) {                                   // carry the picture over: never blank
    gl.useProgram(P_COPY.p); gl.uniform1f(P_COPY.u.u_flip, 0);
    bindTex(0, old.col, P_COPY.u.u_col); bindTex(1, old.hgt, P_COPY.u.u_hgt);
    drawQuad();
    gl.deleteFramebuffer(old.fbo); gl.deleteTexture(old.col); gl.deleteTexture(old.hgt); gl.deleteRenderbuffer(old.depth);
  } else {
    gl.useProgram(P_GROUND.p); gl.uniform1f(P_GROUND.u.u_flip, 0);
    gl.uniform3fv(P_GROUND.u.u_ground, ground);
    drawQuad();
  }

  const long = 192;
  if (W >= H) { GW = long; GH = Math.max(8, Math.round(long * H / W / 8) * 8); }
  else { GH = long; GW = Math.max(8, Math.round(long * W / H / 8) * 8); }
  const was = LV[3];
  LV.length = 0;
  for (let k = 0; k < 4; k++) {
    const lw = GW >> (3 - k), lh = GH >> (3 - k);
    LV.push({ w: lw, h: lh, c: new Float32Array(lw * lh * 3), e: new Float32Array(lw * lh) });
  }
  for (let y = 0; y < GH; y++) for (let x = 0; x < GW; x++) {     // the picture is carried over, so is the page's copy
    const o = (y * GW + x) * 3;
    if (was) { const q = (((y / GH * was.h) | 0) * was.w + ((x / GW * was.w) | 0)) * 3; LV[3].c[o] = was.c[q]; LV[3].c[o + 1] = was.c[q + 1]; LV[3].c[o + 2] = was.c[q + 2]; }
    else { LV[3].c[o] = ground[0]; LV[3].c[o + 1] = ground[1]; LV[3].c[o + 2] = ground[2]; }
  }
  flipT = new Float32Array(GW * GH).fill(clock - 30);    // a resized picture is still a mature one
  mixed = null;

  for (const t of [A, B]) if (t) Object.assign(t, buildTarget(t.src, t.scene));
  for (let i = 0; i < MAX_BRUSH; i++) { alive[i] = 0; delay[i] = Math.random() * 0.3; }
  errAge = 1e9;
}

// ── sources ──────────────────────────────────────────────────────────
// A "target" is one source painting, cut to the canvas's shape and boiled
// down to what the brushes need: its colours at four levels of blur, how
// much each blur loses at every spot, and which way its edges run.
const work = document.createElement('canvas');
const wctx = work.getContext('2d', { willReadFrequently: true });

const buildTarget = (src, scene) => { const p = pixelsOf(src, scene); return analyse(p.S, p.fw, p.fh); };

function pixelsOf(src, scene) {
  const iw = src.naturalWidth || src.width, ih = src.naturalHeight || src.height;
  const aspect = W / H;
  let sw = iw, sh = iw / aspect;
  if (sh > ih) { sh = ih; sw = ih * aspect; }
  const sx = (iw - sw) * (scene.fx ?? 0.5), sy = (ih - sh) * (scene.fy ?? 0.5);
  const fw = GW * FS_, fh = GH * FS_;
  work.width = fw; work.height = fh;
  wctx.imageSmoothingQuality = 'high';
  wctx.drawImage(src, sx, sy, sw, sh, 0, 0, fw, fh);
  return { S: wctx.getImageData(0, 0, fw, fh).data, fw, fh };
}

function analyse(S, fw, fh) {
  const L = [null, null, null, new Float32Array(GW * GH * 3)];
  const l3 = L[3], k9 = 1 / (FS_ * FS_ * 255);
  for (let y = 0; y < GH; y++) for (let x = 0; x < GW; x++) {
    let r = 0, g = 0, b = 0;
    for (let j = 0; j < FS_; j++) for (let i = 0; i < FS_; i++) {
      const o = ((y * FS_ + j) * fw + x * FS_ + i) * 4; r += S[o]; g += S[o + 1]; b += S[o + 2];
    }
    const o = (y * GW + x) * 3; l3[o] = r * k9; l3[o + 1] = g * k9; l3[o + 2] = b * k9;
  }
  for (let k = 2; k >= 0; k--) L[k] = halve(L[k + 1], LV[k + 1].w, LV[k + 1].h);

  // how wrong each blur is, per grid cell: a broad stroke is safe where this is small
  const loss = [0, 1, 2].map((k) => {
    const out = new Float32Array(GW * GH), lk = L[k], lw = LV[k].w, sh_ = 3 - k;
    for (let y = 0; y < GH; y++) for (let x = 0; x < GW; x++) {
      const o = (y * GW + x) * 3, p = ((y >> sh_) * lw + (x >> sh_)) * 3;
      out[y * GW + x] = (Math.abs(lk[p] - l3[o]) + Math.abs(lk[p + 1] - l3[o + 1]) + Math.abs(lk[p + 2] - l3[o + 2])) / 3;
    }
    return out;
  });

  // edge directions, smoothed so neighbouring strokes agree
  const n = GW * GH, lum = new Float32Array(n);
  for (let i = 0; i < n; i++) lum[i] = 0.299 * l3[i * 3] + 0.587 * l3[i * 3 + 1] + 0.114 * l3[i * 3 + 2];
  let jxx = new Float32Array(n), jxy = new Float32Array(n), jyy = new Float32Array(n);
  for (let y = 1; y < GH - 1; y++) for (let x = 1; x < GW - 1; x++) {
    const i = y * GW + x;
    const gx = lum[i - GW + 1] + 2 * lum[i + 1] + lum[i + GW + 1] - lum[i - GW - 1] - 2 * lum[i - 1] - lum[i + GW - 1];
    const gy = lum[i + GW - 1] + 2 * lum[i + GW] + lum[i + GW + 1] - lum[i - GW - 1] - 2 * lum[i - GW] - lum[i - GW + 1];
    jxx[i] = gx * gx; jxy[i] = gx * gy; jyy[i] = gy * gy;
  }
  for (let pass = 0; pass < 2; pass++) { jxx = blur(jxx, GW, GH); jxy = blur(jxy, GW, GH); jyy = blur(jyy, GW, GH); }
  const tx = new Float32Array(n), ty = new Float32Array(n), tk = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const th = 0.5 * Math.atan2(2 * jxy[i], jxx[i] - jyy[i]) + Math.PI / 2;   // along the edge
    tx[i] = Math.cos(th); ty[i] = Math.sin(th);
    tk[i] = 1 - Math.exp(-Math.hypot(jxx[i] - jyy[i], 2 * jxy[i]) * 9);
  }

  // the most vivid colours in the picture, for a clap to throw
  const vivid = [];
  for (let i = 0; i < LV[2].w * LV[2].h; i++) {
    const r = L[2][i * 3], g = L[2][i * 3 + 1], b = L[2][i * 3 + 2];
    const mx = Math.max(r, g, b), mn = Math.min(r, g, b);
    vivid.push([(mx - mn) * (0.4 + mx), r, g, b]);
  }
  vivid.sort((p, q) => q[0] - p[0]);
  let ar = 0, ag = 0, ab = 0;
  for (let i = 0; i < LV[0].w * LV[0].h; i++) { ar += L[0][i * 3]; ag += L[0][i * 3 + 1]; ab += L[0][i * 3 + 2]; }
  const m = 1 / (LV[0].w * LV[0].h);
  return { S, fw, fh, L, loss, tx, ty, tk, vivid: vivid.slice(0, 40), avg: [ar * m, ag * m, ab * m] };
}

function halve(src, w, h, out) {              // out: reuse this array, where there is one
  const hw = w >> 1, hh = h >> 1;
  out ||= new Float32Array(hw * hh * 3);
  for (let y = 0; y < hh; y++) for (let x = 0; x < hw; x++) for (let c = 0; c < 3; c++) {
    const o = (y * 2 * w + x * 2) * 3 + c;
    out[(y * hw + x) * 3 + c] = (src[o] + src[o + 3] + src[o + w * 3] + src[o + w * 3 + 3]) * 0.25;
  }
  return out;
}
function blur(a, w, h) {
  const t = new Float32Array(a.length), o = new Float32Array(a.length);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x; t[i] = (a[i - (x > 1 ? 2 : 0)] + a[i - (x > 0 ? 1 : 0)] + a[i] + a[i + (x < w - 1 ? 1 : 0)] + a[i + (x < w - 2 ? 2 : 0)]) / 5;
  }
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x; o[i] = (t[i - (y > 1 ? 2 * w : 0)] + t[i - (y > 0 ? w : 0)] + t[i] + t[i + (y < h - 1 ? w : 0)] + t[i + (y < h - 2 ? 2 * w : 0)]) / 5;
  }
  return o;
}

// ── scenes ───────────────────────────────────────────────────────────
// A is the painting on the easel, B the one arriving. Nothing is ever faded
// or cut. For a change, every grid cell is given a moment (flipT) at which
// it stops belonging to A and starts belonging to B. A cell that has
// switched is simply wrong now, so the brushes go and repaint it.
//
// What makes one change different from another is only the order the cells
// switch in (orderMap), and sometimes a stop on the way:
//   cross  first the old picture is repainted in the new one's colours,
//          keeping its own light and shade; that hybrid lingers; then the
//          new picture's forms arrive.
//   pause  the change stops partway and both pictures share the canvas.
let A = null, B = null, pending = null, steps = [];
let flipT = new Float32Array(0), mixed = null;
let changing = false, changeEnd = 0, nextAt = 1e9, lingerAfter = 0, blended = false;
let index = 0, clock = 0, lastStyle = '', sinceBlend = 1;

function loadSource(scene) {
  const img = new Image();
  img.decoding = 'async'; img.src = BASE + scene.f;
  return img.decode().then(() => img);
}

// A dozen colours per scene travel with the scene list, so the first
// picture can be blocked in before its file has arrived.
function previewSource(scene) {
  if (!scene.p) return null;
  const pw = scene.pw || 12, ph = scene.p.length / 6 / pw;
  const c = document.createElement('canvas'); c.width = pw; c.height = ph;
  const x = c.getContext('2d'), im = x.createImageData(pw, ph);
  for (let i = 0; i < pw * ph; i++) {
    const v = parseInt(scene.p.substr(i * 6, 6), 16);
    im.data[i * 4] = v >> 16; im.data[i * 4 + 1] = (v >> 8) & 255; im.data[i * 4 + 2] = v & 255; im.data[i * 4 + 3] = 255;
  }
  x.putImageData(im, 0, 0);
  const big = document.createElement('canvas'); big.width = pw * 40; big.height = ph * 40;
  const bx_ = big.getContext('2d'); bx_.imageSmoothingQuality = 'high'; bx_.drawImage(c, 0, 0, big.width, big.height);
  return big;
}

function target(src, scene, i) { return Object.assign({ src, scene, i }, buildTarget(src, scene)); }

// the light and shade of one picture, the colours of another
function crossTarget(a, b) {
  const S = new Uint8ClampedArray(a.S.length);
  for (let o = 0; o < S.length; o += 4) {
    const ya = 0.299 * a.S[o] + 0.587 * a.S[o + 1] + 0.114 * a.S[o + 2];
    const yb = 0.299 * b.S[o] + 0.587 * b.S[o + 1] + 0.114 * b.S[o + 2];
    S[o] = ya + (b.S[o] - yb) * 1.2; S[o + 1] = ya + (b.S[o + 1] - yb) * 1.2; S[o + 2] = ya + (b.S[o + 2] - yb) * 1.2; S[o + 3] = 255;
  }
  return Object.assign({ src: null, scene: b.scene, i: b.i }, analyse(S, a.fw, a.fh));
}

function preload(i, tries = 0) {
  const scene = SCENES[i], want = i;
  pending = null;
  loadSource(scene).then((src) => { pending = { src, scene, i: want }; })
    .catch(() => { if (tries < SCENES.length) preload((i + 1) % SCENES.length, tries + 1); });
}

const holdTime = () => (CALM ? rnd(48, 58) : rnd(26, 34));       // a finished picture, left to be looked at
const STYLES = ['wind', 'dark', 'differ', 'seeds', 'bloom'];
function pickStyle(from = STYLES) {
  let st;
  do { st = from[(Math.random() * from.length) | 0]; } while (st === lastStyle && from.length > 1);
  return (lastStyle = st);
}

// The order the canvas changes hands in, 0 (first) to 1 (last) per cell.
//   wind    a ragged front, blown across
//   dark    the new picture's shadows first, its lights last, as a painter would
//   differ  wherever the two pictures disagree most goes first
//   seeds   scattered dabs that grow into patches and join up
//   bloom   outward from one spot (under the pointer, if it was just there)
function orderMap(style, a, b) {
  const n = GW * GH, v = new Float32Array(n), z = Math.random() * 50, asp = GW / GH;
  const wx = Math.cos(wind), wy = Math.sin(wind), l1 = LV[1], a1 = a.L[1], b1 = b.L[1];
  let cx = rnd(0.2, 0.8), cy = rnd(0.2, 0.8);
  if (clock - ptr.t < 6) { cx = ptr.x / W; cy = ptr.y / H; }
  for (let y = 0; y < GH; y++) for (let x = 0; x < GW; x++) {
    const u = x / GW, w = y / GH;
    const nz = 0.6 * noise3(u * 2.6 * asp, w * 2.6, z) + 0.3 * noise3(u * 8 * asp, w * 8, z + 7);
    let val;
    if (style === 'bloom') val = Math.hypot((u - cx) * asp, w - cy) + nz * 0.2;
    else if (style === 'seeds') val = nz + 0.45 * noise3(u * 19 * asp, w * 19, z + 3);
    else if (style === 'dark' || style === 'differ') {
      // read both pictures a little blurred, so whole masses go together
      const gx = clamp(u * l1.w - 0.5, 0, l1.w - 1.001), gy = clamp(w * l1.h - 0.5, 0, l1.h - 1.001);
      const x0 = gx | 0, y0 = gy | 0, fx = gx - x0, fy = gy - y0, o = (y0 * l1.w + x0) * 3, o2 = o + l1.w * 3;
      const mixc = (d, c) => (d[o + c] * (1 - fx) + d[o + 3 + c] * fx) * (1 - fy) + (d[o2 + c] * (1 - fx) + d[o2 + 3 + c] * fx) * fy;
      if (style === 'dark') val = 0.299 * mixc(b1, 0) + 0.587 * mixc(b1, 1) + 0.114 * mixc(b1, 2) + nz * 0.16;
      else val = -(Math.abs(mixc(a1, 0) - mixc(b1, 0)) + Math.abs(mixc(a1, 1) - mixc(b1, 1)) + Math.abs(mixc(a1, 2) - mixc(b1, 2))) + nz * 0.14;
    } else val = ((u - 0.5) * wx * asp + (w - 0.5) * wy) * 0.6 + nz * 0.55;
    v[y * GW + x] = val;
  }
  // by rank, so the change moves at an even pace whatever the picture
  const idx = new Uint32Array(n);
  for (let i = 0; i < n; i++) idx[i] = i;
  idx.sort((p, q) => v[p] - v[q]);
  for (let r = 0; r < n; r++) v[idx[r]] = r / (n - 1);
  return v;
}

function chooseBlend() {
  const q = Q.get('blend');
  if (q === 'none') return '';
  if (q === 'cross' || q === 'pause') return q;
  if (sinceBlend++ < 2 || Math.random() < 0.5) return '';        // now and then, never twice running
  sinceBlend = 0;
  return Math.random() < 0.55 ? 'cross' : 'pause';
}

function startChange(quick, opt = {}) {
  if (!pending || changing || !A) return false;
  const to = target(pending.src, pending.scene, pending.i), from = A;
  pending = null;
  const blend = opt.blend ?? (quick ? '' : chooseBlend());
  const dur = CALM ? 20 : quick ? 6.5 : rnd(9, 11), linger = CALM ? 22 : rnd(12, 16);
  const style = opt.style || Q.get('change');
  if (blend === 'cross') steps = [{ to: crossTarget(from, to), style: style || pickStyle(['seeds', 'wind', 'bloom', 'dark']), dur, after: linger }, { to, style: pickStyle(['dark', 'differ', 'wind', 'seeds']), dur }];
  else if (blend === 'pause') steps = [{ to, style: style || pickStyle(['dark', 'differ', 'seeds']), dur, pauseAt: rnd(0.38, 0.5), pauseFor: linger }];
  else steps = [{ to, style: style || pickStyle(), dur }];
  blended = !!blend;
  index = to.i;
  emit('scene', { scene: to.scene, index, from: blend ? from.scene : null, blend });
  try { localStorage.setItem('sz-painting-at', String(index)); } catch (e) { /* private mode */ }
  runStep();
  return true;
}

function runStep() {
  const st = steps.shift();
  B = st.to;
  const order = orderMap(st.style, A, B), stop = st.pauseAt ?? 2, wait = st.pauseFor || 0;
  for (let i = 0; i < order.length; i++) flipT[i] = clock + order[i] * st.dur + (order[i] > stop ? wait : 0);
  changing = true; changeEnd = clock + st.dur + wait; mixed = null;
  lingerAfter = st.after || 0;
  api.lastChange = { style: st.style, pauseAt: st.pauseAt || null, cross: !st.to.src };
}

function finishChange() {
  A = B; B = null; changing = false; mixed = null;
  if (steps.length) { nextAt = clock + lingerAfter; return; }
  if (blended) { blended = false; emit('scene', { scene: A.scene, index }); }
  nextAt = clock + holdTime();
  preload((index + 1) % SCENES.length);
}

// during a change the brushes aim at a patchwork of A and B
function remix() {
  if (!mixed) mixed = LV.map((l) => new Float32Array(l.w * l.h * 3));
  const m3 = mixed[3], a3 = A.L[3], b3 = B.L[3];
  for (let i = 0, n = GW * GH; i < n; i++) {
    const s = clock >= flipT[i] ? b3 : a3, o = i * 3;
    m3[o] = s[o]; m3[o + 1] = s[o + 1]; m3[o + 2] = s[o + 2];
  }
  for (let k = 2; k >= 0; k--) halve(mixed[k + 1], LV[k + 1].w, LV[k + 1].h, mixed[k]);
}

const cellOf = (x, y) => clamp((y / H * GH) | 0, 0, GH - 1) * GW + clamp((x / W * GW) | 0, 0, GW - 1);
const sideOf = (ci) => (changing && clock >= flipT[ci] ? B : A);
const levels = () => (changing && mixed ? mixed : A.L);

const C = [0, 0, 0];
function sampleLevel(k, x, y) {
  const l = LV[k], d = levels()[k];
  const gx = clamp(x / W * l.w - 0.5, 0, l.w - 1.001), gy = clamp(y / H * l.h - 0.5, 0, l.h - 1.001);
  const x0 = gx | 0, y0 = gy | 0, fx = gx - x0, fy = gy - y0;
  const o = (y0 * l.w + x0) * 3, o2 = o + l.w * 3;
  for (let c = 0; c < 3; c++) {
    const top = d[o + c] + (d[o + 3 + c] - d[o + c]) * fx, bot = d[o2 + c] + (d[o2 + 3 + c] - d[o2 + c]) * fx;
    C[c] = top + (bot - top) * fy;
  }
}
function sampleFine(x, y) {
  const t = sideOf(cellOf(x, y));
  const o = (clamp((y / H * t.fh) | 0, 0, t.fh - 1) * t.fw + clamp((x / W * t.fw) | 0, 0, t.fw - 1)) * 4;
  C[0] = t.S[o] / 255; C[1] = t.S[o + 1] / 255; C[2] = t.S[o + 2] / 255;
}

// ── how far is the canvas from the source? ───────────────────────────
// The page never reads the real canvas back from the GPU (that stalls it).
// It keeps its own small copy instead: every piece of stroke it sends to be
// painted is also dabbed into a grid of colours, LV[3].c. A few times a
// second that copy is compared with the source, at four levels of blur.
let errAge = 1e9, meanErr = 1;

function deposit(x0, y0, x1, y1, w, r, g, b, a) {
  const c = LV[3].c, sx = GW / W, sy = GH / H;
  const gx0 = x0 * sx, gy0 = y0 * sy, gx1 = x1 * sx, gy1 = y1 * sy, gw = w * sx;
  if (gw < 0.75) {                                               // thinner than a cell: by area
    const cx = ((gx0 + gx1) * 0.5) | 0, cy = ((gy0 + gy1) * 0.5) | 0;
    if (cx < 0 || cy < 0 || cx >= GW || cy >= GH) return;
    const k = Math.min(1, 2 * gw * (Math.hypot(gx1 - gx0, gy1 - gy0) + gw)) * a, o = (cy * GW + cx) * 3;
    c[o] += (r - c[o]) * k; c[o + 1] += (g - c[o + 1]) * k; c[o + 2] += (b - c[o + 2]) * k;
    return;
  }
  const ax = Math.max(0, Math.floor(Math.min(gx0, gx1) - gw)), bx_ = Math.min(GW - 1, Math.ceil(Math.max(gx0, gx1) + gw));
  const ay = Math.max(0, Math.floor(Math.min(gy0, gy1) - gw)), by_ = Math.min(GH - 1, Math.ceil(Math.max(gy0, gy1) + gw));
  const dx_ = gx1 - gx0, dy_ = gy1 - gy0, l2 = dx_ * dx_ + dy_ * dy_ || 1e-6;
  for (let y = ay; y <= by_; y++) for (let x = ax; x <= bx_; x++) {
    const px = x + 0.5 - gx0, py = y + 0.5 - gy0;
    const t = clamp((px * dx_ + py * dy_) / l2, 0, 1);
    const k = clamp(gw - Math.hypot(px - dx_ * t, py - dy_ * t) + 0.5, 0, 1) * a;
    if (k <= 0) continue;
    const o = (y * GW + x) * 3;
    c[o] += (r - c[o]) * k; c[o + 1] += (g - c[o + 1]) * k; c[o + 2] += (b - c[o + 2]) * k;
  }
}

function measureError() {
  if (changing) remix();
  const tl = levels();
  for (let k = 2; k >= 0; k--) halve(LV[k + 1].c, LV[k + 1].w, LV[k + 1].h, LV[k].c);
  let sum = 0;
  for (let k = 0; k < 4; k++) {
    const c = LV[k].c, t = tl[k], e = LV[k].e;
    for (let i = 0, n = e.length; i < n; i++) {
      const o = i * 3;
      e[i] = (Math.abs(c[o] - t[o]) + Math.abs(c[o + 1] - t[o + 1]) + Math.abs(c[o + 2] - t[o + 2])) / 3;
      if (k === 3) sum += e[i];
    }
  }
  meanErr = sum / (GW * GH);
  errAge = 0;
}
const errAt = (k, x, y) => {
  const l = LV[k];
  return l.e[clamp((y / H * l.h) | 0, 0, l.h - 1) * l.w + clamp((x / W * l.w) | 0, 0, l.w - 1)];
};

// ── the brushes ──────────────────────────────────────────────────────
// Four sizes: 0 broad, 1 medium, 2 small, 3 fine. Sizes are fractions of D.
const WIDTH = [[0.040, 0.066], [0.017, 0.028], [0.0075, 0.012], [0.0034, 0.0056]];
const LENGTH = [[3.5, 7], [5, 11], [7, 16], [9, 24]];           // in widths
const SPEED = [1.3, 1.05, 0.85, 0.7];
const TURN = [5, 7, 10, 13];                                    // how fast a brush swings round to the flow
const FOLLOW = [0.55, 0.75, 0.9, 0.95];                         // how much it follows the picture's edges over the wind
const NEED = [0.075, 0.062, 0.05];                              // error that calls for this size
const SAFE = [0.022, 0.026, 0.03];                              // blur loss under which this size does no harm
const SAFE_P = [0.12, 0.36, 0.68];                              // …and how often to use it there anyway
const STOP = [0.11, 0.085, 0.065, 0.055];                         // colour mismatch that ends a stroke
const DRIFT = [0.03, 0.05, 0.08, 0.1];                          // how much a stroke's colour follows the picture
const OPACITY = [0.9, 0.9, 0.92, 0.94];
const BODY = [[0.6, 0.85], [0.55, 0.8], [0.5, 0.75], [0.45, 0.7]];
const DRYNESS = [[0.1, 0.42], [0.06, 0.34], [0.02, 0.26], [0, 0.2]];

const f32 = () => new Float32Array(MAX_BRUSH), u8 = () => new Uint8Array(MAX_BRUSH);
const bx = f32(), by = f32(), ox = f32(), oy = f32(), onx = f32(), ony = f32(), ow = f32(), os = f32();
const dx = f32(), dy = f32(), hw = f32(), life = f32(), dist = f32(), spd = f32(), delay = f32();
const tail = f32();                                             // how far from its end a stroke starts to lift off
const cr = f32(), cg = f32(), cb = f32(), jit = f32(), al = f32(), seed = f32(), body = f32(), dens = f32(), dry = f32();
const layer = f32();                                            // when it was started: later strokes cover earlier ones
let serial = 0;
const LAYERS = 4194304;
const cls = u8(), alive = u8(), has = u8(), kind = u8();       // kind: 0 painting, 1 thrown colour, 2 stirred
let brushes = SMALL ? 380 : 720;                                // lowered if the frame rate can't hold
let wind = Math.random() < 0.5 ? rnd(-0.5, 0.35) : Math.PI + rnd(-0.35, 0.5);
let windBase = wind;

// what moves the brushes besides the picture
const mood = {
  energy: 1,        // overall pace
  swell: 0,         // 0..1: voice. thicker, bolder strokes
  kick: 0,          // 0..1: decays after each beat
  sway: 0,          // radians: wind swings side to side on the beat
  flash: 0,
};
const gust = { t0: -99, x: 1, y: 0, power: 0, next: 3 };
const ptr = { x: 0, y: 0, vx: 0, vy: 0, sp: 0, t: -99 };
let sound = null;   // latest reading from sound.js, or null with the mic off

const F = [0, 0];
function flow(x, y, k, ci) {
  const u = x / D, v = y / D;
  const a = wind + 1.1 * noise3(u * 1.6, v * 1.6, clock * 0.06) + 0.45 * noise3(u * 4.1 + 9, v * 4.1, clock * 0.1);
  let fx = Math.cos(a), fy = Math.sin(a);
  const t = sideOf(ci);
  let tx = t.tx[ci], ty = t.ty[ci];
  const w = t.tk[ci] * FOLLOW[k];
  if (tx * fx + ty * fy < 0) { tx = -tx; ty = -ty; }
  fx += (tx - fx) * w; fy += (ty - fy) * w;
  if (clock - ptr.t < 1.4 && ptr.sp > 20) {                      // a moving pointer drags the paint with it
    const px = x - ptr.x, py = y - ptr.y, r = 0.16 * D, d2 = px * px + py * py;
    if (d2 < r * r) {
      const s = (1 - Math.sqrt(d2) / r) ** 2 * Math.min(1, ptr.sp / (0.5 * D)) * (1 - (clock - ptr.t) / 1.4);
      fx += (ptr.vx / ptr.sp - fx) * s; fy += (ptr.vy / ptr.sp - fy) * s;
    }
  }
  const l = Math.hypot(fx, fy) || 1;
  F[0] = fx / l; F[1] = fy / l;
}

function gustAt(x, y) {
  if (gust.power <= 0) return 0;
  const along = (x * gust.x + y * gust.y) / D, front = -0.35 + (clock - gust.t0) * 0.75;
  const d = (along - front) / 0.16;
  return gust.power * Math.exp(-d * d);
}
function blow(power) {
  const a = wind + rnd(-0.3, 0.3);
  gust.t0 = clock; gust.x = Math.cos(a); gust.y = Math.sin(a); gust.power = power;
  if (gust.x < 0) gust.t0 -= (W * gust.x) / D / 0.75;          // start the front off the upwind edge
  if (gust.y < 0) gust.t0 -= (H * gust.y) / D / 0.75;
}

function spawn(i) {
  // go where the canvas is furthest from the source, out of a few random tries
  // (strokes may start just off the canvas, so the edges get full-width paint too)
  let best = -1, sx = 0, sy = 0, sk = 3;
  const m = 0.035 * D, tries = !started ? 1 : meanErr > 0.12 ? 2 : 4;
  for (let j = 0; j < tries; j++) {
    const x = rnd(-m, W + m), y = rnd(-m, H + m), ci = cellOf(x, y);
    const age = clock >= flipT[ci] ? clock - flipT[ci] : 30, t = sideOf(ci);   // a cell not yet switched is still a mature picture
    let k = 3, score = errAt(3, x, y);
    for (let q = 0; q < 3; q++) {
      const e = errAt(q, x, y);
      // big brushes retire as a scene matures, unless a spot is badly off or flat enough not to mind
      if (e > NEED[q] * (1 + age / (5 + q * 5))) { k = q; score = e * (4 - q); break; }
      if (t.loss[q][ci] < SAFE[q] && Math.random() < SAFE_P[q]) { k = q; break; }
    }
    score += Math.random() * 0.03;
    if (score > best) { best = score; sx = x; sy = y; sk = k; }
  }
  const settled = clock >= flipT[cellOf(sx, sy)] ? Math.min(1, (clock - flipT[cellOf(sx, sy)]) / 14) : 1;   // 0 new .. 1 long settled
  kind[i] = 0;
  if (clock - ptr.t < 0.5 && ptr.sp > 0.08 * D && Math.random() < Math.min(0.4, ptr.sp / (2.5 * D))) {
    const r = 0.07 * D * Math.sqrt(Math.random()), a = Math.random() * 6.283;   // stirred: paint follows the hand
    sx = clamp(ptr.x + Math.cos(a) * r, 0, W - 1); sy = clamp(ptr.y + Math.sin(a) * r, 0, H - 1);
    sk = Math.random() < 0.5 ? 1 : 2; kind[i] = 2;
  }
  const ci = cellOf(sx, sy);
  if (sk < 3) sampleLevel(sk, sx, sy); else sampleFine(sx, sy);
  // voice: fuller, more saturated paint
  const bold = mood.swell, mid = (C[0] + C[1] + C[2]) / 3, sat = 1.06 + 0.4 * bold + (kind[i] === 2 ? 0.15 : 0);
  cr[i] = clamp(mid + (C[0] - mid) * sat, 0, 1); cg[i] = clamp(mid + (C[1] - mid) * sat, 0, 1); cb[i] = clamp(mid + (C[2] - mid) * sat, 0, 1);
  jit[i] = 1 + rnd(-0.055, 0.055) * (sk === 3 ? 0.5 : 1);
  cls[i] = sk;
  hw[i] = D * rnd(WIDTH[sk][0], WIDTH[sk][1]) * 0.5 * (1 + 0.9 * bold * (sk > 1 ? 1 : 0.5)) * (sk >= 2 ? 1 - 0.28 * settled : 1);
  life[i] = hw[i] * 2 * rnd(LENGTH[sk][0], LENGTH[sk][1]) * (CALM ? 1.3 : 1);
  tail[i] = life[i] * 0.42;
  spd[i] = D * rnd(0.2, 0.36) * SPEED[sk];
  al[i] = OPACITY[sk];
  body[i] = Math.min(1, rnd(BODY[sk][0], BODY[sk][1]) * (1 + 0.6 * bold));
  dry[i] = rnd(DRYNESS[sk][0], DRYNESS[sk][1]);
  dens[i] = clamp(hw[i] / 5.5, 0.6, 7);
  seed[i] = Math.random();
  flow(sx, sy, sk, ci);
  dx[i] = F[0]; dy[i] = F[1];
  bx[i] = sx; by[i] = sy; dist[i] = 0; has[i] = 0; alive[i] = 1;
  layer[i] = ++serial / LAYERS;
}

// a clap: a crowd of brushes drop what they're doing and throw the
// picture's brightest colours outward from one spot, with spatter beyond
function burst(power = 1) {
  if (!A) return;
  const t = B || A;
  const near = clock - ptr.t < 4;
  const cx = near ? ptr.x : W * rnd(0.22, 0.78), cy = near ? ptr.y : H * rnd(0.25, 0.75);
  const n = Math.round((CALM ? 16 : 96) * clamp(power, 0.5, 1.5) * (SMALL ? 0.7 : 1));
  const pick = t.vivid[(Math.random() * 8) | 0], spin = rnd(-0.7, 0.7);
  for (let j = 0; j < n; j++) {
    const i = (Math.random() * brushes) | 0;
    const v = Math.random() < 0.7 ? pick : t.vivid[(Math.random() * t.vivid.length) | 0];
    const mx = Math.max(v[1], v[2], v[3], 0.001), lift = Math.min(1.6, 0.95 / mx);
    const mid = (v[1] + v[2] + v[3]) / 3 * lift;
    cr[i] = clamp(mid + (v[1] * lift - mid) * 1.7, 0, 1); cg[i] = clamp(mid + (v[2] * lift - mid) * 1.7, 0, 1); cb[i] = clamp(mid + (v[3] * lift - mid) * 1.7, 0, 1);
    const a = (j / n) * 6.283 + rnd(-0.3, 0.3), drop = j % 4 === 3;           // every fourth is a spatter drop, flung further
    const r = drop ? D * rnd(0.08, 0.3) * clamp(power, 0.6, 1.3) : D * 0.02 * Math.random();
    bx[i] = cx + Math.cos(a) * r; by[i] = cy + Math.sin(a) * r;
    dx[i] = Math.cos(a + spin * 0.4); dy[i] = Math.sin(a + spin * 0.4);
    kind[i] = 1; cls[i] = 1; jit[i] = 1 + rnd(-0.1, 0.1);
    hw[i] = D * (drop ? rnd(0.004, 0.014) : rnd(0.009, 0.03)) * (CALM ? 0.6 : 1);
    life[i] = (drop ? hw[i] * rnd(2.5, 6) : D * rnd(0.07, 0.26) * clamp(power, 0.6, 1.3)) * (CALM ? 0.5 : 1);
    tail[i] = life[i] * 0.3;
    spd[i] = D * rnd(0.8, 1.7) * (CALM ? 0.35 : 1);
    al[i] = 0.97; body[i] = rnd(0.85, 1); dry[i] = rnd(0, 0.3); dens[i] = clamp(hw[i] / 5.5, 0.6, 7);
    seed[i] = spin; dist[i] = 0; has[i] = 0; alive[i] = 1; layer[i] = ++serial / LAYERS;
  }
  mood.flash = CALM ? 0 : 0.1;
  emit('burst');
}

function segment(i, x, y, nx, ny, w, s, dryNow) {
  if (nSeg >= MAX_SEG) return;
  const o = nSeg++ * FLOATS, j = jit[i];
  inst[o] = ox[i]; inst[o + 1] = oy[i]; inst[o + 2] = x; inst[o + 3] = y;
  inst[o + 4] = onx[i]; inst[o + 5] = ony[i]; inst[o + 6] = nx; inst[o + 7] = ny;
  inst[o + 8] = ow[i]; inst[o + 9] = w; inst[o + 10] = os[i]; inst[o + 11] = s;
  inst[o + 12] = cr[i] * j; inst[o + 13] = cg[i] * j; inst[o + 14] = cb[i] * j; inst[o + 15] = al[i];
  inst[o + 16] = seed[i]; inst[o + 17] = body[i]; inst[o + 18] = dens[i]; inst[o + 19] = dryNow;
  inst[o + 20] = layer[i];
  // (thrown colour goes unnoticed by the page's copy, so nothing rushes to paint it out:
  //  it is worked back into the picture at the ordinary pace, over a few seconds)
  if (kind[i] !== 1) deposit(ox[i], oy[i], x, y, (ow[i] + w) * 0.5, cr[i], cg[i], cb[i], al[i] * 0.85);
}

function simulate(h) {
  clock += h; errAge += h;

  // ── the room: pace, wind, gusts ──
  const s = sound;
  if (s) {
    // the mic sets the pace: silence is a slow drift, sound wakes it
    const drive = Math.max(s.level, s.kick * 0.8);
    const want = s.quiet > 0.5 ? 0.32 : 0.6 + 1.1 * drive;
    mood.energy += (want - mood.energy) * Math.min(1, h * (want > mood.energy ? 6 : 1.2));
    mood.swell += (s.level - mood.swell) * Math.min(1, h * (s.level > mood.swell ? 10 : 2.5));
    mood.kick = s.kick;
    mood.sway += (s.sway * 0.5 - mood.sway) * Math.min(1, h * 9);
    if (s.bar && !CALM) blow(0.9 + 0.6 * s.level);                // a gust on the first beat of each bar
    if (s.clap) burst(0.7 + s.clapPower);
  } else {
    // nobody's listening: breathe, and let a gust through now and then
    const want = 1 + 0.16 * Math.sin(clock * 0.47) + 0.08 * Math.sin(clock * 1.3 + 2);
    mood.energy += (want - mood.energy) * Math.min(1, h * 2);
    mood.swell += (0.12 + 0.12 * Math.sin(clock * 0.21 + 1) - mood.swell) * Math.min(1, h);
    mood.kick *= Math.exp(-h * 5); mood.sway *= Math.exp(-h * 2);
    if (clock > gust.next && !CALM) { blow(rnd(0.6, 1.1)); gust.next = clock + rnd(5, 11); }
  }
  if (clock - gust.t0 > 4) gust.power = 0;
  mood.flash *= Math.exp(-h * 7);
  windBase += h * 0.012;
  wind = windBase + 0.5 * Math.sin(clock * 0.05) + 0.25 * Math.sin(clock * 0.13 + 1) + mood.sway;
  const pace = (CALM ? 0.35 : 1) * mood.energy * (1 + 1.3 * mood.kick);
  const fat = 1 + 0.55 * mood.swell + 0.35 * mood.kick;
  ptr.sp *= Math.exp(-h * 3); ptr.vx *= Math.exp(-h * 3); ptr.vy *= Math.exp(-h * 3);

  // ── the scene ──
  if (changing && clock >= changeEnd) finishChange();
  if (!changing && clock >= nextAt) { if (steps.length) runStep(); else startChange(false); }

  // ── the brushes ──
  const live = CALM ? Math.round(brushes * 0.3) : brushes;
  const margin = 0.075 * D;
  for (let i = 0; i < MAX_BRUSH; i++) {
    if (!alive[i]) {
      if (i >= live) continue;
      if ((delay[i] -= h) > 0) continue;
      spawn(i);
    }
    const x = bx[i], y = by[i], k = cls[i];
    let ux = dx[i], uy = dy[i];
    if (kind[i] === 1) {                                         // thrown colour curls as it flies
      const c = Math.cos(seed[i] * 1.6 * h), sn = Math.sin(seed[i] * 1.6 * h);
      const tx = ux * c - uy * sn; uy = ux * sn + uy * c; ux = tx;
    } else {
      flow(x, y, k, cellOf(x, y));
      const t = Math.min(1, TURN[k] * h);
      ux += (F[0] - ux) * t; uy += (F[1] - uy) * t;
      const l = Math.hypot(ux, uy) || 1; ux /= l; uy /= l;
    }
    dx[i] = ux; dy[i] = uy;
    const nx = -uy, ny = ux;
    const left = life[i] - dist[i], lift = left >= tail[i] ? 0 : 1 - Math.max(0, left) / tail[i];
    const land = dist[i] >= hw[i] ? 1 : Math.sqrt(1 - (1 - dist[i] / hw[i]) ** 2);   // lands round, lifts off to a point
    const press = land * (1 - 0.84 * lift * lift * (3 - 2 * lift));
    const g = kind[i] === 1 ? 0 : gustAt(x, y);
    const w = hw[i] * (0.08 + 0.92 * press) * (kind[i] === 1 ? 1 : fat * (1 + 0.3 * g));
    const sNow = dist[i] / hw[i];
    if (has[i]) segment(i, x, y, nx, ny, w, sNow, dry[i] + (0.85 - dry[i]) * lift * lift * 0.8);
    ox[i] = x; oy[i] = y; onx[i] = nx; ony[i] = ny; ow[i] = w; os[i] = sNow; has[i] = 1;
    if (left <= 0) { alive[i] = 0; delay[i] = Math.random() * (CALM ? 0.6 : 0.12); continue; }

    const step = (kind[i] === 1 ? spd[i] * (0.25 + 0.75 * Math.min(1, left / (life[i] * 0.6))) : spd[i] * pace * (1 + 1.1 * g)) * h;
    const X = x + ux * step, Y = y + uy * step;
    bx[i] = X; by[i] = Y; dist[i] += step;
    if (X < -margin || Y < -margin || X > W + margin || Y > H + margin) { life[i] = Math.min(life[i], dist[i]); continue; }
    if (kind[i] === 1) continue;
    // A stroke carries on only while its colour still belongs where it is
    // going. It looks a brush-width and a half ahead, which is how long it
    // takes to lift off, so it ends at an edge and not across it. (While a
    // patch is first being blocked in, anything roughly right will do; once
    // it has settled, edges are kept strictly.) Small brushes read the
    // sharpest copy of the picture, so they don't smear what the fine ones drew.
    const look = hw[i] * 1.5, AX = X + ux * look, AY = Y + uy * look;
    if (k >= 2) sampleFine(AX, AY); else sampleLevel(3, AX, AY);
    const off = (Math.abs(C[0] - cr[i]) + Math.abs(C[1] - cg[i]) + Math.abs(C[2] - cb[i])) / 3;
    const ci2 = cellOf(AX, AY), fresh = clock >= flipT[ci2] ? Math.max(0, 1 - (clock - flipT[ci2]) / 7) : 0;
    if (off > Math.max(STOP[k], 0.7 * fresh * errAt(3, AX, AY))) {
      if (life[i] - dist[i] > look) { life[i] = dist[i] + look; tail[i] = look; }
    } else {
      // and its colour follows the picture a little as it goes
      if (k >= 2) sampleFine(X, Y); else sampleLevel(3, X, Y);
      const d = DRIFT[k]; cr[i] += (C[0] - cr[i]) * d; cg[i] += (C[1] - cg[i]) * d; cb[i] += (C[2] - cb[i]) * d;
    }
  }
}

function paintStrokes() {
  if (!nSeg) return;
  gl.bindFramebuffer(gl.FRAMEBUFFER, paint.fbo);
  gl.viewport(0, 0, W, H);
  if (serial > LAYERS - 4000) {                                   // out of layers: start counting again
    serial = 0; gl.clearDepth(0); gl.clear(gl.DEPTH_BUFFER_BIT);
    for (let i = 0; i < MAX_BRUSH; i++) layer[i] = ++serial / LAYERS;
  }
  gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.GEQUAL);
  gl.useProgram(P_STROKE.p); gl.uniform2f(P_STROKE.u.u_res, W, H);
  gl.bindVertexArray(vaoStroke);
  gl.bindBuffer(gl.ARRAY_BUFFER, instBuf);
  gl.bufferSubData(gl.ARRAY_BUFFER, 0, inst, 0, nSeg * FLOATS);
  gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, nSeg);
  gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST);
  nSeg = 0;
}

// ── time of day ──────────────────────────────────────────────────────
// [hour, shadow tint, light tint]. Gold in the morning, clear at noon,
// rose at dusk, blue and violet at night. Multipliers, kept gentle.
const HOURS = [
  [0, [0.62, 0.62, 1.0], [0.82, 0.84, 1.06]],
  [4.5, [0.64, 0.62, 1.0], [0.84, 0.85, 1.05]],
  [6.2, [0.92, 0.8, 0.96], [1.1, 0.96, 0.86]],
  [8.5, [1.02, 0.95, 0.84], [1.1, 1.02, 0.84]],
  [12, [1, 1, 1], [1, 1, 1]],
  [15.5, [1, 0.99, 0.96], [1.03, 1, 0.95]],
  [18, [1.0, 0.9, 0.86], [1.1, 0.97, 0.82]],
  [20, [0.86, 0.72, 0.98], [1.06, 0.88, 0.92]],
  [21.8, [0.64, 0.62, 1.0], [0.84, 0.84, 1.06]],
  [24, [0.62, 0.62, 1.0], [0.82, 0.84, 1.06]],
];
let hourOverride = Q.has('hour') ? parseFloat(Q.get('hour')) : null;
const tintLo = [1, 1, 1], tintHi = [1, 1, 1];
function setTint() {
  const d = new Date();
  const hr = hourOverride ?? d.getHours() + d.getMinutes() / 60;
  let i = 0; while (i < HOURS.length - 2 && HOURS[i + 1][0] <= hr) i++;
  const a = HOURS[i], b = HOURS[i + 1], t = clamp((hr - a[0]) / (b[0] - a[0]), 0, 1);
  for (let c = 0; c < 3; c++) { tintLo[c] = a[1][c] + (b[1][c] - a[1][c]) * t; tintHi[c] = a[2][c] + (b[2][c] - a[2][c]) * t; }
}
setTint(); setInterval(setTint, 60000);

function show() {
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  gl.viewport(0, 0, W, H);
  gl.useProgram(P_SHOW.p); gl.uniform1f(P_SHOW.u.u_flip, 1);
  bindTex(0, paint.col, P_SHOW.u.u_col); bindTex(1, paint.hgt, P_SHOW.u.u_hgt);
  gl.uniform2f(P_SHOW.u.u_px, 1 / W, 1 / H);
  gl.uniform3fv(P_SHOW.u.u_lo, tintLo); gl.uniform3fv(P_SHOW.u.u_hi, tintHi);
  gl.uniform1f(P_SHOW.u.u_bump, 6.5 * Math.min(1.6, D / 1100));
  gl.uniform1f(P_SHOW.u.u_flash, mood.flash);
  drawQuad();
}

// ── the loop ─────────────────────────────────────────────────────────
let last = 0, slow = 0, fast = 0, fps = 60, started = false;
function tick(h) {                   // one step of the clock
  simulate(h);
  paintStrokes();
  if (errAge > 0.13) measureError();
}
function frame(now) {
  requestAnimationFrame(frame);
  if (!started) return;
  let dt = (now - last) / 1000; last = now;
  if (!(dt > 0) || dt > 0.3) dt = 1 / 60;                         // back from a hidden tab
  sound = api.listen ? api.listen(dt) : null;
  // a slow frame is split, so strokes stay smooth however fast the machine is
  const n = dt > 1 / 40 ? Math.min(4, Math.ceil(dt * 60 - 0.3)) : 1;
  for (let i = 0; i < n; i++) { simulate(dt / n); if (sound) { sound.beat = false; sound.clap = false; sound.bar = false; } }
  paintStrokes();
  if (errAge > 0.13) measureError();
  show();

  // hold the frame rate: fewer brushes first, then a smaller canvas
  fps += (1 / dt - fps) * 0.05;
  if (fps < 44) slow += dt; else slow = 0;
  if (fps > 57) fast += dt; else fast = 0;
  const floor = SMALL ? 200 : 320;
  if (slow > 2.5) {
    slow = 0;
    if (brushes > floor) brushes = Math.max(floor, Math.round(brushes * 0.85));
    else if (quality > 0.45) { quality *= 0.8; resize(); }
  } else if (fast > 6 && brushes < (SMALL ? 380 : 720)) { fast = 0; brushes = Math.min(SMALL ? 380 : 720, brushes + 40); }
}

// ── start ────────────────────────────────────────────────────────────
function prime(avg) {
  ground = avg.map((v) => v * 0.5 + 0.04);
  gl.bindFramebuffer(gl.FRAMEBUFFER, paint.fbo);
  gl.viewport(0, 0, W, H);
  gl.disable(gl.BLEND);
  gl.useProgram(P_GROUND.p); gl.uniform1f(P_GROUND.u.u_flip, 0);
  gl.uniform3fv(P_GROUND.u.u_ground, ground);
  drawQuad();
}

function begin() {
  let at = 0;
  if (Q.has('scene')) at = (parseInt(Q.get('scene'), 10) || 1) - 1;
  else { try { at = parseInt(localStorage.getItem('sz-painting-at') || '0', 10) || 0; } catch (e) { /* private mode */ } }
  index = ((at % SCENES.length) + SCENES.length) % SCENES.length;
  const scene = SCENES[index];
  emit('scene', { scene, index });
  resize();

  // Never a blank canvas: a toned ground, and most of a second of broad
  // strokes already on it before the first frame is shown.
  const open = (src) => {
    A = target(src, scene, index);
    prime(A.avg);
    flipT.fill(clock);
    for (let i = 0, c = LV[3].c; i < c.length; i++) c[i] = ground[i % 3];
    measureError();
    const calm = CALM;
    CALM = false;                                // even the calm mode opens on a blocked-in picture
    for (let i = 0, n = calm ? 90 : 30; i < n; i++) tick(1 / 30);
    CALM = calm;
    show();
    started = true; last = performance.now();
  };
  const pre = previewSource(scene);
  if (pre) open(pre);                          // a dozen colours, while the file loads
  loadSource(scene).then((src) => {
    if (!A) open(src);
    else { Object.assign(A, { src }, buildTarget(src, scene)); flipT.fill(clock); errAge = 1e9; }
    nextAt = clock + holdTime();
    preload((index + 1) % SCENES.length);
    emit('ready');
  }).catch(() => {
    // the first file is missing: move along to one that is there
    SCENES.splice(index, 1);
    if (!SCENES.length) { document.documentElement.classList.add('no-paint'); return; }
    try { localStorage.setItem('sz-painting-at', String(index)); } catch (e) { /* private mode */ }
    started = false; A = null; begin();
  });
}

let resizeTimer = 0;
addEventListener('resize', () => { clearTimeout(resizeTimer); resizeTimer = setTimeout(() => { if (paint) { resize(); if (started) show(); } }, 160); });
mqCalm.addEventListener('change', () => { CALM = mqCalm.matches || Q.has('calm'); });
canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); started = false; });
canvas.addEventListener('webglcontextrestored', () => location.reload());

// the pointer stirs the paint
function point(e) {
  const r = canvas.getBoundingClientRect();
  const x = (e.clientX - r.left) / r.width * W, y = (e.clientY - r.top) / r.height * H;
  const now = performance.now() / 1000, dtp = Math.max(0.008, now - (ptr.wall || now - 0.016));
  if (clock - ptr.t < 0.3) {
    const vx = (x - ptr.x) / dtp, vy = (y - ptr.y) / dtp;
    ptr.vx += (vx - ptr.vx) * 0.4; ptr.vy += (vy - ptr.vy) * 0.4; ptr.sp = Math.hypot(ptr.vx, ptr.vy);
  }
  ptr.x = x; ptr.y = y; ptr.t = clock; ptr.wall = now;
}
canvas.addEventListener('pointermove', point);
canvas.addEventListener('pointerdown', point);

// ── what the page can ask for ────────────────────────────────────────
Object.assign(api, {
  // opt (tests): { style, blend } to force one kind of change
  next(opt) {
    if (changing) return false;
    if (steps.length) { nextAt = clock; return true; }             // lingering on a hybrid: move on
    if (pending) return startChange(true, opt);
    nextAt = clock; return false;
  },
  burst,
  scene: () => ({ scene: SCENES[index], index, total: SCENES.length }),
  scenes: SCENES,
  snapshot() {
    show();                                                       // the buffer is only readable right after a draw
    return new Promise((res) => canvas.toBlob(res, 'image/jpeg', 0.93));
  },
  setHour(h) { hourOverride = h; setTint(); },
  // tests: run the clock by hand, and look inside
  advance(seconds, step = 1 / 60) { for (let t = 0; t < seconds - 1e-6; t += step) tick(step); show(); },
  stats: () => ({ W, H, GW, GH, brushes, fps: Math.round(fps), meanErr: +meanErr.toFixed(4), clock: +clock.toFixed(2), changing, quality, calm: CALM, energy: +mood.energy.toFixed(2), swell: +mood.swell.toFixed(2), alive: alive.reduce((a, b) => a + b, 0), sizes: [0, 1, 2, 3].map((k) => { let n = 0; for (let i = 0; i < MAX_BRUSH; i++) if (alive[i] && cls[i] === k) n++; return n; }) }),
  mood, pointer: ptr,
});

begin();
if (!MANUAL) requestAnimationFrame(frame);
})();
