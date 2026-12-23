/* The two places: the forest and the house. */
import { T, Stage, mix, rng, poly, squid, limb, tree, torn } from './paper.js';

function walker(st, x, y, z, h) {                 // the squid seen from behind, with its lantern
  const s = st.sheet({ x, y: y + h * 0.55, z, w: h * 1.3, h: h * 1.25, res: 420 / h, tone: [0.15, 0.60, 0.74], lit: 0.13, thru: 0.5, cut: 0.35, fine: 0.9, draw: g => { squid(g, x, y, h); g.lineWidth = h * 0.02; g.strokeStyle = '#808080'; g.beginPath(); g.moveTo(x + h * 0.07, y + h * 0.37); g.quadraticCurveTo(x + h * 0.31, y + h * 0.40, x + h * 0.36, y + h * 0.88); g.stroke(); } });
  const lx = x + h * 0.37, ly = y + h * 0.75, k = h;
  const l = st.sheet({ x: lx, y: ly, z: z + 0.02, w: k * 0.3, h: k * 0.4, res: 700 / h, tone: [0.2, 0.16, 0.12], lit: 0.1, casts: false, draw: g => { g.fillStyle = '#6a6a6a'; g.fillRect(lx - k * 0.052, ly - k * 0.09, k * 0.104, k * 0.02); poly(g, [[lx - k * 0.06, ly + k * 0.06], [lx + k * 0.06, ly + k * 0.06], [lx + k * 0.018, ly + k * 0.1], [lx - k * 0.018, ly + k * 0.1]]); g.fill(); for (const q of [-0.045, 0, 0.045]) g.fillRect(lx + k * (q - 0.004), ly - k * 0.08, k * 0.008, k * 0.15); g.lineWidth = k * 0.008; g.strokeStyle = '#6a6a6a'; g.beginPath(); g.arc(lx, ly + k * 0.105, k * 0.026, 0, 7); g.stroke(); } });
  const core = st.glow(k * 0.3, [3.2, 1.9, 0.85], [lx, ly - k * 0.015, z + 0.01], 1, 100 + z + 0.005), halo = st.glow(k * 3.4, [0.55, 0.27, 0.10], [lx, ly, z + 0.05], 0.75, 100 + z + 0.06);
  return { s, l, core, halo, lamp: [lx, ly, z + 0.3] };
}

export function forest() {
  const st = new Stage({ power: 5.0 }), G = -1.55, r = rng(41);
  // the last sheet: a sick, low glow behind everything
  const far = st.sheet({ z: -34, w: 92, h: 46, y: 6, res: 14, tone: [0.9, 0.95, 0.9], haze: [0.34, 0.40, 0.42], casts: false, fog: 0, draw: g => { const k = g.createRadialGradient(3, 0, 1, 3, 0, 30); k.addColorStop(0, '#a4a69a'); k.addColorStop(0.35, '#6c7470'); k.addColorStop(1, '#23292e'); g.fillStyle = k; g.fillRect(-46, -17, 92, 46); } });
  const path = z => Math.sin(z * 0.16) * 0.9 * Math.min(1, -z / 9);
  const layers = [-1.75, -3.3, -4.9, -8.0, -9.9, -12.0, -14.4, -17.2, -20.4, -24], lone = -9.9;
  layers.forEach((z, i) => {
    const D = -z, W = Math.max(9, D * 2.3), H = Math.max(6, D * 1.15), y = G + H / 2, k = Math.min(1, Math.max(0, (D - 7) / 21)), c = path(z), q = rng(100 + i * 37), clear = i < 3 ? 0.55 + D * 0.27 : 1.5 + D * 0.05;
    const body = (g, sh) => {
      torn(g, q, -W / 2 - 1, W / 2 + 1, x => { const o = Math.max(0, Math.abs(x - c) - clear * 0.55), e = Math.min(1, o / 1.2); return G - 0.30 + e * e * (3 - 2 * e) * (0.46 + Math.sin(x * 1.3 + i * 2) * 0.09) + Math.min(0.5, o * 0.05); }, y - H, 0.035);
      const n = Math.round(W / (i < 3 ? 1.55 : 1.15)); for (let j = 0; j < n; j++) { let x = (j + 0.5 + (q() - 0.5) * 0.75) / n * W - W / 2; const w = (0.16 + Math.pow(q(), 2.2) * 0.5) * (i < 2 ? 1.25 : 1); if (Math.abs(x - c) < clear + w) { if (q() < 0.5) continue; x = c + Math.sign(x - c || 1) * (clear + w + q()); } tree(g, q, x, G - 0.35, y + H / 2 + 1, w, { limbs: i < 3 ? 6 : 4, reach: 1.5 + q() * 1.6, slits: i < 6 ? 9 : 3 }); }
    };
    st.sheet({ z, y, w: W, h: H, res: Math.min(210, 2048 / W), cut: 0.9, tone: i < 3 ? [0.34, 0.36, 0.38] : [0.46, 0.47, 0.46], haze: [mix(0.10, 0.36, k), mix(0.135, 0.43, k), mix(0.18, 0.47, k)], fog: k * 0.66, thru: 0.12, draw: g => body(g) });
  });
  // the house, a long way off, and its window
  const hz = -26, hx = path(hz) + 0.2, hg = G - 0.1;
  st.sheet({ x: hx, y: hg + 2.6, z: hz, w: 9, h: 7, res: 130, tone: [0.3, 0.32, 0.34], haze: [0.2, 0.25, 0.28], fog: 0.42, casts: false, draw: g => {
    poly(g, [[hx - 1.75, hg], [hx - 1.68, hg + 2.1], [hx - 2.1, hg + 2.0], [hx - 0.12, hg + 4.25], [hx + 1.98, hg + 1.93], [hx + 1.6, hg + 2.05], [hx + 1.72, hg]]); g.fill(); poly(g, [[hx + 0.75, hg + 2.9], [hx + 0.8, hg + 4.3], [hx + 1.16, hg + 4.26], [hx + 1.12, hg + 2.6]]); g.fill();
    g.save(); g.globalCompositeOperation = 'destination-out'; g.fillRect(hx - 0.42, hg + 1.0, 0.78, 0.95); g.restore(); g.fillRect(hx - 0.06, hg + 1.0, 0.05, 0.95); g.fillRect(hx - 0.42, hg + 1.46, 0.78, 0.045);
    squid(g, hx + 0.14, hg + 0.86, 0.72); } });
  const pane = new T.Mesh(new T.PlaneGeometry(0.8, 1), new T.MeshBasicMaterial({ color: 0xffb45e })); pane.position.set(hx - 0.03, hg + 1.47, hz - 0.05); pane.renderOrder = 100 + hz - 0.05; pane.material.depthWrite = false; pane.material.transparent = true; st.scene.add(pane);
  st.glow(6.5, [0.62, 0.32, 0.12], [hx, hg + 1.45, hz + 0.1], 0.75, 100 + hz + 0.1);
  // tracing paper hung between the trees, for mist
  [-11, -15.8, -22].forEach((z, i) => st.sheet({ z, y: G + 2.6, w: -z * 2.4, h: 6.4, res: 24, casts: false, tone: [0.85, 0.9, 0.9], haze: [0.30, 0.37, 0.41], fog: 0.5, thru: 0.4, draw: g => { const k = g.createLinearGradient(0, G - 0.6, 0, G + 5.6); k.addColorStop(0, `rgba(128,128,128,${0.5 + i * 0.08})`); k.addColorStop(0.3, 'rgba(128,128,128,0.30)'); k.addColorStop(1, 'rgba(128,128,128,0)'); g.fillStyle = k; g.fillRect(-40, G - 1, 80, 8); } }));
  // the ground, where the shadows fall
  st.flat({ face: [0, 1, 0], at: [0, G, -14], w: 46, h: 29, res: 40, order: 67, tone: [0.56, 0.55, 0.50], haze: [0.13, 0.17, 0.21], fine: 0.3, draw: g => { g.fillRect(-23, -15, 46, 30); const q = rng(5); for (let i = 0; i < 900; i++) { const v = 90 + q() * 70 | 0; g.fillStyle = `rgba(${v},${v},${v},0.5)`; const x = (q() - 0.5) * 46, y = (q() - 0.5) * 29, a = q() * 7, l = 0.06 + q() * 0.2; g.beginPath(); g.ellipse(x, y, l, l * 0.3, a, 0, 7); g.fill(); } } });
  // Nobody is here. Only the shadow is.
  const who = (x, z, h, tilt) => st.sheet({ x, y: G + h * 0.5, z, w: h * 0.9, h: h * 1.1, res: 90, draw: () => {}, shadow: g => squid(g, x, G - 0.02, h, { tilt, joined: true }) });
  who(0.22, -5.15, 0.6, 0.03);
  const w = walker(st, 0.12, G + 0.02, -6.4, 1.12);
  return { st, w, cam: { at: [0, -0.35, 0.4], to: [0.1, -0.42, -8], fov: 40 } };
}

export function house() {
  const st = new Stage({ power: 5.6, haze: [0.075, 0.095, 0.12] }), F = -1.6, C = 2.05, X = 3.3, B = -9.2, r = rng(9);
  const cold = [0.075, 0.095, 0.12];
  // outside the back window
  st.sheet({ z: B - 2.2, w: 12, h: 6, res: 60, casts: false, tone: [0.9, 0.95, 0.95], haze: [0.34, 0.41, 0.46], draw: g => { g.fillStyle = '#767c7c'; g.fillRect(-6, -3, 12, 6); } });
  st.sheet({ z: B - 1.2, w: 12, h: 6, res: 110, casts: false, tone: [0.3, 0.32, 0.34], haze: [0.16, 0.2, 0.24], draw: g => { const q = rng(61); for (let i = 0; i < 17; i++) tree(g, q, -5.5 + i * 0.68 + q() * 0.4, -3, 3.4, 0.10 + q() * 0.16, { limbs: 4, reach: 1.1, slits: 0 }); } });
  // the back wall: paper, damp, frames, a window, a door that is not shut
  const win = [-2.4, 0.42, 0.62, 0.86], door = [2.55, F, 1.05, 2.45];
  st.sheet({ z: B, y: (F + C) / 2, w: X * 2, h: C - F, res: 300, tone: [0.52, 0.50, 0.42], haze: cold, casts: false, fine: 0.5, draw: g => {
    g.fillStyle = '#7d7d7d'; g.fillRect(-X, F, X * 2, C - F);
    for (let x = -X; x < X; x += 0.44) { g.fillStyle = 'rgba(70,70,70,0.30)'; g.fillRect(x, F, 0.2, 5); for (let y = F + 0.9, k = 0; y < C; y += 0.42, k++) { const cx = x + 0.32 + (k % 2) * 0.0, q = 0.105; g.fillStyle = 'rgba(52,52,52,0.62)'; g.beginPath(); g.moveTo(cx, y + q * 1.5); g.bezierCurveTo(cx + q, y + q * 0.6, cx + q * 0.7, y - q * 0.4, cx, y - q * 1.2); g.bezierCurveTo(cx - q * 0.7, y - q * 0.4, cx - q, y + q * 0.6, cx, y + q * 1.5); g.fill(); g.lineWidth = 0.012; g.strokeStyle = 'rgba(52,52,52,0.62)'; for (const s of [-1, 1]) { g.beginPath(); g.moveTo(cx, y - q * 1.1); g.quadraticCurveTo(cx + s * q * 0.4, y - q * 2.2, cx + s * q * 1.5, y - q * 1.7); g.stroke(); } } }
    const damp = (x, y, a, b) => { const k = g.createRadialGradient(x, y, 0, x, y, a); k.addColorStop(0, `rgba(25,22,18,${b})`); k.addColorStop(0.75, `rgba(25,22,18,${b * 0.55})`); k.addColorStop(0.86, `rgba(20,16,12,${b * 0.9})`); k.addColorStop(1, 'rgba(25,22,18,0)'); g.fillStyle = k; g.fillRect(x - a, y - a, a * 2, a * 2); }; damp(-0.9, C, 1.1, 0.5); damp(0.7, C + 0.2, 0.9, 0.4); damp(-3.2, F + 1, 1.2, 0.5); damp(3.1, C, 1, 0.5);
    // paper hanging off in strips
    for (const [x, y, w, l] of [[-0.62, C, 0.3, 1.05], [1.2, C, 0.24, 0.72], [-2.95, C, 0.34, 1.5]]) { g.fillStyle = '#3d3a35'; const q = rng(Math.round(l * 100)); const p = [[x - w, y]]; for (let k = 0; k <= 12; k++) p.push([x - w + k * 0.02 + q() * 0.04, y - l * k / 12]); for (let k = 12; k >= 0; k--) p.push([x + w * (1 - k / 13) + q() * 0.05, y - l * k / 12]); poly(g, p); g.fill(); }
    g.fillStyle = '#4c4a45'; g.fillRect(-X, F, X * 2, 0.78); g.fillStyle = '#5c5a54'; g.fillRect(-X, F + 0.78, X * 2, 0.06); for (let x = -X; x < X; x += 0.36) { g.fillStyle = '#3f3d39'; g.fillRect(x, F + 0.12, 0.02, 0.62); }
    g.save(); g.globalCompositeOperation = 'destination-out'; g.fillRect(win[0] - win[2], win[1] - win[3], win[2] * 2, win[3] * 2); g.fillRect(door[0] - door[2] / 2, door[1], door[2], door[3]); g.restore();
  } });
  st.sheet({ x: win[0], y: win[1], z: B + 0.06, w: 1.7, h: 2.2, res: 260, casts: false, tone: [0.36, 0.33, 0.28], haze: cold, draw: g => { g.fillRect(win[0] - 0.75, win[1] - 1.02, 1.5, 2.0); g.save(); g.globalCompositeOperation = 'destination-out'; g.fillRect(win[0] - 0.62, win[1] - 0.86, 1.24, 1.72); g.restore(); g.fillRect(win[0] - 0.03, win[1] - 0.9, 0.06, 1.8); g.fillRect(win[0] - 0.65, win[1] + 0.08, 1.3, 0.05); } });
  // beyond the door: dark
  st.sheet({ x: door[0], y: F + 1.0, z: B - 0.5, w: 1.6, h: 3.6, res: 60, casts: false, tone: [0.05, 0.05, 0.055], haze: [0.02, 0.02, 0.025], draw: g => g.fillRect(door[0] - 0.8, F - 1, 1.6, 4) });
  st.sheet({ x: door[0], y: F + 1.28, z: B + 0.05, w: 1.6, h: 2.8, res: 220, casts: false, tone: [0.36, 0.33, 0.28], haze: cold, draw: g => { g.fillRect(door[0] - 0.66, F, 1.32, 2.6); g.save(); g.globalCompositeOperation = 'destination-out'; g.fillRect(door[0] - 0.52, F - 0.1, 1.04, 2.55); g.restore(); poly(g, [[door[0] - 0.52, F], [door[0] - 0.52, F + 2.45], [door[0] + 0.16, F + 2.3], [door[0] + 0.16, F + 0.1]]); g.fill(); g.save(); g.globalCompositeOperation = 'source-atop'; g.fillStyle = '#5a5a5a'; for (const [a, b] of [[0.2, 0.95], [1.25, 2.1]]) { poly(g, [[door[0] - 0.42, F + a], [door[0] - 0.42, F + b], [door[0] + 0.06, F + b - 0.03], [door[0] + 0.06, F + a + 0.03]]); g.fill(); } g.restore(); g.fillStyle = '#b0b0b0'; g.beginPath(); g.arc(door[0] + 0.08, F + 1.12, 0.035, 0, 7); g.fill(); } });
  // the family, with someone neatly taken out of every picture
  [[-0.62, 1.12, 0.62, 0.5, [[-0.16, 0.34, 0], [0.13, 0.30, 1]]], [0.28, 1.22, 0.46, 0.62, [[0, 0.44, 1]]], [1.02, 1.08, 0.6, 0.46, [[-0.17, 0.27, 0], [0.02, 0.32, 1], [0.18, 0.24, 0]]], [-0.2, 0.44, 0.42, 0.42, [[-0.08, 0.28, 1], [0.1, 0.24, 0]]], [0.66, 0.42, 0.74, 0.44, [[-0.24, 0.26, 0], [-0.08, 0.3, 0], [0.09, 0.28, 1], [0.25, 0.25, 0]]]].forEach(([X0, y, w, h, who], i) => { const x = X0 - 0.42, a = [0.02, -0.03, 0.015, 0.05, -0.015][i];
    st.sheet({ x, y, z: B + 0.12, w: w + 0.3, h: h + 0.3, res: 420, casts: false, tone: [0.62, 0.57, 0.47], haze: cold, draw: g => { g.translate(x, y); g.rotate(a); g.fillStyle = '#35312b'; g.fillRect(-w / 2 - 0.05, -h / 2 - 0.05, w + 0.1, h + 0.1); g.fillStyle = '#a29f95'; g.fillRect(-w / 2, -h / 2, w, h); g.fillStyle = '#918e86'; g.fillRect(-w / 2 + 0.03, -h / 2 + 0.03, w - 0.06, h - 0.06); who.forEach(([px, ph, cut]) => { if (cut) return; g.fillStyle = '#4e4b45'; squid(g, px, -h / 2 + 0.035, ph, { eyes: true }); }); g.globalCompositeOperation = 'destination-out'; who.forEach(([px, ph, cut]) => { if (cut) squid(g, px, -h / 2 + 0.035, ph, { joined: true }); }); g.globalCompositeOperation = 'destination-over'; g.fillStyle = '#040404'; g.fillRect(-w / 2, -h / 2, w, h); } }); });
  // the shell of the room
  const boards = (g, W, H, n, v) => { for (let i = 0; i < n; i++) { const c = v + r() * 26 | 0; g.fillStyle = `rgb(${c},${c},${c})`; g.fillRect(-W / 2 + i * W / n, -H / 2, W / n - 0.018, H); g.fillStyle = 'rgba(30,30,30,0.35)'; for (let k = 0; k < 4; k++) g.fillRect(-W / 2 + (i + r()) * W / n, -H / 2 + r() * H, 0.008, 0.4 + r()); } };
  const D = 9.4, mz = B + D / 2;
  st.flat({ face: [0, 1, 0], at: [0, F, mz], w: X * 2, h: D, res: 150, order: 91, tone: [0.44, 0.37, 0.28], haze: cold, draw: g => { g.fillStyle = '#1c1c1c'; g.fillRect(-X, -D, X * 2, D * 2); boards(g, X * 2, D, 17, 96); const q = rng(8); for (let i = 0; i < 46; i++) { const x = (q() - 0.5) * X * 2, y = (q() - 0.5) * D, a = q() * 7, l = 0.05 + q() * q() * 0.3; if (Math.abs(x) < 1 && q() < 0.7) continue; g.save(); g.translate(x, y); g.rotate(a); g.fillStyle = 'rgba(12,10,8,0.6)'; g.fillRect(-l + 0.02, -l * 0.5 - 0.02, l * 2, l); const v = 110 + q() * 60 | 0; g.fillStyle = `rgb(${v},${v},${v})`; poly(g, [[-l, -l * 0.5], [l * (0.6 + q() * 0.4), -l * 0.4], [l, l * 0.5 * q()], [-l * 0.3, l * 0.55]]); g.fill(); g.restore(); } } });
  st.flat({ face: [0, -1, 0], at: [0, C, mz], w: X * 2, h: D, res: 70, order: 91, tone: [0.36, 0.34, 0.3], haze: [0.05, 0.06, 0.08], draw: g => { g.fillStyle = '#141414'; g.fillRect(-X, -D, X * 2, D * 2); boards(g, X * 2, D, 9, 84); } });
  for (const s of [-1, 1]) st.flat({ face: [-s, 0, 0], at: [s * X, (F + C) / 2, mz], w: D, h: C - F, res: 110, order: 91, tone: [0.44, 0.42, 0.36], haze: [0.055, 0.07, 0.09], draw: g => { const y = -(C - F) / 2; g.fillStyle = '#7a7a7a'; g.fillRect(-D / 2, y, D, C - F); for (let x = -D / 2; x < D / 2; x += 0.44) { g.fillStyle = 'rgba(70,70,70,0.32)'; g.fillRect(x, y, 0.2, 5); } { const q = rng(s + 20); for (let i = 0; i < 9; i++) { const x = (q() - 0.5) * D, a = 0.5 + q() * 0.9, Y = q() < 0.6 ? y + 3.65 : y + 0.8, k = g.createRadialGradient(x, Y, 0, x, Y, a); k.addColorStop(0, 'rgba(20,17,14,0.55)'); k.addColorStop(0.8, 'rgba(20,17,14,0.3)'); k.addColorStop(0.88, 'rgba(14,11,9,0.55)'); k.addColorStop(1, 'rgba(20,17,14,0)'); g.fillStyle = k; g.fillRect(x - a, Y - a, a * 2, a * 2); }
    for (let i = 0; i < 5; i++) { const x = (i + 0.2 + q() * 0.6) / 5 * D - D / 2, w = 0.12 + q() * 0.22, l = 0.6 + q() * 1.7, p = [[x - w, y + 3.65]]; for (let k = 0; k <= 10; k++) p.push([x - w + k * 0.02 + q() * 0.05, y + 3.65 - l * k / 10]); for (let k = 10; k >= 0; k--) p.push([x + w * (1 - k / 11) + q() * 0.06, y + 3.65 - l * k / 10]); g.fillStyle = '#2f2c28'; poly(g, p); g.fill(); } }
    g.fillStyle = '#4c4a45'; g.fillRect(-D / 2, y, D, 0.78); g.fillStyle = '#5c5a54'; g.fillRect(-D / 2, y + 0.78, D, 0.06); } });
  // a chair, turned to face the door. It is empty.
  const cx = 0.72, cz = -7.0, chair = g => { const t = 0.075; for (const s of [-1, 1]) { poly(g, [[cx + s * 0.36, F], [cx + s * 0.36 + t * 0.7 * -s, F], [cx + s * 0.33 - t * s, F + 2.02], [cx + s * 0.33, F + 2.08]]); g.fill(); g.fillRect(cx + s * 0.4 - 0.04, F - 0.02, 0.075, 0.92); } g.beginPath(); g.moveTo(cx - 0.35, F + 1.98); g.quadraticCurveTo(cx, F + 2.24, cx + 0.35, F + 1.98); g.lineTo(cx + 0.33, F + 1.74); g.quadraticCurveTo(cx, F + 1.92, cx - 0.33, F + 1.74); g.closePath(); g.fill(); for (const q of [-0.19, -0.065, 0.065, 0.19]) g.fillRect(cx + q - 0.022, F + 0.9, 0.044, 0.95); poly(g, [[cx - 0.46, F + 0.82], [cx + 0.46, F + 0.82], [cx + 0.36, F + 0.98], [cx - 0.36, F + 0.98]]); g.fill(); g.fillRect(cx - 0.4, F + 0.42, 0.8, 0.05); };
  st.sheet({ x: cx, y: F + 1.5, z: cz, w: 2.2, h: 3.2, res: 260, tone: [0.40, 0.33, 0.25], haze: cold, draw: chair, shadow: g => { chair(g); squid(g, cx - 0.02, F + 0.12, 2.3, { joined: true, tilt: 0.06, long: 1.12 }); } });
  // the table, laid for two
  const tx = -1.35, tz = -6.1, ty = F + 0.86;
  st.sheet({ x: tx, y: F + 0.5, z: tz + 0.52, w: 2.9, h: 1.3, res: 220, tone: [0.38, 0.31, 0.24], haze: cold, draw: g => { g.fillRect(tx - 1.2, ty - 0.15, 2.4, 0.15); for (const s of [-1, 1]) { poly(g, [[tx + s * 1.1, ty - 0.1], [tx + s * 0.94, ty - 0.1], [tx + s * 0.99, F], [tx + s * 1.06, F]]); g.fill(); } } });
  st.flat({ face: [0, 1, 0], at: [tx, ty, tz], w: 2.44, h: 1.06, res: 420, order: 100 + tz - 0.3, tone: [0.46, 0.38, 0.29], haze: cold, draw: g => { g.fillStyle = '#7a7a7a'; g.fillRect(-1.22, -0.53, 2.44, 1.06); for (const x of [-0.6, 0.55]) { g.fillStyle = '#3c3c3c'; g.beginPath(); g.arc(x + 0.015, -0.03, 0.25, 0, 7); g.fill(); g.fillStyle = '#e6e2d6'; g.beginPath(); g.arc(x, 0, 0.24, 0, 7); g.fill(); g.fillStyle = '#c0bcb0'; g.beginPath(); g.arc(x, 0, 0.16, 0, 7); g.fill(); g.fillStyle = '#d6d2c8'; g.fillRect(x - 0.36, -0.2, 0.022, 0.4); g.fillRect(x + 0.33, -0.2, 0.026, 0.4); } } });
  for (const x of [-0.98, 0.17]) st.sheet({ x: tx + x, y: ty + 0.14, z: tz - 0.2, w: 0.4, h: 0.4, res: 500, tone: [0.66, 0.62, 0.53], haze: cold, draw: g => { const a = tx + x; poly(g, [[a - 0.07, ty], [a + 0.07, ty], [a + 0.095, ty + 0.19], [a - 0.095, ty + 0.19]]); g.fill(); g.lineWidth = 0.022; g.strokeStyle = '#808080'; g.beginPath(); g.arc(a + 0.105, ty + 0.11, 0.045, -1.5, 1.5); g.stroke(); } });
  // the doorway we are standing in
  st.sheet({ z: -1.35, y: 0.2, w: 7, h: 5, res: 170, casts: false, tone: [0.12, 0.12, 0.13], haze: [0.06, 0.075, 0.095], thru: 0.05, draw: g => { g.fillRect(-3.5, -2.4, 7, 5); g.save(); g.globalCompositeOperation = 'destination-out'; const q = rng(3), p = []; for (let y = -2.5; y < 1.02; y += 0.05) p.push([-1.4 + (q() - 0.5) * 0.018 - (y > 0.4 && y < 0.7 ? 0.05 : 0), y]); for (let x = -1.38; x < 1.4; x += 0.05) p.push([x, 1.03 + (q() - 0.5) * 0.018]); for (let y = 1.02; y > -2.5; y -= 0.05) p.push([1.42 + (q() - 0.5) * 0.018, y]); poly(g, p); g.fill(); g.restore(); } });
  const w = walker(st, -0.78, F + 0.02, -3.7, 1.25);
  return { st, w, cam: { at: [0.05, 0.22, 1.0], to: [0.1, -0.16, -8], fov: 40 } };
}
