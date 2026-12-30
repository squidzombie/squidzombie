// Out of the mouth: the cast, part one. Each is three things: how he is drawn (draw), how he produces the next
// one (emit), and how he gets about (gait, leave).
// draw(p): t (his own clock), look [x, y], blink, ph and amt (walking), act, id, and whatever his own tricks need.
// emit(u, next): at u seconds into his turn, returns { me: extra pose for himself, g: the guest (where, how big, how
// clipped, how posed) or null, under / over: drawings behind and in front of the guest }, all in his own coordinates
// (his feet are 0,0). The guest has to end up standing at LX, 0, full size, by `done` seconds.
import { INK, L, clamp, ss, back, ring, N, st, line, tube, at, morph, hand, arm, eye, shoe, legs, gape, LX, pulse, strings, mix } from './kit.js';

// A mailbox. Nineteen years on the job.
const BLUE = '#4f8fe6';
const boxShape = morph('M -72,-120 C -74,-180 -76,-240 -77,-300 C -78,-340 -78,-372 -75,-400 C -71,-452 -41,-475 0,-475 C 45,-475 73,-451 77,-398 C 79,-370 80,-336 79,-300 C 79,-240 77,-180 74,-120 C 40,-113 -40,-113 -72,-120 Z',
                       'M -72,-120 C -78,-200 -74,-262 -66,-300 C -110,-330 -128,-420 -116,-520 C -104,-640 -40,-702 44,-690 C 130,-678 176,-590 166,-480 C 158,-390 120,-336 82,-312 C 80,-250 78,-190 74,-120 C 40,-113 -40,-113 -72,-120 Z');
const cup = (x, y, r = 0) => `<g transform="translate(${N(x)},${N(y)}) rotate(${N(r)})"><path d="M -13,-30 L 13,-30 L 10,12 L -10,12 Z" ${st('#ffffff')}/><path d="M -12,-16 L 12,-16 L 11,-1 L -11,-1 Z" ${st('#b9855a')}/><path d="M -16,-36 h 32 v 7 h -32 Z" ${st('#ffffff')}/></g>`;
export const mailbox = {
  name: 'mailbox', gait: 'walk',
  draw(p) {
    const e = p.eyes || 0, slot = p.slot || 0, bulge = p.bulge || 0, sip = p.act === 'idle' ? ss(0.2, 0.45, p.t) * (1 - ss(0.7, 0.92, p.t)) : p.sip || 0, swing = Math.sin(p.ph) * 26 * p.amt, lx = p.look[0] * 8, ly = p.look[1] * 7;
    const ry = L(6, 60, slot), rx = L(54, 62, slot), lift = 150 * bulge, er = 1 + 0.5 * e;
    const E = (x, y, r) => eye(x - 30 * bulge, y - lift - 10 * e, r * er, { px: L(6 + lx, 2, e), py: L(6 + ly, 9, e), pr: L(4.3, 3, e), lid: L(0.42, 0, clamp(e * 2.5)), color: BLUE, bag: e < 0.3, shut: p.blink && e < 0.1, veins: e > 0.55 });
    const hx = L(128, 74, sip) + swing * 0.6, hy = L(-278, -332, sip);
    return `${legs([[-30, -122], [28, -122]], '#39425a', p.ph, p.amt)}
      ${arm(-73, -300, -99 - swing, -192, BLUE, -0.3, 176)}
      <path d="M -76,-330 L -80,-424" ${line(5)}/><path d="M -80,-426 L -122,-430 L -124,-400 L -81,-396 Z" ${st('#e2463c')}/>
      ${p.bump ? p.bump.full ? `<ellipse cx="0" cy="${N(p.bump.y)}" rx="${N(66 + p.bump.r * 0.9)}" ry="${N(36 + p.bump.r * 1.4)}" ${st(BLUE)}/>` : `<ellipse cx="${N(76 + p.bump.r * 0.25)}" cy="${N(p.bump.y)}" rx="${N(p.bump.r * 0.75)}" ry="${N(p.bump.r)}" ${st(BLUE)}/>` : ''}
      <path d="${boxShape(bulge)}" ${st(BLUE)}/>${p.bump ? p.bump.full ? `<ellipse cx="0" cy="${N(p.bump.y)}" rx="${N(63 + p.bump.r * 0.9)}" ry="${N(32 + p.bump.r * 1.4)}" fill="${BLUE}"/>` : `<ellipse cx="${N(72 + p.bump.r * 0.25)}" cy="${N(p.bump.y)}" rx="${N(Math.max(1, p.bump.r * 0.75 - 3))}" ry="${N(Math.max(1, p.bump.r - 4))}" fill="${BLUE}"/>` : ''}
      <path d="M -73,-168 C -30,-161 40,-161 75,-168" ${line()}/>
      <path d="M -46,-292 L 18,-294 L 19,-252 L -45,-250 Z" ${st('#ffffff')}/><path d="M -36,-280 q 10,-5 20,0 t 22,0" ${line(1.8)}/><path d="M -36,-266 q 10,-5 20,0 t 12,0" ${line(1.8)}/>
      ${E(-10, -412, 25)}${E(38, -410, 24)}
      ${slot < 0.03 ? `<path d="M -46,-352 C -10,-349 30,-349 62,-353 L 62,-341 C 30,-338 -10,-338 -46,-341 Z" ${st('#1d1a1c')}/><path d="M -54,-340 q 4,-8 8,-12" ${line()}/><path d="M 70,-341 q -3,-8 -8,-12" ${line()}/>`
        : `<ellipse cx="8" cy="-346" rx="${N(rx)}" ry="${N(ry)}" ${st('#1d1a1c')}/><path d="M ${N(-rx)},-346 q -10,-3 -16,-12" ${line(1.8)}/><path d="M ${N(-rx - 2)},-340 q -10,3 -14,12" ${line(1.8)}/><path d="M ${N(16 + rx)},-346 q 10,-3 16,-12" ${line(1.8)}/><path d="M ${N(18 + rx)},-340 q 10,3 14,12" ${line(1.8)}/>`}
      ${arm(60, -288, hx, hy, BLUE, 0.28, 40, 0.95) + cup(hx + 6, hy - 22, L(6, -60, sip))}`;
  },
  // He posts the tooth: out through the slot, feet first, like a letter. It catches by the headband.
  emit(u) {
    const knock = pulse(u, 1.1, 0.16) + pulse(u, 1.5, 0.16), lumpT = ss(1.9, 2.7, u), out = ss(2.9, 4.35, u), hang = u > 4.35 && u < 5.0, gone = u >= 5.0, sc = 0.6;
    const pass = out * (1 - out) * 4, crown = ss(0.55, 0.95, out) * (u < 5.0 ? 1 : 0), cough = pulse(u, 4.95, 0.3);
    const slot = Math.max(ss(2.6, 2.95, u) * 0.16 + crown * 0.5 * (hang ? 0.75 + 0.08 * Math.sin(u * 30) : 1), cough * 0.75) * (1 - ss(5.25, 5.5, u));
    const me = { slot, bulge: crown * 0.22 + cough * 0.12, eyes: clamp(knock * 0.6 + ss(1.7, 2.2, u) * 0.75 + crown * 0.25) * (1 - ss(5.3, 5.9, u)), lean: (ss(2.5, 3.0, u) - ss(5.1, 5.5, u)) * 5, sip: ss(5.55, 5.8, u) * (1 - ss(6.0, 6.2, u)),
      bump: knock > 0.02 ? { y: -214, r: 26 * knock } : u > 1.9 && u < 2.75 ? { full: 1, y: L(-190, -330, lumpT), r: 30 * Math.sin(lumpT * Math.PI) ** 0.5 } : null, shake: hang ? Math.sin(u * 44) * 1.6 : 0 };
    let g = null, over = '', under = '';
    if (u > 2.9) {
      const top = -346 + 330 * sc, fall = clamp((u - 5.0) / 0.5), grow = ss(5.5, 6.0, u);
      const x = u < 5.0 ? 6 : L(6, LX, fall), y = u < 5.0 ? L(-346, top, out) + (hang ? Math.abs(Math.sin((u - 4.35) * 9)) * 7 * (5.0 - u) : 0) : L(top, 0, fall * fall) - Math.sin(fall * Math.PI) * 50;
      g = { x, y, s: L(sc, 1, grow), rot: hang ? Math.sin((u - 4.35) * 7) * 5 * (5.0 - u) : gone ? Math.sin(fall * Math.PI) * 14 : 0, sy: 1 - pulse(u, 5.5, 0.2) * 0.12, origin: hang ? [0, -330] : null,
        clip: gone ? null : `M ${N(8 - 62)},-346 A 62 ${N(L(6, 60, slot))} 0 0 1 ${N(8 + 62)},-346 L 900,-346 L 900,500 L -900,500 L -900,-346 Z`, pose: { act: u < 5.5 ? 'hang' : 'idle', t: Math.max(0, (u - 5.5) * 1.45), look: u < 5.0 ? [0, 1] : [-1, -0.2] } };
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
export const tooth = {
  name: 'tooth', gait: 'waddle',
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
export const cloud = {
  name: 'cloud', gait: 'walk', leave: 'float',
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
      const x0 = 70 + d - 448 * sc, lie = [LX - 150, -112 * sc], a = Math.min(1, pop), rot = L(90, 0, up), s = L(sc, 1, up);
      const x = u < 5.0 ? x0 : u < 5.5 ? L(x0, lie[0], a) : L(lie[0], LX, up), y = u < 5.0 ? -232 : u < 5.5 ? L(-232, lie[1], a * a) - Math.sin(a * Math.PI) * 60 : -112 * Math.sin(rot * Math.PI / 180) * s;       // as he tips upright, the corner of his base stays on the floor
      g = { x, y, s, rot: rot + (u >= 5.0 && u < 5.5 ? Math.sin(a * Math.PI) * -12 : 0) + pulse(u, 5.45, 0.25) * 6, clip: u < 5.0 ? 'M 70,-2000 L 3000,-2000 L 3000,2000 L 70,2000 Z' : null, pose: { tuck: u < 5.85, look: [-1, 0], t: Math.max(0, u - 5.9), specs: u > 5.0 && u < 5.95 ? 16 : 0 } };
      if (u < 5.0 && ry > 2) over = `<path d="M 70,${N(-232 - ry)} A ${N(Math.max(3, ry * 0.5))} ${N(ry)} 0 0 0 70,${N(-232 + ry)}" ${line()}/>` + (d > 30 ? strings([[74, -232 - ry * 0.7, -232 + ry * 0.7, 9]]) : '');
    }
    return { me, g, over, under: '' };
  },
};

// A traffic cone. He has seen things.
const ORANGE = '#f58a2e', CONE = 'M -80,-30 C -62,-170 -40,-320 -24,-424 C -18,-456 18,-456 24,-424 C 40,-320 62,-170 80,-30 C 30,-24 -30,-24 -80,-30 Z', SEAM = -262, RIM = 47;
export const cone = {
  name: 'cone', gait: 'walk', pace: 2,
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
  // His top comes open like a pedal bin, and the egg comes up in it like a scoop of ice cream.
  emit(u) {
    const sc = 0.55, lid = (ss(1.65, 2.15, u) - ss(5.45, 5.7, u)) * 112 + pulse(u, 1.15, 0.14) * 9 + pulse(u, 1.42, 0.14) * 12 + ring(u - 5.7, 30, 9) * 6;
    const rise = back(clamp((u - 2.35) / 0.9)) * 0.93 + 0.07 * ss(2.35, 3.25, u), stand = ss(4.15, 4.5, u), jump = clamp((u - 4.85) / 0.55);
    const me = { lid: Math.max(0, lid), eyes: ss(1.1, 1.3, u) * (1 - ss(5.8, 6.0, u)), specs: u > 5.65 && u < 6.1 ? -14 : pulse(u, 1.42, 0.2) * 8, look: u > 2.2 && u < 5.4 ? [-1, -1] : [0.4, 0.2], shake: pulse(u, 1.15, 0.14) * 3 + pulse(u, 1.42, 0.14) * 3 };
    let g = null, over = '';
    if (u > 2.3) {
      const sit = SEAM + 64 * sc, gy = u < 4.85 ? L(L(SEAM + 340 * sc, sit, rise), SEAM, stand) : L(SEAM, 0, jump * jump) - Math.sin(jump * Math.PI) * 60;
      g = { x: u < 4.85 ? 0 : L(0, LX, jump), y: gy, s: L(sc, 1, ss(4.85, 5.4, u)), sx: L(0.76, 1, ss(2.9, 3.2, u)) + ring(u - 3.2, 24, 8) * 0.05, sy: 1 - pulse(u, 5.4, 0.2) * 0.07,
        clip: u < 4.5 ? `M ${-RIM},${SEAM} A ${RIM} 11 0 0 0 ${RIM},${SEAM} L 900,${SEAM} L 900,-3000 L -900,-3000 L -900,${SEAM} Z` : null,
        pose: { look: u < 3.3 ? [0, -1] : u < 4.2 ? [Math.sin(u * 5), 0.3] : [-1, 0], blink: u > 3.5 && u < 3.62, t: Math.max(0, u - 5.5), act: u > 5.4 ? 'idle' : 'out' } };
      if (u < 4.5) over = `<path d="M ${-RIM},${SEAM} A ${RIM} 11 0 0 0 ${RIM},${SEAM}" ${line()}/>`;
    }
    return { me, g, over, under: '' };
  },
};

// An egg. He wears briefs.
const SHELL = '#f3e6c8', EGG = 'M 0,-330 C 70,-330 112,-230 112,-160 C 112,-90 62,-50 0,-50 C -62,-50 -112,-90 -112,-160 C -112,-230 -70,-330 0,-330 Z', CRACK = -208;
const zig = (x0, x1) => { let d = ''; for (let x = -130, i = 0; x <= 130; x += 20, i++) if (x >= x0 - 1 && x <= x1 + 1) d += (d ? ' L ' : 'M ') + x + ',' + (CRACK + (i % 2 ? 9 : -9)); return d; };
export const egg = {
  name: 'egg', gait: 'walk', pace: 1.3,
  draw(p) {
    const id = p.id, crack = p.crack || 0, open = p.open || 0, lx = p.look[0] * 5, ly = p.look[1] * 4, swing = Math.sin(p.ph) * 18 * p.amt, Z = zig(-130, 130).slice(2);
    const face = `${eye(26, -264, 15, { px: 4 + lx, py: 2 + ly, pr: 2.8, lid: p.worry ? 0 : 0.25, color: SHELL, shut: p.blink, veins: !!p.worry })}${eye(58, -262, 14, { px: 4 + lx, py: 2 + ly, pr: 2.8, lid: p.worry ? 0 : 0.25, color: SHELL, shut: p.blink, veins: !!p.worry })}
      <path d="M 8,-286 l 22,4" ${line(3.4)}/><path d="M 76,-284 l -20,4" ${line(3.4)}/><path d="M -6,-330 C 20,-342 50,-336 64,-318" ${line(1.8)}/><path d="M -2,-328 C 22,-334 44,-326 54,-312" ${line(1.8)}/><path d="M 0,-326 C 14,-326 30,-320 40,-308" ${line(1.8)}/>`;
    const briefs = `<g clip-path="url(#ec${id})"><path d="M -200,-120 Q 0,-100 200,-120 L 200,0 L -200,0 Z" ${st('#ffffff')}/><path d="M -200,-108 Q 0,-88 200,-108" ${line(1.8)}/><path d="M -70,-50 q 20,-34 52,-6" ${line(1.8)}/><path d="M 70,-50 q -20,-34 -52,-6" ${line(1.8)}/></g>`;
    const foot = `<path d="M -8,-9 C -12,2 -6,3 0,3 L 22,3 C 30,3 28,-5 20,-7 Z" ${st(SHELL)}/>`;
    const whole = `<clipPath id="ec${id}"><path d="${EGG}"/></clipPath>`;
    const lower = `<clipPath id="el${id}"><path d="M ${Z} L 300,200 L -300,200 Z"/></clipPath><g clip-path="url(#el${id})"><path d="${EGG}" ${st(SHELL)}/>${briefs}<path d="${EGG}" ${line()}/></g>`;
    const upper = `<clipPath id="eu${id}"><path d="M ${Z} L 300,-600 L -300,-600 Z"/></clipPath><g transform="rotate(${N(-open)} -110 ${CRACK})"><g clip-path="url(#eu${id})"><path d="${EGG}" ${st(SHELL)}/></g><path d="${zig(-110, 110)}" ${line()}/>${face}</g>`;
    return `${legs([[-38, -58], [38, -58]], SHELL, p.ph, p.amt * 0.7, foot, 8)}${arm(-108, -170, -128 - swing, -92, SHELL, -0.2, 178)}${whole}
      ${open > 0.5 ? `${upper}${lower}<ellipse cx="0" cy="${CRACK}" rx="100" ry="15" ${st('#f2b632')}/><path d="${zig(-110, 110)}" ${line()}/>`
        : `<path d="${EGG}" ${st(SHELL)}/>${briefs}<path d="${EGG}" ${line()}/>${face}<path d="${zig(L(22, -130, crack), L(78, 130, crack))}" ${line(crack > 0.05 ? 2.6 : 2.2)}/>`}
      ${arm(108, -170, 128 + swing, -92, SHELL, 0.2, 182)}`;
  },
  // He cracks along the mouth, the top half comes up on its hinge, and the moon rises out of the yolk.
  emit(u) {
    const sc = 0.5, open = (ss(1.9, 2.4, u) - ss(4.0, 4.45, u)) * 42 + ring(u - 2.4, 20, 7) * 4, crack = ss(1.3, 1.85, u) * (1 - ss(4.6, 5.3, u)), rise = ss(2.5, 3.9, u), drift = ss(4.0, 5.6, u);
    const me = { crack, open: Math.max(0, open), worry: u > 1.2 && u < 4.6, look: u < 1.9 ? [0, 1] : u < 4.2 ? [0, -1] : [1, 0], shake: pulse(u, 1.3, 0.12) * 2 + pulse(u, 1.55, 0.12) * 2 };
    let g = null, over = '';
    if (u > 2.4) {
      const top = CRACK - 70, y = u < 4.0 ? L(CRACK + 352 * sc, top, rise) : L(top, 0, drift * drift) - Math.sin(drift * Math.PI) * 70 + Math.sin(u * 3) * 4 * (1 - drift);
      g = { x: u < 4.0 ? 6 : L(6, LX, drift), y, s: L(sc, 1, drift), rot: Math.sin(u * 2.2) * 3 * (1 - drift), clip: u < 4.0 ? `M ${zig(-130, 130).slice(2)} L 300,${CRACK} L 300,-3000 L -300,-3000 L -300,${CRACK} Z` : null, pose: { t: u, look: [-0.4, 0.4], blink: u > 3.1 && u < 3.22 } };
      if (u < 4.0) over = `<path d="${zig(-110, 110)}" ${line()}/>` + (rise > 0.1 && rise < 0.9 ? strings([[-40, CRACK, CRACK - 60 * rise, 6], [56, CRACK, CRACK - 44 * rise, -5]], '#f2b632') : '');
    }
    return { me, g, over, under: '' };
  },
};
