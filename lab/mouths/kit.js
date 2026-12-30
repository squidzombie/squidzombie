// Out of the mouth: the drawing kit. One thin black line, flat colour, and the few shapes everybody is made of.
export const INK = '#141012', SW = 2.2, FPS = 24;
export const L = (a, b, t) => a + (b - a) * t, clamp = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v;
export const ss = (a, b, v) => { v = clamp((v - a) / (b - a)); return v * v * (3 - 2 * v); };
export const back = (t) => { t = clamp(t); const c = 2.2; return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2); };       // overshoots, then settles
export const ring = (t, f = 20, d = 8) => t < 0 ? 0 : Math.exp(-t * d) * Math.cos(t * f);
export const N = (v) => +v.toFixed(1);
export const st = (fill, w = SW) => `fill="${fill}" stroke="${INK}" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round"`;
export const line = (w = SW, c = INK) => `fill="none" stroke="${c}" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round"`;
export const tube = (d, color, w) => `<path d="${d}" ${line(w + SW * 2)}/><path d="${d}" ${line(w, color)}/>`;
export const at = (g, x, y, s = 1, r = 0) => `<g transform="translate(${N(x)},${N(y)}) rotate(${N(r)}) scale(${s})">${g}</g>`;
// two drawings of the same outline, and anything in between
export function morph(a, b) {
  const re = /-?\d+\.?\d*/g, A = a.match(re).map(Number), B = b.match(re).map(Number), parts = a.split(re);
  if (A.length !== B.length) throw new Error('morph: the two outlines do not match');
  return (t) => parts.map((s, i) => i < A.length ? s + N(A[i] + (B[i] - A[i]) * t) : s).join('');
}
export const hand = (x, y, ang, color, s = 1) => `<g transform="translate(${N(x)},${N(y)}) rotate(${N(ang)}) scale(${s})">${[[-9, -9, -28], [-3, -13, -9], [4, -13, 9], [10, -8, 32]].map(([a, b, r]) => `<ellipse cx="${a}" cy="${b}" rx="3.7" ry="8" transform="rotate(${r} ${a} ${b})" ${st(color)}/>`).join('')}<ellipse cx="0" cy="0" rx="10" ry="9" ${st(color)}/><ellipse cx="0.5" cy="-5" rx="8.4" ry="6" fill="${color}"/></g>`;
// an arm: shoulder to hand, with a bend in it
export function arm(sx, sy, hx, hy, color, bend = 0.25, ang = 0, hs = 1, w = 9) {
  const mx = (sx + hx) / 2 - (hy - sy) * bend, my = (sy + hy) / 2 + (hx - sx) * bend;
  return tube(`M ${N(sx)},${N(sy)} Q ${N(mx)},${N(my)} ${N(hx)},${N(hy)}`, color, w) + hand(hx, hy, ang, color, hs);
}
export function eye(x, y, r, { px = 0, py = 0, pr = r * 0.17, lid = 0, color = '#fff', bag = false, shut = false, veins = false } = {}) {
  if (shut) return `<circle cx="${N(x)}" cy="${N(y)}" r="${N(r)}" ${st(color)}/><path d="M ${N(x - r)},${N(y + 2)} q ${N(r)},${N(r * 0.5)} ${N(r * 2)},0" ${line()}/>`;
  let s = `<circle cx="${N(x)}" cy="${N(y)}" r="${N(r)}" ${st('#ffffff')}/><circle cx="${N(x + px)}" cy="${N(y + py)}" r="${N(pr)}" fill="${INK}"/>`;
  if (lid > 0.02) { const yl = y - r + 2 * r * lid, dx = Math.sqrt(Math.max(0, r * r - (yl - y) * (yl - y))); s += `<path d="M ${N(x - dx)},${N(yl)} A ${N(r)} ${N(r)} 0 ${lid > 0.5 ? 1 : 0} 1 ${N(x + dx)},${N(yl)} Z" ${st(color)}/>`; }
  if (bag) s += `<path d="M ${N(x - r * 0.7)},${N(y + r + 4)} q ${N(r * 0.7)},6 ${N(r * 1.4)},0" ${line()}/>`;
  if (veins) s += [[-1, -0.3, 0.5], [-0.9, 0.5, 0.45], [0.95, -0.35, 0.5], [0.85, 0.55, 0.4], [-0.2, -1, 0.4]].map(([a, b, l]) => `<path d="M ${N(x + a * r * 0.96)},${N(y + b * r * 0.96 / Math.hypot(a, b) * Math.hypot(a, b))} q ${N(-a * r * l * 0.5 + 3)},${N(-b * r * l * 0.4 - 2)} ${N(-a * r * l)},${N(-b * r * l)}" ${line(1.4, '#c8382e')}/>`).join('');
  return s;
}
export const shoe = (c = '#22201f') => `<path d="M -11,-15 C -16,2 -8,2 2,2 L 30,2 C 40,2 37,-9 25,-12 C 15,-14 9,-21 -11,-15 Z" ${st(c)}/>`;
// legs that walk: ph is where in the stride, amt how much of a stride
export function legs(hips, color, ph, amt, foot = shoe(), w = 9) {
  return hips.map(([hx, hy], i) => { const a = ph + i * Math.PI, fx = hx + Math.sin(a) * 34 * amt, up = Math.max(0, Math.cos(a)) * 24 * amt; return tube(`M ${hx},${hy} Q ${N((hx + fx) / 2 + 12 * amt * Math.max(0, Math.cos(a)))},${N((hy - up - 18) / 2)} ${N(fx)},${N(-up - 16)}`, color, w) + at(foot, fx, -up, 1, -up * 0.7); }).join('');
}
export const wob = (i) => { const x = Math.sin(i * 91.7) * 43758.5; return x - Math.floor(x); };
// The mouth, however far open. m: where it is and how big; inner: whoever is in there (in the owner's own coordinates).
export function gape(id, m, o, { inside = '#5e1620', tongue = '#e2767c', teeth = 'fangs' }, inner = '') {
  const { cx, cy, rx, ry, rot } = m, grow = clamp(o * 1.4) * clamp(ry / 50), n = teeth === 'fangs' ? 26 : 16, up = [], low = [];
  for (let i = 0; i < n && teeth !== 'none'; i++) {
    if (teeth === 'few' && ![2, 6, 11, 13].includes(i)) continue;
    const t = (i + 0.5) / n * Math.PI * 2, d = Math.PI / n * (teeth === 'fangs' ? 0.92 : 0.8), h = (teeth === 'fangs' ? 20 + wob(i) * 16 : 16 + wob(i) * 10) * grow, p = (a, k, hh = 0) => `${N(Math.cos(a) * (rx - hh))},${N(Math.sin(a) * (ry - hh * 1.2))}`;
    (Math.sin(t) > 0.15 ? low : up).push(teeth === 'fangs' ? `<path d="M ${p(t - d)} L ${p(t, 1, h)} L ${p(t + d)} Z" ${st('#ffffff', 2)}/>` : `<path d="M ${p(t - d)} L ${p(t - d * 0.85, 1, h)} L ${p(t + d * 0.85, 1, h)} L ${p(t + d)} Z" ${st('#ffffff', 2)}/>`);
  }
  return `<g transform="translate(${N(cx)},${N(cy)}) rotate(${N(rot)})">
    <clipPath id="${id}a"><path d="M ${N(-rx)},0 A ${N(rx)} ${N(ry)} 0 0 0 ${N(rx)},0 L ${N(rx + 900)},-2400 L ${N(-rx - 900)},-2400 Z"/></clipPath><clipPath id="${id}b"><ellipse rx="${N(rx)}" ry="${N(ry)}"/></clipPath>
    <ellipse rx="${N(rx)}" ry="${N(ry)}" ${st(inside)}/>
    <g clip-path="url(#${id}b)"><ellipse cx="${N(rx * 0.05)}" cy="${N(ry * 0.2)}" rx="${N(rx * 0.5)}" ry="${N(ry * 0.34)}" fill="rgba(0,0,0,0.32)"/><path d="M ${N(-0.62 * rx)},${N(ry)} C ${N(-0.52 * rx)},${N(0.45 * ry)} ${N(-0.1 * rx)},${N(0.4 * ry)} 0,${N(0.62 * ry)} C ${N(0.12 * rx)},${N(0.4 * ry)} ${N(0.55 * rx)},${N(0.46 * ry)} ${N(0.64 * rx)},${N(ry)} Z" ${st(tongue)}/></g>
    ${up.join('')}${inner ? `<g clip-path="url(#${id}a)"><g transform="rotate(${N(-rot)}) translate(${N(-cx)},${N(-cy)})">${inner}</g></g>` : ''}${low.join('')}
    <ellipse rx="${N(rx)}" ry="${N(ry)}" ${line()}/></g>`;
}
export const mouthAt = (c, w, o) => ({ cx: L(c.cx, w.cx, o), cy: L(c.cy, w.cy, o), rx: Math.max(2, L(c.rx, w.rx, o)), ry: Math.max(1.5, L(c.ry, w.ry, o)), rot: L(c.rot || 0, w.rot || 0, o) });
export const sweat = (pts, o) => o < 0.75 ? '' : pts.map(([x, y]) => `<path d="M ${x},${y} q -8,13 0,18 q 8,-5 0,-18 Z" ${st('#bfe6ff', 1.8)}/>`).join('');


// ---- things the acts share
export const LX = 400, ACT = 1.0;       // where the next one ends up (in the host's own units), and when an act starts
export const pulse = (u, t0, len) => Math.sin(clamp((u - t0) / len) * Math.PI);
export const strings = (pts, c = '#e9efe6') => pts.map(([x, y0, y1, b]) => `<path d="M ${N(x)},${N(y0)} Q ${N(x + b)},${N((y0 + y1) / 2)} ${N(x)},${N(y1)}" ${line(1.6, c)}/>`).join('');
export function mix(a, b, t) { const p = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)), A = p(a), B = p(b); return 'rgb(' + A.map((v, i) => Math.round(L(v, B[i], t))).join(',') + ')'; }
export const base = (p) => ({ t: 0, look: [0, 0], blink: false, ph: 0, amt: 0, act: 'idle', id: '', ...p });
// (when somebody turns round he turns about his own middle, pivot, which is not always where his feet are)
export const xf = (g, { x = 0, y = 0, rot = 0, s = 1, sx = 1, sy = 1, flip = false, origin = null, opacity = 1, pivot = 0 }) => `<g transform="translate(${N(x)},${N(y)})${origin ? ` translate(${N(origin[0] * s)},${N(origin[1] * s)})` : ''} rotate(${N(rot)})${origin ? ` translate(${N(-origin[0] * s)},${N(-origin[1] * s)})` : ''} scale(${N(s * sx * 1000) / 1000},${N(s * sy * 1000) / 1000})${flip ? ` translate(${N(pivot)},0) scale(-1,1) translate(${N(-pivot)},0)` : ''}"${opacity < 1 ? ` opacity="${N(opacity * 100) / 100}"` : ''}>${g}</g>`;
// a blob with a rough edge: fur, peel, a burst
export function rough(cx, cy, rx, ry, n, jag, seed = 1) { let d = ''; for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2, k = 1 + (i % 2 ? jag : -jag * 0.4) + (wob(i + seed * 13) - 0.5) * jag; d += (i ? 'L' : 'M') + N(cx + Math.cos(a) * rx * k) + ',' + N(cy + Math.sin(a) * ry * k) + ' '; } return d + 'Z'; }
