/* The boss: the logo itself, cut out of something thick. */
import { T, toon, flat, mesh, group, clamp, inkMat, lathe, sculpt } from './kit.js';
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
  const hat = fedora(0xe6dcc4, 0x12333a); hat.scale.setScalar(13); root.add(hat);
  const s = { root, body, hat, arms, face,
    // bend: 0 hangs straight, 1 stands on curled arms. wave: how much the arms stream about
    pose({ t = 0, bend = 0, wave = 0.3, up = 0, look = [0, 0], lid = 0, squash = 0 }) {
      arms.forEach(a => {
        const p = a.m.geometry.attributes.position, o = a.p0, wob = Math.sin(t * 5 + a.ph);
        for (let i = 0; i < o.length; i += 3) {
          const x = o[i], y = o[i + 1], z = o[i + 2], f = clamp((y - 12) / 48);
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
