// Out of the mouth: the cast, part four, and back round to the mailbox. See cast-1.js for what a character is made of.
import { INK, L, clamp, ss, back, ring, N, st, line, tube, at, hand, arm, eye, shoe, legs, LX, pulse, strings, rough, wob, base } from './kit.js';

// A pushpin. Stands on his point. Has never sat down.
const PIN = '#f2c230', STEEL = '#c9ccd1', PM = [8, -176];
export const pushpin = {
  name: 'pushpin', gait: 'hop', done: 6.2,
  draw(p) {
    const lx = p.look[0] * 4, ly = p.look[1] * 4, o = p.mouth || 0, pull = p.pull, w = p.strain || 0;
    const R = pull ? [pull[0] - 4, pull[1]] : [70, -128], Lh = p.grab ? [p.grab[0] - 4, p.grab[1]] : [-66, -128];
    return `<path d="M -5,-112 L 0,0 L 5,-112 Z" ${st(STEEL, 1.8)}/>
      ${arm(-34, -206, Lh[0], Lh[1], PIN, p.grab ? 0.3 : -0.25, p.grab ? 60 : 178)}
      <path d="M -58,-136 C -58,-146 58,-146 58,-136 L 50,-112 C 30,-104 -30,-104 -50,-112 Z" ${st(PIN)}/>
      <path d="M -38,-138 C -28,-180 -28,-226 -44,-270 L 44,-270 C 28,-226 28,-180 38,-138 C 20,-132 -20,-132 -38,-138 Z" ${st(PIN)}/>
      <path d="M -74,-272 C -74,-298 74,-298 74,-272 C 74,-262 -74,-262 -74,-272 Z" ${st(PIN)}/><path d="M -50,-284 q 20,-8 44,-8" ${line(4, '#f9e08a')}/>
      ${eye(-8, -224, 13 + w * 3, { px: 3 + lx, py: 2 + ly, pr: 2.6, lid: w ? 0 : 0.3, color: PIN, shut: p.blink, veins: w > 0.5 })}${eye(20, -222, 12 + w * 3, { px: 3 + lx, py: 2 + ly, pr: 2.6, lid: w ? 0 : 0.3, color: PIN, shut: p.blink, veins: w > 0.5 })}
      <path d="M -24,-246 l 20,${N(-4 - w * 6)}" ${line(3)}/><path d="M 34,-244 l -18,${N(-6 - w * 6)}" ${line(3)}/>
      ${o > 0.06 ? `<ellipse cx="${PM[0]}" cy="${PM[1]}" rx="${N(5 + 9 * o)}" ry="${N(4 + 9 * o)}" ${st('#3d0f16')}/>` : `<path d="M -4,${PM[1]} h 24" ${line()}/>`}
      ${arm(34, -206, R[0], R[1], PIN, pull ? -0.3 : 0.25, pull ? 100 : 182)}`;
  },
  // He has some paper in him. He gets it out hand over hand, the way you get a tape measure out of a drain.
  emit(u) {
    const o = ss(1.2, 1.5, u) * (1 - ss(4.2, 4.5, u)), n = 4, t0 = 1.6, beat = 0.6, k = clamp((u - t0) / (n * beat)), len = 208 * (1 - Math.pow(1 - k, 1.3)), i = Math.floor((u - t0) / beat), f = clamp(((u - t0) % beat) / (beat * 0.6));
    const pulling = u > t0 && u < t0 + n * beat, dropped = clamp((u - 4.2) / 0.4), stand = ss(4.7, 5.0, u), unroll = ss(5.0, 5.5, u);
    const tipx = PM[0] + 10 + len, hx = pulling ? L(PM[0] + 26, PM[0] + 96, f) : 70, me = { mouth: o, strain: pulling ? 0.4 + 0.6 * pulse(u, t0 + i * beat, beat * 0.6) : 0, pull: pulling ? [hx, PM[1] + 2] : null, grab: pulling && i % 2 ? [PM[0] + 30, PM[1] + 10] : null, look: u < 4.3 ? [1, 0.6] : [1, 0], lean: pulling ? -4 * pulse(u, t0 + i * beat, beat * 0.6) : 0 };
    let g = null, over = '';
    if (u > 1.5 && u < 4.7) {       // the roll, coming out of him flat and tight
      const y = PM[1] + L(0, 176 - 13, dropped * dropped) - (dropped >= 1 ? Math.abs(ring(u - 4.6, 20, 9)) * 14 : 0), x0 = u < 4.2 ? PM[0] + 6 : L(PM[0] + 6, 186, dropped), x1 = u < 4.2 ? tipx : L(tipx, 394, dropped);
      over = `<g ${u < 4.2 ? `clip-path="url(#pr)"` : ''}><clipPath id="pr"><rect x="${PM[0] + 4}" y="-400" width="900" height="500"/></clipPath><rect x="${N(x0 - (u < 4.2 ? 20 : 0))}" y="${N(y - 13)}" width="${N(x1 - x0 + (u < 4.2 ? 20 : 0))}" height="26" rx="4" ${st('#f4f1e6')}/><ellipse cx="${N(x1)}" cy="${N(y)}" rx="5" ry="13" ${st('#dedacb', 1.8)}/><path d="M ${N(x1)},${N(y - 6)} q 3,6 0,12" ${line(1.4)}/></g>`;
    }
    if (u >= 4.7) {
      g = { x: L(290, LX, ss(5.4, 6.1, u)), y: 0, s: 1, pose: { roll: 1 - unroll, up: stand, look: u < 5.7 ? [0, 0] : [-1, 0], t: Math.max(0, u - 5.5), ph: u * 12, amt: u > 5.4 && u < 6.1 ? 1 : 0 } };
    }
    return { me, g, over, under: '' };
  },
};

// A flyer. LOST. Somebody has taken one of the numbers.
const PAPER = '#f4f1e6', LETTERS = { L: 'M 0,0 V 30 H 15', O: 'M 0,0 H 16 V 30 H 0 Z', S: 'M 16,0 H 0 V 15 H 16 V 30 H 0', T: 'M 0,0 H 18 M 9,0 V 30', F: 'M 16,0 H 0 V 30 M 0,14 H 12', U: 'M 0,0 V 30 H 16 V 0', N: 'M 0,30 V 0 L 16,30 V 0', D: 'M 0,0 V 30 H 7 Q 18,30 18,15 Q 18,0 7,0 Z' };
const word = (w, x, y, c = '#c8382e') => { const adv = 27, x0 = x - (w.length * adv - 9) / 2; return [...w].map((ch, i) => `<path transform="translate(${N(x0 + i * adv)},${y})" d="${LETTERS[ch]}" fill="none" stroke="${c}" stroke-width="6.5" stroke-linejoin="miter" stroke-linecap="square"/>`).join(''); };
const SLOT = [0, -214], FT = -334, FB = -72;
export const flyer = {
  name: 'flyer', gait: 'walk', pace: 1.2, done: 6.4, after: { found: 1 }, noflip: true,        // he reads the same whichever way he is going
  draw(p) {
    const id = p.id, roll = p.roll || 0, up = p.up ?? 1, lx = p.look[0] * 3, ly = p.look[1] * 3, o = p.mouth || 0, flap = Math.sin(p.t * 3) * 2;
    const top = L(FT, FB, roll), sink = (1 - up) * -FB;       // he unrolls upwards, like a blind let go
    const tabs = [0, 1, 2, 3, 4, 5].map((i) => i === 4 ? '' : `<path d="M ${-95 + i * 31.7},${FB - 34} v 34" ${line(1.4)}/><path d="M ${-95 + i * 31.7 + 10},${FB - 26} v 20 M ${-95 + i * 31.7 + 18},${FB - 26} v 20" ${line(1.2, '#8d8a80')}/>`).join('');
    return `${up > 0.05 ? legs([[-40, FB + sink], [40, FB + sink]], '#22201f', p.ph, p.amt, shoe('#6b4a2c'), 5) : ''}<g transform="translate(0,${N(sink)})">
      <clipPath id="fl${id}"><rect x="-120" y="${N(top)}" width="240" height="${N(FB - top + 4)}"/></clipPath>
      <g clip-path="url(#fl${id})"><path d="M -95,${FT} L 95,${FT} L ${N(95 + flap)},${FB} L 68,${FB} L 68,${FB - 34} L 31.8,${FB - 34} L 31.8,${FB} L ${N(-95 + flap)},${FB} Z" ${st(PAPER)}/>
        <rect x="-26" y="${FT - 8}" width="52" height="20" transform="rotate(-4 0 ${FT})" fill="#e3d9a6" stroke="${INK}" stroke-width="1.4" opacity="0.9"/>
        ${word(p.found ? 'FOUND' : 'LOST', 0, FT + 22)}
        ${eye(-22, -258, 13, { px: 3 + lx, py: 3 + ly, pr: 2.6, lid: p.found ? 0.15 : 0.4, color: PAPER, bag: !p.found, shut: p.blink })}${eye(22, -258, 13, { px: 3 + lx, py: 3 + ly, pr: 2.6, lid: p.found ? 0.15 : 0.4, color: PAPER, bag: !p.found, shut: p.blink })}
        ${p.found ? '' : `<path d="M -40,-278 l 20,-6" ${line(2.6)}/><path d="M 40,-278 l -20,-6" ${line(2.6)}/>`}
        ${o > 0.06 ? `<rect x="${N(-52 - 8 * o)}" y="${N(SLOT[1] - 3 - 5 * o)}" width="${N(104 + 16 * o)}" height="${N(6 + 10 * o)}" rx="3" ${st('#1b1718')}/>` : p.found ? `<path d="M -16,-220 q 16,10 32,0" ${line()}/>` : `<path d="M -16,-214 q 16,-8 32,0" ${line()}/>`}
        <rect x="-44" y="-192" width="88" height="74" ${st('#dcd7c6', 1.8)}/>
        ${p.found || p.empty ? `<path d="M -30,-136 h 60" ${line(1.4, '#8d8a80')}/>` : `<path d="M -22,-132 C -30,-150 -24,-172 -18,-182 L -8,-168 C -2,-171 6,-171 12,-168 L 22,-182 C 28,-170 32,-150 24,-132 Z" ${st('#8f96a3', 1.6)}/><circle cx="-8" cy="-152" r="3" fill="${INK}"/><circle cx="10" cy="-152" r="3" fill="${INK}"/><path d="M -3,-142 l 4,4 l 4,-4" ${line(1.4)}/>`}
        ${tabs}</g>
      ${roll > 0.02 ? `<rect x="-104" y="${N(top - 26)}" width="208" height="26" rx="4" ${st(PAPER)}/><ellipse cx="104" cy="${N(top - 13)}" rx="5" ry="13" ${st('#dedacb', 1.8)}/><path d="M 104,${N(top - 19)} q 3,6 0,12" ${line(1.4)}/>` : ''}</g>`;
  },
  // His mouth is a slot, and what comes out of a slot comes out in strips. The strips know what they were.
  emit(u, next) {
    const sc = 0.44, CW = 300, CX = 20, n = 5, feed = ss(1.7, 3.3, u), fall = clamp((u - 3.4) / 0.45), zip = ss(4.3, 4.75, u), whole = u >= 4.75, grow = ss(4.75, 5.4, u), walk = ss(5.3, 6.2, u);
    const me = { mouth: ss(1.2, 1.6, u) * (1 - ss(3.4, 3.7, u)), empty: u > 1.7, found: u > 4.9, look: u < 3.4 ? [0, 1] : [1, 0.6], shake: u > 1.7 && u < 3.3 ? Math.sin(u * 60) * 1.2 : 0, sy: 1 + pulse(u, 1.25, 0.4) * 0.03 };
    let g = null, over = '', under = '';
    const landx = 235;
    if (u > 1.7 && !whole) {
      const cat = next.draw(base({ id: 'b', look: u < 3.4 ? [0, 1] : [Math.sin(u * 5) * 0.8, 0], t: u, flat: 1 }));
      const feet = [L(SLOT[0], landx, fall), L(SLOT[1] + 300 * sc * feed, 0, fall * fall) - Math.sin(fall * Math.PI) * 30];
      let strips = '';
      for (let i = 0; i < n; i++) {
        const x0 = CX - CW / 2 + i * CW / n, mid = x0 + CW / n / 2 - CX, gap = (i - 2) * 26 * ss(0.2, 1, fall) * (1 - zip), sway = u < 3.4 ? Math.sin(u * 7 + i * 1.7) * 3 * feed : Math.sin(u * 9 + i * 2.1) * 4 * (1 - zip) * (fall >= 1 ? 1 : 0), hopy = fall >= 1 ? -Math.abs(Math.sin(u * 10 + i * 1.3)) * 8 * (1 - zip) : 0;
        strips += `<g transform="translate(${N(feet[0] + gap)},${N(feet[1] + hopy)}) rotate(${N(sway)} ${N(mid * sc)} ${u < 3.4 ? N(-300 * sc * feed) : 0}) scale(${sc})"><clipPath id="cs${i}"><rect x="${N(x0)}" y="-330" width="${N(CW / n)}" height="340"/></clipPath><rect x="${N(x0)}" y="-330" width="${N(CW / n)}" height="340" fill="#dcd7c6"/><g clip-path="url(#cs${i})">${cat}</g><rect x="${N(x0)}" y="-330" width="${N(CW / n)}" height="340" ${line(1.8 / sc)}/></g>`;
      }
      over = `<clipPath id="sl"><rect x="-400" y="${SLOT[1]}" width="1200" height="600"/></clipPath><g clip-path="url(#sl)">${strips}</g>${u < 3.4 ? `<path d="M -58,${SLOT[1]} h 116" ${line(3)}/>` : ''}`;
    }
    if (whole && u < 5.05) under = `<rect x="${N(landx + (CX - CW / 2) * sc)}" y="${N(-330 * sc * (1 - ss(4.75, 5.05, u)))}" width="${N(CW * sc)}" height="${N(340 * sc * (1 - ss(4.75, 5.05, u)))}" ${st('#dcd7c6', 1.8)}/>`;        // the backing falls over
    if (whole) g = { x: L(landx, LX, walk), y: 0, s: L(sc, 1, grow), sy: 1 + ring(u - 4.75, 22, 7) * 0.12, pose: { look: u < 5.3 ? [0, 0] : [1, 0], t: u, ph: u * 12, amt: walk > 0 && walk < 1 ? 1 : 0, blink: u > 4.9 && u < 5.05 } };
    return { me, g, over, under };
  },
};

// A cat. Not yours.
const FUR = '#8f96a3', DARK = '#6d7482', PAW = `<ellipse cx="4" cy="-7" rx="15" ry="9" ${st(FUR)}/>`;
const cateye = (x, y, rx, ry, lx, shut) => shut ? `<path d="M ${x - rx},${y} q ${rx},7 ${rx * 2},0" ${line()}/>` : `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" ${st('#d9c74a')}/><ellipse cx="${N(x + lx)}" cy="${y}" rx="2.6" ry="${N(ry * 0.8)}" fill="${INK}"/><path d="M ${N(x - rx * 0.93)},${N(y - ry * 0.36)} A ${rx} ${ry} 0 0 1 ${N(x + rx * 0.93)},${N(y - ry * 0.36)} Z" ${st(FUR)}/>`;
export const cat = {
  name: 'cat', cx: 20, gait: 'walk', pace: 1.1, done: 6.0,
  draw(p) {
    const hv = p.heave || 0, o = p.mouth || 0, lx = p.look[0] * 4, tail = p.tail || 0;
    return `${tube(`M -96,-150 C ${N(-150 - tail * 20)},-170 ${N(-150 - tail * 40)},${N(-260 + tail * 60)} ${N(-110 - tail * 70)},${N(-290 + tail * 110)}`, FUR, 20)}
      ${legs([[-72, -96], [-38, -96], [42, -96], [76, -96]], FUR, p.ph, p.amt * 0.7, PAW, 18)}
      <g transform="translate(0,-84) scale(${N(1 - hv * 0.07)},${N(1 + hv * 0.12)}) translate(0,84)"><path d="M -110,-150 C -112,-220 -40,-232 10,-228 C 70,-224 112,-200 108,-150 C 104,-96 60,-84 0,-84 C -60,-84 -108,-96 -110,-150 Z" ${st(FUR)}/>
        <path d="M -62,-224 q -7,22 0,42" ${line(7, DARK)}/><path d="M -26,-229 q -7,24 0,46" ${line(7, DARK)}/><path d="M 10,-227 q -7,22 0,42" ${line(7, DARK)}/></g>
      <g transform="translate(${N(hv * 34)},${N(hv * 46)}) rotate(${N(hv * 18)} 110 -230)">
        <path d="M 74,-280 L 70,-332 L 110,-300 Z" ${st(FUR)}/><path d="M 136,-302 L 168,-330 L 168,-276 Z" ${st(FUR)}/>
        <path d="M 62,-236 C 60,-290 100,-306 126,-304 C 160,-302 178,-270 172,-232 C 168,-200 140,-184 112,-186 C 84,-188 64,-206 62,-236 Z" ${st(FUR)}/>
        <path d="M 92,-300 q -3,12 2,20" ${line(6, DARK)}/><path d="M 112,-303 q -3,12 2,20" ${line(6, DARK)}/>
        <path d="M 162,-218 l 34,-8 M 162,-212 l 36,2 M 128,-214 l -34,-4 M 128,-208 l -32,6" ${line(1.4)}/>
        ${o > 0.06 ? `<ellipse cx="150" cy="${N(-198 + 10 * o)}" rx="${N(11 + 9 * o)}" ry="${N(5 + 17 * o)}" ${st('#3d0f16')}/><path d="M ${N(142 - 4 * o)},${N(-186 + 22 * o)} q ${N(8 + 4 * o)},${N(8 * o)} ${N(16 + 8 * o)},0" ${line(5, '#e58f8f')}/>` : ''}
        <ellipse cx="146" cy="-218" rx="25" ry="17" ${st('#eceae4')}/><path d="M 152,-232 h 14 l -7,8 Z" ${st('#e58f8f', 1.6)}/>
        ${o > 0.06 ? '' : `<path d="M 138,-210 q 6,6 12,0 q 6,6 12,0" ${line(1.8)}/>`}${p.lick ? `<path d="M 150,-206 q 4,${N(16 * p.lick)} 12,${N(4 * p.lick)}" ${line(7, '#e58f8f')}/>` : ''}
        ${cateye(104, -252, 14, 12, lx, p.blink || hv > 0.6)}${cateye(146, -256, 11, 10, lx, p.blink || hv > 0.6)}</g>`;
  },
  // The noise first. Everybody knows the noise. Then the thing itself, which he does not look at.
  emit(u) {
    const heaves = [[1.4, 0.5], [2.05, 0.75], [2.7, 1]]; let hv = 0; for (const [t0, k] of heaves) hv = Math.max(hv, k * pulse(u, t0, 0.5)); hv = Math.max(hv, ss(2.7, 2.95, u) * (1 - ss(3.6, 4.0, u)));
    const out = ss(3.0, 3.45, u), drop = clamp((u - 3.45) / 0.3), wake = ss(4.5, 4.7, u), grow = ss(4.6, 5.3, u), roll = ss(5.0, 5.9, u);
    const me = { heave: hv, mouth: Math.max(0, hv - 0.35) / 0.65 * (u < 2.7 ? 0.5 : 1), tail: ss(1.2, 1.5, u) * (1 - ss(3.8, 4.2, u)), lick: pulse(u, 4.2, 0.5), look: u > 3.9 ? [-1, 0] : [1, 1], shake: hv > 0.3 && u < 2.7 ? Math.sin(u * 40) * 1.5 : 0 };
    let g = null, over = '';
    if (u > 3.0) {
      const sc = 0.34, mouth = [170, -150], lie = [214, 0], x = u < 3.45 ? mouth[0] + out * 8 : L(mouth[0] + 8, lie[0], drop), y = u < 3.45 ? mouth[1] + 96 * sc + out * 22 : L(mouth[1] + 96 * sc + 22, 0, drop * drop);
      g = { x: L(x, LX, roll), y, s: L(u < 3.45 ? sc * L(0.25, 1, out) : sc, 1, grow), rot: -360 * roll + (u < 3.45 ? 0 : 0), origin: [0, -96], sy: 1 - pulse(u, 3.75, 0.25) * 0.22, sx: 1 + pulse(u, 3.75, 0.25) * 0.16,
        pose: { asleep: 1 - wake, wet: 1 - ss(4.4, 5.2, u), look: [-1, 0], t: u } };
      if (u > 3.3 && u < 3.7) over = strings([[mouth[0] + 4, -134, y - 60 * g.s, 6]], '#d9e6e2');
    }
    if (hv > 0.45 && u < 2.7) over += `<path d="M 214,${N(-196 + hv * 30)} l 16,-8 M 218,${N(-180 + hv * 30)} l 18,2" ${line(1.8)}/>`;
    return { me, g, over, under: '' };
  },
};

// A hairball. Was part of something once.
const HAIR = '#6f6557', HM = [22, -64], HR = 96;
const fuzz = (cx, cy, r, n, amp, seed) => { let d = ''; for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2, k = 1 + (wob(i * 7.31 + seed) - 0.5) * amp + (i % 2 ? amp * 0.3 : -amp * 0.1); d += (i ? 'L' : 'M') + N(cx + Math.cos(a) * r * k) + ',' + N(cy + Math.sin(a) * r * k) + ' '; } return d + 'Z'; };
export const hairball = {
  name: 'hairball', gait: 'roll', r: HR, done: 6.0,
  draw(p) {
    const part = p.part || 0, lx = p.look[0] * 3, ly = p.look[1] * 3, wet = p.wet || 0, sq = p.squeeze || 0;
    const curls = [[-70, -160, -24, -20, 1], [-20, -188, -6, -30, -1], [40, -182, 16, -26, 1], [84, -130, 30, -8, -1], [-92, -90, -30, 4, 1], [70, -40, 26, 12, 1], [-60, -30, -24, 14, -1]].map(([x, y, dx, dy, k]) => `<path d="M ${x},${y} q ${N(dx * 0.5 - dy * 0.5 * k)},${N(dy * 0.5 + dx * 0.5 * k)} ${dx},${dy}" ${line(1.8)}/>`).join('');
    return `<g transform="translate(0,${-HR}) scale(${N(1 - sq * 0.12)},${N(1 + sq * 0.1)}) translate(0,${HR})">${curls}<path d="${fuzz(0, -HR, HR, 54, 0.17, 2)}" ${st(HAIR)}/>
      <path d="M -60,-120 q 20,-26 50,-22 M -50,-60 q 30,26 70,10 M 20,-150 q 30,2 44,28 M -74,-96 q 6,30 30,44" ${line(1.6, '#4f463b')}/>
      <path d="M -66,-62 l 22,10 M -60,-54 l 4,-10 M -52,-51 l 4,-10" ${line(2.2, '#eceae4')}/><path d="M 44,-150 q 10,-12 22,-4 q -14,2 -12,14" ${line(2.4, '#e58f8f')}/>
      ${wet > 0.05 ? `<path d="M -58,-160 q 18,-20 44,-22" ${line(5, '#a9a08f')}/><path d="M ${N(-40)},${N(-8)} q 40,${N(12 * wet)} 90,0" ${line(3, '#d9e6e2')}/>` : ''}
      ${p.asleep > 0.5 ? `<path d="M -4,-112 q 9,6 18,0" ${line()}/><path d="M 26,-110 q 9,6 18,0" ${line()}/>` : eye(4, -112, 11 + sq * 3, { px: 2 + lx, py: 2 + ly, pr: 2.4, lid: sq ? 0 : 0.3, color: HAIR, shut: p.blink, bag: true, veins: sq > 0.5 }) + eye(34, -110, 10 + sq * 3, { px: 2 + lx, py: 2 + ly, pr: 2.4, lid: sq ? 0 : 0.3, color: HAIR, shut: p.blink, bag: true, veins: sq > 0.5 })}
      ${part > 0.05 ? `<path d="${rough(HM[0], HM[1], 36 * part, 32 * part, 14, 0.2, 4)}" ${st('#2a1418')}/>` : `<path d="M ${HM[0] - 12},${HM[1]} q 4,-5 8,0 t 8,0 t 8,0" ${line(1.8)}/>`}</g>`;
  },
  // There is something clean in him. It goes off like a bar of soap out of a wet hand, and it comes back.
  emit(u) {
    const EDGE = 942, part = ss(1.2, 1.7, u) * (1 - ss(3.2, 3.7, u)), squeezes = [1.8, 2.25, 2.7]; let sq = 0; for (const t0 of squeezes) sq = Math.max(sq, pulse(u, t0, 0.4));
    const peek = ss(1.8, 2.85, u), shot = clamp((u - 2.9) / 0.22), back2 = clamp((u - 3.12) / 0.8), slide = clamp((u - 3.92) / 1.0), stand = ss(5.0, 5.5, u);
    const me = { part, squeeze: Math.max(sq, pulse(u, 2.86, 0.2)), look: u > 2.9 && u < 4.9 ? [1, u < 3.5 ? -0.5 : 0.6] : [0, 1], shake: u > 1.8 && u < 2.9 ? Math.sin(u * 44) * 1.6 : 0, sy: 1 - ss(2.9, 3.1, u) * 0.05 * (1 - ss(3.6, 4.2, u)) };
    let g = null, over = '';
    const s0 = 0.34, hit = [EDGE - 96 * 0.62, -150], land = [640, 0];
    if (u > 1.8) {
      let x, y, s, rot;
      if (u < 2.9) { x = HM[0] - 96 * s0 + 20 + peek * 26; y = HM[1]; s = s0; rot = 90; }
      else if (u < 3.12) { x = L(HM[0] + 20, hit[0], shot); y = L(HM[1], hit[1], shot); s = L(s0, 0.62, shot); rot = 90; }
      else if (u < 3.92) { x = L(hit[0], land[0], back2); y = L(hit[1], -62, back2 * back2) - Math.sin(back2 * Math.PI) * 150; s = L(0.62, 1, back2); rot = 90 - back2 * 360; }
      else { const d = 1 - Math.pow(1 - slide, 2.4); x = L(land[0], LX + 95 * (1 - stand), d); y = -62 * (1 - stand) - Math.sin(stand * Math.PI) * 30; s = 1; rot = -270 - 90 * (1 - stand) + 360; }
      // lying down he is turned about his middle; (x, y) is where his feet would be
      g = { x: x, y: y + (u < 3.92 ? 95 * s : 95 * (1 - stand)), s, rot: u < 3.92 ? rot : L(90, 0, stand), origin: [0, -95], sx: 1 + pulse(u, 3.12, 0.16) * 0.2, sy: 1 - pulse(u, 3.12, 0.16) * 0.3,
        clip: u < 2.9 ? `M ${HM[0] - 26},-400 L 900,-400 L 900,300 L ${HM[0] - 26},300 Z` : null, pose: { look: u < 5.0 ? [0, 0] : [-1, 0], scared: u > 2.9 && u < 5.0, t: Math.max(0, u - 5.2) } };
      if (u > 2.9 && u < 3.12) over = `<path d="M ${N(x - 150)},${N(y - 40)} h -90 M ${N(x - 140)},${N(y - 70)} h -60 M ${N(x - 140)},${N(y - 10)} h -60" ${line(1.8)}/>`;
      if (u > 3.12 && u < 3.32) over = `<path d="M ${EDGE - 6},-250 l -26,-14 M ${EDGE - 6},-196 l -34,0 M ${EDGE - 6},-142 l -26,14" ${line(2.6)}/>`;
      if (u > 3.92 && slide < 1) over = `<path d="M ${N(x + 110)},-6 h ${N(60 * (1 - slide))} M ${N(x + 120)},-22 h ${N(40 * (1 - slide))}" ${line(1.8)}/>`;
    }
    return { me, g, over, under: '' };
  },
};

// A bar of soap. Clean. There is one hair on him and he knows.
const PINK = '#f2a9b8', SM = [10, -92];
const bubbles = (bs) => { bs = bs.filter((b) => b[2] > 0.6); return bs.map(([x, y, r]) => `<circle cx="${N(x)}" cy="${N(y)}" r="${N(r)}" ${line(4.4)}/>`).join('') + bs.map(([x, y, r]) => `<circle cx="${N(x)}" cy="${N(y)}" r="${N(r)}" fill="#fbfdfc"/>`).join('') + bs.map(([x, y, r], i) => i % 2 || r < 9 ? '' : `<path d="M ${N(x - r * 0.55)},${N(y - r * 0.1)} a ${N(r * 0.55)} ${N(r * 0.55)} 0 0 1 ${N(r * 0.35)},${N(-r * 0.42)}" ${line(1.4, '#b3c8d2')}/>`).join(''); };
const HEAP = [[225, -52, 54], [196, -118, 46], [252, -126, 44], [226, -176, 36]].concat(Array.from({ length: 22 }, (_, i) => { const a = wob(i * 3 + 1) * Math.PI, rad = Math.sqrt(wob(i * 3 + 2)), r = 20 + wob(i * 3 + 3) * 20; return [225 + Math.cos(a) * 124 * rad, -r * 0.8 - Math.sin(a) * 196 * rad, r]; })).sort((p, q) => q[1] - p[1]);
const DRIBBLE = [[16, -82, 9], [24, -68, 11], [30, -52, 12], [42, -36, 13], [58, -22, 15], [80, -14, 16], [104, -14, 18]];
export const soap = {
  name: 'soap', gait: 'slide', done: 6.4, after: { used: 1 },
  draw(p) {
    const k = p.used ? 0.84 : 1 - (p.wear || 0) * 0.16, lx = p.look[0] * 4, ly = p.look[1] * 4, o = p.froth || 0, sc = p.scared;
    return `<g transform="scale(${N(k * 1000) / 1000})"><rect x="-62" y="-190" width="124" height="190" rx="36" ${st(PINK)}/>
      <path d="M -42,-146 q -4,-22 20,-28" ${line(5, '#f9d0d8')}/><ellipse cx="0" cy="-46" rx="34" ry="17" ${line(1.8, '#d98a9c')}/>
      <path d="M 28,-178 c 14,-6 22,8 10,14 c -10,5 -16,-6 -6,-10 c 12,-4 24,8 18,22" ${line(1.4)}/>
      ${eye(-12, -132, 15, { px: 3 + lx, py: 2 + ly, pr: 3, lid: sc || o ? 0 : 0.12, color: PINK, shut: p.blink, veins: o > 0.5 })}${eye(22, -130, 14, { px: 3 + lx, py: 2 + ly, pr: 3, lid: sc || o ? 0 : 0.12, color: PINK, shut: p.blink, veins: o > 0.5 })}
      ${sc ? `<path d="M -30,-158 l 20,-8" ${line(3)}/><path d="M 40,-156 l -18,-10" ${line(3)}/>` : ''}
      ${o > 0.06 ? `<ellipse cx="${SM[0]}" cy="${SM[1]}" rx="${N(8 + 8 * o)}" ry="${N(5 + 9 * o)}" ${st('#3d0f16')}/>` : sc ? `<path d="M -4,-92 q 6,-6 12,0 t 12,0" ${line()}/>` : `<path d="M -8,-98 q 18,14 36,0" ${line()}/>`}</g>`;
  },
  // He starts to foam at the mouth and cannot stop. There is a mailbox in the foam. There is less of him afterwards.
  emit(u, next) {
    const o = ss(1.3, 1.6, u) * (1 - ss(3.8, 4.2, u)), dr = ss(1.5, 2.4, u), h = ss(2.0, 3.7, u), rise = ss(3.8, 4.8, u), d = ss(4.6, 5.8, u), walk = ss(5.0, 6.1, u), n = HEAP.length;
    const wear = ss(1.5, 3.7, u), k = 1 - wear * 0.16, me = { froth: o, wear, look: u < 3.8 ? [0.4, 1] : [1, 0.3], shake: o > 0.5 ? Math.sin(u * 46) * 1.3 : 0 };
    const gone = 1 - ss(0.15, 0.7, d), jig = (i) => Math.sin(u * 5 + i * 2.3) * 1.5;
    const mouthful = o > 0.3 ? [[SM[0] * k + 8, SM[1] * k - 4, 10 * o * gone], [SM[0] * k - 6, SM[1] * k + 6, 8 * o * gone], [SM[0] * k + 12, SM[1] * k + 8, 9 * o * gone]] : [];
    const dribble = DRIBBLE.map(([x, y, r], i) => [x, y * (i < 3 ? k : 1) + jig(i), r * clamp(dr * 7 - i) * gone]);
    const heap = HEAP.map(([x, y, r], i) => [x + jig(i) * 0.6, y, r * back(clamp((h * (n + 5) - i) / 5)) * (1 - clamp((d * (n + 4) - (n - 1 - i)) / 4))]);
    let g = null, over = bubbles(heap) + bubbles(dribble.concat(mouthful));
    if (u > 3.4) {
      const s = L(0.36, 1, rise), x = L(225, LX, walk);
      g = { x, y: 0, s, pose: { look: u < 5.0 ? [0, 0] : [1, 0], t: u, ph: u * 12, amt: walk > 0 && walk < 1 ? 1 : 0, blink: u > 4.9 && u < 5.05 } };
      const top = 1 - ss(0.5, 1, d), hy = -436 * s;
      over += bubbles([[x - 16, hy - 4, 22 * top * ss(3.8, 4.1, u)], [x + 14, hy - 10, 26 * top * ss(3.8, 4.1, u)], [x + 36, hy + 4, 16 * top * ss(3.8, 4.1, u)]]);
    }
    return { me, g, over, under: '' };
  },
};
