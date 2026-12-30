// Out of the mouth: a loop of creatures, each one coming out of the last one's mouth. The camera never moves.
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
function eye(x, y, r, { px = 0, py = 0, pr = r * 0.17, lid = 0, color = '#fff', bag = false, shut = false } = {}) {
  if (shut) return `<circle cx="${N(x)}" cy="${N(y)}" r="${N(r)}" ${st(color)}/><path d="M ${N(x - r)},${N(y + 2)} q ${N(r)},${N(r * 0.5)} ${N(r * 2)},0" ${line()}/>`;
  let s = `<circle cx="${N(x)}" cy="${N(y)}" r="${N(r)}" ${st('#ffffff')}/><circle cx="${N(x + px)}" cy="${N(y + py)}" r="${N(pr)}" fill="${INK}"/>`;
  if (lid > 0.02) { const yl = y - r + 2 * r * lid, dx = Math.sqrt(Math.max(0, r * r - (yl - y) * (yl - y))); s += `<path d="M ${N(x - dx)},${N(yl)} A ${N(r)} ${N(r)} 0 ${lid > 0.5 ? 1 : 0} 1 ${N(x + dx)},${N(yl)} Z" ${st(color)}/>`; }
  if (bag) s += `<path d="M ${N(x - r * 0.7)},${N(y + r + 4)} q ${N(r * 0.7)},6 ${N(r * 1.4)},0" ${line()}/>`;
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
// p: o (mouth, 0 shut to 1 wide), t (his own clock), look [x, y], blink, ph and amt (walking), act ('idle' | 'out' | 'watch'), inner

// A mailbox. Nineteen years on the job.
const BLUE = '#4f8fe6';
const boxShape = morph('M -72,-120 C -74,-180 -76,-240 -77,-300 C -78,-340 -78,-372 -75,-400 C -71,-452 -41,-475 0,-475 C 45,-475 73,-451 77,-398 C 79,-370 80,-336 79,-300 C 79,-240 77,-180 74,-120 C 40,-113 -40,-113 -72,-120 Z',
                       'M -72,-120 C -78,-200 -74,-262 -66,-300 C -110,-330 -128,-420 -116,-520 C -104,-640 -40,-702 44,-690 C 130,-678 176,-590 166,-480 C 158,-390 120,-336 82,-312 C 80,-250 78,-190 74,-120 C 40,-113 -40,-113 -72,-120 Z');
const cup = (x, y, r = 0) => `<g transform="translate(${N(x)},${N(y)}) rotate(${N(r)})"><path d="M -13,-30 L 13,-30 L 10,12 L -10,12 Z" ${st('#ffffff')}/><path d="M -12,-16 L 12,-16 L 11,-1 L -11,-1 Z" ${st('#b9855a')}/><path d="M -16,-36 h 32 v 7 h -32 Z" ${st('#ffffff')}/></g>`;
const mailbox = {
  name: 'mailbox', bg: ['#e9dca6', '#d6c684', '#d9cb8f'], enter: 'jump', leave: 'walk', teeth: 'fangs',
  shut: { cx: 8, cy: -346, rx: 54, ry: 6 }, wide: { cx: 26, cy: -500, rx: 112, ry: 150, rot: 14 },
  draw(p) {
    const o = p.o, k = clamp(o), sip = p.act === 'idle' ? ss(0.45, 0.75, p.t) * (1 - ss(1.0, 1.25, p.t)) : 0, up = p.act === 'out' ? 1 : k, swing = Math.sin(p.ph) * 26 * p.amt;
    const m = mouthAt(this.shut, this.wide, o), lx = p.look[0] * 8, ly = p.look[1] * 7;
    const hx = L(L(128, 74, sip), 200, up), hy = L(L(-278, -332, sip), -316, up) - (p.act === 'out' ? 60 : 0);
    const eyes = eye(L(-10, -78, k), L(-412, -664, k), L(25, 46, k), { px: L(6 + lx, 6, k), py: L(6 + ly, 4, k), pr: L(4.3, 29, k), lid: L(0.42, 0, clamp(k * 3)), color: BLUE, bag: k < 0.3, shut: p.blink && k < 0.1 })
      + eye(L(38, -2, k), L(-410, -712, k), L(24, 43, k), { px: L(6 + lx, 6, k), py: L(6 + ly, 4, k), pr: L(4.2, 27, k), lid: L(0.42, 0, clamp(k * 3)), color: BLUE, bag: k < 0.3, shut: p.blink && k < 0.1 });
    return `${legs([[-30, -122], [28, -122]], '#39425a', p.ph, p.amt)}
      ${arm(L(-73, -68, k), L(-300, -270, k), L(-99 - swing, -171, up), L(-192, -362, up) - (p.act === 'out' ? 40 : 0), BLUE, L(-0.3, 0.2, up), L(176, -20, up))}
      <path d="M ${N(L(-76, -112, k))},${N(L(-330, -400, k))} L ${N(L(-80, -152, k))},${N(L(-424, -470, k))}" ${line(5)}/>${at(`<path d="M 0,0 L -42,-4 L -44,26 L -1,30 Z" ${st('#e2463c')}/>`, L(-80, -152, k), L(-426, -472, k), 1, L(0, -34, k))}
      <path d="${boxShape(o)}" ${st(BLUE)}/>
      <path d="M -73,-168 C -30,-161 40,-161 75,-168" ${line()}/>
      <path d="M -46,-292 L 18,-294 L 19,-252 L -45,-250 Z" ${st('#ffffff')}/><path d="M -36,-280 q 10,-5 20,0 t 22,0" ${line(1.8)}/><path d="M -36,-266 q 10,-5 20,0 t 12,0" ${line(1.8)}/>
      ${k > 0.8 ? `<path d="M -58,-306 q 14,10 30,8" ${line(1.8)}/><path d="M 74,-316 q -12,10 -26,10" ${line(1.8)}/><path d="M -108,-430 q 12,-4 18,6" ${line(1.8)}/><path d="M 158,-430 q -12,-2 -16,8" ${line(1.8)}/>` : ''}
      ${eyes}${k > 0.5 ? `<path d="M -128,-706 q 14,-22 40,-22" ${line(3)}/><path d="M -36,-768 q 26,-14 52,-2" ${line(3)}/>` : ''}
      ${o < 0.06 ? `<path d="M -46,-352 C -10,-349 30,-349 62,-353 L 62,-341 C 30,-338 -10,-338 -46,-341 Z" ${st('#1d1a1c')}/><path d="M -54,-340 q 4,-8 8,-12" ${line()}/><path d="M 70,-341 q -3,-8 -8,-12" ${line()}/>` : gape('mb', m, o, this, p.inner)}
      ${arm(L(60, 80, k), L(-288, -262, k), hx + swing * 0.6, hy, BLUE, L(0.28, -0.2, up), L(40, 34, up), 0.95)}
      ${k > 0.3 && p.act !== 'out' ? cup(L(134, 250, k), L(-300, -470 - 60 * Math.sin(k * 3.1), k), L(6, 420, k)) : cup(hx + 6 + swing * 0.6, hy - 22, L(6, -60, sip) + (p.act === 'out' ? -20 : 0))}
      ${sweat([[-150, -560], [196, -600], [-166, -470]], o)}`;
  },
};

// A tooth who lifts.
const WHITE = '#fdfdf6', RED = '#e2463c';
const toothShape = morph('M -84,-250 C -98,-330 -72,-376 -36,-374 C -15,-373 -8,-356 5,-357 C 19,-358 28,-377 53,-374 C 96,-369 103,-320 92,-254 C 86,-208 80,-160 64,-58 C 60,-44 34,-44 31,-58 C 30,-124 24,-170 5,-170 C -14,-170 -21,-124 -24,-58 C -28,-44 -54,-44 -58,-58 C -70,-150 -80,-208 -84,-250 Z',
                         'M -104,-250 C -150,-420 -124,-580 -44,-600 C -17,-607 -8,-586 8,-590 C 26,-594 40,-614 72,-602 C 158,-572 152,-400 110,-254 C 98,-208 82,-160 64,-58 C 60,-44 34,-44 31,-58 C 30,-124 24,-170 5,-170 C -14,-170 -21,-124 -24,-58 C -28,-44 -54,-44 -58,-58 C -74,-150 -92,-208 -104,-250 Z');
const GRIN = 'M 2,-252 C 18,-262 62,-262 82,-254 C 84,-226 60,-208 40,-208 C 20,-208 2,-226 2,-252 Z';
const tooth = {
  name: 'tooth', bg: ['#cf8d86', '#b97770', '#c07e77'], enter: 'slide', leave: 'strut', teeth: 'blocks',
  shut: { cx: 42, cy: -236, rx: 40, ry: 24 }, wide: { cx: 6, cy: -408, rx: 100, ry: 132, rot: -8 },
  draw(p) {
    const o = p.o, k = clamp(o), m = mouthAt(this.shut, this.wide, o), lx = p.look[0] * 6, ly = p.look[1] * 5, pump = p.act === 'out' ? 1 : 0.5 + 0.5 * Math.sin(p.t * 7), by = L(-330, -548, k);
    const A = (s) => { const out = k, ex = s * L(132, 190, out), ey = L(-300, -330, out), hxx = s * L(127, 232, out), hyy = L(-346 - pump * 10, -372, out);
      return tube(`M ${s * L(86, 104, k)},-258 Q ${N(ex + s * 6)},${N(-252)} ${N(ex)},${N(ey)} T ${N(hxx)},${N(hyy)}`, WHITE, 9) + (k < 0.4 ? `<path d="M ${s * 104},-262 q ${s * 12},${N(-18 - pump * 8)} ${s * 28},-8" ${st(WHITE)}/>` : '') + hand(hxx, hyy - 8, s * L(-6, 30, out), WHITE); };
    return `${A(-1)}
      <clipPath id="tc"><path d="${toothShape(o)}"/></clipPath><path d="${toothShape(o)}" ${st(WHITE)}/>
      <g clip-path="url(#tc)"><path d="M -180,${N(by - 12)} C -40,${N(by)} 60,${N(by)} 190,${N(by - 14)} L 190,${N(by + 12)} C 60,${N(by + 26)} -40,${N(by + 26)} -180,${N(by + 14)} Z" ${st(RED)}/><path d="M -64,-86 h 46" ${line(3.4, RED)}/><path d="M -64,-74 h 46" ${line(3.4, RED)}/><path d="M 26,-86 h 46" ${line(3.4, RED)}/><path d="M 26,-74 h 46" ${line(3.4, RED)}/></g><path d="${toothShape(o)}" ${line()}/>
      ${eye(L(22, -62, k), L(-288, -610, k), L(19, 40, k), { px: L(5 + lx, 5, k), py: L(3 + ly, 3, k), pr: L(3.3, 24, k), lid: L(0.22, 0, clamp(k * 3)), color: WHITE, shut: p.blink && k < 0.1 })}${eye(L(57, 22, k), L(-286, -636, k), L(18, 38, k), { px: L(5 + lx, 5, k), py: L(3 + ly, 3, k), pr: L(3.2, 23, k), lid: L(0.22, 0, clamp(k * 3)), color: WHITE, shut: p.blink && k < 0.1 })}
      <path d="M ${N(L(-2, -100, k))},${N(L(-314, -662, k))} L ${N(L(36, -64, k))},${N(L(-303, -676, k))}" ${line(5)}/><path d="M ${N(L(82, 64, k))},${N(L(-312, -686, k))} L ${N(L(46, 28, k))},${N(L(-303, -696, k))}" ${line(5)}/>
      ${k > 0.8 ? `<path d="M -120,-330 q 14,-4 20,8" ${line(1.8)}/><path d="M 128,-330 q -14,-4 -20,8" ${line(1.8)}/><path d="M -70,-232 q 14,10 28,6" ${line(1.8)}/>` : ''}
      ${o < 0.06 ? `<clipPath id="tg"><path d="${GRIN}"/></clipPath><path d="${GRIN}" ${st('#6a1a22')}/><g clip-path="url(#tg)"><path d="M 0,-262 h 20 v 16 h -20 Z" ${st('#ffffff', 1.8)}/><path d="M 22,-262 h 18 v 19 h -18 Z" ${st('#ffffff', 1.8)}/><path d="M 42,-262 h 19 v 17 h -19 Z" ${st('#ffffff', 1.8)}/><path d="M 63,-262 h 22 v 15 h -22 Z" ${st('#ffffff', 1.8)}/><ellipse cx="44" cy="-206" rx="22" ry="12" ${st('#e2767c', 1.8)}/></g><path d="${GRIN}" ${line()}/>` : gape('tm', m, o, this, p.inner)}
      ${A(1)}${sweat([[-150, -480], [160, -520]], o)}`;
  },
};

// A rain cloud on holiday.
const cloudBase = 'M -122,-150 C -180,-152 -190,-216 -144,-236 C -156,-294 -92,-324 -56,-292 C -34,-350 48,-350 64,-292 C 110,-320 164,-282 142,-236 C 186,-214 172,-148 120,-150 C 60,-146 -60,-146 -122,-150 Z';
const cloudShape = morph(cloudBase, 'M -150,-150 C -226,-156 -240,-300 -184,-356 C -200,-480 -116,-560 -66,-506 C -40,-620 60,-620 80,-506 C 140,-556 214,-470 182,-356 C 240,-300 220,-150 150,-150 C 70,-144 -70,-144 -150,-150 Z');
const cloud = {
  name: 'cloud', bg: ['#8fc8ee', '#9fd98a', '#7fbbe2'], enter: 'float', leave: 'float', teeth: 'none', tongue: '#f08aa0', inside: '#5b2a5c',
  shut: { cx: 70, cy: -232, rx: 15, ry: 3 }, wide: { cx: 4, cy: -348, rx: 132, ry: 146, rot: 0 },
  draw(p) {
    const o = p.o, k = clamp(o), m = mouthAt(this.shut, this.wide, o), C = '#ffffff', wave = p.act === 'idle' ? Math.sin(p.t * 9) * 14 * ss(0.3, 0.6, p.t) * (1 - ss(1.1, 1.3, p.t)) : 0, dangle = p.act === 'fly' ? 1 : 0;
    const leg = (x, i) => { const a = p.ph + i * Math.PI, fx = x + Math.sin(a) * 30 * p.amt + dangle * Math.sin(p.t * 5 + i) * 8, up = Math.max(0, Math.cos(a)) * 22 * p.amt;
      return tube(`M ${x},-150 Q ${N((x + fx) / 2 + 8 * p.amt)},${N(-80 - up / 2)} ${N(fx + 2)},${N(-16 - up)}`, C, 9) + at(`<path d="M -15,-8 C -18,4 -8,4 0,4 L 30,4 C 38,4 36,-4 28,-6 Z" ${st('#a8683a')}/><path d="M -8,-8 q 12,-14 24,2" ${line(4.5)}/><path d="M -8,-8 q 12,-14 24,2" ${line(2.4, '#a8683a')}/>`, fx, -up, 1, dangle * 18); };
    const drop = (x, i) => { const f = (p.t * 0.9 + i * 0.37) % 1; return `<path d="M ${x},${N(-140 + f * 130)} q -8,14 0,19 q 8,-5 0,-19 Z" ${st('#2f8fe0', 1.8)} opacity="${N(clamp((1 - f) * 4))}"/>`; };
    const big = k > 0.25, ex = L(54, -64, k), ey = L(-258, -560, k), ex2 = L(86, 34, k), ey2 = L(-256, -580, k);
    return `${[-92, -66, -4, 84, 108].map(drop).join('')}${leg(-36, 0)}${leg(38, 1)}
      ${arm(L(-150, -196, k), L(-212, -300, k), L(-200, -262, k), L(-272, -396, k) + wave * 0.3, C, 0.2, L(-8 + wave, -30, k))}
      <clipPath id="cc"><path d="${cloudShape(o)}"/></clipPath><path d="${cloudShape(o)}" ${st(C)}/><g clip-path="url(#cc)"><path d="M -260,-190 Q 0,-160 260,-198" ${line(11)}/><path d="M -260,-190 Q 0,-160 260,-198" ${line(6.6, '#3b3f4a')}/></g><path d="${cloudShape(o)}" ${line()}/>
      <path d="M 16,-206 C 18,-216 86,-218 90,-208 L 92,-172 C 90,-160 18,-158 14,-170 Z" ${st('#2fb6a4')}/><path d="M 26,-192 h 54" ${line(1.8)}/>
      ${at(`<path d="M 0,0 C 48,-22 96,-6 110,16 C 148,18 174,32 182,48 C 138,50 100,40 84,34 C 54,16 18,16 4,20 Z" ${st('#8fd94f')}/>`, L(22, 30, k), L(-316, -584, k), 1, L(0, -16, k))}
      ${big ? eye(ex, ey, L(8, 40, k), { px: 5, py: 3, pr: L(5, 26, k) }) + eye(ex2, ey2, L(8, 38, k), { px: 5, py: 3, pr: L(5, 24, k) }) : p.blink ? `<path d="M 48,-258 h 12" ${line()}/><path d="M 80,-256 h 12" ${line()}/>` : `<ellipse cx="${N(54 + p.look[0] * 3)}" cy="${N(-258 + p.look[1] * 3)}" rx="5" ry="7.5" fill="${INK}"/><ellipse cx="${N(86 + p.look[0] * 3)}" cy="${N(-256 + p.look[1] * 3)}" rx="5" ry="7.5" fill="${INK}"/>`}
      ${o < 0.06 ? `<path d="M 56,-234 q 14,12 28,0" ${line()}/>` : gape('cm', m, o, this, p.inner)}
      ${k > 0.8 ? `<path d="M -160,-250 q 14,-6 22,6" ${line(1.8)}/><path d="M 166,-250 q -14,-6 -22,6" ${line(1.8)}/>` : ''}
      ${arm(L(148, 190, k), L(-206, -300, k), L(199, 256, k), L(-148, -400, k), C, 0.2, L(172, 30, k))}${sweat([[-214, -470], [224, -500]], o)}`;
  },
};

// A traffic cone. He has seen things.
const ORANGE = '#f58a2e';
const coneShape = morph('M -80,-30 C -62,-170 -40,-320 -24,-424 C -18,-456 18,-456 24,-424 C 40,-320 62,-170 80,-30 C 30,-24 -30,-24 -80,-30 Z',
                        'M -80,-30 C -72,-150 -150,-300 -130,-470 C -112,-630 116,-636 134,-470 C 152,-300 72,-150 80,-30 C 30,-24 -30,-24 -80,-30 Z');
const cone = {
  name: 'cone', bg: ['#b9c4cc', '#8f9aa3', '#a9b5be'], enter: 'step', leave: 'shuffle', teeth: 'few', inside: '#6a2430',
  shut: { cx: 2, cy: -292, rx: 14, ry: 2 }, wide: { cx: 2, cy: -436, rx: 104, ry: 128, rot: 4 },
  draw(p) {
    const o = p.o, k = clamp(o), m = mouthAt(this.shut, this.wide, o), tw = p.act === 'idle' ? Math.sin(p.t * 13) * 3 * ss(0.4, 0.6, p.t) * (1 - ss(1.0, 1.2, p.t)) : 0, sy = L(-250, -330, k), gy = L(-338, -606, k), g1 = L(-17, -52, k), g2 = L(19, 44, k), gr = L(15, 34, k);
    const tash = (s) => `<path d="M 0,${N(L(-304, -436 + 128, k) + (k > 0.3 ? 14 : 0))} C ${s * 20},${N(L(-318, -300, k))} ${s * L(52, 150, k)},${N(L(-312, -330, k) + tw)} ${s * L(60, 168, k)},${N(L(-286, -372, k) + tw)} C ${s * L(40, 140, k)},${N(L(-284, -300, k))} ${s * 16},${N(L(-282, -286, k))} 0,${N(L(-292, -292, k))} Z" ${st('#f4f1ea')}/>`;
    const caneX = 118 + Math.sin(p.ph) * 20 * p.amt;
    return `${legs([[-34, -30], [30, -30]], '#5b5148', p.ph, p.amt * 0.5, `<path d="M -12,-10 C -16,3 -8,3 0,3 L 26,3 C 34,3 32,-6 22,-8 C 12,-10 4,-14 -12,-10 Z" ${st('#7a5a8c')}/>`, 8)}
      ${arm(L(-52, -80, k), -222, L(-84, -196, k), L(-150, -330, k), ORANGE, -0.25, L(178, -30, k))}
      <path d="M -104,-30 L -112,-6 L 112,-6 L 104,-30 Z" ${st('#e0711a')}/>
      <clipPath id="kc"><path d="${coneShape(o)}"/></clipPath><path d="${coneShape(o)}" ${st(ORANGE)}/>
      <g clip-path="url(#kc)"><path d="M -220,${N(sy)} C -60,${N(sy + 12)} 60,${N(sy + 12)} 220,${N(sy)} L 220,${N(sy + 64)} C 60,${N(sy + 78)} -60,${N(sy + 78)} -220,${N(sy + 64)} Z" ${st('#ffffff')}/></g><path d="${coneShape(o)}" ${line()}/>
      ${o < 0.06 ? '' : gape('km', m, o, this, p.inner)}
      ${k < 0.5 ? tash(-1) + tash(1) : ''}
      ${eye(g1, gy, gr, { px: L(3 + p.look[0] * 4, 4, k), py: L(2 + p.look[1] * 3, 3, k), pr: L(2.6, 20, k), lid: L(0.3, 0, clamp(k * 3)), color: ORANGE, shut: p.blink && k < 0.1 })}${eye(g2, gy + 1, gr, { px: L(3 + p.look[0] * 4, 4, k), py: L(2 + p.look[1] * 3, 3, k), pr: L(2.6, 19, k), lid: L(0.3, 0, clamp(k * 3)), color: ORANGE, shut: p.blink && k < 0.1 })}
      <path d="M ${N(g1 - gr)},${N(gy)} L ${N(g1 - gr - L(14, 30, k))},${N(gy - 6)}" ${line()}/><path d="M ${N(g1 + gr)},${N(gy)} L ${N(g2 - gr)},${N(gy + 1)}" ${line()}/><path d="M ${N(g2 + gr)},${N(gy + 1)} L ${N(g2 + gr + L(12, 26, k))},${N(gy - 4)}" ${line()}/>
      <path d="M ${N(g1 - gr * 0.9)},${N(gy - gr - 6)} q ${N(gr)},-10 ${N(gr * 1.9)},0" ${line(4, '#f4f1ea')}/><path d="M ${N(g2 - gr * 0.9)},${N(gy - gr - 5)} q ${N(gr)},-10 ${N(gr * 1.9)},0" ${line(4, '#f4f1ea')}/>
      ${k > 0.8 ? `<path d="M -118,-380 q 14,-4 18,8" ${line(1.8)}/><path d="M 124,-380 q -14,-4 -18,8" ${line(1.8)}/>` : ''}
      <path d="M ${N(L(caneX - 14, 210, k))},${N(L(-176, -420, k))} L ${N(L(caneX, 262, k))},${N(L(-2, -250, k))}" ${line(6.5)}/><path d="M ${N(L(caneX - 14, 210, k))},${N(L(-176, -420, k))} L ${N(L(caneX, 262, k))},${N(L(-2, -250, k))}" ${line(3, '#8a5a36')}/>
      ${arm(L(54, 82, k), -226, L(caneX - 16, 206, k), L(-170, -410, k), ORANGE, 0.25, L(120, 40, k))}${sweat([[-160, -520], [170, -540]], o)}`;
  },
};
const CAST = [mailbox, tooth, cloud, cone];

// ---------------------------------------------------------------- the stage
const W = 1280, H = 720, GROUND = 640, MARK = 560, LAND = 850, SEG = 6.4, S = 0.76;       // S: how big everybody is drawn
const T = { antic: 1.35, open: 1.75, rise: 2.2, travel: 2.62, land: 3.55, shut: 3.45, go: 4.35, walk: 4.65, turn: 5.75 };
const mix = (a, b, t) => { const p = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)), A = p(a), B = p(b); return 'rgb(' + A.map((v, i) => Math.round(L(v, B[i], t))).join(',') + ')'; };
const ticks = (() => { let s = [], sd = 7; const r = () => { sd = (sd * 16807) % 2147483647; return sd / 2147483647; }; for (let i = 0; i < 26; i++) s.push([r() * W, 40 + r() * 470, 8 + r() * 16]); return s; })();
const place = (g, x, y, { flip = false, sx = 1, sy = 1, rot = 0, s = 1 } = {}) => `<g transform="translate(${N(x)},${N(y)}) rotate(${N(rot)}) scale(${N((flip ? -1 : 1) * sx * s * 100) / 100},${N(sy * s * 100) / 100})">${g}</g>`;

function frame(time) {
  const n = CAST.length, i = Math.floor(time / SEG) % n, u = time % SEG, A = CAST[i], B = CAST[(i + 1) % n];
  // ---- A: stands, opens, shuts, leaves
  const o = u < T.open ? 0 : u < T.shut ? back((u - T.open) / 0.42) + Math.sin(u * 9) * 0.012 * ss(T.open + 0.5, T.open + 0.8, u) : 1 - ss(T.shut, T.shut + 0.26, u);
  const antic = Math.sin(clamp((u - T.antic) / (T.open - T.antic)) * Math.PI), jig = ring(u - T.shut - 0.26, 24, 7) * 0.07;
  const shake = o > 0.9 ? Math.sin(u * 46) * 2.2 : 0, gone = clamp((u - T.go) / (SEG - 0.5 - T.go)), eIn = gone * gone;
  let ax = MARK + shake, ay = GROUND, aflip = false, arot = 0, aph = 0, aamt = 0, aact = u < T.antic ? 'idle' : 'watch';
  if (u > T.go) {
    if (A.leave === 'float') { ax = MARK - eIn * 420 + Math.sin(u * 3) * 14 * gone; ay = GROUND - Math.pow(gone, 1.5) * 880; arot = -8 * gone; aact = 'fly'; }
    else { const sp = A.leave === 'strut' ? 1.15 : A.leave === 'shuffle' ? 0.9 : 1, d = ss(T.go, T.go + 0.25, u); aflip = true; aamt = d; aph = (u - T.go) * (A.leave === 'shuffle' ? 22 : A.leave === 'strut' ? 15 : 12); ax = MARK - Math.pow(gone, 1.35) * 860 * sp;
      if (A.leave === 'strut') { arot = Math.sin(aph) * 7; ay = GROUND - Math.abs(Math.sin(aph)) * 16; aamt = 0; } }
  }
  const look = u < T.antic ? [Math.sin(u * 2.2) * 0.8, 0.2] : u < T.shut ? [0, 0] : [1, 0.5];
  // ---- B: rises inside the mouth, then gets to the ground his own way
  const mw = A.wide, mx = MARK + mw.cx * S, lip = GROUND + (mw.cy + mw.ry) * S, e1 = clamp((u - T.rise) / (T.travel - T.rise)), e2 = clamp((u - T.travel) / (T.land - T.travel)), inside = u >= T.rise && u < T.travel, outside = u >= T.travel;
  const top = [mx + 6, lip - mw.ry * S * 0.5];          // standing on the tongue, in full view
  let bx = top[0], by = L(lip + 250 * S, top[1], back(e1) * 0.94 + 0.06 * e1), bs = L(0.46, 0.6, e1), brot = 0, bflip = false, bph = 0, bamt = 0, bact = 'out', bsy = 1, tongue = '';
  if (outside) {
    const k = e2, ease = k * k * (3 - 2 * k);
    bs = L(0.6, 1, ease);
    if (B.enter === 'jump') { bx = L(top[0], LAND, k); by = L(top[1], GROUND, k * k) - Math.sin(k * Math.PI) * 190; brot = 360 * ease; }
    else if (B.enter === 'float') { bx = L(top[0], LAND, ease) + Math.sin(k * 9) * 10; by = L(top[1], GROUND, Math.pow(k, 2.2)) - Math.sin(k * Math.PI) * 70; brot = Math.sin(k * 9) * 5; }
    else if (B.enter === 'step') { const hop = Math.floor(k * 2.999), f = (k * 3) % 1; bx = L(top[0], LAND, (hop + f * f * (3 - 2 * f)) / 3); by = L(top[1], GROUND, Math.min(1, (hop + Math.pow(f, 2)) / 2.4)) - Math.sin(f * Math.PI) * 46; brot = Math.sin(f * Math.PI) * 6; }
    else { // slide: down the tongue, which has come out for the purpose
      const q = (t) => { const a = [mx + 30, lip - 30], b = [mx + 190, lip + 10], c = [LAND - 170, GROUND - 60], d = [LAND - 10, GROUND - 6], m1 = 1 - t; return [m1 * m1 * m1 * a[0] + 3 * m1 * m1 * t * b[0] + 3 * m1 * t * t * c[0] + t * t * t * d[0], m1 * m1 * m1 * a[1] + 3 * m1 * m1 * t * b[1] + 3 * m1 * t * t * c[1] + t * t * t * d[1]]; };
      const s = clamp(k / 0.82), pt = q(s * s), nx = q(Math.min(1, s * s + 0.02)); bx = L(top[0], pt[0], clamp(k * 6)); by = L(top[1], pt[1] - 4, clamp(k * 6)); brot = L(0, Math.atan2(nx[1] - pt[1], nx[0] - pt[0]) * 57.3 - 20, clamp(k * 6)) * (1 - ss(0.8, 1, k));
      if (k > 0.82) { bx = L(pt[0], LAND, ss(0.82, 1, k)); by = GROUND - Math.sin(ss(0.82, 1, k) * Math.PI) * 30; }
    }
    if (u >= T.land) { bx = LAND; by = GROUND; brot = 0; bs = 1; bsy = 1 - ring(u - T.land, 21, 7) * 0.2; bact = u < T.walk ? 'out' : 'idle'; }
    if (u >= T.walk) { const w = clamp((u - T.walk) / (T.turn - T.walk)), ww = w * w * (3 - 2 * w); bx = L(LAND, MARK, ww); bflip = u < T.turn; bamt = Math.sin(w * Math.PI) > 0.05 ? 1 : 0; bph = (u - T.walk) * 12; bact = 'walk'; bsy = 1 - ring(u - T.turn, 20, 9) * 0.1;
      if (B.name === 'tooth') { brot = Math.sin(bph) * 7 * bamt; by = GROUND - Math.abs(Math.sin(bph)) * 14 * bamt; bamt = 0; } if (B.name === 'cone') bph *= 1.8; }
  }
  // the tongue, when it is a slide
  if (B.enter === 'slide' && u > T.rise + 0.1 && u < T.land + 0.25) {
    const g = ss(T.rise + 0.1, T.travel, u) * (1 - ss(T.land - 0.1, T.land + 0.25, u)), ex = L(mx + 30, LAND + 10, g), ey = L(lip - 40, GROUND - 8, g);
    const d = `M ${N(mx + 8)},${N(lip - 46)} C ${N(L(mx + 30, mx + 200, g))},${N(L(lip - 50, lip + 20, g))} ${N(ex - 180 * g)},${N(ey - 60 * g)} ${N(ex)},${N(ey)}`;
    tongue = `<path d="${d}" ${line(46 + SW * 2)}/><path d="${d}" ${line(46, A.tongue || '#e2767c')}/><path d="${d}" ${line(1.8, 'rgba(20,16,18,0.35)')}/>`;
  }
  const bpose = { o: 0, t: Math.max(0, u - T.land), look: u > T.go ? [-0.6, 0.1] : [-1, -0.2], blink: false, ph: bph, amt: bamt, act: bact };
  const Bsvg = u >= T.rise ? B.draw(bpose) : '';
  const inner = inside ? place(Bsvg, (bx - ax) / S, (by - ay) / S, { s: bs, rot: brot }) : '';
  const apose = { o, t: u, look, blink: (u % 2.6) > 2.48 || (u > 0.72 && u < 0.84), ph: aph, amt: aamt, act: aact, inner };
  const Asvg = ax > -260 && ay > -200 ? place(A.draw(apose), ax, ay, { flip: aflip, rot: arot, s: S, sx: 1 + antic * 0.05 - jig, sy: 1 - antic * 0.07 + jig }) : '';
  // ---- the room: one flat colour, which turns into the next one's as he takes his mark
  const c = ss(T.go, SEG - 0.6, u), bg = mix(A.bg[0], B.bg[0], c), fl = mix(A.bg[1], B.bg[1], c), tk = mix(A.bg[2], B.bg[2], c);
  return `<rect width="${W}" height="${H}" fill="${bg}"/>${ticks.map((t) => `<path d="M ${N(t[0])},${N(t[1])} v ${N(t[2])}" stroke="${tk}" stroke-width="2" stroke-linecap="round"/>`).join('')}
    <path d="M 0,${GROUND - 8} C 400,${GROUND - 16} 880,${GROUND - 2} ${W},${GROUND - 10} L ${W},${H} L 0,${H} Z" fill="${fl}"/><path d="M 0,${GROUND - 8} C 400,${GROUND - 16} 880,${GROUND - 2} ${W},${GROUND - 10}" ${line()}/>
    ${Asvg}${tongue}${outside ? place(Bsvg, bx, by, { flip: bflip, rot: brot, s: bs * S, sy: bsy, sx: 2 - bsy }) : ''}`;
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
