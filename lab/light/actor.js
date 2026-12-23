/* The squid and its lantern. It is redrawn twelve times a second, and its shadow is drawn
   separately, from whatever moment it is told to be in. */
import { puppet, poly } from './paper.js';
export class Actor {
  constructor(st, h) {
    this.st = st; this.h = h; const W = h * 1.5, H = h * 1.36;
    this.body = st.sheet({ x: 0, y: h * 0.56, z: 0, w: W, h: H, res: 380 / h, tone: [0.50, 0.435, 0.52], haze: [0.36, 0.34, 0.38], lit: 0.105, thru: 0.5, cut: 0.35, fine: 0.9, draw: () => {}, shadow: () => {} });
    const k = h, L = g => { g.fillStyle = '#6a6a6a'; g.fillRect(-k * 0.052, -k * 0.09, k * 0.104, k * 0.02); poly(g, [[-k * 0.06, k * 0.06], [k * 0.06, k * 0.06], [k * 0.018, k * 0.1], [-k * 0.018, k * 0.1]]); g.fill(); for (const q of [-0.045, 0, 0.045]) g.fillRect(k * (q - 0.004), -k * 0.08, k * 0.008, k * 0.15); g.lineWidth = k * 0.008; g.strokeStyle = '#6a6a6a'; g.beginPath(); g.arc(0, k * 0.105, k * 0.026, 0, 7); g.stroke(); };
    this.lantern = st.sheet({ z: 0, w: k * 0.3, h: k * 0.4, res: 600 / h, tone: [0.2, 0.16, 0.12], lit: 0.1, casts: false, draw: L });
    this.core = st.glow(k * 0.3, [3.2, 1.9, 0.85], [0, 0, 0]); this.halo = st.glow(k * 3.4, [0.55, 0.27, 0.10], [0, 0, 0], 0.75); this.key = '';
  }
  show(v) { this.body.m.visible = v; if (!v) this.lantern.m.visible = this.core.visible = this.halo.visible = false; }
  // hold: 0 the lantern is not there, 1 held up
  set({ x, y, z, step = 0, amp = 0, eyes = false, lid = 0, tilt = 0, turn = 1, hold = 1, glow = 1, hang = 0, shade = step, shadeAmp = amp, shadeTilt = tilt, casts = true }) {
    const h = this.h, q = v => Math.round(v * 24) / 24, sway = Math.sin(step) * 0.02 * amp, lx = h * (0.36 + sway), ly = h * (0.75 + Math.abs(sway) * 0.6);
    this.show(true); const key = [q(step), q(amp), eyes, lid, q(tilt), hold > 0.02, q(hang), q(shade), q(shadeTilt), casts].join();
    if (key !== this.key) {
      this.key = key; const arm = g => { if (hold <= 0.02) return; g.lineWidth = h * 0.02; g.strokeStyle = '#808080'; g.beginPath(); g.moveTo(h * 0.07, h * 0.37); g.quadraticCurveTo(h * 0.31, h * 0.40, lx, ly + h * 0.13); g.stroke(); };
      this.body.paint(g => { puppet(g, h, { step, amp, eyes, lid, tilt, hang }); arm(g); }, g => { if (casts) { puppet(g, h, { step: shade, amp: shadeAmp, tilt: shadeTilt, joined: true, hang }); arm(g); } });
    }
    this.body.move(x, y, z); this.body.m.scale.x = Math.abs(turn) < 0.03 ? 0.03 : turn; this.body.w = h * 1.5 * Math.max(0.03, Math.abs(turn));
    const on = hold > 0.02; for (const m of [this.lantern.m, this.core, this.halo]) m.visible = on;
    this.hang(x + lx * Math.sign(turn), y + ly, z, glow); return [x + lx * Math.sign(turn), y + ly, z + 0.3];
  }
  // the lantern alone
  hang(x, y, z, glow = 1, size = 1) {
    this.lantern.move(x, y, z + 0.02); this.lantern.m.scale.setScalar(size); this.core.position.set(x, y - this.h * 0.015 * size, z + 0.01); this.core.renderOrder = 100 + z + 0.015; this.halo.position.set(x, y, z + 0.05); this.halo.renderOrder = 100 + z - 0.01; this.core.scale.setScalar(size); this.halo.scale.setScalar(size);
    this.core.material.uniforms.k.value = glow; this.halo.material.uniforms.k.value = glow * 0.75;
  }
}
