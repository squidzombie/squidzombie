// Out of the mouth: a loop of creatures, each one coming out of the last one's mouth. The camera never moves,
// and nobody comes out the same way twice: every character has his own way of producing the next.
// Everything on screen is a function of the time, so any moment can be asked for; it is drawn 24 times a second,
// the way television cartoons are.
const INK = '#141012', SW = 2.2, FPS = 24;
const L = (a, b, t) => a + (b - a) * t, clamp = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v;
const ss = (a, b, v) => { v = clamp((v - a) / (b - a)); return v * v * (3 - 2 * v); };
const back = (t) => { t = clamp(t); const c = 2.2; return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2); };       // overshoots, then settles
const ring = (t, f = 20, d = 8) => t < 0 ? 0 : Math.exp(-t * d) * Math.cos(t * f);
const N = (v) => +v.toFixed(1);
const st = (fill, w = SW) => `fill="${fill}" stroke="${INK}" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round"`;
const line = (w = SW, c = INK) => `fill="none" stroke="${c}" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round"`;
const tube = (d, color, w) => `<path d="${d}" ${line(w + SW * 2)}/><path d="${d}" ${line(w, color)}/>`;
const at = (g, x, y, s = 1, r = 0) => `<g transform="translate(${N(x)},${N(y)}) rotate(${N(r)}) scale(${s})">${g}</g>`;
// two drawings of the same outline, and anything in between
function morph(a, b) {
  const re = /-?\d+\.?\d*/g, A = a.match(re).map(Number), B = b.match(re).map(Number), parts = a.split(re);
  if (A.length !== B.length) throw new Error('morph: the two outlines do not match');
  return (t) => parts.map((s, i) => i < A.length ? s + N(A[i] + (B[i] - A[i]) * t) : s).join('');
}
const hand = (x, y, ang, color, s = 1) => `<g transform="translate(${N(x)},${N(y)}) rotate(${N(ang)}) scale(${s})">${[[-9, -9, -28], [-3, -13, -9], [4, -13, 9], [10, -8, 32]].map(([a, b, r]) => `<ellipse cx="${a}" cy="${b}" rx="3.7" ry="8" transform="rotate(${r} ${a} ${b})" ${st(color)}/>`).join('')}<ellipse cx="0" cy="0" rx="10" ry="9" ${st(color)}/><ellipse cx="0.5" cy="-5" rx="8.4" ry="6" fill="${color}"/></g>`;
// an arm: shoulder to hand, with a bend in it
function arm(sx, sy, hx, hy, color, bend = 0.25, ang = 0, hs = 1, w = 9) {
  const mx = (sx + hx) / 2 - (hy - sy) * bend, my = (sy + hy) / 2 + (hx - sx) * bend;
  return tube(`M ${N(sx)},${N(sy)} Q ${N(mx)},${N(my)} ${N(hx)},${N(hy)}`, color, w) + hand(hx, hy, ang, color, hs);
}
function eye(x, y, r, { px = 0, py = 0, pr = r * 0.17, lid = 0, color = '#fff', bag = false, shut = false, veins = false } = {}) {
  if (shut) return `<circle cx="${N(x)}" cy="${N(y)}" r="${N(r)}" ${st(color)}/><path d="M ${N(x - r)},${N(y + 2)} q ${N(r)},${N(r * 0.5)} ${N(r * 2)},0" ${line()}/>`;
  let s = `<circle cx="${N(x)}" cy="${N(y)}" r="${N(r)}" ${st('#ffffff')}/><circle cx="${N(x + px)}" cy="${N(y + py)}" r="${N(pr)}" fill="${INK}"/>`;
  if (lid > 0.02) { const yl = y - r + 2 * r * lid, dx = Math.sqrt(Math.max(0, r * r - (yl - y) * (yl - y))); s += `<path d="M ${N(x - dx)},${N(yl)} A ${N(r)} ${N(r)} 0 ${lid > 0.5 ? 1 : 0} 1 ${N(x + dx)},${N(yl)} Z" ${st(color)}/>`; }
  if (bag) s += `<path d="M ${N(x - r * 0.7)},${N(y + r + 4)} q ${N(r * 0.7)},6 ${N(r * 1.4)},0" ${line()}/>`;
  if (veins) s += [[-1, -0.3, 0.5], [-0.9, 0.5, 0.45], [0.95, -0.35, 0.5], [0.85, 0.55, 0.4], [-0.2, -1, 0.4]].map(([a, b, l]) => `<path d="M ${N(x + a * r * 0.96)},${N(y + b * r * 0.96 / Math.hypot(a, b) * Math.hypot(a, b))} q ${N(-a * r * l * 0.5 + 3)},${N(-b * r * l * 0.4 - 2)} ${N(-a * r * l)},${N(-b * r * l)}" ${line(1.4, '#c8382e')}/>`).join('');
  return s;
}
const shoe = (c = '#22201f') => `<path d="M -11,-15 C -16,2 -8,2 2,2 L 30,2 C 40,2 37,-9 25,-12 C 15,-14 9,-21 -11,-15 Z" ${st(c)}/>`;
// legs that walk: ph is where in the stride, amt how much of a stride
function legs(hips, color, ph, amt, foot = shoe(), w = 9) {
  return hips.map(([hx, hy], i) => { const a = ph + i * Math.PI, fx = hx + Math.sin(a) * 34 * amt, up = Math.max(0, Math.cos(a)) * 24 * amt; return tube(`M ${hx},${hy} Q ${N((hx + fx) / 2 + 12 * amt * Math.max(0, Math.cos(a)))},${N((hy - up - 18) / 2)} ${N(fx)},${N(-up - 16)}`, color, w) + at(foot, fx, -up, 1, -up * 0.7); }).join('');
}
const wob = (i) => { const x = Math.sin(i * 91.7) * 43758.5; return x - Math.floor(x); };
// The mouth, however far open. m: where it is and how big; inner: whoever is in there (in the owner's own coordinates).
function gape(id, m, o, { inside = '#5e1620', tongue = '#e2767c', teeth = 'fangs' }, inner = '') {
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
const mouthAt = (c, w, o) => ({ cx: L(c.cx, w.cx, o), cy: L(c.cy, w.cy, o), rx: Math.max(2, L(c.rx, w.rx, o)), ry: Math.max(1.5, L(c.ry, w.ry, o)), rot: L(c.rot || 0, w.rot || 0, o) });
const sweat = (pts, o) => o < 0.75 ? '' : pts.map(([x, y]) => `<path d="M ${x},${y} q -8,13 0,18 q 8,-5 0,-18 Z" ${st('#bfe6ff', 1.8)}/>`).join('');

// ---------------------------------------------------------------- the cast
// Each is three things: how he is drawn (draw), how he produces the next one (emit), and how he leaves (leave).
// draw(p): t (his own clock), look [x, y], blink, ph and amt (walking), act, and whatever his own tricks need.
// emit(u): at u seconds into his turn, returns { me: extra pose for himself, g: the guest (where, how big, how
// clipped, how posed) or null, under / over: drawings that go behind and in front of the guest }, all in his own
// coordinates (his feet are 0,0). The guest must end standing at LX, 0, full size, by the time the act is over.
const LX = 400, ACT = 1.0, DONE = 6.2;
const pulse = (u, t0, len) => Math.sin(clamp((u - t0) / len) * Math.PI);
const strings = (pts) => pts.map(([x, y0, y1, b]) => `<path d="M ${N(x)},${N(y0)} Q ${N(x + b)},${N((y0 + y1) / 2)} ${N(x)},${N(y1)}" ${line(1.6, '#e9efe6')}/>`).join('');

// A mailbox. Nineteen years on the job.
const BLUE = '#4f8fe6';
const boxShape = morph('M -72,-120 C -74,-180 -76,-240 -77,-300 C -78,-340 -78,-372 -75,-400 C -71,-452 -41,-475 0,-475 C 45,-475 73,-451 77,-398 C 79,-370 80,-336 79,-300 C 79,-240 77,-180 74,-120 C 40,-113 -40,-113 -72,-120 Z',
                       'M -72,-120 C -78,-200 -74,-262 -66,-300 C -110,-330 -128,-420 -116,-520 C -104,-640 -40,-702 44,-690 C 130,-678 176,-590 166,-480 C 158,-390 120,-336 82,-312 C 80,-250 78,-190 74,-120 C 40,-113 -40,-113 -72,-120 Z');
const cup = (x, y, r = 0) => `<g transform="translate(${N(x)},${N(y)}) rotate(${N(r)})"><path d="M -13,-30 L 13,-30 L 10,12 L -10,12 Z" ${st('#ffffff')}/><path d="M -12,-16 L 12,-16 L 11,-1 L -11,-1 Z" ${st('#b9855a')}/><path d="M -16,-36 h 32 v 7 h -32 Z" ${st('#ffffff')}/></g>`;
const mailbox = {
  name: 'mailbox', leave: 'walk',
  draw(p) {
    const e = p.eyes || 0, slot = p.slot || 0, bulge = p.bulge || 0, sip = p.act === 'idle' ? ss(0.2, 0.45, p.t) * (1 - ss(0.7, 0.92, p.t)) : p.sip || 0, swing = Math.sin(p.ph) * 26 * p.amt, lx = p.look[0] * 8, ly = p.look[1] * 7;
    const ry = L(6, 60, slot), rx = L(54, 62, slot), lift = 150 * bulge, er = 1 + 0.5 * e;
    const E = (x, y, r) => eye(x - 30 * bulge, y - lift - 10 * e, r * er, { px: L(6 + lx, 2, e), py: L(6 + ly, 9, e), pr: L(4.3, 3, e), lid: L(0.42, 0, clamp(e * 2.5)), color: BLUE, bag: e < 0.3, shut: p.blink && e < 0.1, veins: e > 0.55 });
    const hx = L(128, 74, sip) + swing * 0.6, hy = L(-278, -332, sip);
    return `${legs([[-30, -122], [28, -122]], '#39425a', p.ph, p.amt)}
      ${p.hands ? arm(-73, -300, p.hands[0][0], p.hands[0][1], BLUE, -0.2, p.hands[0][2] || 150) : arm(-73, -300, L(-99, -60, e) - swing, L(-192, -236, e), BLUE, L(-0.3, 0.35, e), L(176, 90, e))}
      <path d="M -76,-330 L -80,-424" ${line(5)}/><path d="M -80,-426 L -122,-430 L -124,-400 L -81,-396 Z" ${st('#e2463c')}/>
      ${p.bump ? `<ellipse cx="${N(76 + p.bump.r * 0.25)}" cy="${N(p.bump.y)}" rx="${N(p.bump.r * 0.75)}" ry="${N(p.bump.r)}" ${st(BLUE)}/>` : ''}
      <path d="${boxShape(bulge)}" ${st(BLUE)}/>
      <path d="M -73,-168 C -30,-161 40,-161 75,-168" ${line()}/>
      <path d="M -46,-292 L 18,-294 L 19,-252 L -45,-250 Z" ${st('#ffffff')}/><path d="M -36,-280 q 10,-5 20,0 t 22,0" ${line(1.8)}/><path d="M -36,-266 q 10,-5 20,0 t 12,0" ${line(1.8)}/>
      ${E(-10, -412, 25)}${E(38, -410, 24)}${e > 0.4 ? `<path d="M ${N(-44 - 30 * bulge)},${N(-462 - lift - 26 * e)} q 16,-12 34,-6" ${line(3)}/><path d="M ${N(22 - 30 * bulge)},${N(-466 - lift - 26 * e)} q 18,-8 36,4" ${line(3)}/>` : ''}
      ${slot < 0.03 ? `<path d="M -46,-352 C -10,-349 30,-349 62,-353 L 62,-341 C 30,-338 -10,-338 -46,-341 Z" ${st('#1d1a1c')}/><path d="M -54,-340 q 4,-8 8,-12" ${line()}/><path d="M 70,-341 q -3,-8 -8,-12" ${line()}/>`
        : `<ellipse cx="8" cy="-346" rx="${N(rx)}" ry="${N(ry)}" ${st('#1d1a1c')}/><path d="M ${N(-rx)},-346 q -10,-3 -16,-12" ${line(1.8)}/><path d="M ${N(-rx - 2)},-340 q -10,3 -14,12" ${line(1.8)}/><path d="M ${N(16 + rx)},-346 q 10,-3 16,-12" ${line(1.8)}/><path d="M ${N(18 + rx)},-340 q 10,3 14,12" ${line(1.8)}/>`}
      ${p.hands ? arm(75, -300, p.hands[1][0], p.hands[1][1], BLUE, 0.2, p.hands[1][2] || 210) : arm(60, -288, hx, hy, BLUE, 0.28, 40, 0.95) + cup(hx + 6, hy - 22, L(6, -60, sip))}`;
  },
  // He posts the tooth: out through the slot, feet first, like a letter. It catches by the headband.
  emit(u) {
    const knock = pulse(u, 1.1, 0.16) + pulse(u, 1.5, 0.16), lumpT = ss(1.9, 2.7, u), out = ss(2.9, 4.35, u), hang = u > 4.35 && u < 5.0, gone = u >= 5.0, sc = 0.6;
    const pass = out * (1 - out) * 4, crown = ss(0.55, 0.95, out) * (u < 5.0 ? 1 : 0), cough = pulse(u, 4.95, 0.3);
    const slot = Math.max(ss(2.6, 2.95, u) * 0.16 + crown * 0.5 * (hang ? 0.75 + 0.08 * Math.sin(u * 30) : 1), cough * 0.75) * (1 - ss(5.25, 5.5, u));
    const me = { slot, bulge: crown * 0.22 + cough * 0.12, eyes: clamp(knock * 0.6 + ss(1.7, 2.2, u) * 0.75 + crown * 0.25) * (1 - ss(5.3, 5.9, u)), lean: (ss(2.5, 3.0, u) - ss(5.1, 5.5, u)) * 5, sip: ss(5.55, 5.8, u) * (1 - ss(6.0, 6.2, u)),
      bump: knock > 0.02 ? { y: -214, r: 30 * knock } : u > 1.9 && u < 2.75 ? { y: L(-190, -330, lumpT), r: 34 * Math.sin(lumpT * Math.PI) ** 0.5 } : null, shake: hang ? Math.sin(u * 44) * 1.6 : 0 };
    let g = null, over = '', under = '';
    if (u > 2.9) {
      const top = -346 + 330 * sc, fall = clamp((u - 5.0) / 0.5), grow = ss(5.5, 6.0, u);
      const x = u < 5.0 ? 6 : L(6, LX, fall), y = u < 5.0 ? L(-346, top, out) + (hang ? Math.abs(Math.sin((u - 4.35) * 9)) * 7 * (5.0 - u) : 0) : L(top, 0, fall * fall) - Math.sin(fall * Math.PI) * 50;
      g = { x, y, s: L(sc, 1, grow), rot: hang ? Math.sin((u - 4.35) * 7) * 5 * (5.0 - u) : gone ? Math.sin(fall * Math.PI) * 14 : 0, sy: 1 - pulse(u, 5.5, 0.2) * 0.12, origin: hang ? [0, -330] : null,
        clip: gone ? null : `M ${N(8 - 62)},-346 A 62 ${N(L(6, 60, slot))} 0 0 1 ${N(8 + 62)},-346 L 900,-346 L 900,500 L -900,500 L -900,-346 Z`, pose: { act: u < 5.5 ? 'hang' : 'idle', t: Math.max(0, u - 5.6), look: u < 5.0 ? [0, 1] : [-1, -0.2] } };
      if (!gone) over = `<path d="M ${N(8 - 62)},-346 A 62 ${N(L(6, 60, slot))} 0 0 1 ${N(8 + 62)},-346" ${line()}/>` + (out > 0.15 ? strings([[-34, -346 - L(6, 60, slot) * 0.8, -300 + out * 30, 5], [46, -346 - L(6, 60, slot) * 0.7, -310 + out * 20, -4]]) : '');
    }
    if (u > 5.0 && u < 5.6) over += `<path d="M 4,${N(-338 + (u - 5.0) * 150)} q -6,11 0,15 q 6,-4 0,-15 Z" ${st('#e9efe6', 1.6)}/>`;
    return { me, g, over, under };
  },
};

// A tooth who lifts.
const WHITE = '#fdfdf6', RED = '#e2463c';
const toothShape = morph('M -84,-250 C -98,-330 -72,-376 -36,-374 C -15,-373 -8,-356 5,-357 C 19,-358 28,-377 53,-374 C 96,-369 103,-320 92,-254 C 86,-208 80,-160 64,-58 C 60,-44 34,-44 31,-58 C 30,-124 24,-170 5,-170 C -14,-170 -21,-124 -24,-58 C -28,-44 -54,-44 -58,-58 C -70,-150 -80,-208 -84,-250 Z',
                         'M -112,-250 C -138,-340 -100,-392 -40,-384 C -17,-381 -8,-364 6,-365 C 22,-366 34,-388 62,-382 C 128,-368 136,-320 116,-254 C 100,-208 82,-160 64,-58 C 60,-44 34,-44 31,-58 C 30,-124 24,-170 5,-170 C -14,-170 -21,-124 -24,-58 C -28,-44 -54,-44 -58,-58 C -74,-150 -96,-208 -112,-250 Z');
const tooth = {
  name: 'tooth', leave: 'strut',
  draw(p) {
    const puff = p.puff || 0, c = p.cough || 0, lx = p.look[0] * 6, ly = p.look[1] * 5, flex = p.act === 'idle' ? ss(0.15, 0.4, p.t) * (1 - ss(0.75, 0.95, p.t)) : 0, tight = c > 0.3;
    const A = (s, pose) => {
      if (pose === 'hang') return tube(`M ${s * 86},-258 Q ${s * 112},-200 ${s * 100},-150`, WHITE, 9) + hand(s * 100, -142, 180 + s * 10, WHITE);
      if (pose === 'chest') return tube(`M ${s * 86},-258 Q ${s * 120},-190 ${s * 40},-176`, WHITE, 9) + hand(s * 34, -178, s * -80, WHITE);
      if (pose === 'wipe') return tube(`M ${s * 86},-258 Q ${s * 130},-220 ${s * 78},-238`, WHITE, 9) + hand(s * 70, -240, s * -70, WHITE);
      const hy = L(-150, -346, flex), hxx = s * L(104, 127, flex);
      return tube(`M ${s * 86},-258 Q ${N(s * L(118, 140, flex))},${N(L(-210, -262, flex))} ${N(hxx)},${N(hy + 8)}`, WHITE, 9) + (flex > 0.5 ? `<path d="M ${s * 104},-262 q ${s * 12},-22 ${s * 28},-8" ${st(WHITE)}/>` : '') + hand(hxx, hy, flex > 0.5 ? s * -6 : 180, WHITE);
    };
    const E = (x, y, r) => tight ? `<circle cx="${x}" cy="${y}" r="${r}" ${st(WHITE)}/><path d="M ${x - r * 0.7},${y - r * 0.5} L ${x + r * 0.5},${y} L ${x - r * 0.7},${y + r * 0.5}" ${line(2.6)}/>` : eye(x, y, r, { px: 5 + lx, py: 3 + ly, pr: 3.3, lid: p.worry ? 0 : 0.22, color: WHITE, shut: p.blink, veins: !!p.worry });
    return `${A(-1, p.act === 'hang' ? 'hang' : null)}
      <clipPath id="tc${p.id || ''}"><path d="${toothShape(puff)}"/></clipPath><path d="${toothShape(puff)}" ${st(WHITE)}/>
      <g clip-path="url(#tc${p.id || ''})"><path d="M -180,-342 C -40,-330 60,-330 190,-344 L 190,-318 C 60,-304 -40,-304 -180,-316 Z" ${st(RED)}/><path d="M -64,-86 h 46" ${line(3.4, RED)}/><path d="M -64,-74 h 46" ${line(3.4, RED)}/><path d="M 26,-86 h 46" ${line(3.4, RED)}/><path d="M 26,-74 h 46" ${line(3.4, RED)}/></g><path d="${toothShape(puff)}" ${line()}/>
      ${E(22, -288, 19)}${E(57, -286, 18)}
      <path d="M -2,${N(-314 - (p.worry ? 8 : 0))} L 36,${N(-303 - (p.worry ? 14 : 0))}" ${line(5)}/><path d="M 82,${N(-312 - (p.worry ? 8 : 0))} L 46,${N(-303 - (p.worry ? 14 : 0))}" ${line(5)}/>
      ${puff > 0.3 ? `<path d="M -92,-262 q -14,10 -8,26" ${line(1.8)}/><path d="M 104,-262 q 14,10 8,26" ${line(1.8)}/>` : ''}
      ${c < 0.05 ? `<path d="M 8,-240 C 26,-248 58,-248 78,-242" ${line(3)}/><path d="M 78,-242 q 6,3 5,9" ${line()}/><path d="M 8,-240 q -6,3 -4,9" ${line()}/>` : gape('tm' + (p.id || ''), { cx: 44, cy: L(-240, -230, c), rx: L(30, 50, c), ry: L(4, 46, c), rot: 0 }, c, { teeth: 'blocks', inside: '#6a1a22' })}
      ${A(1, p.act === 'hang' ? 'hang' : p.arm || null)}`;
  },
  // He coughs the cloud up a puff at a time. Then the legs, the fanny pack and the visor, separately.
  emit(u) {
    const coughs = [1.95, 2.5, 3.0, 3.42, 3.8], later = [4.75, 5.25], all = [...coughs, ...later], c = Math.max(...all.map((t) => pulse(u, t - 0.04, 0.3)));
    const puff = Math.max(pulse(u, 1.1, 0.28), pulse(u, 1.45, 0.3)) * 0.8 + Math.max(...all.map((t) => pulse(u, t - 0.22, 0.24))) * 0.5;
    const me = { puff, cough: c, lean: c * 9, worry: u < 5.6, arm: u < 4.6 ? 'chest' : u > 5.6 ? 'wipe' : null, look: u < 1.9 ? [0, 0.6] : [1, 0] };
    const spots = [[-112, 14, 46], [112, 12, 46], [-62, -44, 52], [62, -42, 52], [0, -74, 56], [-48, 30, 44], [50, 30, 44], [0, -8, 58], [0, 44, 40]], born = [0, 1, 1, 2, 2, 3, 3, 4, 4];
    let under = '', over = '', g = null;
    const knit = ss(4.15, 4.5, u);
    if (u > coughs[0] && knit < 0.5) over += spots.map(([ox, oy, r], j) => { const t0 = coughs[born[j]] + (j % 2) * 0.07, k = clamp((u - t0) / 0.75); if (k <= 0) return ''; const e = 1 - Math.pow(1 - k, 3), x = L(92, LX + ox, e), y = L(-236, -240 + oy, e) - Math.sin(k * Math.PI) * 26 + Math.sin(u * 4 + j) * 4 * e; return `<circle cx="${N(x)}" cy="${N(y)}" r="${N(r * L(0.25, 1, e) * (1 + knit * 0.3))}" ${st('#ffffff')}/>`; }).join('');
    if (knit >= 0.5) {
      const fly = (t0, len, x1, y1, drawIt) => { const k = clamp((u - t0) / len); if (k <= 0 || k >= 1) return ''; return at(drawIt, L(96, x1, k), L(-232, y1, k) - Math.sin(k * Math.PI) * 90, 1, k * 300); };
      g = { x: LX, y: 0, s: 1 + ring(u - 4.33, 22, 9) * 0.07, pose: { kit: { legs: ss(4.55, 5.0, u), pack: u > later[0] + 0.42 ? 1 : 0, visor: u > later[1] + 0.36 ? 1 : 0 }, rain: ss(5.7, 6.1, u), look: [-1, 0], t: Math.max(0, u - 5.7) } };
      over += fly(later[0] + 0.04, 0.38, LX + 52, -186, `<path d="M -38,-20 C -36,-30 32,-32 36,-22 L 38,14 C 36,26 -36,28 -40,16 Z" ${st('#2fb6a4')}/>`) + fly(later[1] + 0.04, 0.32, LX + 60, -310, `<path d="M -80,10 C -32,-12 16,4 30,26 C 68,28 94,42 102,58 C 58,60 20,50 4,44 C -26,26 -62,26 -76,30 Z" ${st('#8fd94f')}/>`);
    }
    return { me, g, over, under };
  },
};

// A rain cloud on holiday.
const cloudShape = morph('M -122,-150 C -180,-152 -190,-216 -144,-236 C -156,-294 -92,-324 -56,-292 C -34,-350 48,-350 64,-292 C 110,-320 164,-282 142,-236 C 186,-214 172,-148 120,-150 C 60,-146 -60,-146 -122,-150 Z',
                         'M -130,-150 C -196,-154 -204,-240 -160,-270 C -180,-360 -104,-420 -60,-372 C -36,-460 60,-470 96,-384 C 170,-420 236,-330 204,-262 C 250,-214 220,-140 150,-146 C 70,-140 -60,-146 -130,-150 Z');
const cloud = {
  name: 'cloud', leave: 'float',
  draw(p) {
    const kit = p.kit || { legs: 1, pack: 1, visor: 1 }, o = p.stretch || 0, grey = p.grey || 0, C = mix('#ffffff', '#8b909c', grey), rain = p.rain ?? 1, dangle = p.act === 'fly' ? 1 : 0, mo = p.mouth, wide = p.eyes || 0;
    const leg = (x, i) => { if (kit.legs < 0.05) return ''; const a = p.ph + i * Math.PI, fx = x + Math.sin(a) * 30 * p.amt + dangle * Math.sin(p.t * 5 + i) * 8, up = Math.max(0, Math.cos(a)) * 22 * p.amt, fy = L(-150, -up, kit.legs);
      return tube(`M ${x},-150 Q ${N((x + fx) / 2 + 8 * p.amt)},${N((-150 + fy) / 2)} ${N(fx + 2)},${N(fy - 14)}`, '#ffffff', 9) + at(`<path d="M -15,-8 C -18,4 -8,4 0,4 L 30,4 C 38,4 36,-4 28,-6 Z" ${st('#a8683a')}/><path d="M -8,-8 q 12,-14 24,2" ${line(4.5)}/><path d="M -8,-8 q 12,-14 24,2" ${line(2.4, '#a8683a')}/>`, fx, fy, 1, dangle * 18); };
    const drop = (x, i) => { const f = (p.t * (0.9 + (rain > 1 ? 1.2 : 0)) + i * 0.37) % 1; return `<path d="M ${x},${N(-140 + f * 130)} q -8,14 0,19 q 8,-5 0,-19 Z" ${st('#2f8fe0', 1.8)} opacity="${N(clamp((1 - f) * 4) * clamp(rain))}"/>`; };
    const ey = -258 - (mo ? mo.ry * 0.55 : 0) - o * 40, eyes = wide > 0.2 ? eye(46 - wide * 26, ey - wide * 8, 8 + wide * 24, { px: 6, py: 9, pr: 5 + wide * 2, veins: wide > 0.7 }) + eye(92 + wide * 16, ey - wide * 2, 8 + wide * 22, { px: 4, py: 9, pr: 5 + wide * 2, veins: wide > 0.7 })
      : p.blink ? `<path d="M 48,${N(ey)} h 12" ${line()}/><path d="M 80,${N(ey + 2)} h 12" ${line()}/>` : `<ellipse cx="${N(54 + p.look[0] * 3)}" cy="${N(ey + p.look[1] * 3)}" rx="5" ry="7.5" fill="${INK}"/><ellipse cx="${N(86 + p.look[0] * 3)}" cy="${N(ey + 2 + p.look[1] * 3)}" rx="5" ry="7.5" fill="${INK}"/><path d="M 46,${N(ey + 13)} q 8,4 16,0" ${line(1.6)}/><path d="M 78,${N(ey + 15)} q 8,4 16,0" ${line(1.6)}/>`;
    return `${rain > 0.02 && kit.legs > 0.5 ? [-92, -66, -4, 84, 108, ...(rain > 1 ? [-120, -30, 30, 60, 130] : [])].map(drop).join('') : ''}${leg(-36, 0)}${leg(38, 1)}
      ${arm(-150, -212, -196, L(-150, -130, wide), '#ffffff', -0.2, 180)}
      <clipPath id="cc${p.id || ''}"><path d="${cloudShape(o)}"/></clipPath><path d="${cloudShape(o)}" ${st(C)}/>${kit.pack ? `<g clip-path="url(#cc${p.id || ''})"><path d="M -260,-190 Q 0,-160 260,-198" ${line(11)}/><path d="M -260,-190 Q 0,-160 260,-198" ${line(6.6, '#3b3f4a')}/></g>` : ''}<path d="${cloudShape(o)}" ${line()}/>
      ${p.bolt ? `<path d="M -40,-150 L -62,-96 L -40,-102 L -58,-46 L -14,-112 L -36,-108 L -18,-150 Z" ${st('#ffe14a')}/>` : ''}
      ${kit.pack ? `<path d="M 16,-206 C 18,-216 86,-218 90,-208 L 92,-172 C 90,-160 18,-158 14,-170 Z" ${st('#2fb6a4')}/><path d="M 26,-192 h 54" ${line(1.8)}/>` : ''}
      ${kit.visor ? at(`<path d="M 0,0 C 48,-22 96,-6 110,16 C 148,18 174,32 182,48 C 138,50 100,40 84,34 C 54,16 18,16 4,20 Z" ${st('#8fd94f')}/>`, 22 + o * 30, -316 - o * 110, 1, -o * 10) : ''}
      ${eyes}
      ${mo ? `<ellipse cx="70" cy="-232" rx="${N(mo.rx)}" ry="${N(mo.ry)}" ${st('#4a2148')}/>` : `<path d="M 56,-230 q 14,-5 28,1" ${line()}/>`}
      ${o > 0.5 ? `<path d="M -150,-240 q 14,-6 22,6" ${line(1.8)}/><path d="M 20,-300 q 10,-10 22,-4" ${line(1.8)}/><path d="M 150,-190 q 12,4 12,16" ${line(1.8)}/>` : ''}
      ${arm(148, -206, 199, L(-148, -120, wide), '#ffffff', 0.2, 172)}`;
  },
  // He passes the cone tip first. His mouth has to get as wide as the cone is, and the cone gets wider.
  emit(u) {
    const sc = 0.5, heaves = [[2.0, 0.22], [2.7, 0.5], [3.4, 0.78], [4.0, 1]], len = (448 - 30) * sc;
    let d = 0; for (const [t0, to] of heaves) d = Math.max(d, to * ss(t0, t0 + 0.32, u)); d *= len;                  // how far the tip has got
    const stuck = u > 4.3 && u < 5.0, pop = clamp((u - 5.0) / 0.45), up = ss(5.5, 6.0, u), hw = (y) => y > -30 ? 112 : L(26, 80, clamp((y + 424) / 394));
    const cross = -448 + d / sc, ry = u < 1.7 ? 0 : u < 5.0 ? Math.max(5 * ss(1.7, 2.0, u), hw(cross) * sc + 4) + (stuck ? 18 + Math.sin(u * 26) * 5 : 0) : L(62, 0, ss(5.0, 5.3, u));
    const strain = clamp(ry / 62), me = { mouth: ry > 1.5 ? { rx: Math.max(3, ry * 0.5), ry } : null, stretch: strain * 0.7, eyes: Math.max(ss(1.2, 1.7, u) * 0.3, strain) * (1 - ss(5.2, 5.7, u)), grey: Math.max(ss(1.0, 1.6, u) * 0.25, stuck ? 0.9 : 0, (1 - pop) * (u >= 5.0 ? 0.9 : 0)) * (u < 5.0 || pop < 1 ? 1 : 0),
      bolt: stuck && Math.sin(u * 31) > 0.55, shake: stuck ? Math.sin(u * 50) * 3 : pulse(u, 2.0, 0.2) + pulse(u, 2.7, 0.2) + pulse(u, 3.4, 0.2), rain: u > 5.0 && u < 5.9 ? 2 : u > 1.2 && u < 5.0 ? 0.3 : 1, look: [0.6, 1] };
    let g = null, over = '';
    if (u > 1.9) {
      const x0 = 70 + d - 448 * sc, lie = [LX - 150, -44], a = Math.min(1, pop);
      const x = u < 5.0 ? x0 : u < 5.5 ? L(x0, lie[0], a) : L(lie[0], LX, up), y = u < 5.0 ? -232 : u < 5.5 ? L(-232, lie[1], a * a) - Math.sin(a * Math.PI) * 60 : L(lie[1], 0, up);
      g = { x, y, s: L(sc, 1, up), rot: L(90, 0, up) + (u >= 5.0 && u < 5.5 ? Math.sin(a * Math.PI) * -12 : 0) + pulse(u, 5.45, 0.25) * 6, clip: u < 5.0 ? 'M 70,-2000 L 3000,-2000 L 3000,2000 L 70,2000 Z' : null, pose: { tuck: u < 5.85, look: [-1, 0], t: Math.max(0, u - 5.9), specs: u > 5.0 && u < 5.95 ? 16 : 0 } };
      if (u < 5.0 && ry > 2) over = `<path d="M 70,${N(-232 - ry)} A ${N(Math.max(3, ry * 0.5))} ${N(ry)} 0 0 0 70,${N(-232 + ry)}" ${line()}/>` + (d > 30 ? strings([[74, -232 - ry * 0.7, -232 + ry * 0.7, 9]]) : '');
    }
    return { me, g, over, under: '' };
  },
};

// A traffic cone. He has seen things.
const ORANGE = '#f58a2e', CONE = 'M -80,-30 C -62,-170 -40,-320 -24,-424 C -18,-456 18,-456 24,-424 C 40,-320 62,-170 80,-30 C 30,-24 -30,-24 -80,-30 Z', SEAM = -262, RIM = 47;
const cone = {
  name: 'cone', leave: 'shuffle',
  draw(p) {
    const lid = p.lid || 0, id = p.id || '', tw = p.act === 'idle' ? Math.sin(p.t * 13) * 3 * ss(0.2, 0.4, p.t) * (1 - ss(0.75, 0.95, p.t)) : 0, gy = -338, g1 = -17, g2 = 19, gr = 15, tilt = p.specs || 0, wide = p.eyes || 0;
    const tash = (s) => `<path d="M 0,-304 C ${s * 20},-318 ${s * 52},${N(-312 + tw)} ${s * 60},${N(-286 + tw)} C ${s * 40},-284 ${s * 16},-282 0,-292 Z" ${st('#f4f1ea')}/>`;
    const caneX = 118 + Math.sin(p.ph) * 20 * p.amt;
    const face = `${tash(-1)}${tash(1)}<g transform="rotate(${N(tilt)} 0 ${gy})">
      ${eye(g1, gy, gr * (1 + wide * 0.3), { px: 3 + p.look[0] * 4, py: 2 + p.look[1] * 3, pr: 2.6, lid: wide > 0.3 ? 0 : 0.3, color: ORANGE, shut: p.blink })}${eye(g2, gy + 1, gr * (1 + wide * 0.3), { px: 3 + p.look[0] * 4, py: 2 + p.look[1] * 3, pr: 2.6, lid: wide > 0.3 ? 0 : 0.3, color: ORANGE, shut: p.blink })}
      <path d="M ${g1 - gr},${gy} L ${g1 - gr - 14},${gy - 6}" ${line()}/><path d="M ${g1 + gr},${gy} L ${g2 - gr},${gy + 1}" ${line()}/><path d="M ${g2 + gr},${gy + 1} L ${g2 + gr + 12},${gy - 4}" ${line()}/></g>
      <path d="M ${N(g1 - gr * 0.9)},${N(gy - gr - 6 - wide * 8)} q ${gr},-10 ${N(gr * 1.9)},0" ${line(4, '#f4f1ea')}/><path d="M ${N(g2 - gr * 0.9)},${N(gy - gr - 5 - wide * 8)} q ${gr},-10 ${N(gr * 1.9)},0" ${line(4, '#f4f1ea')}/>`;
    const band = `<path d="M -220,-250 C -60,-238 60,-238 220,-250 L 220,-186 C 60,-172 -60,-172 -220,-186 Z" ${st('#ffffff')}/>`;
    const arms = p.tuck ? '' : arm(54, -226, caneX - 16, -170, ORANGE, 0.25, 120);
    return `${p.tuck ? '' : legs([[-34, -30], [30, -30]], '#5b5148', p.ph, p.amt * 0.5, `<path d="M -12,-10 C -16,3 -8,3 0,3 L 26,3 C 34,3 32,-6 22,-8 C 12,-10 4,-14 -12,-10 Z" ${st('#7a5a8c')}/>`, 8)}
      ${p.tuck ? '' : arm(-52, -222, -84, -150, ORANGE, -0.25, 178)}
      <path d="M -104,-30 L -112,-6 L 112,-6 L 104,-30 Z" ${st('#e0711a')}/>
      <clipPath id="kc${id}"><path d="${CONE}"/></clipPath><clipPath id="kl${id}"><rect x="-300" y="${SEAM}" width="600" height="400"/></clipPath><clipPath id="ku${id}"><rect x="-300" y="-700" width="600" height="${700 + SEAM}"/></clipPath>
      ${lid < 0.5 ? `<path d="${CONE}" ${st(ORANGE)}/><g clip-path="url(#kc${id})">${band}</g><path d="${CONE}" ${line()}/><path d="M ${-RIM},${SEAM} q ${RIM},9 ${RIM * 2},0" ${line(lid > 0 ? 3 : 1.8)}/>${face}`
        : `<g transform="rotate(${N(-lid)} ${-RIM} ${SEAM})"><ellipse cx="0" cy="${SEAM}" rx="${RIM}" ry="10" ${st('#7a2a2e')}/>${[-26, -8, 14].map((x) => `<path d="M ${x - 6},${SEAM + 7} l 2,11 l 8,0 l 2,-11 Z" ${st('#ffffff', 1.8)}/>`).join('')}<g clip-path="url(#ku${id})"><path d="${CONE}" ${st(ORANGE)}/></g>${face}</g>
           <g clip-path="url(#kl${id})"><path d="${CONE}" ${st(ORANGE)}/><g clip-path="url(#kc${id})">${band}</g><path d="${CONE}" ${line()}/></g><ellipse cx="0" cy="${SEAM}" rx="${RIM}" ry="11" ${st('#3a1218')}/>${[-24, 2, 22].map((x) => `<path d="M ${x - 7},${SEAM - 8} l 2,-11 l 9,0 l 2,11 Z" ${st('#ffffff', 1.8)}/>`).join('')}<ellipse cx="8" cy="${SEAM + 4}" rx="22" ry="5" ${st('#e2767c', 1.8)}/>`}
      ${p.tuck ? '' : `<path d="M ${N(caneX - 14)},-176 L ${N(caneX)},-2" ${line(6.5)}/><path d="M ${N(caneX - 14)},-176 L ${N(caneX)},-2" ${line(3, '#8a5a36')}/>`}${arms}`;
  },
  // His top comes open like a pedal bin, and the mailbox hauls himself out by the rim.
  emit(u) {
    const sc = 0.62, tall = 475 * sc, lid = (ss(1.65, 2.15, u) - ss(5.35, 5.6, u)) * 112 + pulse(u, 1.15, 0.14) * 9 + pulse(u, 1.42, 0.14) * 12 + ring(u - 5.6, 30, 9) * 6;
    const steps = [[2.6, 0.3], [3.15, 0.62], [3.7, 1]]; let rise = 0; for (const [t0, to] of steps) rise = Math.max(rise, to * ss(t0, t0 + 0.34, u));
    const jump = clamp((u - 4.75) / 0.55), wide = ss(3.75, 4.1, u), me = { lid: Math.max(0, lid), eyes: ss(1.1, 1.3, u) * (1 - ss(5.7, 6.0, u)), specs: u > 5.55 && u < 6.05 ? -14 : pulse(u, 1.42, 0.2) * 8, look: u > 2.2 && u < 5.3 ? [-1, -1] : [0.4, 0.2], shake: pulse(u, 1.15, 0.14) * 3 + pulse(u, 1.42, 0.14) * 3 };
    let g = null, over = '', under = '';
    if (u > 2.15) {
      const gy = u < 4.75 ? L(SEAM + tall, SEAM, rise) : L(SEAM, 0, jump * jump) - Math.sin(jump * Math.PI) * 70, gx = u < 4.75 ? 2 : L(2, LX, jump), s = L(sc, 1, ss(4.75, 5.3, u)), sx = L(0.56, 1, wide) + ring(u - 4.1, 26, 8) * 0.06;
      const grip = rise < 0.7 && u < 4.2, hy = (SEAM - 4 - gy) / s, hands = grip ? [[(-RIM + 6 - gx) / (s * sx), hy, 200], [(RIM - 4 - gx) / (s * sx), hy, 160]] : null, reach = ss(2.15, 2.5, u);
      g = { x: gx, y: gy, s, sx, sy: 1 - pulse(u, 5.3, 0.2) * 0.08, clip: u < 4.3 ? `M ${-RIM},${SEAM} A ${RIM} 11 0 0 0 ${RIM},${SEAM} L 900,${SEAM} L 900,-3000 L -900,-3000 L -900,${SEAM} Z` : null,
        pose: { hands: hands && reach > 0.5 ? hands : null, eyes: grip ? 0.35 : 0, look: u < 4.3 ? [0, -1] : u < 4.75 ? [1, 1] : [-1, 0], act: u > 5.4 ? 'idle' : 'out', t: Math.max(0, u - 5.5) } };
      if (u < 4.3) over = `<path d="M ${-RIM},${SEAM} A ${RIM} 11 0 0 0 ${RIM},${SEAM}" ${line()}/>`;
      if (reach > 0 && reach <= 0.5) over += hand(-RIM + 6, SEAM - 4 + (1 - reach * 2) * 30, 20, BLUE, 0.62) + hand(RIM - 4, SEAM - 4 + (1 - reach * 2) * 30, -20, BLUE, 0.62);
    }
    return { me, g, over, under };
  },
};
const CAST = [mailbox, tooth, cloud, cone];
function mix(a, b, t) { const p = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)), A = p(a), B = p(b); return 'rgb(' + A.map((v, i) => Math.round(L(v, B[i], t))).join(',') + ')'; }

// ---------------------------------------------------------------- the stage
// One room, one colour. The one whose turn it is stands on the mark; the next one ends up to his right, he leaves
// to the left, and the next one walks over to the mark.
const W = 1280, H = 720, GROUND = 640, MARK = 500, S = 0.76, SEG = 8.2, LAND = MARK + LX * S, GO = DONE + 0.15, TURN = SEG - 0.3;
const BG = '#b9b39a', FLOOR = '#a19b82', TICK = '#aba58c';
const ticks = (() => { let s = [], sd = 7; const r = () => { sd = (sd * 16807) % 2147483647; return sd / 2147483647; }; for (let i = 0; i < 26; i++) s.push([r() * W, 40 + r() * 500, 8 + r() * 16]); return s; })();
const base = (p) => ({ t: 0, look: [0, 0], blink: false, ph: 0, amt: 0, act: 'idle', ...p });
const xf = (g, { x = 0, y = 0, rot = 0, s = 1, sx = 1, sy = 1, flip = false, origin = null, opacity = 1 }) => `<g transform="translate(${N(x)},${N(y)})${origin ? ` translate(${N(origin[0] * s)},${N(origin[1] * s)})` : ''} rotate(${N(rot)})${origin ? ` translate(${N(-origin[0] * s)},${N(-origin[1] * s)})` : ''} scale(${N((flip ? -1 : 1) * s * sx * 1000) / 1000},${N(s * sy * 1000) / 1000})"${opacity < 1 ? ` opacity="${N(opacity * 100) / 100}"` : ''}>${g}</g>`;

function frame(time) {
  const n = CAST.length, i = Math.floor(time / SEG) % n, u = time % SEG, A = CAST[i], B = CAST[(i + 1) % n];
  const act = u >= ACT && u < GO ? A.emit(u) : { me: {}, g: null, over: '', under: '' };
  // ---- the one whose turn it is
  const gone = clamp((u - GO) / (SEG - GO)), blink = (u % 3.1) > 2.98;
  let ax = MARK, ay = GROUND, aflip = false, arot = (act.me.lean || 0), apose = base({ t: u, blink, look: [Math.sin(u * 1.7) * 0.6, 0.2], id: 'a', ...act.me });
  if (u >= GO) {
    apose.look = [1, 0];
    if (A.leave === 'float') { ax = MARK - gone * gone * 420 + Math.sin(u * 3) * 14 * gone; ay = GROUND - Math.pow(gone, 1.4) * 900; arot = -8 * gone; apose.act = 'fly'; }
    else { const ph = (u - GO) * (A.leave === 'shuffle' ? 24 : A.leave === 'strut' ? 14 : 12); aflip = true; apose.ph = ph; apose.amt = ss(0, 0.2, gone); apose.act = 'walk'; ax = MARK - Math.pow(gone, 1.25) * (MARK + 200);
      if (A.leave === 'strut') { arot = Math.sin(ph) * 6; ay = GROUND - Math.abs(Math.sin(ph)) * 12; apose.amt = 0; } }
  } else if (u >= ACT) apose.act = 'busy';
  const shake = act.me.shake || 0;
  // ---- the guest: inside the other one's coordinates until he is done, then on his own feet
  let guest = '', free = '';
  if (act.g) {
    const g = act.g, drawn = xf(B.draw(base({ id: 'b', ...g.pose })), g);
    guest = g.clip ? `<clipPath id="gc"><path d="${g.clip}"/></clipPath><g clip-path="url(#gc)">${drawn}</g>` : drawn;
  }
  if (u >= GO) {
    const w = clamp((u - GO - 0.25) / (TURN - GO - 0.25)), ww = w * w * (3 - 2 * w), ph = (u - GO) * (B.name === 'cone' ? 22 : 12), moving = w > 0 && w < 1;
    let bx = L(LAND, MARK, ww), by = GROUND, brot = 0, pose = base({ id: 'b', t: u - GO + 0.6, ph, amt: moving ? 1 : 0, act: moving ? 'walk' : 'wait', look: moving ? [1, 0] : [0, 0.2], blink });
    if (B.name === 'tooth' && moving) { brot = Math.sin(ph) * 6; by = GROUND - Math.abs(Math.sin(ph)) * 12; pose.amt = 0; }
    if (B.name === 'cloud') pose.rain = 1;
    free = xf(B.draw(pose), { x: bx, y: by, rot: brot, s: S, flip: moving });
  }
  const host = ax > -260 && ay > -260 ? `<g transform="translate(${N(ax)},${N(ay)}) scale(${S})">${act.under}${xf(A.draw(apose), { x: shake, rot: arot, flip: aflip })}${guest}${act.over}</g>` : '';
  return `<rect width="${W}" height="${H}" fill="${BG}"/>${ticks.map((t) => `<path d="M ${N(t[0])},${N(t[1])} v ${N(t[2])}" stroke="${TICK}" stroke-width="2" stroke-linecap="round"/>`).join('')}
    <path d="M 0,${GROUND - 8} C 400,${GROUND - 16} 880,${GROUND - 2} ${W},${GROUND - 10} L ${W},${H} L 0,${H} Z" fill="${FLOOR}"/><path d="M 0,${GROUND - 8} C 400,${GROUND - 16} 880,${GROUND - 2} ${W},${GROUND - 10}" ${line()}/>
    ${host}${free}`;
}

// ---------------------------------------------------------------- running it
const svg = document.querySelector('#stage'), hint = document.querySelector('#hint');
let clock = 0, last = 0, shown = -1, paused = matchMedia('(prefers-reduced-motion: reduce)').matches;
function draw(t) { const f = Math.floor(t * FPS); if (f === shown) return; shown = f; svg.innerHTML = frame(f / FPS); }
function tick(ms) { requestAnimationFrame(tick); const dt = Math.min(0.1, (ms - last) / 1000); last = ms; if (!paused) clock += dt; draw(clock); }
function setPaused(v) { paused = v; hint.textContent = v ? 'Paused. Press to play.' : ''; hint.hidden = !v; }
addEventListener('pointerdown', () => setPaused(!paused));
addEventListener('keydown', (e) => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); setPaused(!paused); } });
setPaused(paused); draw(0); requestAnimationFrame((ms) => { last = ms; requestAnimationFrame(tick); });
window.__show = { SEG, CAST, seek(t) { paused = true; clock = t; shown = -1; draw(t); }, get clock() { return clock; }, play() { setPaused(false); } };
