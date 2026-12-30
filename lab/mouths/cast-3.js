// Out of the mouth: the cast, part three. See cast-1.js for what a character is made of.
import { INK, L, clamp, ss, back, ring, N, st, line, tube, at, hand, arm, eye, shoe, legs, LX, pulse, strings, rough, wob } from './kit.js';

// A mushroom. He's fine.
const STEM = '#f1e7cf', CAPRED = '#d9443a', MM = [14, -88];
export const mushroom = {
  name: 'mushroom', gait: 'waddle', done: 5.8,
  draw(p) {
    const cap = p.cap ?? 1, o = p.mouth || 0, id = p.id, lx = p.look[0] * 4, ly = p.look[1] * 4, fat = 1 + (p.stretch || 0) * 0.3, w = p.worry;
    return `${p.shut ? '' : arm(-48, -140, -74, -70, STEM, -0.2, 178)}
      <g transform="scale(${N(fat)},1)"><path d="M -46,-210 C -50,-120 -62,-50 -70,-14 C -40,6 40,6 70,-14 C 62,-50 50,-120 46,-210 Z" ${st(STEM)}/></g>
      <path d="M -56,-160 q 14,16 28,0 q 14,16 28,0 q 14,16 28,0 q 14,16 28,0" ${line(1.8)}/>
      <g transform="translate(0,-200) scale(${N(cap)}) translate(0,200)"><clipPath id="mc${id}"><path d="M -150,-200 C -150,-290 -80,-340 0,-340 C 80,-340 150,-290 150,-200 C 100,-186 -100,-186 -150,-200 Z"/></clipPath>
        <path d="M -150,-200 C -150,-290 -80,-340 0,-340 C 80,-340 150,-290 150,-200 C 100,-186 -100,-186 -150,-200 Z" ${st(CAPRED)}/>
        <g clip-path="url(#mc${id})"><circle cx="-84" cy="-262" r="24" ${st('#fbf6ea', 1.8)}/><circle cx="14" cy="-296" r="30" ${st('#fbf6ea', 1.8)}/><circle cx="96" cy="-236" r="20" ${st('#fbf6ea', 1.8)}/><circle cx="-20" cy="-218" r="14" ${st('#fbf6ea', 1.8)}/><circle cx="-142" cy="-206" r="16" ${st('#fbf6ea', 1.8)}/></g></g>
      ${p.shut ? `<path d="M -14,-128 h 22" ${line()}/><path d="M 16,-126 h 20" ${line()}/>` : eye(-2, w ? -136 : -128, 13 + (w ? 4 : 0), { px: 3 + lx, py: 3 + ly, pr: 2.6, lid: w ? 0 : 0.5, color: STEM, bag: true, shut: p.blink, veins: !!w }) + eye(26, w ? -134 : -126, 12 + (w ? 4 : 0), { px: 3 + lx, py: 3 + ly, pr: 2.6, lid: w ? 0 : 0.5, color: STEM, bag: true, shut: p.blink, veins: !!w })}
      ${o > 0.06 ? `<ellipse cx="${MM[0]}" cy="${N(MM[1] + 12 * o)}" rx="${N(7 + 28 * o)}" ry="${N(5 + 25 * o)}" ${st('#3d0f16')}/>` : `<path d="M 2,-90 q 12,5 24,0" ${line()}/>`}
      ${p.shut ? '' : arm(48, -140, 76, -70, STEM, 0.2, 182)}`;
  },
  // Something in his mouth is looking out. Then it wants to come out, and it is larger than his mouth.
  emit(u) {
    const o = ss(1.2, 1.7, u) * 0.62 + ss(2.9, 3.5, u) * 0.7 - ss(3.5, 3.75, u) * 1.32, push = ss(2.9, 3.5, u), fly = clamp((u - 3.5) / 0.7), hop = clamp((u - 4.2) / 0.45), stand = ss(4.7, 5.1, u);
    const me = { mouth: Math.max(0, o), stretch: push * (u < 3.5 ? 1 : 0) + ring(u - 3.5, 22, 7) * 0.4, worry: u > 1.6 && u < 4.4, look: [0, 1], lean: ring(u - 3.5, 14, 5) * -9 };
    let g = null, over = '';
    const rx = 7 + 28 * Math.max(0, o), ry = 5 + 25 * Math.max(0, o), my = MM[1] + 12 * Math.max(0, o);
    if (u > 1.75 && u < 3.5) {       // the eye in the dark
      const peek = ss(1.75, 2.1, u), glance = Math.sin(u * 4.2) * 0.7, r = L(L(0, 13, peek), 44, push);
      over = `<clipPath id="pk"><ellipse cx="${MM[0]}" cy="${N(my)}" rx="${N(rx)}" ry="${N(ry)}"/></clipPath><g clip-path="url(#pk)"><circle cx="${N(MM[0])}" cy="${N(my + 2)}" r="${N(r)}" ${st('#fbfaf4', 1.8)}/><circle cx="${N(MM[0] + glance * r * 0.4)}" cy="${N(my + 2)}" r="${N(r * 0.48)}" ${st('#3f9a8f', 1.6)}/><circle cx="${N(MM[0] + glance * r * 0.5)}" cy="${N(my + 2)}" r="${N(r * 0.22)}" fill="${INK}"/></g><ellipse cx="${MM[0]}" cy="${N(my)}" rx="${N(rx)}" ry="${N(ry)}" ${line()}/>`;
    }
    if (u >= 3.5) {
      const x = u < 4.2 ? L(MM[0] - 14, LX - 70, fly) : L(LX - 70, LX, hop), y = u < 4.2 ? L(MM[1] + 60, 0, fly * fly) - Math.sin(fly * Math.PI) * 190 : -Math.sin(hop * Math.PI) * 46;
      g = { x, y, s: L(0.4, 1, ss(3.5, 4.3, u)), sy: 1 - pulse(u, 4.2, 0.16) * 0.12 - pulse(u, 4.65, 0.16) * 0.08, pose: { legs: stand, spin: u < 4.65 ? (u - 3.5) * 420 : 0, look: u < 4.7 ? [0, 0] : [-1, 0], t: Math.max(0, u - 5.0) } };
      if (u < 3.75) over += `<path d="M ${MM[0] + 50},${MM[1] - 40} l 22,-20 M ${MM[0] + 62},${MM[1]} l 30,0 M ${MM[0] + 50},${MM[1] + 40} l 22,20" ${line(2.6)}/>`;
    }
    return { me, g, over, under: '' };
  },
};

// An eyeball. He's seen it.
const PUPIL = [38, -200];
export const eyeball = {
  name: 'eyeball', gait: 'walk', done: 6.0,
  draw(p) {
    const lg = p.legs ?? 1, sink = (1 - lg) * 88, d = p.dilate || 0, lx = p.look[0] * 10, ly = p.look[1] * 8, spin = p.spin || 0, pr = L(24, 74, d);
    return `${lg > 0.05 ? legs([[-34, -96 + sink], [34, -96 + sink]], '#3b4254', p.ph, p.amt, shoe('#f1ece0')) : ''}
      <g transform="translate(0,${N(sink)}) rotate(${N(spin)} 0 -196)">
        <path d="M -100,-206 q -26,-10 -34,10 q -8,20 -30,10" ${line(13 + 4.4)}/><path d="M -100,-206 q -26,-10 -34,10 q -8,20 -30,10" ${line(13, '#e58f8f')}/>
        <circle cx="0" cy="-196" r="108" ${st('#fbfaf4')}/>
        ${[[-104, -214, 34, -4], [-98, -170, 40, 6], [-76, -262, 30, 14], [-70, -128, 30, -12], [-20, -300, 16, 22]].map(([x, y, a, b]) => `<path d="M ${x},${y} q ${a * 0.5},${b - 6} ${a},${b}" ${line(1.5, '#c8382e')}/>`).join('')}
        <circle cx="${N(PUPIL[0] + lx * (1 - d))}" cy="${N(PUPIL[1] + ly * (1 - d))}" r="${N(Math.max(52, pr + 6))}" ${st('#3f9a8f')}/><circle cx="${N(PUPIL[0] + lx * (1 - d))}" cy="${N(PUPIL[1] + ly * (1 - d))}" r="${N(Math.max(40, pr + 2))}" ${line(1.6, '#2a6f66')}/>
        <circle cx="${N(PUPIL[0] + lx * (1 - d) * 1.15)}" cy="${N(PUPIL[1] + ly * (1 - d) * 1.15)}" r="${N(pr)}" fill="#0c090a"/>
        ${d < 0.3 ? `<circle cx="${N(PUPIL[0] + lx + 18)}" cy="${N(PUPIL[1] + ly - 20)}" r="9" fill="#ffffff"/>` : ''}
        ${p.tear ? `<path d="M 64,${N(-118 + p.tear * 60)} q -7,12 0,17 q 7,-5 0,-17 Z" ${st('#bfe6ff', 1.6)}/>` : ''}</g>`;
  },
  // His pupil opens like a door at the end of a corridor, and somebody is coming down the corridor.
  emit(u) {
    const d = ss(1.2, 1.9, u) - ss(4.5, 5.1, u), near = ss(1.9, 3.6, u), over2 = ss(3.6, 4.2, u), hop = clamp((u - 4.2) / 0.9);
    const me = { dilate: Math.max(0, d), look: [0, 0], shake: pulse(u, 1.25, 0.2) * 2, tear: u > 5.0 && u < 5.9 ? (u - 5.0) / 0.9 : 0 };
    let g = null;
    if (u > 1.9) {
      const s0 = L(0.03, 0.2, near * near), foot = [PUPIL[0] + 2, PUPIL[1] + 170 * s0 * 0.5 + 4], rim = [PUPIL[0] + 56, PUPIL[1] + 52];
      const x = u < 3.6 ? foot[0] : u < 4.2 ? L(foot[0], rim[0], over2) : L(rim[0], LX, hop), y = u < 3.6 ? foot[1] + Math.abs(Math.sin(u * 9)) * -3 * near : u < 4.2 ? L(foot[1], rim[1], over2) - Math.sin(over2 * Math.PI) * 22 : L(rim[1], 0, hop * hop) - Math.sin(hop * Math.PI) * 60;
      g = { x, y, s: L(s0, 1, ss(4.2, 5.2, u)), sy: 1 - pulse(u, 5.1, 0.18) * 0.08, clip: u < 3.6 ? `M ${PUPIL[0] - 74},${PUPIL[1]} a 74 74 0 1 0 148,0 a 74 74 0 1 0 -148,0 Z` : null, pose: { ph: u * 12, amt: u < 3.6 ? 1 : 0, look: [-0.2, 0], t: u, blink: u > 4.6 && u < 4.72 } };
    }
    return { me, g, over: '', under: '' };
  },
};

// An onion. Don't.
const ONION = '#cf8442', BULB = 'M 0,-340 C 16,-300 40,-290 70,-262 C 140,-200 140,-70 60,-30 C 30,-14 -30,-14 -60,-30 C -140,-70 -140,-200 -70,-262 C -40,-290 -16,-300 0,-340 Z', OM = [34, -150];
const peel = (x, y, r, k) => at(`<path d="M -40,0 C -30,-34 20,-44 44,-20 C 30,-16 10,-4 6,8 C -8,2 -26,2 -40,0 Z" ${st(ONION)}/><path d="M -22,-6 C -10,-22 14,-26 30,-18" ${line(1.6, '#a8642c')}/>`, x, y, k, r);
const SCRAPS = [[-214, -8, 10, 1], [-168, -6, 190, 0.9], [-128, -10, -20, 1.1], [-178, -26, 160, 0.8]];
export const onion = {
  name: 'onion', gait: 'walk', done: 6.2, after: { small: 1, cx: -150 },
  body(p) {
    const lx = p.look[0] * 4, ly = p.look[1] * 4, swing = Math.sin(p.ph) * 18 * p.amt, sob = Math.sin(p.t * 6) * 1.5;
    const h = p.hole || 0;
    return `${h > 110 ? '' : legs([[-36, -34], [36, -34]], '#6b4a2c', p.ph, p.amt * 0.8)}${h > 140 ? '' : arm(-118, -150, -146 - swing, -84, ONION, -0.2, 178)}
      <path d="M -6,-330 C -22,-372 -40,-384 -52,-378 C -36,-364 -26,-346 -18,-322 Z" ${st('#7fb85a')}/><path d="M 0,-332 C 2,-384 16,-404 28,-402 C 20,-380 16,-354 12,-326 Z" ${st('#7fb85a')}/><path d="M 8,-326 C 30,-360 52,-366 62,-356 C 44,-348 30,-334 20,-316 Z" ${st('#7fb85a')}/>
      <path d="${BULB}" ${st(ONION)}/><path d="M -20,-318 C -90,-240 -96,-110 -44,-34" ${line(1.6, '#a8642c')}/><path d="M 20,-318 C 92,-240 98,-110 46,-34" ${line(1.6, '#a8642c')}/><path d="M 0,-326 C -30,-230 -30,-120 -8,-28" ${line(1.6, '#a8642c')}/>
      <path d="M -30,-22 l -8,16 M -6,-18 l -2,18 M 18,-18 l 6,16 M 38,-24 l 10,14" ${line(1.6)}/>
      ${eye(14, -214, 16, { px: 3 + lx, py: 4 + ly, pr: 3, lid: 0.3, color: ONION, shut: p.blink, veins: true })}${eye(50, -212, 15, { px: 3 + lx, py: 4 + ly, pr: 3, lid: 0.3, color: ONION, shut: p.blink, veins: true })}
      <path d="M -6,-238 l 24,-10" ${line(3)}/><path d="M 72,-236 l -22,-10" ${line(3)}/>
      <path d="M 12,${N(-192 + ((p.t * 0.7) % 1) * 70)} q -6,10 0,14 q 6,-4 0,-14 Z" ${st('#bfe6ff', 1.6)}/>
      <path d="M 16,${N(-152 + sob)} q 8,-9 18,-2 q 8,7 18,-2" ${line()}/>
      ${h > 76 ? '' : arm(118, -150, 146 + swing, -84, ONION, 0.2, 182)}`;
  },
  draw(p) {
    const id = p.id, re = p.reform || 0;
    if (p.small) return at(this.body(p), -150, 0, 0.72);
    if (p.scraps !== undefined) return SCRAPS.map(([x, y, r, k]) => peel(L(x, -150, re), L(y, -110, re), r, k * (1 - re))).join('') + (re > 0.02 ? at(this.body(p), -150, 0, 0.72 * (back(re) * 0.9 + 0.1 * re)) : '');
    if (!p.hole) return this.body(p);
    const edge = rough(OM[0], OM[1], p.hole, p.hole, 22, 0.1, 3);        // his skin, with a hole in it that started at his mouth
    return `<clipPath id="oh${id}"><path clip-rule="evenodd" d="M -900,-900 H 900 V 300 H -900 Z ${edge}"/></clipPath><clipPath id="ob${id}"><path d="${BULB}"/></clipPath><g clip-path="url(#oh${id})">${this.body(p)}</g><g clip-path="url(#ob${id})"><path d="${edge}" ${line(7, '#e8b98a')}/><path d="${edge}" ${line(1.8)}/></g>`;
  },
  // He comes off in layers, from the mouth outwards. There is a cactus under there. What is left of him is smaller.
  emit(u) {
    const open = ss(1.7, 3.3, u), r = 6 + Math.pow(open, 1.7) * 330, gone = u >= 3.3, walk = ss(4.0, 5.4, u), reform = ss(4.5, 5.2, u);
    const me = gone ? { scraps: 1, reform, look: [1, 0] } : { hole: u > 1.7 ? r : 0, look: [0, 1], sy: 1 + pulse(u, 1.25, 0.4) * 0.05, shake: u > 1.7 ? Math.sin(u * 38) * 1.4 : 0 };
    let over = '';
    if (u > 2.2 && u < 3.3) over = SCRAPS.map(([x, y, rr, k], i) => { const f = clamp((u - 2.2 - i * 0.18) / 0.7); return f <= 0 ? '' : peel(L(OM[0] + (i - 1.5) * 50, x, f), L(OM[1] + (i % 2 ? 60 : -80), y, f * f) - Math.sin(f * Math.PI) * 70, rr * f * 3, k); }).join('');
    const g = u > 1.7 ? { under: !gone, clip: gone ? null : rough(OM[0], OM[1], r, r, 22, 0.1, 3), x: L(0, LX, walk), y: 0, s: L(0.8, 1, walk), pose: { ph: u * 12, amt: walk > 0 && walk < 1 ? 1 : 0, look: u < 3.6 ? [0, 0] : [1, 0], blink: u > 3.5 && u < 3.62, t: u } } : null;
    return { me, g, over, under: '' };
  },
};

// A cactus. Personal space.
const GREEN = '#69a85c', RIB = '#4f8746', CUP = 70, CM = [14, -238 - CUP];
export const cactus = {
  name: 'cactus', gait: 'walk', pace: 0.8, done: 6.4,
  draw(p) {
    const lx = p.look[0] * 4, ly = p.look[1] * 4, o = p.blow || 0, puff = p.puff || 0, w = p.worry, swing = Math.sin(p.ph) * 6 * p.amt;
    const ribs = [-30, 0, 30].map((x) => `<path d="M ${x},-30 L ${x},${x ? -368 : -386}" ${line(1.6, RIB)}/>`).join('');
    const sp = []; for (let y = -350; y <= -50; y += 50) sp.push([-55, y, -13, -5], [55, y + 20, 13, -5]);
    sp.push([-134, -200, -12, -4], [-134, -240, -12, -6], [-90, -156, -4, 12], [140, -250, 12, -4], [140, -300, 12, -6], [96, -206, 4, 12], [-112, -274, -4, -13], [118, -334, 4, -13], [-14, -392, -5, -12], [16, -392, 5, -12]);
    return `${legs([[-28, -CUP - 18], [28, -CUP - 18]], '#3b4254', p.ph, p.amt, shoe('#c8443c'))}
      <g transform="translate(0,${-CUP}) rotate(${N(swing * 0.3)})">${tube('M -55,-180 L -112,-180 L -112,-250', GREEN, 44)}${tube('M 55,-230 L 118,-230 L 118,-310', GREEN, 44)}
        <g transform="scale(${N(1 + puff * 0.08)},1)"><path d="M -55,-20 L -55,-320 C -55,-368 -28,-392 0,-392 C 28,-392 55,-368 55,-320 L 55,-20 C 30,-12 -30,-12 -55,-20 Z" ${st(GREEN)}/>${ribs}</g>
        <path d="M -55,-158 L -55,-202" ${line(4, GREEN)}/><path d="M 55,-208 L 55,-252" ${line(4, GREEN)}/>${sp.map(([x, y, dx, dy]) => `<path d="M ${x},${y} l ${dx},${dy}" ${line(1.6)}/>`).join('')}
        <circle cx="0" cy="-398" r="9" ${st('#f08aa0')}/><circle cx="-12" cy="-392" r="7" ${st('#f08aa0')}/><circle cx="12" cy="-392" r="7" ${st('#f08aa0')}/>
        ${eye(-6, -284, 14 + (w ? 3 : 0), { px: 4 + lx, py: 2 + ly, pr: 2.6, lid: w ? 0 : 0.22, color: GREEN, shut: p.blink || p.squeeze })}${eye(24, -282, 13 + (w ? 3 : 0), { px: 4 + lx, py: 2 + ly, pr: 2.6, lid: w ? 0 : 0.22, color: GREEN, shut: p.blink || p.squeeze })}
        ${puff > 0.2 ? `<path d="M -40,-244 q -10,8 -4,18" ${line(1.6)}/><path d="M 44,-244 q 10,8 4,18" ${line(1.6)}/>` : ''}
        ${o > 0.06 ? `<ellipse cx="14" cy="-238" rx="${N(4 + 6 * o)}" ry="${N(4 + 7 * o)}" ${st('#3d0f16')}/>` : `<path d="M 2,-238 h 22" ${line()}/>`}</g>`;
  },
  // He blows up a balloon, slowly, right next to his own arm. It has a face by the end.
  emit(u) {
    const breaths = [[1.7, 0.34], [2.5, 0.68], [3.3, 1]], free = ss(4.1, 5.7, u); let size = 0.06 * ss(1.6, 1.7, u), blowing = 0;
    for (const [t0, to] of breaths) { const k = ss(t0, t0 + 0.5, u); size = Math.max(size, to * k - 0.05 * pulse(u, t0 + 0.5, 0.3)); blowing = Math.max(blowing, pulse(u, t0, 0.5)); }
    const me = { blow: Math.max(ss(1.5, 1.7, u) * (1 - ss(4.0, 4.2, u)) * 0.6, blowing), puff: Math.max(pulse(u, 1.25, 0.4), ...breaths.map(([t0]) => pulse(u, t0 - 0.28, 0.3))), squeeze: blowing > 0.3, worry: u > 2.6 && u < 5.0, look: u > 2.6 && u < 4.4 ? [1, -0.3] : [1, 0], sy: 1 + pulse(u, 1.25, 0.4) * 0.03 };
    let g = null, over = '';
    if (u > 1.6) {
      const rot = L(100, 126, size), a = rot * Math.PI / 180, kx = 176 * size * Math.sin(a), ky = -176 * size * Math.cos(a), ax = CM[0] + 6 - kx, ay = CM[1] - ky;        // the knot stays at his lips
      g = { x: L(ax, LX, free), y: L(ay, 0, free) - Math.sin(free * Math.PI) * 120, rot: L(rot, 0, ss(0, 0.6, free)) + Math.sin(u * 2.4) * 4 * free * (1 - free) * 4, s: size > 0.999 || free > 0 ? 1 : size,
        pose: { string: free, face: ss(3.5, 3.9, u), awake: u > 4.3, look: [-1, 0.3], t: u, squeak: u > 3.5 && u < 4.1 } };
    }
    return { me, g, over, under: '' };
  },
};

// A balloon. Nervous.
const RUBBER = '#d9443a', BM = [12, -268];
const bit = (x, y, r, k = 1) => at(`<path d="M -16,-4 C -8,-16 10,-14 18,-2 C 10,8 -6,10 -16,-4 Z" ${st(RUBBER)}/>`, x, y, k, r);
const BITS = [[-70, -6, 20], [-24, -4, 160], [30, -8, -30], [78, -5, 100], [4, -14, 60]];
export const balloon = {
  name: 'balloon', gait: 'float', leave: 'blow', done: 6.0, after: { popped: 1 },
  draw(p) {
    const str = p.string ?? 1, face = p.face ?? 1, lx = p.look[0] * 4, ly = p.look[1] * 4, bob = Math.sin(p.t * 2.2) * 4 * str;
    if (p.popped || p.burst !== undefined) {
      const f = p.popped ? 1 : clamp(p.burst / 1.1);
      return BITS.map(([x, y, r], i) => bit(L(Math.cos(i * 1.3) * 60, x, f), L(-300 + Math.sin(i * 1.3) * 60, y, f * f) - Math.sin(f * Math.PI) * (90 + i * 20), r + (1 - f) * 400 * (i % 2 ? 1 : -1))).join('') + `<path d="M -30,${N(L(-176, -3, f))} q 20,${N(-10 * (1 - f) - 6)} 40,0 t 40,0 t 30,0" ${line(1.6)}/>`;
    }
    let poke = ['', ''];
    if (p.poke) { const a = p.poke.a, nx = Math.cos(a), ny = Math.sin(a), bx = nx * 94, by = -300 + ny * 114, h = 30 * p.poke.k; poke = [`<path d="M ${N(bx - ny * 20)},${N(by + nx * 20)} L ${N(bx + nx * h)},${N(by + ny * h)} L ${N(bx + ny * 20)},${N(by - nx * 20)} Z" ${st(RUBBER)}/>`, `<circle cx="${N(bx - nx * 8)}" cy="${N(by - ny * 8)}" r="20" fill="${RUBBER}"/>`]; }
    return `<path d="M 0,-176 q ${N(16 * str)},${N(44 * str)} 0,${N(88 * str)} t 0,${N(88 * str)}" ${line(1.6)}/>
      <g transform="translate(0,${N(bob)})">${poke[0]}<path d="M -9,-170 L 9,-170 L 0,-188 Z" ${st(RUBBER)}/><ellipse cx="0" cy="-300" rx="96" ry="116" ${st(RUBBER)}/>${poke[1]}
        <path d="M -62,-352 q 10,-34 44,-46" ${line(5, '#f4a39c')}/>
        ${face < 0.5 ? '' : p.awake === false ? `<path d="M -22,-314 q 12,8 24,0" ${line()}/><path d="M 14,-312 q 12,8 24,0" ${line()}/>` : eye(-8, -316, 16, { px: 3 + lx, py: 2 + ly, pr: 2.6, color: RUBBER, shut: p.blink }) + eye(27, -314, 15, { px: 3 + lx, py: 2 + ly, pr: 2.6, color: RUBBER, shut: p.blink }) + `<path d="M -30,-344 l 22,-8" ${line(3)}/><path d="M 48,-340 l -20,-10" ${line(3)}/>`}
        ${face < 0.5 ? '' : p.gasp ? `<ellipse cx="${BM[0]}" cy="${BM[1]}" rx="${N(4 + 8 * p.gasp)}" ry="${N(4 + 12 * p.gasp)}" ${st('#3d0f16')}/>` : `<path d="M -4,${BM[1]} q 6,-6 12,0 t 12,0 t 10,-2" ${line()}/>`}
        ${p.squeak ? `<path d="M 100,-330 l 14,-6 M 104,-300 l 16,0" ${line(1.8)}/>` : ''}</g>`;
  },
  // Something inside him is sharp, and is looking for the way out. It finds his mouth.
  emit(u) {
    const pokes = [[1.25, 3.5], [1.7, 5.6], [2.1, 2.0]]; let poke = null; for (const [t0, a] of pokes) { const k = pulse(u, t0, 0.34); if (k > 0.02) poke = { a, k }; }
    const tip = ss(2.5, 3.0, u), bang = 3.05, popped = u >= bang, fall = clamp((u - bang - 0.12) / 0.32), up = ss(4.1, 4.4, u), hop = clamp((u - 4.6) / 1.0);
    const me = popped ? { burst: u - bang } : { poke, gasp: tip, look: poke ? [Math.cos(poke.a), Math.sin(poke.a)] : [0, 1], shake: u > 2.4 ? Math.sin(u * 50) * 1.5 : 0 };
    let g = null, over = '';
    if (!popped && tip > 0) over = `<path d="M ${BM[0] - 5},${BM[1] - 4} L ${N(BM[0] + 44 * tip)},${N(BM[1] + 10 * tip)} L ${BM[0] - 5},${BM[1] + 6} Z" ${st('#c9ccd1', 1.8)}/>`;
    if (popped) {
      const y = u < 4.1 ? L(-110, 12, fall * fall) : u < 4.6 ? L(12, 0, up) - Math.sin(up * Math.PI) * 50 : -Math.abs(Math.sin(hop * Math.PI * 2)) * 60;
      g = { clip: u < 4.1 ? 'M -900,-900 H 900 V 0 H -900 Z' : null, x: u < 4.6 ? 6 : L(6, LX, hop), y, s: L(0.7, 1, ss(4.1, 5.2, u)), rot: u < 4.1 ? ring(u - bang - 0.44, 26, 5) * 9 : 0, pose: { look: u < 4.4 ? [0, 1] : [-1, 0], t: Math.max(0, u - 4.4), stuck: u < 4.1 } };
      if (u < bang + 0.14) over = `<path d="${rough(0, -300, 150, 150, 14, 0.42, 5)}" ${st('#fff6c8')}/><path d="${rough(0, -300, 70, 70, 12, 0.45, 8)}" ${st('#ffe14a', 1.8)}/>`;
    }
    return { me, g, over, under: '' };
  },
};
