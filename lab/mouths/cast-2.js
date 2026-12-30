// Out of the mouth: the cast, part two. See cast-1.js for what a character is made of.
import { INK, L, clamp, ss, back, ring, N, st, line, tube, at, hand, arm, eye, shoe, legs, LX, pulse, strings } from './kit.js';

// The moon. He has been up all night.
const MOON = '#f2e3a0', CRESCENT = 'M 40,-344.6 A 150 150 0 1 0 40,-55.4 A 110 144.6 0 0 1 40,-344.6 Z';
export const moon = {
  name: 'moon', cx: -40, gait: 'float', leave: 'float', done: 5.2,
  draw(p) {
    const o = p.mouth || 0, id = p.id, bob = Math.sin(p.t * 2) * 5, sq = p.squint || 0;
    return `<g transform="translate(0,${N(bob)})"><clipPath id="mn${id}"><path d="${CRESCENT}"/></clipPath><path d="${CRESCENT}" ${st(MOON)}/>
      <g clip-path="url(#mn${id})"><circle cx="-112" cy="-128" r="20" fill="#dcc97c"/><circle cx="-56" cy="-306" r="13" fill="#dcc97c"/><circle cx="-132" cy="-226" r="8" fill="#dcc97c"/><circle cx="-40" cy="-84" r="9" fill="#dcc97c"/>
        ${o > 0.06 ? `<ellipse cx="-62" cy="-156" rx="${N(4 + 28 * o)}" ry="${N(3 + 32 * o)}" ${st('#5e1620')}/>` : ''}</g>
      <ellipse cx="-56" cy="-208" rx="20" ry="13" ${st(MOON)}/><ellipse cx="-66" cy="-208" rx="17" ry="11" fill="${MOON}"/>
      ${o > 0.06 ? '' : `<path d="M -92,-152 q 12,8 26,2" ${line()}/>`}
      ${eye(-104, -250, 17, { px: 6 + p.look[0] * 3, py: 3 + p.look[1] * 3, pr: 3, lid: L(0.4, 0.75, sq), color: MOON, bag: true, shut: p.blink || sq > 0.8 })}
      <path d="M -128,${N(-274 - sq * 6)} q 20,-12 44,-2" ${line(3)}/></g>`;
  },
  // He sneezes the cheese. Twice he nearly does; the third time he does.
  emit(u) {
    const in1 = pulse(u, 1.1, 0.6), in2 = pulse(u, 1.95, 0.75), hold = ss(2.2, 2.6, u) * (1 - ss(2.78, 2.84, u)), out = u >= 2.8 ? 1 : 0, fly = clamp((u - 2.8) / 0.55), skid = ss(3.35, 4.3, u);
    const me = { mouth: Math.max(in1 * 0.35, in2 * 0.6, hold * 0.7, out * (1 - ss(2.95, 3.3, u))), squint: Math.max(in1 * 0.6, hold, out * (1 - ss(3.0, 3.5, u))), lean: -in1 * 6 - Math.max(in2, hold) * 13 + (out ? ring(u - 2.8, 12, 5) * 17 + 15 * (1 - ss(2.8, 3.6, u)) : 0), look: [1, 0] };
    let g = null, over = '';
    if (u >= 2.8) {
      const x = u < 3.35 ? L(-20, LX - 110, fly) : L(LX - 110, LX, 1 - Math.pow(1 - skid, 2.4)), y = u < 3.35 ? L(-176, 0, fly * fly) - Math.sin(fly * Math.PI) * 24 : 0;
      g = { x, y, s: L(0.4, 1, ss(2.8, 3.5, u)), rot: u < 3.35 ? L(-240, 0, fly) : -ring(u - 3.35, 16, 5) * 9, pose: { look: [-1, 0], t: Math.max(0, u - 4.3), dizzy: u < 4.6 } };
      if (u < 3.25) for (let k = 0; k < 7; k++) { const a = (k - 3) * 0.22 - 0.1, d = (u - 2.8) * (260 + k * 40); over += `<path d="M ${N(-36 + Math.cos(a) * d)},${N(-166 + Math.sin(a) * d + (u - 2.8) ** 2 * 300)} q -6,10 0,14 q 6,-4 0,-14 Z" ${st('#dff0c8', 1.6)}/>`; }
      if (u > 3.35 && u < 4.2) over += `<path d="M ${N(x - 150)},-6 h 46 M ${N(x - 130)},-18 h 34" ${line(1.8)}/>`;
    }
    if (u > 3.5 && u < 4.4) over += `<path d="M -42,${N(-196 + (u - 3.5) * 40)} q -5,9 0,13 q 5,-4 0,-13 Z" ${st('#dff0c8', 1.6)}/>`;
    return { me, g, over, under: '' };
  },
};

// A wedge of cheese. He keeps to himself.
const CHEESE = '#f2c84b', UP = 58, HOLEAT = [-40, -112 - UP];
export const cheese = {
  name: 'cheese', cx: 10, gait: 'walk', done: 6.0, stepback: 80,
  draw(p) {
    const hole = p.hole || 0, r = 26 + 24 * hole, lx = p.look[0] * 4, ly = p.look[1] * 4, swing = Math.sin(p.ph) * 18 * p.amt, e = p.eyes || 0;
    return `${legs([[-66, -UP - 6], [52, -UP - 6]], '#4a4033', p.ph, p.amt * 0.8)}${arm(-128, -150 - UP, -160 - swing, -80 - UP, CHEESE, -0.2, 178)}
      <g transform="translate(0,${-UP})"><path d="M -130,-8 L -130,-214 Q -122,-230 -100,-222 L 148,-44 Q 164,-22 142,-8 Z" ${st(CHEESE)}/><path d="M -118,-12 L -118,-206" ${line(1.8, '#d39f2c')}/>
        ${[[-94, -176, 14], [-92, -56, 13], [96, -36, 9]].map(([x, y, q]) => `<ellipse cx="${x}" cy="${y}" rx="${q}" ry="${N(q * 0.9)}" ${st('#d39f2c')}/>`).join('')}
        <ellipse cx="-40" cy="-112" rx="${N(r)}" ry="${N(r * (0.9 + 0.1 * hole))}" ${st(hole > 0.08 ? '#33230c' : '#d39f2c')}/>
        ${p.dizzy ? `<path d="M 14,-102 l 14,10 m 0,-10 l -14,10" ${line(2.6)}/><path d="M 44,-94 l 14,10 m 0,-10 l -14,10" ${line(2.6)}/>` : eye(22, -98, 13 + e * 4, { px: 4 + lx, py: 2 + ly, pr: 2.6, lid: e > 0.3 ? 0 : 0.3, color: CHEESE, shut: p.blink, veins: e > 0.6 }) + eye(51, -90, 12 + e * 4, { px: 4 + lx, py: 2 + ly, pr: 2.6, lid: e > 0.3 ? 0 : 0.3, color: CHEESE, shut: p.blink, veins: e > 0.6 })}
        <path d="M 34,-64 q 12,${e > 0.3 ? -8 : 4} 26,2" ${line()}/></g>
      ${arm(96, -92 - UP, 136 + swing, -40 - UP, CHEESE, 0.25, 176)}`;
  },
  // He has no mouth, so a hole will have to do. The dog comes out of it, and keeps coming.
  emit(u) {
    const sc = 0.62, tx = HOLEAT[0] + 270 * sc, hole = (ss(1.5, 1.95, u) - ss(4.45, 4.9, u)), surge = [[1.9, 0.28], [2.6, 0.55], [3.25, 0.8], [3.85, 1]];
    let k = 0; for (const [t0, to] of surge) k = Math.max(k, to * ss(t0, t0 + 0.42, u));
    const head = -270 - 130 + k * (330 + 130), walk = ss(4.6, 5.8, u), hy = HOLEAT[1] / sc, yAt = (x) => L(hy, -88, ss(-270, -270 + 96, x));        // straight down out of the hole, then along the floor
    const me = { hole: Math.max(0, hole) + pulse(u, 1.15, 0.2) * 0.2 + pulse(u, 1.4, 0.2) * 0.2, eyes: ss(1.1, 1.4, u) * (1 - ss(4.8, 5.3, u)), look: u < 4.6 ? [-1, -1] : [1, 0], shake: u > 1.9 && u < 4.4 ? Math.sin(u * 40) * 1.2 : 0 };
    let g = null, over = '';
    if (u > 1.85) {
      const spine = []; for (let x = Math.max(-270, head - 300); x < head; x += 20) spine.push([x, yAt(x)]); spine.push([head, yAt(head)]); if (spine.length < 2) spine.unshift([head - 2, yAt(head)]);
      const slope = Math.atan2(yAt(head) - yAt(head - 30), 30) * 57.3;
      g = { x: L(tx, LX, walk), y: 0, s: L(sc, 1, walk), clip: u < 4.5 ? `M ${HOLEAT[0]},-2000 L 3000,-2000 L 3000,2000 L ${HOLEAT[0]},2000 Z` : null,
        pose: { spine: u < 4.5 ? spine : null, head: u < 4.5 ? slope - 10 * k : undefined, legs: [ss(0.72, 0.86, k), ss(4.35, 4.6, u)], tail: u > 4.3, ph: u * 12, amt: walk > 0 && walk < 1 ? 1 : 0, look: [1, 0], t: u } };
      const r = 26 + 24 * me.hole;
      if (u < 4.5) over = `<path d="M ${HOLEAT[0]},${N(HOLEAT[1] - r)} A ${N(r)} ${N(r)} 0 0 0 ${HOLEAT[0]},${N(HOLEAT[1] + r)}" ${line()}/>`;
    }
    return { me, g, over, under: '' };
  },
};

// A dog. Long.
const DOG = '#b5793f', EAR = '#7c4f26';
export const dog = {
  name: 'dog', cx: -30, gait: 'walk', wide: 520, done: 6.0,
  draw(p) {
    const sp = p.spine || [[-240, -88], [60, -88]], end = sp[sp.length - 1], lg = p.legs || [1, 1], jaw = p.jaw || 0, ha = p.head ?? -18, wag = Math.sin(p.t * 14) * 12;
    const d = 'M ' + sp.map((q) => N(q[0]) + ',' + N(q[1])).join(' L '), lump = p.lump;
    const leg = (x, i, k) => { if (k < 0.05) return ''; const sw = Math.sin(p.ph + i * 1.6) * 12 * p.amt; return tube(`M ${x},-70 L ${N(x + sw)},${N(L(-70, -10, k))}`, DOG, 15) + `<ellipse cx="${N(x + sw + 5)}" cy="${N(L(-66, -5, k))}" rx="15" ry="8" ${st(DOG)}/>`; };
    const head = `<g transform="translate(${N(end[0])},${N(end[1])}) rotate(${N(ha)})">
      ${jaw > 0.03 ? `<path d="M 34,-10 L 122,-16 L ${N(34 + 80 * Math.cos(jaw * 0.6))},${N(-4 + 80 * Math.sin(jaw * 0.6))} Z" ${st('#5e1620')}/>` : ''}
      <g transform="rotate(${N(jaw * 34)} 34 -6)"><path d="M 30,-12 C 70,-8 108,-10 114,0 C 104,13 62,14 32,6 Z" ${st(DOG)}/></g>
      <ellipse cx="18" cy="-26" rx="46" ry="42" ${st(DOG)}/><path d="M 30,-46 C 70,-54 124,-46 128,-26 C 128,-10 90,-4 38,-6 Z" ${st(DOG)}/><ellipse cx="36" cy="-26" rx="22" ry="19" fill="${DOG}"/>
      <ellipse cx="128" cy="-32" rx="11" ry="9" fill="${INK}"/>${eye(42, -54, 12, { px: 3 + p.look[0] * 3, py: 2, pr: 2.6, lid: p.strain ? 0 : 0.38, color: DOG, shut: p.blink, veins: !!p.strain })}
      <path d="M 2,-56 C -24,-58 -32,-14 -16,6 C -2,12 14,-8 12,-38 Z" ${st(EAR)}/></g>`;
    return `<path d="M ${N(sp[0][0])},${N(sp[0][1])} q -34,-6 ${N(-40 + (p.tail === false ? 0 : wag))},-52" ${line(8 + 4.4)}/><path d="M ${N(sp[0][0])},${N(sp[0][1])} q -34,-6 ${N(-40 + (p.tail === false ? 0 : wag))},-52" ${line(8, DOG)}/>
      ${leg(-214, 0, lg[1])}${leg(-180, 1, lg[1])}${leg(18, 2, lg[0])}${leg(50, 3, lg[0])}
      ${lump ? `<ellipse cx="${N(lump.x)}" cy="-88" rx="${N(lump.r)}" ry="${N(34 + lump.r * 0.7)}" ${st(DOG)}/>` : ''}${tube(d, DOG, 68)}${lump ? `<ellipse cx="${N(lump.x)}" cy="-88" rx="${N(Math.max(1, lump.r - 4))}" ry="${N(30 + lump.r * 0.7)}" fill="${DOG}"/>` : ''}
      <path d="M ${N(end[0] - 26)},${N(end[1] - 36)} q 10,34 0,72" ${line(7, '#c8443c')}/>${head}`;
  },
  // Something works its way up him from the far end. He brings it up: one sock.
  emit(u) {
    const along = ss(1.1, 2.6, u), sc = 0.62, down = ss(2.5, 2.9, u) * (1 - ss(3.9, 4.3, u)), jaw = ss(2.7, 3.0, u) * (1 - ss(3.5, 3.8, u)), sniff = pulse(u, 3.55, 0.35) * 0.4;
    const me = { lump: along > 0.01 && along < 0.99 ? { x: L(-225, 40, along) + Math.sin(u * 9) * 4, r: 30 * Math.sin(along * Math.PI) ** 0.4 } : null, head: -18 + down * 46 + sniff * 30, jaw, strain: u > 1.1 && u < 3.3, look: [0.5, 1], shake: pulse(u, 2.62, 0.14) * 3 + pulse(u, 2.84, 0.14) * 3 };
    let g = null, over = '';
    if (u > 2.95) {
      const drop = clamp((u - 2.95) / 0.45), up = ss(4.3, 5.0, u), hop = clamp((u - 5.05) / 0.75), lie = [384, -45 * sc];
      const x = u < 5.05 ? L(170, lie[0], drop) : L(lie[0], LX, hop), rot = L(-90, 0, up) + (u > 3.9 && u < 4.3 ? Math.sin(u * 30) * 4 : 0);
      const y = u < 4.3 ? L(-64, lie[1], drop * drop) : u < 5.05 ? L(lie[1], 0, up) : -Math.abs(Math.sin(hop * Math.PI * 2)) * 50;
      g = { x, y, s: L(L(0.25, sc, clamp(drop * 2)), 1, up), rot, pose: { limp: 1 - up, look: [-1, 0], t: Math.max(0, u - 5.0) } };
      if (u < 3.7) over = strings([[L(172, 184, drop), -66 + down * 16, L(-60, -24, drop), 8]]);
    }
    return { me, g, over, under: '' };
  },
};

// A sock. The other one is gone.
const SOCK = '#ece9df', SOCKSHAPE = 'M -45,-330 L 45,-330 L 46,-112 C 62,-94 152,-98 152,-52 C 152,-14 112,0 60,0 L -8,0 C -40,0 -52,-30 -46,-72 Z', CUFF = -330;
export const sock = {
  name: 'sock', cx: 50, gait: 'hop', done: 6.0,
  draw(p) {
    const id = p.id, limp = p.limp || 0, lx = p.look[0] * 4, ly = p.look[1] * 4, R = 45 * (1 + (p.cuff || 0)), lump = p.lump, worn = p.worn || 0;
    const toes = worn > 0.05 ? [112, 128, 142].map((x, i) => `<circle cx="${x}" cy="${N(-86 + i * 8 - Math.abs(Math.sin(p.t * 14 + i * 1.4)) * 9 * worn)}" r="${N(11 * worn)}" ${st(SOCK)}/>`).join('') : '';
    const face = limp > 0.5 ? `<path d="M -16,-236 h 16" ${line()}/><path d="M 14,-234 h 16" ${line()}/>` : `${eye(-8, -236, 14 + (p.wide ? 3 : 0), { px: 3 + lx, py: 3 + ly, pr: 2.6, lid: p.wide ? 0 : 0.42, color: SOCK, shut: p.blink, bag: true, veins: !!p.wide })}${eye(22, -234, 13 + (p.wide ? 3 : 0), { px: 3 + lx, py: 3 + ly, pr: 2.6, lid: p.wide ? 0 : 0.42, color: SOCK, shut: p.blink, bag: true, veins: !!p.wide })}<path d="M -26,-262 l 22,-6" ${line(3)}/><path d="M 40,-258 l -20,-8" ${line(3)}/>`;
    return `<clipPath id="sk${id}"><path d="${SOCKSHAPE}"/></clipPath>${limp > 0.5 ? arm(-45, -226, -52, -138, SOCK, -0.06, 180) : arm(-45, -226, -70, -150, SOCK, -0.2, 178)}
      ${toes}${lump ? `<ellipse cx="0" cy="${N(lump.y)}" rx="${N(40 + lump.r * 1.2)}" ry="${N(16 + lump.r * 1.5)}" ${st(SOCK)}/>` : ''}
      <path d="${SOCKSHAPE}" ${st(SOCK)}/><g clip-path="url(#sk${id})"><circle cx="146" cy="-40" r="46" fill="#bdb8ab"/><circle cx="-44" cy="-16" r="42" fill="#bdb8ab"/><rect x="-60" y="-318" width="120" height="12" fill="#3f6fb5"/><rect x="-60" y="-298" width="120" height="9" fill="#c8443c"/></g><path d="${SOCKSHAPE}" ${line()}/>
      ${lump ? `<ellipse cx="0" cy="${N(lump.y)}" rx="${N(37 + lump.r * 1.2)}" ry="${N(12 + lump.r * 1.5)}" fill="${SOCK}"/>` : ''}
      ${R > 46 ? `<path d="M -45,-296 L ${N(-R)},${CUFF} L ${N(R)},${CUFF} L 45,-296 Z" ${st(SOCK)}/><path d="M -43,-296 L 43,-296" ${line(4, SOCK)}/>` : ''}
      <ellipse cx="0" cy="${CUFF}" rx="${N(R)}" ry="${N(9 * R / 45)}" ${st('#3a3a40')}/>${face}<path d="M -2,-198 q 10,${p.wide ? 8 : -6} 22,0" ${line()}/>
      ${limp > 0.5 ? arm(45, -226, 52, -138, SOCK, 0.06, 180) : arm(45, -226, 72, -150, SOCK, 0.2, 182)}`;
  },
  // There is a foot in him after all. It leaves the way feet leave socks: up, out of the top, heel last.
  emit(u) {
    const sc = 0.55, climb = ss(2.2, 2.9, u), rise = Math.max(0.34 * back(clamp((u - 2.9) / 0.4)), 0.66 * ss(3.4, 3.75, u), ss(3.95, 4.3, u)), out = u >= 4.3, jump = clamp((u - 4.45) / 0.7);
    const wide = ss(0.5, 0.75, rise) * (1 - ss(4.3, 4.6, u)), cuff = (ss(2.75, 3.0, u) * 0.4 + wide * 0.5) * (1 - ss(4.3, 4.7, u)) + ring(u - 4.3, 24, 7) * 0.15;
    const me = { worn: (ss(1.05, 1.3, u) - ss(1.9, 2.3, u)), lump: u > 1.9 && u < 2.95 ? { y: L(-70, -300, climb), r: 20 * Math.sin(clamp((u - 1.9) / 1.05) * Math.PI) ** 0.5 } : null, cuff, wide: u > 1.1 && u < 4.4, limp: u > 4.3 && u < 5.1 ? 1 : 0,
      look: u < 2.2 ? [1, 1] : [0, -1], sy: 1 - pulse(u, 4.32, 0.7) * 0.2, shake: u > 2.9 && u < 4.3 ? Math.sin(u * 42) * 1.5 : 0 };
    let g = null, over = '';
    if (u > 2.85) {
      const R = 45 * (1 + cuff), top = CUFF + 300 * sc, y = !out ? L(top + 6, CUFF + 2, rise) : u < 4.45 ? CUFF - 4 : L(CUFF - 4, 0, jump * jump) - Math.sin(jump * Math.PI) * 70;
      g = { x: !out || u < 4.45 ? 15 * sc : L(15 * sc, LX, jump), y, s: L(sc, 1, ss(4.45, 5.2, u)), sx: L(1, 0.78, wide), sy: 1 - pulse(u, 5.15, 0.2) * 0.1,
        clip: !out ? `M ${N(-R)},${CUFF} A ${N(R)} ${N(9 * R / 45)} 0 0 0 ${N(R)},${CUFF} L 900,${CUFF} L 900,-3000 L -900,-3000 L -900,${CUFF} Z` : null, pose: { wiggle: u > 4.0 && u < 5.3 ? 1 : 0, look: u < 4.45 ? [0, -1] : [-1, 0], t: u } };
      if (!out) over = `<path d="M ${N(-R)},${CUFF} A ${N(R)} ${N(9 * R / 45)} 0 0 0 ${N(R)},${CUFF}" ${line()}/>`;
    }
    return { me, g, over, under: '' };
  },
};

// A foot. Size eleven.
const SKIN = '#e8b89a';
export const foot = {
  name: 'foot', cx: 45, gait: 'hop', done: 5.8,
  draw(p) {
    const wig = p.wiggle || 0, o = p.mouth || 0, lx = p.look[0] * 4, ly = p.look[1] * 4;
    const toe = (x, y, rx, ry, i) => { const dy = Math.sin(p.t * 16 + i * 1.3) * 5 * wig; return `<ellipse cx="${x}" cy="${N(y + dy)}" rx="${rx}" ry="${ry}" ${st(SKIN)}/><path d="M ${x - rx * 0.5},${N(y + dy - ry * 0.55)} q ${rx * 0.5},-${ry * 0.3} ${rx},0" ${line(1.6)}/>`; };
    return `${toe(92, -104, 11, 11, 4)}${toe(112, -96, 12, 12, 3)}${toe(132, -84, 13, 13, 2)}${toe(152, -66, 15, 15, 1)}
      <path d="M -70,-300 L 40,-300 L 44,-120 C 80,-104 150,-92 176,-64 C 196,-40 180,0 150,0 L -50,0 C -92,0 -98,-50 -76,-90 Z" ${st(SKIN)}/>
      <ellipse cx="-15" cy="-300" rx="55" ry="9" ${st('#d79a80')}/><circle cx="-26" cy="-112" r="15" ${line(1.8)}/>
      ${toe(170, -32, 25, 23, 0)}<path d="M 156,-58 q 2,-10 10,-12 M 166,-58 q 4,-8 12,-8" ${line(1.4)}/>
      ${eye(-12, -250, 14 + (p.wide ? 4 : 0), { px: 3 + lx, py: 3 + ly, pr: 2.6, lid: p.wide ? 0 : 0.3, color: SKIN, shut: p.blink })}${eye(18, -248, 13 + (p.wide ? 4 : 0), { px: 3 + lx, py: 3 + ly, pr: 2.6, lid: p.wide ? 0 : 0.3, color: SKIN, shut: p.blink })}
      ${o > 0.06 ? `<ellipse cx="4" cy="-204" rx="${N(6 + 16 * o)}" ry="${N(4 + 18 * o)}" ${st('#5e1620')}/>` : `<path d="M -8,-206 q 12,6 26,0" ${line()}/>`}`;
  },
  // Something grows out of his mouth while he watches. It is a mushroom. He does not want to talk about it.
  emit(u) {
    const grow = Math.max(0.2 * ss(2.0, 2.3, u), 0.5 * ss(2.6, 2.95, u), 0.8 * ss(3.2, 3.55, u), ss(3.75, 4.0, u)), fly = clamp((u - 4.2) / 0.6), o = ss(1.6, 2.0, u) * (1 - ss(4.2, 4.5, u));
    const me = { mouth: o, wide: u > 1.2 && u < 4.8, wiggle: u > 1.1 && u < 4.4 ? 1 : pulse(u, 4.9, 0.5), look: [0, 1] };
    let g = null, over = '';
    if (u > 1.95) {
      const s0 = L(0.04, 0.5, grow), land = ss(4.8, 5.4, u);
      g = { x: u < 4.2 ? 8 : L(8, LX, fly), y: u < 4.2 ? -204 : L(-204, 0, fly * fly) - Math.sin(fly * Math.PI) * 90, s: L(s0, 1, land) * (1 + ring(u - 4.0, 24, 9) * 0.06), rot: u < 4.2 ? 74 + Math.sin(u * 5) * 3 : L(74, 0, ss(0, 0.8, fly)), sy: 1 - pulse(u, 4.8, 0.2) * 0.1,
        pose: { cap: u < 4.2 ? L(0.35, 1, ss(0.35, 1, grow)) : 1, look: [-1, 0], t: Math.max(0, u - 4.9), shut: u < 4.2 } };
    }
    if (u > 4.2 && u < 4.6) over += `<path d="M 26,-214 l 14,-8 M 28,-200 l 16,0 M 26,-188 l 14,8" ${line(1.8)}/>`;
    return { me, g, over, under: '' };
  },
};
