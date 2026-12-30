// Out of the mouth: a loop of creatures, each one coming out of the last one's mouth. The camera never moves,
// and nobody comes out the same way twice. Everything on screen is a function of the time, so any moment can be
// asked for; it is drawn 24 times a second, the way television cartoons are.
import { FPS, L, clamp, ss, N, line, LX, ACT, base, xf } from './kit.js';
import { CAST } from './cast.js';

// One room, one colour. The one whose turn it is stands on the mark; the next one ends up to his right, he
// leaves to the left, and the next one comes over to the mark.
const W = 1280, H = 720, GROUND = 652, MARK = 470, S = 0.86, LAND = MARK + LX * S;
const BG = '#b9b39a', FLOOR = '#a19b82', TICK = '#aba58c';
const ticks = (() => { let s = [], sd = 7; const r = () => { sd = (sd * 16807) % 2147483647; return sd / 2147483647; }; for (let i = 0; i < 26; i++) s.push([r() * W, 40 + r() * 520, 8 + r() * 16]); return s; })();
const room = `<rect width="${W}" height="${H}" fill="${BG}"/>${ticks.map((t) => `<path d="M ${N(t[0])},${N(t[1])} v ${N(t[2])}" stroke="${TICK}" stroke-width="2" stroke-linecap="round"/>`).join('')}
  <path d="M 0,${GROUND - 8} C 400,${GROUND - 16} 880,${GROUND - 2} ${W},${GROUND - 10} L ${W},${H} L 0,${H} Z" fill="${FLOOR}"/><path d="M 0,${GROUND - 8} C 400,${GROUND - 16} 880,${GROUND - 2} ${W},${GROUND - 10}" ${line()}/>`;
// each one's turn: his act, then the changeover
const TURNS = []; let TOTAL = 0;
for (const c of CAST) { c.done ??= 6.2; TURNS.push({ c, start: TOTAL, go: c.done + 0.15, len: c.done + 2.0 }); TOTAL += c.done + 2.0; }

// how somebody gets across the floor: ph is where he is in his stride, dir which way he is going
function going(ch, ph, moving, dir) {
  const o = { y: 0, rot: 0, sy: 1, flip: dir < 0 && !ch.noflip, pose: { ph, amt: 0, act: moving ? 'walk' : 'wait' } };
  if (!moving) { o.flip = false; return o; }
  if (ch.gait === 'waddle') { o.rot = Math.sin(ph) * 6; o.y = -Math.abs(Math.sin(ph)) * 12; }
  else if (ch.gait === 'hop') { const h = Math.abs(Math.sin(ph * 0.5)); o.y = -h * 54; o.sy = 0.92 + h * 0.12; o.rot = dir * 4; }
  else if (ch.gait === 'slide') o.rot = -dir * 5;
  else if (ch.gait === 'float') o.y = -10 - Math.sin(ph * 0.3) * 10;
  else if (ch.gait === 'roll') o.flip = false;        // he rolls: see where he is moved
  else o.pose.amt = 1;
  return o;
}

function frame(time) {
  const t = ((time % TOTAL) + TOTAL) % TOTAL, n = CAST.length; let i = n - 1; while (TURNS[i].start > t) i--;
  const turn = TURNS[i], u = t - turn.start, A = turn.c, B = CAST[(i + 1) % n], GO = turn.go, TURN = turn.len - 0.3;
  const act = u >= ACT && u < GO ? A.emit(Math.min(u, A.done), B) : { me: {}, g: null, over: '', under: '' };
  const gone = clamp((u - GO) / (turn.len - GO)), blink = (u % 3.1) > 2.98;
  // ---- the one whose turn it is
  let a = { x: MARK + (act.me.shake || 0), y: GROUND, rot: act.me.lean || 0, s: S, sx: act.me.sx || 1, sy: act.me.sy || 1, flip: false, pivot: A.cx || 0 }, apose = base({ t: u, blink, look: [Math.sin(u * 1.7) * 0.6, 0.2], id: 'a', ...act.me });
  if (u >= ACT && u < GO) apose.act = 'busy';
  // some of them have to make room for what they have just produced
  const sb = A.stepback ? ss(A.done - 1.3, A.done - 0.5, u) : 0; if (sb > 0 && sb < 1) { apose.ph = u * 14; apose.amt = 0.6; }
  if (u >= GO) {
    const ph = (u - GO) * 12 * (A.pace || 1), far = MARK + (A.wide || 240);
    apose = base({ t: u, blink, look: [1, 0], id: 'a', ...(A.after || {}) });
    if (A.leave === 'float') { a.x = MARK - gone * gone * 420 + Math.sin(u * 3) * 14 * gone; a.y = GROUND - Math.pow(gone, 1.4) * 940; a.rot = -8 * gone; apose.act = 'fly'; }
    else if (A.leave === 'blow') { a.x = MARK - Math.pow(gone, 1.5) * far; a.y = GROUND - Math.sin(gone * Math.PI) * 150 - gone * 120; a.rot = -gone * 500; apose.act = 'blown'; }
    else { const m = going(A, ph, true, -1); a = { x: MARK - Math.pow(gone, 1.25) * far, y: GROUND + m.y * S, rot: m.rot, s: S, sy: m.sy, flip: m.flip, pivot: (A.after && A.after.cx) ?? A.cx ?? 0 }; Object.assign(apose, m.pose);
      if (A.gait === 'roll') { a.rot = -Math.pow(gone, 1.25) * far / (A.r * S) * 57.3; a.origin = [0, -A.r]; } }
  }
  if (A.stepback) a.x -= A.stepback * S * sb;
  // ---- the guest: in the other one's coordinates until the act is over, then on his own feet
  let guest = '', free = '';
  if (act.g) { const g = act.g, drawn = xf(B.draw(base({ id: 'b', ...g.pose })), g); guest = g.clip ? `<clipPath id="gc"><path d="${g.clip}"/></clipPath><g clip-path="url(#gc)">${drawn}</g>` : drawn; }
  if (u >= GO) {
    const w = clamp((u - GO - 0.25) / (TURN - GO - 0.25)), ww = w * w * (3 - 2 * w), moving = w > 0 && w < 1, m = going(B, (u - GO) * 12 * (B.pace || 1), moving, -1);
    free = xf(B.draw(base({ id: 'b', t: u - GO + 0.6, look: moving ? [1, 0] : [0, 0.2], blink, ...m.pose })), { x: L(LAND, MARK, ww), y: GROUND + m.y * S, rot: B.gait === 'roll' ? -360 * ww : m.rot, origin: B.gait === 'roll' ? [0, -B.r] : null, s: S, sy: m.sy, flip: m.flip, pivot: B.cx || 0 });
  }
  const here = a.x > -400 && a.y > -400;
  const host = here ? `<g transform="translate(${N(MARK)},${N(GROUND)}) scale(${S})">${act.under || ''}${act.g && act.g.under ? guest : ''}</g>${xf(A.draw(apose), a)}<g transform="translate(${N(MARK)},${N(GROUND)}) scale(${S})">${act.g && act.g.under ? '' : guest}${act.over || ''}</g>` : '';
  return room + host + free;
}

// ---------------------------------------------------------------- running it
const svg = document.querySelector('#stage'), hint = document.querySelector('#hint'), still = matchMedia('(prefers-reduced-motion: reduce)').matches;
let clock = 0, last = 0, shown = -1, paused = still;
function draw(t) { const f = Math.floor(t * FPS); if (f === shown) return; shown = f; svg.innerHTML = frame(f / FPS); }
function tick(ms) { requestAnimationFrame(tick); const dt = Math.min(0.1, (ms - last) / 1000); last = ms; if (!paused && !document.hidden) clock += dt; draw(clock); }
function setPaused(v) { paused = v; hint.textContent = v ? 'Paused. Press to play.' : ''; hint.hidden = !v; }
addEventListener('pointerdown', () => setPaused(!paused));
addEventListener('keydown', (e) => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); setPaused(!paused); } });
setPaused(paused); draw(0); requestAnimationFrame((ms) => { last = ms; requestAnimationFrame(tick); });
window.__show = { TOTAL, TURNS, CAST, seek(t) { paused = true; clock = t; shown = -1; draw(t); }, get clock() { return clock; }, play() { setPaused(false); } };
