/* The boss, twice: the logo cut out of something thick, and the same outline
   filled out into a rounded body. pose({ puff }) goes from one to the other. */
import { T, toon, flat, mesh, group, clamp, mix, build, lathe, sculpt } from './kit.js';
import { MARK } from './mark.js';

const DEPTH = 5;
export function makeSquid() {
  const root = group(), flip = group(root), body = group(flip); flip.scale.set(1, -1, 1);   // svg y runs down; the origin is the middle of the mark
  const face = toon(0x3dfbd8, { emissive: 0x118a78 }), side = toon(0x0a4d49, { emissive: 0x031f20 });
  const arms = [], shapes = [];
  new T.SVGLoader().parse(MARK).paths.forEach(p => p.toShapes().forEach(s => shapes.push(s)));
  shapes.forEach((s, i) => {
    const g = new T.ExtrudeGeometry(s, { depth: DEPTH, bevelEnabled: true, bevelThickness: 0.45, bevelSize: 0.28, bevelSegments: 2, curveSegments: 10 });
    g.translate(-50, -64, -DEPTH / 2);
    const m = mesh(g, [face, side], { in: body });
    if (i > 1) arms.push({ m, p0: g.attributes.position.array.slice(), i: arms.length, ph: arms.length * 1.7, dir: arms.length % 2 ? 1 : -1 });
  });
  const pupils = [], lids = [];
  for (const x of [42.1, 57.9]) {
    mesh(new T.CylinderGeometry(3.25, 3.25, DEPTH * 0.7, 28), flat(0x03070c), { at: [x - 50, 4.6, 0], rot: [Math.PI / 2, 0, 0], in: body, cast: false });
    const p = mesh(new T.CylinderGeometry(1.75, 1.75, DEPTH * 0.95, 20), flat(0x7dffe6), { at: [x - 50, 4.6, 0], rot: [Math.PI / 2, 0, 0], in: body, cast: false }); p.userData.x = x - 50; pupils.push(p);
    const l = mesh(new T.BoxGeometry(8.2, 3.9, DEPTH * 1.12), face, { at: [x - 50, 0, 0], in: body, cast: false }); l.userData.x = x - 50; lids.push(l);
  }
  // the rounded body carries its own form shading (lit from the upper left, in bands), so it reads as round wherever the lamp is
  const flesh = toon(0x3dfbd8, { emissive: 0x118a78 }), swell = { value: 0 };
  flesh.onBeforeCompile = s => {
    s.uniforms.swell = swell;
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float swell;').replace('#include <opaque_fragment>', `
      vec3 fn = normalize(vNormal); float fd = dot(fn, normalize(vec3(-0.5, 0.42, 0.76))), aa = fwidth(fd) + 0.004;
      vec3 form = mix(vec3(0.20, 0.34, 0.42), vec3(0.56, 0.70, 0.74), smoothstep(0.28 - aa, 0.28 + aa, fd));
      form = mix(form, vec3(1.0), smoothstep(0.62 - aa, 0.62 + aa, fd));
      outgoingLight = mix(outgoingLight, outgoingLight * form + vec3(0.20, 0.26, 0.22) * smoothstep(0.965 - aa, 0.965 + aa, fd), swell);
      #include <opaque_fragment>`);
  };
  const full = round(flesh); full.g.visible = false; flip.add(full.g);
  const hat = fedora(0xe6dcc4, 0x12333a); hat.scale.setScalar(13); root.add(hat);
  const s = { root, body, hat, arms, face, full,
    // bend: 0 hangs straight, 1 stands on curled arms. wave: how much the arms stream about
    pose({ t = 0, bend = 0, wave = 0.3, up = 0, look = [0, 0], lid = 0, squash = 0, puff = 0 }) {
      const solid = puff > 0.001; body.visible = !solid; full.g.visible = solid;
      if (solid) { swell.value = clamp((puff - 0.24) / 0.6); full.core.scale.z = puff; full.eyes.forEach(e => e.set(look, lid)); }
      (solid ? full.arms : arms).forEach(a => {
        const p = a.m.geometry.attributes.position, o = a.p0, wob = Math.sin(t * 5 + a.ph);
        for (let i = 0; i < o.length; i += 3) {
          const x = o[i], y = o[i + 1], z = o[i + 2] * (solid ? puff : 1), f = clamp((y - 12) / 48);
          const sway = Math.sin(t * 6.5 - y * 0.13 + a.ph) * wave * f * 7, y0 = bend > 0.01 ? 26 : 12, d = Math.max(0, y - y0);
          let k = bend * 0.052 * a.dir + up * 0.05 * (0.7 + 0.3 * wob) * a.dir; if (Math.abs(k) < 1e-4) k = 1e-4;
          const th = k * d, rr = 1 / k - z;
          p.array[i] = x * (1 + bend * f * 0.55 + up * f * 0.5) + sway * (1 - bend);
          p.array[i + 1] = d ? y0 + Math.sin(th) * rr : y; p.array[i + 2] = d ? 1 / k - Math.cos(th) * rr : z;
        }
        p.needsUpdate = true; a.m.geometry.computeVertexNormals();
      });
      pupils.forEach(p => { p.position.x = p.userData.x + clamp(look[0], -1, 1) * 1.35; p.position.y = 4.6 - clamp(look[1], -1, 1) * 1.2; });
      lids.forEach((l, i) => { l.visible = lid > 0.02; l.position.y = 4.6 - 3.3 - 1.95 + lid * 6.8 * 0.55 + 0.3; l.scale.y = 0.4 + lid * 1.25; l.rotation.z = (i ? -1 : 1) * 0.16 * (lid < 0.9 ? 1 : 0); });
      flip.scale.set(1 + squash * 0.35, -(1 - squash * 0.45), 1);
    } };
  s.pose({}); return s;
}

// The rounded body. Every width is measured off the logo, so from the front the outline is the same.
function round(skin) {
  const g = group(), core = group(g), INK = 0.75, shapes = []; new T.SVGLoader().parse(MARK).paths.forEach(p => p.toShapes().forEach(s => shapes.push(s)));
  const widthAt = pts => y => { let w = 0; for (let i = 0; i < pts.length; i++) { const a = pts[i], b = pts[(i + 1) % pts.length]; if ((a.y <= y) !== (b.y <= y)) w = Math.max(w, Math.abs(a.x + (b.x - a.x) * (y - a.y) / (b.y - a.y) - 50)); } return w; };
  function hull(shape, y0, y1, rows, depth) {     // rings stacked down the body
    const w = widthAt(shape.getPoints(24)), pos = [], uv = [], idx = [], N = 72;
    for (let i = 0; i <= rows; i++) {
      const u = i / rows, y = y0 + (y1 - y0) * (0.5 - Math.cos(u * Math.PI) * 0.5), W = i && i < rows ? w(y) : 0.001;
      for (let j = 0; j <= N; j++) { const a = j / N * Math.PI * 2, x = Math.cos(a) * W; pos.push(x, y - 64, Math.sign(Math.sin(a)) * depth(x, W, y)); uv.push(j / N, u); if (i < rows && j < N) { const n = i * (N + 1) + j; idx.push(n, n + N + 1, n + 1, n + 1, n + N + 1, n + N + 2); } }
    }
    return build(pos, uv, idx);
  }
  const arc = (x, r) => r * Math.sqrt(Math.max(0, 1 - x * x / (r * r)));
  // the mantle is a round bullet with a fin either side of its tip
  mesh(hull(shapes[0], 2, 62.7, 90, (x, W) => { const r = Math.min(W * 0.8, 12.1) + (W < 12.5 ? W * 0.2 : 0) * clamp((12.5 - W) / 2), b = arc(x, Math.max(0.001, Math.min(r, W))), f = 2.6 * Math.min(1, W / 6) * Math.sqrt(Math.max(0, 1 - x * x / (W * W))); return Math.pow(Math.pow(b, 3) + Math.pow(f, 3), 1 / 3); }), skin, { in: core, ink: INK });
  mesh(hull(shapes[1], 63.7, 77.4, 40, (x, W) => arc(x, W) * 0.84), skin, { in: core, ink: INK });
  mesh(new T.CylinderGeometry(9.5, 9.5, 5, 40), flat(0x06343a), { at: [0, -0.8, 0], in: core, cast: false });
  const eyes = [-7.9, 7.9].map(x => {
    const e = group(core, [x, 4.6, 8.0]); mesh(new T.SphereGeometry(3.4, 36, 24), flat(0x03070c), { in: e, cast: false }).scale.z = 0.8; const p = mesh(new T.SphereGeometry(1.8, 24, 16), flat(0x7dffe6), { in: e, cast: false }); p.scale.z = 0.5;
    const l = mesh(new T.SphereGeometry(3.75, 36, 16, 0, Math.PI * 2, 0, Math.PI / 2), skin, { in: e, cast: false, ink: 0.3 });     // the lid, rolling down over the eye (y runs down here)
    return { set(look, lid) { const px = clamp(look[0], -1, 1) * 1.25, py = -clamp(look[1], -1, 1) * 1.1; p.position.set(px, py, 0.8 * Math.sqrt(3.4 * 3.4 - px * px - py * py) - 0.15); l.rotation.set(Math.PI + mix(1.05, -0.35, clamp(lid)), 0, (x < 0 ? 1 : -1) * 0.22 * (lid > 0.05 && lid < 0.9 ? 1 : 0)); l.scale.z = 0.86; } };
  });
  // arms: the two sides of each outline give a centre line and a thickness
  const arms = shapes.slice(2).map((s, i) => {
    const c = s.curves, cut = c.findIndex(k => k.isLineCurve || k.type === 'LineCurve'), down = c.slice(0, cut), up = c.slice(cut + 2, cut + 2 + cut), pts = [], S = 5;
    for (let k = 0; k < cut; k++) for (let j = k ? 1 : 0; j <= S; j++) { const a = down[k].getPoint(j / S), b = up[cut - 1 - k].getPoint(1 - j / S); pts.push([(a.x + b.x) / 2 - 50, (a.y + b.y) / 2 - 64, Math.max(0.25, Math.hypot(a.x - b.x, a.y - b.y) / 2)]); }
    const x0 = pts[0][0], fore = i % 2 ? 1 : -1, z0 = fore * 5.6 * Math.sqrt(Math.max(0.1, 1 - x0 * x0 / 90)), pos = [], uv = [], idx = [], N = 14, n = pts.length;
    pts.forEach((p, k) => {
      const a = pts[Math.max(0, k - 1)], b = pts[Math.min(n - 1, k + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = -(b[1] - a[1]) / l, ny = (b[0] - a[0]) / l, r = k === n - 1 ? 0.02 : p[2] * 1.12;
      for (let j = 0; j <= N; j++) { const t = j / N * Math.PI * 2; pos.push(p[0] + nx * Math.cos(t) * r, p[1] + ny * Math.cos(t) * r, z0 + Math.sin(t) * r * 1.1); uv.push(j / N, k / n); if (k < n - 1 && j < N) { const q = k * (N + 1) + j; idx.push(q, q + 1, q + N + 1, q + 1, q + N + 2, q + N + 1); } }
    });
    const geo = build(pos, uv, idx), m = mesh(geo, skin, { in: g, ink: INK * 0.8 }); m.frustumCulled = false; m.children[0].frustumCulled = false;
    return { m, p0: geo.attributes.position.array.slice(), i, ph: i * 1.7, dir: fore };
  });
  return { g, core, eyes, arms };
}

// brim, pinched crown, band
export function fedora(color, band, brim = 1) {
  const g = group(), m = toon(color, { side: T.DoubleSide });
  const crown = sculpt(lathe([[0, 0.62], [0.18, 0.66], [0.36, 0.7], [0.46, 0.66], [0.5, 0.52], [0.54, 0.2], [0.57, 0.02], [0.57, 0]].reverse(), 72), v => {
    if (v.y > 0.35) { const k = (v.y - 0.35) / 0.35; v.y -= Math.exp(-v.x * v.x * 22) * 0.2 * k; if (v.z > 0) v.x *= 1 - 0.34 * k * v.z / 0.5; }
    v.z *= 1.16;
  });
  mesh(crown, m, { in: g, ink: 0.02 });
  mesh(sculpt(lathe([[0.54, 0.02], [0.75, 0.0], [0.98 * brim, 0.05], [1.02 * brim, 0.09], [0.98 * brim, 0.03], [0.75, -0.04], [0.54, -0.03]], 80), v => { const r = Math.hypot(v.x, v.z); if (r > 0.6) { v.y += (Math.abs(v.x) / r - 0.45) * (r - 0.6) * 0.55; } v.z *= 1.16; }), m, { in: g, ink: 0.018 });
  mesh(sculpt(lathe([[0.575, 0.03], [0.585, 0.1], [0.565, 0.2], [0.55, 0.2]], 64), v => { v.z *= 1.16; }), toon(band, { side: T.DoubleSide }), { in: g });
  return g;
}
