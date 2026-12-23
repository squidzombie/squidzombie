/* The seal, and the city behind it. One scene, so the camera can pass from one to the other. */
import { T, rng, clamp, mix, paint, flat, toon, mesh, group, glow, beam, sculpt, smoothLathe } from './kit.js';
export const TOP = 330, ROOF = 46, CZ = -14, R = 0.02;       // R: world size of one unit of the seal's artwork

export function makeCity(ringText) {
  const scene = new T.Scene(), r = rng(77), pos = [], nor = [], loc = [], tag = [], idx = [];
  scene.background = new T.Color(0x1a0307);

  // ---- buildings: every face goes into one mesh ----
  function face(a, b, c, d, n, u0, u1, v0, v1, kind, seed) {
    const i = pos.length / 3; pos.push(...a, ...b, ...c, ...d); for (let k = 0; k < 4; k++) { nor.push(...n); tag.push(kind, seed); } loc.push(u0, v0, u1, v0, u1, v1, u0, v1); idx.push(i, i + 1, i + 2, i, i + 2, i + 3);
  }
  function box(x, y, z, w, h, d, kind = 1, taper = 1, seed = r()) {
    const a = w / 2, c = d / 2, A = a * taper, C = c * taper, t = y + h, ny = (1 - taper) * a / h;
    face([x - a, y, z + c], [x + a, y, z + c], [x + A, t, z + C], [x - A, t, z + C], [0, ny, 1], -a, a, y, t, kind, seed);
    face([x + a, y, z - c], [x - a, y, z - c], [x - A, t, z - C], [x + A, t, z - C], [0, ny, -1], -a, a, y, t, kind, seed + 0.1);
    face([x - a, y, z - c], [x - a, y, z + c], [x - A, t, z + C], [x - A, t, z - C], [-1, ny, 0], -c, c, y, t, kind, seed + 0.2);
    face([x + a, y, z + c], [x + a, y, z - c], [x + A, t, z - C], [x + A, t, z + C], [1, ny, 0], -c, c, y, t, kind, seed + 0.3);
    if (taper > 0.02) face([x - A, t, z + C], [x + A, t, z + C], [x + A, t, z - C], [x - A, t, z - C], [0, 1, 0], -A, A, -C, C, 0, seed);
  }
  const trim = (x, y, z, w, d, h = 1.2) => box(x, y, z, w, h, d, 3);
  function clutter(x, y, z, w, d) {              // what is on a roof
    trim(x, y, z + d / 2 - 0.4, w, 0.8, 1.6); trim(x, y, z - d / 2 + 0.4, w, 0.8, 1.6); trim(x - w / 2 + 0.4, y, z, 0.8, d, 1.6); trim(x + w / 2 - 0.4, y, z, 0.8, d, 1.6);
    for (let i = 0; i < 3; i++) box(x + (r() - 0.5) * w * 0.6, y, z + (r() - 0.5) * d * 0.6, 2 + r() * 3, 1.5 + r() * 2.5, 2 + r() * 3, 0);
    if (r() < 0.55) { const tx = x + (r() - 0.5) * w * 0.5, tz = z + (r() - 0.5) * d * 0.5; for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) box(tx + a * 1.5, y, tz + b * 1.5, 0.35, 5, 0.35, 0); tanks.push([tx, y + 5, tz]); }
    if (r() < 0.5) box(x + (r() - 0.5) * w * 0.5, y, z + (r() - 0.5) * d * 0.5, 0.25, 9 + r() * 9, 0.25, 0);
  }
  const tanks = [];
  function tower(x, z, w, h, style) {
    if (style === 0) {                            // setbacks
      let y = 0, k = w; const n = 3 + (r() * 3 | 0);
      for (let i = 0; i < n; i++) { const hh = h * (i ? 0.62 / (n - 1) : 0.38) * (0.8 + r() * 0.4); box(x, y, z, k, hh, k); trim(x, y + hh, z, k + 0.8, k + 0.8); y += hh + 1.2; if (i < n - 1) { const nk = k * 0.78; for (const s of [-1, 1]) { box(x + s * nk * 0.36, y, z + nk / 2 + 0.6, 1.4, h * 0.13, 1.6, 3); box(x + s * (nk / 2 + 0.6), y, z + nk * 0.36, 1.6, h * 0.13, 1.4, 3); } k = nk; } }
      clutter(x, y, z, k, k);
    } else if (style === 1) {                     // fins and a pointed crown, lit in amber
      const b = h * 0.62; box(x, 0, z, w, b, w); trim(x, b, z, w + 1.4, w + 1.4, 3);
      for (let i = -2; i <= 2; i++) for (const s of [-1, 1]) { box(x + i * w / 5.2, 0, z + s * (w / 2 + 0.4), 1, b + 5, 1, 3); box(x + s * (w / 2 + 0.4), 0, z + i * w / 5.2, 1, b + 5, 1, 3); }
      const w2 = w * 0.8; box(x, b + 3, z, w2, h * 0.16, w2, 2); trim(x, b + 3 + h * 0.16, z, w2 + 1, w2 + 1, 1.6);
      box(x, b + 4.6 + h * 0.16, z, w2 * 0.86, h * 0.26, w2 * 0.86, 2, 0.34); box(x, b + 4.6 + h * 0.42, z, w2 * 0.29, h * 0.2, w2 * 0.29, 0, 0.02);
      for (const a of [-1, 1]) for (const c of [-1, 1]) box(x + a * w2 * 0.47, b + 3, z + c * w2 * 0.47, 2.2, h * 0.24, 2.2, 3, 0.2);
    } else if (style === 2) {                     // a slab with a stepped shoulder
      box(x, 0, z, w, h, w * 0.7); trim(x, h, z, w + 0.8, w * 0.7 + 0.8); box(x - w * 0.18, h + 1.2, z, w * 0.5, h * 0.12, w * 0.45); clutter(x - w * 0.18, h * 1.12 + 1.2, z, w * 0.5, w * 0.45);
      box(x, 0, z + w * 0.42, w * 0.7, h * 0.55, w * 0.2); box(x, 0, z - w * 0.42, w * 0.7, h * 0.55, w * 0.2);
    } else {                                      // a block with cornices
      box(x, 0, z, w, h, w); for (let y = 24; y < h; y += 30) trim(x, y, z, w + 1, w + 1, 0.9); trim(x, h, z, w + 2.4, w + 2.4, 2.4); clutter(x, h + 2.4, z, w, w);
    }
  }
  for (let i = -7; i <= 7; i++) for (let j = -9; j <= 5; j++) {
    if (!i && !j) continue;
    const near = Math.max(Math.abs(i), Math.abs(j)), x = i * 46, z = j * 46 + CZ;
    let h = 95 + r() * 150, s = r() * 4 | 0; const w = 27 + r() * 7;
    if (j < -1) { h += 50 + r() * 70; if (r() < 0.45) s = 1; }
    if (near === 1) h = 120 + r() * 70;
    if (i === -1 && j === 0) { h = 64; s = 3; }
    if (i === -2 && j === 0) { h = 120; s = 3; }
    if (i === -3 && j === 0) { h = 235; s = 1; }
    if (j === -2 && Math.abs(i) === 1) { h = 350 + i * 22; s = 1; }
    if (j === -3 && i === 0) { h = 300; s = 1; }
    tower(x, z, w, h, s);
  }
  // the club: a low roof at the bottom of the shaft, with a hole in it where the light comes out
  const H = ROOF, o = 6.2;
  box(0, 0, CZ, 32, H - 0.1, 32, 1, 1, 0.31); trim(0, H - 5, CZ, 33.4, 33.4);
  for (const [x, z, w, d] of [[0, 15.6, 33, 1], [0, -15.6, 33, 1], [15.6, 0, 1, 33], [-15.6, 0, 1, 33]]) box(x, H, CZ + z, w, 2, d, 3);
  for (const [x, z, w, d, h] of [[11, 10, 5, 5, 5], [-11.5, -10, 4, 6, 3], [-11, 9, 3, 3, 2], [-7, 11.5, 2, 2, 3.4], [11, -11, 6, 4, 2.6]]) { box(x, H, CZ + z, w, h, d, 0); trim(x, H + h, CZ + z, w + 0.5, d + 0.5, 0.35); }
  for (const [x, z, w, d] of [[0, o, o * 2 + 1, 1], [0, -o, o * 2 + 1, 1], [o, 0, 1, o * 2], [-o, 0, 1, o * 2]]) box(x, H, CZ + z, w, 1.5, d, 3);

  const geo = new T.BufferGeometry(); geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); geo.setAttribute('normal', new T.Float32BufferAttribute(nor, 3)); geo.setAttribute('loc', new T.Float32BufferAttribute(loc, 2)); geo.setAttribute('tag', new T.Float32BufferAttribute(tag, 2)); geo.setIndex(idx);
  const town = new T.Mesh(geo, new T.ShaderMaterial({
    vertexShader: 'attribute vec2 loc, tag; varying vec2 l, g; varying vec3 n, w; void main(){ l = loc; g = tag; n = normalize(normal); w = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `precision highp float; varying vec2 l, g; varying vec3 n, w;
      float h(vec2 p){ p = fract(p * vec2(0.1031, 0.1137)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x * 7.31); }
      float bar(float x, float a, float b, float f){ return smoothstep(a - f, a + f, x) - smoothstep(b - f, b + f, x); }
      void main(){
        float sd = floor(g.y * 997.0);
        vec3 lit = vec3(0.150, 0.215, 0.275), front = vec3(0.075, 0.110, 0.160), dark = vec3(0.026, 0.020, 0.040), top = vec3(0.095, 0.150, 0.190);
        vec3 c = n.y > 0.7 ? top : n.x < -0.5 ? lit : n.z > 0.5 ? front : dark;
        bool shade = !(n.x < -0.5 || n.y > 0.7);
        if (n.x < -0.5) { float e = 50.0 + h(vec2(sd, 3.0)) * 120.0 + l.x * 0.9; c = mix(vec3(0.055, 0.078, 0.120), c, smoothstep(-0.25, 0.25, l.y - e)); }
        if (n.y > 0.7) { float e = l.x * 0.8 + l.y + (h(vec2(sd, 9.0)) - 0.5) * 14.0; c = mix(c, vec3(0.040, 0.060, 0.090), smoothstep(-0.1, 0.1, e)); }
        if (g.x > 2.5) c *= 1.45;
        vec2 fw = fwidth(l) + 1e-4;
        if (g.x > 0.5 && g.x < 1.5 && n.y < 0.5) {
          vec2 cell = vec2(3.1, 4.6), q = l / cell, id = floor(q), f = fract(q), a = fw / cell;
          float win = bar(f.x, 0.30, 0.66, a.x) * bar(f.y, 0.26, 0.70, a.y), cross_ = 1.0 - bar(f.y, 0.46, 0.50, a.y) * 0.75;
          float k = h(id + sd), on = step(0.80 - 0.10 * h(vec2(sd, 1.0)), k), far = clamp(1.4 - max(a.x, a.y) * 1.6, 0.25, 1.0);
          vec3 wc = h(id * 1.7 + sd) > 0.36 ? vec3(1.0, 0.86, 0.42) : vec3(0.86, 0.92, 1.0);
          c = mix(c, mix(c * 0.62, wc * cross_, on), win * far);
          c *= 1.0 - 0.10 * bar(f.y, 0.0, 0.06, a.y);
        } else if (g.x > 1.5 && g.x < 2.5 && n.y < 0.75) {
          float u = l.x / 4.4, f = fract(u + 0.5), a = fw.x / 4.4, s = bar(f, 0.26, 0.74, a);
          vec3 amber = mix(vec3(0.42, 0.23, 0.10), vec3(0.86, 0.58, 0.28), fract(l.y / 46.0)); if (shade && n.z < 0.5) amber *= 0.55;
          c = mix(c, amber, s * (1.0 - 0.6 * bar(fract(l.y / 23.0), 0.0, 0.05, fw.y / 23.0)));
        }
        // the street's red-brown murk, and the red sky eating the distance
        c = mix(c, vec3(0.135, 0.028, 0.030), (1.0 - smoothstep(-10.0, 78.0, w.y)) * 0.62);
        float dist = length(w.xz - vec2(0.0, -14.0)); c = mix(c, vec3(0.170, 0.016, 0.028), smoothstep(110.0, 420.0, dist) * 0.82);
        gl_FragColor = vec4(pow(c, vec3(0.94)), 1.0);
      }` })); scene.add(town);

  // ---- water tanks ----
  const drum = smoothLathe([[0, 6.6], [0.1, 6.5], [2.5, 4.6], [2.45, 4.5], [2.3, 0.1], [0, 0]], 18, 30), dm = toon(0x2a2226);
  tanks.forEach(t => mesh(drum, dm, { at: t, in: scene, cast: false, receive: false }));

  // ---- sky: red, with long black tears in it, and a low moon ----
  const sky = new T.Mesh(new T.SphereGeometry(900, 48, 32), new T.ShaderMaterial({ side: T.BackSide, depthWrite: false,
    vertexShader: 'varying vec3 d; void main(){ d = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `precision highp float; varying vec3 d;
      float h(vec2 p){ p = fract(p * vec2(0.1031, 0.1137)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x * 7.31); }
      float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
      void main(){ vec3 e = normalize(d); float a = atan(e.x, -e.z), y = e.y;
        vec3 c = mix(vec3(0.60, 0.030, 0.035), vec3(0.17, 0.008, 0.022), smoothstep(-0.05, 0.62, y));
        float s = n(vec2(a * 5.0, y * 42.0)) * 0.62 + n(vec2(a * 11.0 + 4.0, y * 95.0)) * 0.38;
        vec2 m = vec2(a - 0.30, y - 0.21); float moon = 1.0 - smoothstep(0.098, 0.101, length(m)); c = mix(c, vec3(1.0, 0.80, 0.52), moon);
        c = mix(c, vec3(0.045, 0.006, 0.016), smoothstep(0.60, 0.635, s) * 0.93);
        gl_FragColor = vec4(c, 1.0); }` })); sky.position.set(0, 200, 0); scene.add(sky);

  // ---- street, and the traffic on it ----
  const street = paint(1024, 1024, (g, w) => { g.fillStyle = '#1c090d'; g.fillRect(0, 0, w, w); g.fillStyle = '#3a1418'; g.fillRect(w * 0.16, w * 0.16, w * 0.68, w * 0.68); g.strokeStyle = '#a9762f'; g.lineWidth = 6; g.setLineDash([46, 40]); g.strokeRect(0, 0, w, w); g.setLineDash([]); g.fillStyle = 'rgba(255,196,110,0.16)'; for (const x of [0.13, 0.87]) for (let i = 0; i < 5; i++) { g.beginPath(); g.arc(w * x, w * (0.1 + i * 0.2), 44, 0, 7); g.fill(); g.beginPath(); g.arc(w * (0.1 + i * 0.2), w * x, 44, 0, 7); g.fill(); } }, { wrap: true });
  street.repeat.set(20, 20); street.offset.set(0.5, 0.5);
  const road = mesh(new T.PlaneGeometry(920, 920), flat(0xffffff, { map: street }), { at: [0, 0.1, CZ], rot: [-Math.PI / 2, 0, 0], in: scene });
  const cars = new T.InstancedMesh(new T.BoxGeometry(2.4, 1.8, 5.4), flat(0x07060a), 90), lamps = new T.InstancedMesh(new T.PlaneGeometry(3.6, 9), flat(0xffd88a, { transparent: true, opacity: 0.55, blending: T.AdditiveBlending, depthWrite: false }), 90), tails = new T.InstancedMesh(new T.PlaneGeometry(2.6, 2.2), flat(0xff2a1a), 90), fleet = [];
  for (let i = 0; i < 90; i++) fleet.push({ along: i % 2, lane: ((r() * 7 | 0) - 3) * 46 + 23, side: r() < 0.5 ? -1 : 1, off: r() * 400, v: 9 + r() * 9 });
  cars.frustumCulled = lamps.frustumCulled = tails.frustumCulled = false; scene.add(cars, lamps, tails);

  // ---- signs ----
  const sign = (text, x, y, z, w, h, ry, color, vertical) => {
    const t = paint(vertical ? 256 : 1024, vertical ? 1024 : 256, (g, a, b) => { g.fillStyle = '#12060a'; g.fillRect(0, 0, a, b); g.strokeStyle = color; g.lineWidth = 9; g.strokeRect(14, 14, a - 28, b - 28); g.fillStyle = color; g.textAlign = 'center'; g.textBaseline = 'middle'; g.shadowColor = color; g.shadowBlur = 26; if (vertical) { const n = text.length, s = Math.min(170, (b - 80) / n * 0.95); g.font = '700 ' + s + 'px Fraunces, Georgia, serif'; [...text].forEach((c, i) => g.fillText(c, a / 2, 40 + (b - 80) * (i + 0.5) / n + 6)); } else { g.font = '700 150px Fraunces, Georgia, serif'; g.fillText(text, a / 2, b / 2 + 10, a - 80); } });
    const m = mesh(new T.BoxGeometry(w, h, 0.8), [flat(0x0a0508), flat(0x0a0508), flat(0x0a0508), flat(0x0a0508), flat(0xffffff, { map: t }), flat(0xffffff, { map: t })], { at: [x, y, z], rot: [0, ry, 0], in: scene }); glow(color, Math.max(w, h) * 1.9, [x, y, z], scene, 0.28); return m;
  };
  sign('THE REEF', 17.6, 34, CZ + 17.6, 5, 20, 0.0, '#ff4a35', true); sign('CANNERY', -46, 72, CZ + 6, 26, 6.5, Math.PI / 2, '#ff4a35'); sign('HOTEL ABYSSAL', 0, 96, CZ - 27, 24, 6, 0, '#ffb14a'); sign('INK', 27, 118, CZ, 9, 6, -Math.PI / 2, '#ff4a35');

  // ---- the blimp ----
  const blimp = group(scene), skin = toon(0x7f93a3), hull = smoothLathe([[0, -11], [1.7, -10.2], [3.6, -7], [4.6, -1], [4.3, 4], [2.7, 8.6], [0.9, 10.8], [0, 11]], 64, 60); hull.rotateZ(-Math.PI / 2);
  mesh(hull, skin, { in: blimp, ink: 0.09 }); for (let i = 0; i < 4; i++) { const f = mesh(sculpt(new T.BoxGeometry(5, 4.6, 0.35, 6, 6, 1), v => { v.x += (v.y + 2.3) * -0.42; }), toon(0x54687a), { in: blimp, ink: 0.07 }); f.position.set(-8.6, 0, 0); f.rotation.x = i * Math.PI / 2; f.translateY(3.4); }
  mesh(new T.BoxGeometry(5.4, 1.5, 1.9), toon(0x2c3743), { at: [1, -5.1, 0], in: blimp, ink: 0.06 }); for (let i = 0; i < 4; i++) for (const s of [-1, 1]) mesh(new T.BoxGeometry(0.8, 0.6, 0.06), flat(0xffd873), { at: [-0.8 + i * 1.2, -5, s * 0.97], in: blimp });
  for (const s of [-1, 1]) mesh(new T.PlaneGeometry(11, 2.6), flat(0xffffff, { transparent: true, map: paint(1024, 240, (g, a, b) => { g.font = '700 170px Fraunces, Georgia, serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#1b2430'; g.fillText('DEEP SIX', a / 2, b / 2 + 10); }) }), { at: [0.4, 0.4, s * 4.75], rot: [0, s > 0 ? 0 : Math.PI, 0], in: blimp });
  const search = beam(0xf3e08a, 0.4, 7.5, 74, 0.62); scene.add(search); const flare = glow(0xfff0b0, 9, [0, 0, 0], scene, 0.9);

  // ---- skylight ----
  const sl = group(scene, [0, H, CZ]), warm = paint(256, 256, (g, w) => { const k = g.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w * 0.72); k.addColorStop(0, '#fff0b8'); k.addColorStop(0.4, '#f0a640'); k.addColorStop(1, '#7a2c12'); g.fillStyle = k; g.fillRect(0, 0, w, w); });
  mesh(new T.PlaneGeometry(o * 2, o * 2), flat(0xffffff, { map: warm }), { at: [0, 0.9, 0], rot: [-Math.PI / 2, 0, 0], in: sl }); for (let i = -2; i <= 2; i++) { mesh(new T.BoxGeometry(0.28, 0.4, o * 2), flat(0x130a0c), { at: [i * o / 2.5, 1.2, 0], in: sl }); mesh(new T.BoxGeometry(o * 2, 0.4, 0.28), flat(0x130a0c), { at: [0, 1.2, i * o / 2.5], in: sl }); }
  glow(0xffb35a, 40, [0, 3, 0], sl, 0.5); const shaft = beam(0xffb760, 11, 6, 34, 0.2); shaft.rotation.x = Math.PI; shaft.position.y = 1; shaft.material.fragmentShader = shaft.material.fragmentShader.replace('v * v', '(1.0 - v) * (1.0 - v) * 0.7 + 0.0 * v'); sl.add(shaft); shaft.scale.y = -1; shaft.position.y = 35;

  // ---- the wall with the seal in it ----
  const wall = group(scene, [0, TOP, 0]), hole = 104 * R, sq = new T.Shape(); sq.moveTo(-60, -60); sq.lineTo(60, -60); sq.lineTo(60, 60); sq.lineTo(-60, 60); sq.closePath(); const hp = new T.Path(); hp.absarc(0, 0, hole, 0, Math.PI * 2, true); sq.holes.push(hp);
  const wg = new T.ExtrudeGeometry(sq, { depth: 0.35, bevelEnabled: false, curveSegments: 128 }); wg.translate(0, 0, -0.35);
  mesh(wg, [new T.ShaderMaterial({ vertexShader: 'varying vec2 p; void main(){ p = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', fragmentShader: 'varying vec2 p; void main(){ gl_FragColor = vec4(mix(vec3(0.042, 0.078, 0.133), vec3(0.018, 0.034, 0.064), smoothstep(0.0, 8.5, length(p))), 1.0); }' }), flat(0x2a0a0c)], { in: wall });
  const rim = flat(0x3dfbd8, { transparent: true, opacity: 0.34 }), mkRing = (rad) => mesh(new T.RingGeometry(rad * R - 0.011, rad * R + 0.011, 180), rim, { at: [0, 0, 0.006], in: wall }); mkRing(143); mkRing(104.6);
  const words = mesh(new T.PlaneGeometry(300 * R, 300 * R), flat(0xffffff, { map: ringText, transparent: true }), { at: [0, 0, 0.012], in: wall });
  const dust = [], dc = [], cols = [[0.24, 0.98, 0.85], [0.54, 1, 0.35], [0.54, 0.42, 1]]; for (let i = 0; i < 170; i++) { dust.push((r() - 0.5) * 26, (r() - 0.5) * 15, 0.2 + r() * 5); dc.push(...cols[r() * 3 | 0]); }
  const dg = new T.BufferGeometry(); dg.setAttribute('position', new T.Float32BufferAttribute(dust, 3)); dg.setAttribute('color', new T.Float32BufferAttribute(dc, 3)); const motes = new T.Points(dg, new T.PointsMaterial({ size: 0.045, vertexColors: true, transparent: true, opacity: 0.6, depthWrite: false })); wall.add(motes);
  const leak = glow(0xff2a1c, 14, [0, 0, -9.5], wall, 0);

  // the door: the disc the squid is stuck to
  const door = group(scene), slab = group(door), dr = hole - 0.012;
  mesh(new T.CylinderGeometry(dr, dr, 0.22, 128), [toon(0x123040), new T.ShaderMaterial({ vertexShader: 'varying vec2 p; void main(){ p = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', fragmentShader: 'varying vec2 p; void main(){ float d = length(p) / 2.08; vec3 c = mix(vec3(0.042, 0.078, 0.133), vec3(0.036, 0.068, 0.118), d); gl_FragColor = vec4(c + vec3(0.040, 0.150, 0.130) * (1.0 - smoothstep(0.0, 1.0, d)), 1.0); }' }), toon(0x0c1c28)], { at: [0, 0, -0.11], rot: [Math.PI / 2, 0, 0], in: slab });
  mesh(new T.TorusGeometry(dr - 0.02, 0.018, 8, 128), flat(0x1c7f74), { at: [0, 0, -0.22], in: slab });

  scene.add(new T.AmbientLight(0x6f86b8, 1.5)); const key = new T.DirectionalLight(0xdfeaff, 2.4); key.position.set(-6, 5, 5); scene.add(key); const red = new T.DirectionalLight(0xff3a22, 0.9); red.position.set(6, -2, -5); scene.add(red);

  const M = new T.Matrix4(), Q = new T.Quaternion(), E = new T.Vector3(), ONE = new T.Vector3(1, 1, 1), UP = new T.Vector3(0, 1, 0), QF = new T.Quaternion().setFromAxisAngle(new T.Vector3(1, 0, 0), -Math.PI / 2), QQ = new T.Quaternion();
  return { scene, shaft, wall, words, motes, leak, door, slab, blimp, search, flare, dr, town, road,
    tick(t) {
      words.rotation.z = -t * Math.PI / 60; motes.position.y = Math.sin(t * 0.2) * 0.4; motes.position.x = Math.cos(t * 0.13) * 0.3;
      fleet.forEach((c, i) => { const p = ((c.off + t * c.v) % 400 - 200) * c.side, l = c.lane + c.side * 4; const f = (d, y, h) => { c.along ? E.set(p + d * c.side, y, l + CZ) : E.set(-l, y, p + d * c.side + CZ); Q.setFromAxisAngle(UP, c.along ? c.side * Math.PI / 2 : c.side > 0 ? 0 : Math.PI); h ? QQ.copy(Q).multiply(QF) : QQ.copy(Q); return M.compose(E, QQ, ONE); }; cars.setMatrixAt(i, f(0, 1, 0)); lamps.setMatrixAt(i, f(7, 0.4, 1)); tails.setMatrixAt(i, f(-3, 0.5, 1)); });
      cars.instanceMatrix.needsUpdate = lamps.instanceMatrix.needsUpdate = tails.instanceMatrix.needsUpdate = true;
    } };
}
