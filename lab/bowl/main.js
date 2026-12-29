// Human bowling — a physics test. The crowd is IM HIT's dummy, ten or more at a time (crowd.js); this file
// is the picture, the two things you can do to them (a boulder from a slingshot, a pistol), and the rules:
// a frame gives you two boulders and three bullets, and a dummy only scores once he is down for good.
import * as THREE from './vendor/three.min.js';
import { createWorld, TOOLS, PARTS, LANE, groundY } from './crowd.js';
import { createSound } from './sound.js';

const $ = (id) => document.getElementById(id);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const FLUID = { particle: 0x9a1016, ground: 0x7c0d12, soak: 0x6a0f12, mark: 0x3d0508 };   // what comes out of them
const PIN = 0xefe9dc, STRIPE = 0xc8281e, DARK = 0x23272c, HAZARD = 0xff7a1a, CONCRETE = 0x8d949b, SKY = 0x2b3540;
const MAXN = 21, NP = PARTS.length;
const RULES = { frames: 5, boulders: 2, bullets: 3 };
const SLING = { x: -9.2, y: 1.25, post: 0.95, top: 1.72 }, BALL = { r: 0.42, mass: 110, slow: 7, fast: 20, loft: 0.087 };

async function loadJolt() { return await (await import('./vendor/jolt-physics.wasm.js')).default(); }

function start(Jolt) {
  const world = createWorld(Jolt), canvas = $('view'), sfx = createSound();
  for (let i = 0; i < MAXN; i++) world.addDummy([2.85, 0, 0]);
  const balls = [0, 1, 2].map(() => world.addBall(BALL.r, BALL.mass));

  // ---- scene ------------------------------------------------------------------
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  let ratio = Math.min(window.devicePixelRatio || 1, 2);
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.15;
  const scene = new THREE.Scene(), sky = new THREE.Color(SKY);
  scene.background = sky; scene.fog = new THREE.Fog(sky, 18, 46);
  const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 140);
  scene.add(new THREE.HemisphereLight(0xcfe0f2, 0x3a3630, 1.05));
  const sun = new THREE.DirectionalLight(0xffe2bd, 2.6);
  sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -9, right: 9, top: 9, bottom: -9, near: 1, far: 44 });
  sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.03;
  sun.target.position.set(1.5, -1, 0); sun.position.set(-5.5, 14, 6.5);
  scene.add(sun, sun.target);

  const concrete = new THREE.Color(CONCRETE), std = (color, roughness = 0.95) => new THREE.MeshStandardMaterial({ color, roughness });
  // The lane: concrete, with what a bowling lane has painted on it, and hazard stripes where it stops.
  const LEN = LANE.x1 - LANE.x0, WID = LANE.half * 2;
  const laneTex = (() => {
    const c = document.createElement('canvas'); c.width = 2048; c.height = Math.round(2048 * WID / LEN);
    const g = c.getContext('2d'), s = c.width / LEN, X = (x) => (x - LANE.x0) * s, Z = (z) => (z + LANE.half) * s;
    g.fillStyle = '#' + concrete.clone().multiplyScalar(0.62).getHexString(); g.fillRect(0, 0, c.width, c.height);
    for (let i = 0; i < 2600; i++) { g.fillStyle = `rgba(${Math.random() < 0.5 ? '0,0,0' : '255,255,255'},${0.02 + Math.random() * 0.04})`; g.fillRect(Math.random() * c.width, Math.random() * c.height, 2 + Math.random() * 7, 1 + Math.random() * 3); }
    g.strokeStyle = 'rgba(0,0,0,0.16)'; g.lineWidth = 2;
    for (let x = Math.ceil(LANE.x0 / 2) * 2; x < LANE.x1; x += 2) { g.beginPath(); g.moveTo(X(x), 0); g.lineTo(X(x), c.height); g.stroke(); }
    // the edges: you can go over all three
    const stripes = (x0, z0, x1, z1) => { g.save(); g.beginPath(); g.rect(X(x0), Z(z0), X(x1) - X(x0), Z(z1) - Z(z0)); g.clip(); g.fillStyle = '#1c2026'; g.fillRect(X(x0), Z(z0), X(x1) - X(x0), Z(z1) - Z(z0)); g.strokeStyle = '#ff7a1a'; g.lineWidth = 0.16 * s; for (let k = -40; k < 80; k++) { g.beginPath(); g.moveTo(X(LANE.x0) + k * 0.5 * s, 0); g.lineTo(X(LANE.x0) + k * 0.5 * s + c.height, c.height); g.stroke(); } g.restore(); };
    stripes(LANE.x0, -LANE.half, LANE.x1, -LANE.half + 0.22); stripes(LANE.x0, LANE.half - 0.22, LANE.x1, LANE.half); stripes(LANE.x1 - 0.3, -LANE.half, LANE.x1, LANE.half);
    g.fillStyle = 'rgba(241,239,233,0.6)'; g.fillRect(X(-7.6), Z(-LANE.half + 0.22), 0.08 * s, (WID - 0.44) * s);                     // foul line
    for (let k = -3; k <= 3; k++) { const x = -4.2 - Math.abs(k) * 0.42, z = k * 0.62; g.beginPath(); g.moveTo(X(x + 0.5), Z(z)); g.lineTo(X(x), Z(z - 0.11)); g.lineTo(X(x), Z(z + 0.11)); g.closePath(); g.fill(); }   // the arrows
    for (let k = -4; k <= 4; k++) { g.beginPath(); g.arc(X(-6.6), Z(k * 0.52), 0.045 * s, 0, 7); g.fill(); }
    const t = new THREE.CanvasTexture(c); t.anisotropy = 8; t.colorSpace = THREE.SRGBColorSpace; return t;
  })();
  for (const b of world.statics) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(b.h[0] * 2, b.h[1] * 2, b.h[2] * 2), std(concrete.clone().multiplyScalar(b.kind === 'wall' ? 0.3 : 0.42), 1));
    m.position.set(b.c[0], b.c[1], b.c[2]); m.receiveShadow = true; scene.add(m);
  }
  const top = new THREE.Mesh(new THREE.PlaneGeometry(LEN, WID), new THREE.MeshStandardMaterial({ map: laneTex, roughness: 0.96 }));
  top.rotation.x = -Math.PI / 2; top.position.set((LANE.x0 + LANE.x1) / 2, 0.002, 0); top.receiveShadow = true; scene.add(top);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(140, 140), std(concrete.clone().multiplyScalar(0.3), 1));
  floor.rotation.x = -Math.PI / 2; floor.position.y = -LANE.drop + 0.002; floor.receiveShadow = true; scene.add(floor);

  // ---- the crowd: bowling pins with arms and legs ------------------------------------
  // One mesh per body part, drawn once for everybody. A part's colour is its dummy's: white, going red as it soaks.
  const tint = (geo, hex) => { const c = new THREE.Color(hex), n = geo.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; } geo.setAttribute('color', new THREE.BufferAttribute(a, 3)); return geo; };
  const partMeshes = PARTS.map((p, i) => {
    const bits = [tint(new THREE.CapsuleGeometry(p.r, p.hh * 2, 6, 16), 0xffffff)];
    const add = (geo, hex, x, y, z, rz = 0) => { if (rz) geo.rotateZ(rz); geo.translate(x, y, z); bits.push(tint(geo, hex)); };
    if (p.parent >= 0 && p.name !== 'head') add(new THREE.SphereGeometry(p.r * (p.name === 'chest' ? 0.86 : 1.12), 14, 10), DARK, p.j[0] - p.c[0], p.j[1] - p.c[1], p.j[2] - p.c[2]);
    if (p.name === 'head') { add(new THREE.BoxGeometry(0.05, 0.05, 0.15), DARK, -p.r + 0.01, 0.03, 0); add(new THREE.CylinderGeometry(0.045, 0.05, 0.1, 10), DARK, 0, -p.hh - p.r - 0.01, 0); }
    if (p.name === 'chest') for (const y of [0.115, 0.045]) add(new THREE.CylinderGeometry(p.r + 0.004, p.r + 0.004, 0.036, 28), STRIPE, 0, y, 0);     // the two red bands of a pin
    if (p.name.startsWith('larm')) add(new THREE.SphereGeometry(0.048, 12, 8), DARK, 0, -p.hh - p.r - 0.02, 0);
    if (p.name.startsWith('lleg')) add(new THREE.BoxGeometry(0.24, 0.07, 0.09), DARK, -0.06, -p.hh - p.r + 0.035, 0);
    const mesh = new THREE.InstancedMesh(THREE.mergeGeometries(bits.map((b) => b.index ? b.toNonIndexed() : b)), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55 }), MAXN);
    mesh.castShadow = true; mesh.receiveShadow = true; mesh.frustumCulled = false; mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    scene.add(mesh); return mesh;
  });
  const pose = new Float32Array(MAXN * NP * 7), xf = new Float32Array(7);          // where every part of everybody is, for drawing, aiming and bleeding
  const mat = new THREE.Matrix4(), v1 = new THREE.Vector3(), v2 = new THREE.Vector3(), q1 = new THREE.Quaternion(), one = new THREE.Vector3(1, 1, 1), none = new THREE.Vector3(0, 0, 0);
  const white = new THREE.Color(PIN), soaked = new THREE.Color(FLUID.soak), col = new THREE.Color();
  const seen = world.dummies.map(() => ({ soak: new Float32Array(NP), pulse: 0, last: 0, beats: 0, over: false, was: true }));
  function syncBodies() {
    for (const d of world.dummies) for (let i = 0; i < NP; i++) {
      const o = (d.index * NP + i) * 7;
      if (!d.present) { partMeshes[i].setMatrixAt(d.index, mat.compose(none, q1.identity(), none)); continue; }
      d.transform(i, xf); pose.set(xf, o);
      partMeshes[i].setMatrixAt(d.index, mat.compose(v1.set(xf[0], xf[1], xf[2]), q1.set(xf[3], xf[4], xf[5], xf[6]), one));
    }
    for (const m of partMeshes) m.instanceMatrix.needsUpdate = true;
  }
  function paint(d) { const s = seen[d.index].soak; for (let i = 0; i < NP; i++) { partMeshes[i].setColorAt(d.index, col.copy(white).lerp(soaked, s[i] * 0.9)); partMeshes[i].instanceColor.needsUpdate = true; } }
  // a point given in a part's own frame, out in the world
  function outOf(d, part, local, out) {
    const o = (d * NP + part) * 7, x = pose[o + 3], y = pose[o + 4], z = pose[o + 5], w = pose[o + 6];
    const tx = 2 * (y * local[2] - z * local[1]), ty = 2 * (z * local[0] - x * local[2]), tz = 2 * (x * local[1] - y * local[0]);
    out[0] = pose[o] + local[0] + w * tx + (y * tz - z * ty); out[1] = pose[o + 1] + local[1] + w * ty + (z * tx - x * tz); out[2] = pose[o + 2] + local[2] + w * tz + (x * ty - y * tx);
    return out;
  }

  // ---- particles: dust for impacts, blood for wounds ----------------------------------
  function makeParticles(max, color, size) {
    const posA = new Float32Array(max * 3), vel = new Float32Array(max * 3), life = new Float32Array(max), geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(posA, 3));
    const pts = new THREE.Points(geo, new THREE.PointsMaterial({ color, size, transparent: true, opacity: 0.95, depthWrite: false }));
    pts.frustumCulled = false; scene.add(pts);
    let next = 0;
    return {
      emit(p, v, ttl) { const i = next; next = (next + 1) % max; posA.set(p, i * 3); vel.set(v, i * 3); life[i] = ttl; },
      clear() { life.fill(0); },
      step(dt, onLand) {
        for (let i = 0; i < max; i++) {
          if (life[i] <= 0) { posA[i * 3 + 1] = -50; continue; }
          life[i] -= dt; vel[i * 3 + 1] -= 9.8 * dt;
          for (let k = 0; k < 3; k++) posA[i * 3 + k] += vel[i * 3 + k] * dt;
          if (posA[i * 3 + 1] <= groundY(posA[i * 3], posA[i * 3 + 2]) + 0.005) { if (onLand) onLand(posA[i * 3], posA[i * 3 + 2]); life[i] = 0; }
        }
        geo.attributes.position.needsUpdate = true;
      },
    };
  }
  const dust = makeParticles(300, 0xe9dcc4, 0.05), blood = makeParticles(1600, FLUID.particle, 0.06);
  function puff(pos, count, speed) { for (let k = 0; k < count; k++) { const a = Math.random() * 6.28, s = speed * (0.3 + Math.random()); dust.emit(pos, [Math.cos(a) * s, 0.5 + Math.random() * s, Math.sin(a) * s], 0.4 + Math.random() * 0.5); } }
  // Blood on the ground: flat discs, reused. Drops land as small ones; a body lying still feeds a pool.
  const MAXD = 1500, decals = new THREE.InstancedMesh(new THREE.CircleGeometry(1, 14), new THREE.MeshBasicMaterial({ color: FLUID.ground, transparent: true, opacity: 0.9, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), MAXD);
  decals.frustumCulled = false; decals.count = 0; scene.add(decals);
  const flatQ = new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI / 2, 0, 0));
  let decalNext = 0;
  function setDecal(i, x, z, r) { decals.setMatrixAt(i, mat.compose(v1.set(x, groundY(x, z) + 0.006 + (i % 7) * 0.0004, z), flatQ, v2.set(r, r * (0.75 + (i % 5) * 0.08), 1))); decals.instanceMatrix.needsUpdate = true; }
  function addDecal(x, z, r) { const i = decalNext; decalNext = (decalNext + 1) % MAXD; decals.count = Math.max(decals.count, i + 1); setDecal(i, x, z, r); return i; }
  const drip = (x, z) => addDecal(x, z, 0.02 + Math.random() * 0.045);
  // holes and splits, drawn on whoever has them
  const MAXM = 120, markMesh = new THREE.InstancedMesh(new THREE.SphereGeometry(0.026, 10, 8), new THREE.MeshBasicMaterial({ color: FLUID.mark }), MAXM), marks = [];
  markMesh.frustumCulled = false; markMesh.count = 0; scene.add(markMesh);
  const wp = [0, 0, 0], wn = [0, 0, 0];
  let lastSquirt = 0;
  function bleed(dt) {
    for (const d of world.dummies) {
      if (!d.present || !d.wounds.length) continue;
      const S = d.state, me = seen[d.index];
      me.pulse += dt * (S.alive ? 1.15 + (100 - S.blood) * 0.008 : 0);          // his pulse: about one a second, quickening as he empties
      const beat = Math.pow(Math.max(0, Math.sin(me.pulse * Math.PI * 2)), 6), phase = me.pulse % 1, onBeat = (me.last < 0.12 || me.last > phase) && phase >= 0.12;
      me.last = phase;
      if (onBeat && S.blood > 0) {
        me.beats++;
        const worst = d.wounds.find((w) => w.left > 0 && w.arterial), now = performance.now();
        if (worst && now - lastSquirt > 300) { lastSquirt = now; sfx.play('squirtBlood', { vol: 0.3, pan: panOf(outOf(d.index, worst.part, worst.at, wp)) }); }
      }
      let wet = false;
      for (const w of d.wounds) {
        const flowing = w.left > 0 && S.blood > 0, rate = flowing ? w.rate : 0.25;                    // seeping after the heart has stopped
        const l = Math.hypot(w.at[0], w.at[2]) || 1;
        outOf(d.index, w.part, [w.at[0] / l, 0, w.at[2] / l], wn); outOf(d.index, w.part, [0, 0, 0], wp);
        wn[0] -= wp[0]; wn[1] -= wp[1]; wn[2] -= wp[2];                                              // straight out of the limb
        outOf(d.index, w.part, w.at, wp);
        const before = me.soak[w.part]; me.soak[w.part] = Math.min(1, before + dt * rate * 0.02); if ((me.soak[w.part] * 24 | 0) !== (before * 24 | 0)) wet = true;
        const spurt = w.arterial && flowing ? beat : 0;
        let count = dt * rate * (w.arterial ? 8 : 5) + spurt * dt * 260;
        count = Math.floor(count) + (Math.random() < count % 1 ? 1 : 0);
        for (let j = 0; j < count; j++) { const sp = spurt > 0.2 ? 1.6 + Math.random() * 1.6 : 0.2 + Math.random() * 0.5; blood.emit(wp, [wn[0] * sp + (Math.random() - 0.5) * 0.4, wn[1] * sp + Math.random() * 0.5 * sp, wn[2] * sp + (Math.random() - 0.5) * 0.4], 1.6); }
        // lying still: it pools under the wound
        if (S.mode === 'down' && wp[1] - groundY(wp[0], wp[2]) < 0.4) {
          if (!w.pool || Math.hypot(w.pool.x - wp[0], w.pool.z - wp[2]) > 0.25) w.pool = { i: addDecal(wp[0], wp[2], 0.03), x: wp[0], z: wp[2], r: 0.03 };
          w.pool.r = Math.min(0.55, Math.sqrt(w.pool.r * w.pool.r + dt * rate * 0.0022)); setDecal(w.pool.i, w.pool.x, w.pool.z, w.pool.r);
        }
      }
      if (wet) paint(d);
    }
    markMesh.count = marks.length;
    marks.forEach((m, k) => { outOf(m.d, m.part, m.at, wp); markMesh.setMatrixAt(k, mat.compose(v1.set(wp[0], wp[1], wp[2]), q1.identity(), v2.setScalar(m.size * (1 + seen[m.d].soak[m.part] * 2)))); });
    markMesh.instanceMatrix.needsUpdate = true;
  }

  // ---- the boulder and the slingshot -------------------------------------------------
  const rockGeo = (() => { const g = new THREE.SphereGeometry(BALL.r, 22, 16), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = 1 - 0.05 * (Math.sin(x * 9 + y * 5) * Math.sin(z * 8 - x * 3) + 0.6 * Math.sin(y * 14 + z * 6)) * 0.5 - 0.02; p.setXYZ(i, x * k, y * k, z * k); } g.computeVertexNormals(); return g; })();
  const rockMat = new THREE.MeshStandardMaterial({ color: 0x4a4f55, roughness: 0.9, flatShading: true });
  const ballMeshes = balls.map(() => { const m = new THREE.Mesh(rockGeo, rockMat); m.castShadow = true; m.visible = false; scene.add(m); return m; });
  const loaded = new THREE.Mesh(rockGeo, rockMat); loaded.castShadow = true; scene.add(loaded);                       // the one waiting in the pouch
  const wood = std(0x3a2d22, 0.8), band = std(0x15171a, 0.6);
  for (const s of [-1, 1]) { const post = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.1, SLING.top, 12), wood); post.position.set(SLING.x, SLING.top / 2, s * SLING.post); post.castShadow = true; scene.add(post); }
  const bands = [-1, 1].map(() => { const m = new THREE.Mesh(new THREE.BoxGeometry(1, 0.035, 0.05), band); m.castShadow = true; scene.add(m); return m; });
  const UPX = new THREE.Vector3(1, 0, 0);
  function stretch(m, a, b) { v1.subVectors(b, a); const l = v1.length(); m.position.copy(a).addScaledVector(v1, 0.5); m.scale.set(l, 1, 1); m.quaternion.setFromUnitVectors(UPX, v1.divideScalar(l || 1)); }
  const dots = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(30 * 3), 3)), new THREE.PointsMaterial({ color: HAZARD, size: 0.09, transparent: true, opacity: 0.9, depthWrite: false }));
  dots.frustumCulled = false; dots.visible = false; scene.add(dots);
  const pull = { on: false, power: 0, yaw: 0, sx: 0, sy: 0 }, pouch = new THREE.Vector3(), tipA = new THREE.Vector3(), tipB = new THREE.Vector3();
  let reload = 0, nextBall = 0, flight = null;      // flight: the ball in play, and whether it has reached anybody yet
  const aimOf = (power, yaw) => { const sp = BALL.slow + (BALL.fast - BALL.slow) * power; return [Math.cos(yaw) * Math.cos(BALL.loft) * sp, Math.sin(BALL.loft) * sp, Math.sin(yaw) * Math.cos(BALL.loft) * sp]; };
  function drawSling() {
    const back = pull.on ? 0.2 + 1.25 * pull.power : 0;
    pouch.set(SLING.x - Math.cos(pull.yaw) * back, SLING.y - 0.1 * back, -Math.sin(pull.yaw) * back);
    loaded.visible = reload <= 0 && (game.free || game.boulders > 0); loaded.position.copy(pouch);
    stretch(bands[0], tipA.set(SLING.x, SLING.top - 0.06, -SLING.post), pouch); stretch(bands[1], tipB.set(SLING.x, SLING.top - 0.06, SLING.post), pouch);
    dots.visible = pull.on && pull.power > 0.08;
    if (dots.visible) {
      const a = dots.geometry.attributes.position, v = aimOf(pull.power, pull.yaw); let x = SLING.x, y = SLING.y, z = 0, vy = v[1];
      for (let i = 0; i < 30; i++) { a.setXYZ(i, x, Math.max(y, BALL.r) , z); const dt = 0.045; x += v[0] * dt; z += v[2] * dt; if (y > BALL.r || vy > 0) { vy -= 9.81 * dt; y += vy * dt; } }
      a.needsUpdate = true;
    }
  }
  function fire(power, yaw) {
    if (!game.free) { if (game.phase !== 'play' || game.boulders <= 0) return deny('tool-sling'); game.boulders--; }
    const k = nextBall; nextBall = (nextBall + 1) % balls.length;
    balls[k].launch([SLING.x, SLING.y, 0], aimOf(power, yaw)); ballMeshes[k].visible = true;
    flight = { k, t: 0, met: false }; reload = 0.9; stats.balls++; view = 'follow'; quiet = 0; showAmmo();
    sfx.play('whoosh', { vol: 0.8, ui: true }); sfx.play('shove', { vol: 0.5 });
  }

  // ---- the pistol ------------------------------------------------------------------------
  // Where a ray first meets a capsule that runs from a to b; -1 if it does not.
  function rayCapsule(ro, rd, a, b, r) {
    const bax = b[0] - a[0], bay = b[1] - a[1], baz = b[2] - a[2], oax = ro.x - a[0], oay = ro.y - a[1], oaz = ro.z - a[2];
    const baba = bax * bax + bay * bay + baz * baz, bard = bax * rd.x + bay * rd.y + baz * rd.z, baoa = bax * oax + bay * oay + baz * oaz, rdoa = rd.x * oax + rd.y * oay + rd.z * oaz, oaoa = oax * oax + oay * oay + oaz * oaz;
    const A = baba - bard * bard, B = baba * rdoa - baoa * bard, C = baba * oaoa - baoa * baoa - r * r * baba, h = B * B - A * C;
    if (h < 0 || A < 1e-9) return -1;
    const t = (-B - Math.sqrt(h)) / A, y = baoa + t * bard;
    if (y > 0 && y < baba) return t;
    const ox = y <= 0 ? oax : ro.x - b[0], oy = y <= 0 ? oay : ro.y - b[1], oz = y <= 0 ? oaz : ro.z - b[2], b2 = rd.x * ox + rd.y * oy + rd.z * oz, h2 = b2 * b2 - (ox * ox + oy * oy + oz * oz - r * r);
    return h2 > 0 ? -b2 - Math.sqrt(h2) : -1;
  }
  const ca = [0, 0, 0], cb = [0, 0, 0], ro = new THREE.Vector3(), rd = new THREE.Vector3();
  function pick(nx, ny) {
    ro.copy(camera.position); rd.set(nx, ny, 0.5).unproject(camera).sub(ro).normalize();
    let best = null;
    for (const d of world.dummies) if (d.present) for (let i = 0; i < NP; i++) {
      const p = PARTS[i]; outOf(d.index, i, [0, -p.hh, 0], ca); outOf(d.index, i, [0, p.hh, 0], cb);
      const t = rayCapsule(ro, rd, ca, cb, p.r + 0.012);
      if (t > 0 && (!best || t < best.t)) best = { d, part: i, t };
    }
    return best;
  }
  const tracer = new THREE.Mesh(new THREE.BoxGeometry(1, 0.012, 0.012), new THREE.MeshBasicMaterial({ color: 0xfff1c9, transparent: true, opacity: 0 })); tracer.frustumCulled = false; scene.add(tracer);
  function shoot(nx, ny) {
    if (!game.free) { if (game.phase !== 'play' || game.bullets <= 0) return deny('tool-pistol'); game.bullets--; showAmmo(); }
    const hit = pick(nx, ny), end = v2.copy(ro).addScaledVector(rd, hit ? hit.t : 50).clone();
    stretch(tracer, v2.copy(camera.position).add(new THREE.Vector3(0.22, -0.3, 0).applyQuaternion(camera.quaternion)).clone(), end); tracer.material.opacity = 0.9;
    stats.shots++; sfx.play('pistol', { vol: 0.95 });
    if (!hit) return null;
    const p = [end.x, end.y, end.z], dir = [rd.x, rd.y, rd.z], d = hit.d;
    const zone = d.hit(hit.part, p, dir, TOOLS.pistol);
    const o = (d.index * NP + hit.part) * 7, local = [p[0] - pose[o], p[1] - pose[o + 1], p[2] - pose[o + 2]];
    q1.set(pose[o + 3], pose[o + 4], pose[o + 5], pose[o + 6]).invert(); v1.set(local[0], local[1], local[2]).applyQuaternion(q1);
    if (marks.length < MAXM) marks.push({ d: d.index, part: hit.part, at: [v1.x, v1.y, v1.z], size: 1 });
    sfx.play('woundBlood', { vol: 0.55, pan: panOf(p), delay: 0.03 });
    for (let k = 0; k < 18; k++) blood.emit(p, [dir[0] * (1 + Math.random() * 3) + (Math.random() - 0.5) * 1.2, 0.3 + Math.random() * 1.6, dir[2] * (1 + Math.random() * 3) + (Math.random() - 0.5) * 1.2], 1.5);
    callout({ head: 'Head', neck: 'Neck', chest: 'Chest', gut: 'Gut', arm: 'Arm', thigh: 'Leg', shin: 'Leg' }[zone] || zone, p, true);
    if (d.state.alive && !d.state.ko) sfx.play('grunt', { vol: 0.4, pan: panOf(p), delay: 0.12 });
    hitSlow = 0.7; quiet = 0;
    return zone;
  }

  // ---- words over the scene ------------------------------------------------------------
  const calls = [];
  function callout(text, pos, big, lift = 0.25) {
    let c = calls.find((k) => k.t <= 0);
    if (!c) { if (calls.length >= 14) return; c = { el: document.createElement('div'), t: 0, p: new THREE.Vector3() }; c.el.className = 'callout'; $('app').appendChild(c.el); calls.push(c); }
    c.el.textContent = text; c.el.classList.toggle('big', !!big); c.p.set(pos[0], pos[1] + lift, pos[2]); c.t = 1.5; c.el.hidden = false;
  }
  function stepCallouts(dt) {
    for (const c of calls) {
      if (c.t <= 0) continue;
      c.t -= dt; c.p.y += dt * 0.25;
      if (c.t <= 0) { c.el.hidden = true; continue; }
      v1.copy(c.p).project(camera);
      c.el.style.transform = `translate(-50%, -50%) translate(${((v1.x * 0.5 + 0.5) * canvas.clientWidth).toFixed(1)}px, ${((-v1.y * 0.5 + 0.5) * canvas.clientHeight).toFixed(1)}px)`;
      c.el.style.opacity = v1.z > 1 ? 0 : Math.min(1, c.t * 2.5);
    }
  }
  const panOf = (p) => { v1.set(p[0], p[1], p[2]).project(camera); return clamp(v1.x, -1, 1) * 0.7; };

  // ---- what happened -----------------------------------------------------------------
  const stats = { balls: 0, shots: 0 };
  let hitSlow = 0, timeScale = 1, quiet = 0, count = 10, stepsHeard = 0;
  // phase: play (you still have something to throw) | count (nothing left: who stays down?) | done (the card is up)
  const game = { free: false, frame: 1, scores: [], boulders: RULES.boulders, bullets: RULES.bullets, phase: 'play', countT: 0, holdT: 0, fast: false, best: 0 };
  try { game.best = +localStorage.getItem('bowl.best') || 0; } catch { /* private window: no best kept */ }
  function deny(id) { sfx.play('deny', { ui: true, vol: 0.4 }); const el = $(id); el.classList.remove('nudge'); void el.offsetWidth; el.classList.add('nudge'); return null; }
  function showAmmo() {
    const pips = (have, of) => game.free ? '∞' : '●'.repeat(have) + '○'.repeat(of - have);
    $('ammo-sling').textContent = pips(game.boulders, RULES.boulders); $('ammo-pistol').textContent = pips(game.bullets, RULES.bullets);
    $('tool-sling').classList.toggle('empty', !game.free && game.boulders <= 0); $('tool-pistol').classList.toggle('empty', !game.free && game.bullets <= 0);
  }
  // Where one of them stands with the referee. Only `out` scores: dead, out cold, over the edge, or down with
  // nothing left to get up with. `down` is on the ground and may yet try; `rising` is trying right now.
  function status(d) {
    const S = d.state;
    if (pose[d.index * NP * 7 + 1] < -1.2 || !S.alive || S.ko) return 'out';
    if (S.mode === 'balance') return 'up';
    if (S.mode === 'down') return S.spent ? 'out' : 'down';
    return S.mode === 'rise' || S.mode === 'kneel' && d.ctl.gettingUp ? 'rising' : 'falling';
  }
  const standing = (d) => status(d) === 'up';
  function handle(events) {
    for (const e of events) {
      const d = world.dummies[e.who], S = d.state;
      if (e.type === 'impact') {
        const loud = Math.min(1, e.dv / 9);
        sfx.play(e.zone === 'head' ? 'knock' : e.zone === 'chest' || e.zone === 'gut' ? 'thud' : 'limb', { vol: 0.12 + loud * 0.8, rate: 1.12 - loud * 0.22, pan: panOf(e.pos) });
        puff(e.pos, Math.min(10, 2 + Math.round(e.dv)), 0.8);
        if (e.crash) {
          quiet = 0;
          if (flight && !flight.met) { flight.met = true; hitSlow = 1.0; sfx.play('ram', { vol: 0.9, pan: panOf(e.pos) }); }
          if (e.dv > 5) for (let k = 0; k < 10; k++) blood.emit(e.pos, [(Math.random() - 0.5) * 3, 0.6 + Math.random() * 2.2, (Math.random() - 0.5) * 3], 1.4);
        }
      } else if (e.type === 'injury') {
        if (e.level >= 2) sfx.play('snapBone', { vol: e.level === 3 ? 0.75 : 0.5, rate: e.level === 3 ? 0.85 : 1.05, pan: panOf(e.pos), delay: e.cause === 'shot' ? 0.05 : 0 });
        if ((e.base === 'neck' && e.level >= 2 || e.base === 'skull' && e.level === 3) && e.cause !== 'shot') callout(e.base === 'neck' ? 'Broken neck' : 'Skull shattered', e.pos, true, 0.5);
      } else if (e.type === 'step') {
        if (stepsHeard++ < 3) sfx.play(e.hurt > 0.3 ? 'scuff' : 'step', { vol: e.hurt > 0.3 ? 0.3 : 0.22, pan: panOf(e.pos) });
        if (S.touched) puff(e.pos, 2, 0.35);
      } else if (e.type === 'fall') { if (S.alive && !S.ko) sfx.play('grunt', { vol: 0.3, pan: panOf(e.pos), rate: 1.15 }); quiet = 0; }
      else if (e.type === 'out') callout('Out cold', e.pos, true, 0.55);
      else if (e.type === 'rise') { sfx.play('grunt', { vol: 0.3, pan: panOf(e.pos), rate: 0.9 }); sfx.play('scuff', { vol: 0.3, pan: panOf(e.pos) }); quiet = 0; }
      else if (e.type === 'up') callout('Back on his feet', e.pos, true, 0.9);
      else if (e.type === 'gaveout') { sfx.play('groan', { vol: 0.35, pan: panOf(e.pos) }); callout('Stayed down', e.pos, false, 0.5); }
      else if (e.type === 'kneel') { sfx.play('knees', { vol: 0.6, pan: panOf(e.pos) }); sfx.play('groan', { vol: 0.32, pan: panOf(e.pos), delay: 0.1 }); }
      else if (e.type === 'dead' && e.cause === 'Bled out') callout('Bled out', e.pos, true, 0.5);
      else if (e.type === 'dead' && e.cause === 'Headshot') callout('Headshot', e.pos, true, 0.5);
    }
  }
  const T = { out: 0, maybe: 0, up: 0, busy: false, drama: false };
  const tags = world.dummies.map(() => { const el = document.createElement('div'); el.className = 'tag'; el.textContent = 'Getting up'; el.hidden = true; $('app').appendChild(el); return el; });
  function tally() {
    T.out = T.maybe = T.up = 0; T.busy = T.drama = false;
    for (const d of world.dummies) {
      const me = seen[d.index];
      if (!d.present) { me.status = ''; continue; }
      if (!me.over && pose[d.index * NP * 7 + 1] < -1.2) { me.over = true; callout('Over the edge', [pose[d.index * NP * 7], 0.2, pose[d.index * NP * 7 + 2]], true, 0.6); }
      const st = status(d);
      if (st === 'out') { T.out++; if (me.status && me.status !== 'out') sfx.play('click', { ui: true, vol: 0.5 }); }
      else if (st === 'up') { T.up++; if (d.state.touched && !d.state.rest) T.busy = true; }           // on his feet, but not finished moving or bleeding
      else { T.maybe++; T.busy = T.drama = true; }
      me.status = st;
    }
    $('down').textContent = T.out;
    $('stats').textContent = T.maybe ? `${T.maybe} down, may get up` : `${T.up} standing`;
    $('where').textContent = game.free ? 'FREE PLAY' : `FRAME ${game.frame} / ${RULES.frames} · TOTAL ${game.scores.reduce((a, b) => a + b, 0)}`;
    return T.out;
  }
  // a tag over anybody who is on his way back up, so you can see what you are about to lose
  function stepTags() {
    for (const d of world.dummies) {
      const el = tags[d.index], on = seen[d.index].status === 'rising';
      if (el.hidden === on) el.hidden = !on;
      if (!on) continue;
      const o = (d.index * NP + 2) * 7; v1.set(pose[o], pose[o + 1] + 0.3, pose[o + 2]).project(camera);
      el.style.transform = `translate(-50%, -100%) translate(${((v1.x * 0.5 + 0.5) * canvas.clientWidth).toFixed(1)}px, ${((-v1.y * 0.5 + 0.5) * canvas.clientHeight).toFixed(1)}px)`;
    }
  }
  // The referee. Once you have nothing left (or call it), nobody is scored until everybody has finished:
  // the ones on the ground have got up or given up, the ones bleeding have stopped or dropped.
  function referee(dt) {
    game.fast = false;
    if (game.free || game.phase === 'done') return;
    const rolling = balls.some((b) => { if (!b.live) return false; const v = b.velocity(); return Math.hypot(v[0], v[1], v[2]) > 0.8 && b.transform(xf)[1] > -1; });
    if (game.phase === 'play' && (T.out === count || game.boulders <= 0 && game.bullets <= 0) && reload <= 0.3) startCount();
    if (game.phase !== 'count') return;
    game.countT += dt;
    game.holdT = !T.busy && !rolling ? game.holdT + dt : 0;
    game.fast = !T.drama && !rolling && game.countT > 2.5;           // only waiting on somebody to bleed: do not make the player sit through it
    if (game.holdT > 1.3 || game.countT > 75) endFrame();
  }
  function startCount() {
    if (game.phase !== 'play') return;
    game.phase = 'count'; game.countT = game.holdT = 0; pull.on = false; view = 'watch';
    $('hint').textContent = 'The count. Who stays down?'; $('rack').hidden = true;
  }
  function endFrame() {
    tally();
    const all = T.out === count, bonus = all ? game.boulders * 2 + game.bullets : 0, strike = all && stats.balls === 1 && stats.shots === 0, score = T.out + bonus, last = game.frame === RULES.frames;
    game.scores.push(score); game.phase = 'done'; game.fast = false;
    const total = game.scores.reduce((a, b) => a + b, 0);
    $('result-label').textContent = `Frame ${game.frame} of ${RULES.frames}`;
    $('result-score').textContent = T.out;
    $('result-word').textContent = strike ? 'STRIKE' : all ? 'ALL TEN' : T.out === 1 ? 'down for good' : 'down for good';
    $('result-note').textContent = (bonus ? `+${bonus} for what you had left · ` : T.up ? `${T.up} still on ${T.up === 1 ? 'his' : 'their'} feet · ` : '') + `total ${total}`;
    $('result-frames').innerHTML = Array.from({ length: RULES.frames }, (_, i) => `<li${i === game.frame - 1 ? ' class="now"' : ''}>${game.scores[i] ?? ''}</li>`).join('');
    if (last) {
      const best = total > game.best; if (best) { game.best = total; try { localStorage.setItem('bowl.best', String(total)); } catch { /* not kept */ } }
      $('result-note').textContent += best ? ' · your best game' : ` · best ${game.best}`;
    }
    $('result-next').textContent = last ? 'New game' : 'Next frame';
    $('result').hidden = false; $('result-next').focus({ preventScroll: true });
    sfx.play(all ? 'goal' : 'stamp', { ui: true, vol: 0.5 });
  }
  function nextFrame() {
    if (game.phase !== 'done') return;
    if (game.frame === RULES.frames) { game.frame = 1; game.scores = []; } else game.frame++;
    rack();
  }
  function rack(n = count) {
    count = n; const rows = Math.round((Math.sqrt(8 * n + 1) - 1) / 2); let k = 0;
    for (let row = 0; row < rows; row++) for (let j = 0; j <= row; j++) world.dummies[k++].place(2.85 - (rows - 1 - row) * 0.95, (j - row / 2) * 1.1);
    for (; k < MAXN; k++) world.dummies[k].remove();
    for (const me of seen) { me.soak.fill(0); me.pulse = me.last = me.beats = 0; me.over = false; }
    for (const d of world.dummies) paint(d);
    balls.forEach((b, i) => { b.park(); ballMeshes[i].visible = false; });
    marks.length = 0; decals.count = 0; decalNext = 0; blood.clear(); dust.clear();
    stats.balls = stats.shots = 0; flight = null; reload = 0; hitSlow = 0; quiet = 9;
    game.boulders = RULES.boulders; game.bullets = RULES.bullets; game.phase = 'play'; game.fast = false;
    $('result').hidden = true; $('rack').hidden = false; $('rack').textContent = game.free ? 'Set them up again' : 'Call it'; $('crowd').hidden = !game.free; $('crowd').textContent = n + ' dummies'; $('free').setAttribute('aria-pressed', String(game.free));
    setTool('sling'); showAmmo();
    syncBodies(); tally();
  }

  // ---- camera and input ------------------------------------------------------------------
  let tool = 'sling', view = 'aim';                // view: aim (behind the slingshot) | follow (the ball) | watch (the crowd)
  const cam = { pos: new THREE.Vector3(-14.8, 3.3, 0), look: new THREE.Vector3(0.5, 0.9, 0), yaw: 0.42, pitch: 0.27, dist: 8.2 }, want = new THREE.Vector3(), wantLook = new THREE.Vector3(), mid = new THREE.Vector3(1.4, 0.8, 0);
  function updateCamera(dt) {
    // the middle of whoever is still on the lane
    let n = 0, x = 0, z = 0;
    for (const d of world.dummies) if (d.present && pose[d.index * NP * 7 + 1] > -1) { x += pose[d.index * NP * 7]; z += pose[d.index * NP * 7 + 2]; n++; }
    if (n) mid.lerp(v1.set(clamp(x / n, -3, 4.5), 0.8, clamp(z / n, -2, 2)), Math.min(1, dt * 1.5));
    const tall = camera.aspect < 0.8;
    if (view === 'aim') { const p = pull.on ? pull.power : 0; want.set((tall ? -16.2 : -14.8) - 1.7 * p, (tall ? 3.9 : 3.3) + 0.35 * p, -Math.sin(pull.yaw) * 1.4); wantLook.set(0.5, 0.9 - 0.7 * p, Math.tan(pull.yaw) * 6); }
    else if (view === 'follow' && flight) {
      const b = ballMeshes[flight.k].position;
      want.set(clamp(b.x - 5.5, -13.4, -5.4), 2.7, clamp(b.z * 0.4, -1.5, 1.5) + 1.6 * clamp((b.x + 9) / 6, 0, 1));
      wantLook.set(Math.max(b.x + 2.5, 0.4), 0.9, b.z * 0.5).lerp(mid, clamp((b.x + 4) / 4, 0, 1));
    } else { const d = cam.dist * (tall ? 1.75 : 1), c = Math.cos(cam.pitch); want.set(mid.x - Math.cos(cam.yaw) * c * d, mid.y + Math.sin(cam.pitch) * d, mid.z + Math.sin(cam.yaw) * c * d); wantLook.copy(mid); }
    const k = 1 - Math.exp(-dt * (view === 'follow' ? 5 : 4));
    cam.pos.lerp(want, k); cam.look.lerp(wantLook, k);
    camera.position.copy(cam.pos); camera.lookAt(cam.look);
  }
  function setTool(t) {
    tool = t; pull.on = false;
    view = t === 'sling' ? (flight && flight.t < 2 ? 'follow' : 'aim') : 'watch';
    $('tool-sling').setAttribute('aria-pressed', String(t === 'sling')); $('tool-pistol').setAttribute('aria-pressed', String(t === 'pistol'));
    if (game.phase !== 'count') $('hint').textContent = t === 'sling' ? 'Drag down to pull back, sideways to aim. Let go.' : 'Tap a dummy to shoot him. Drag to look around.';
    canvas.style.cursor = t === 'pistol' ? 'crosshair' : 'grab';
  }
  let drag = null;
  const audio = () => sfx.unlock();
  canvas.addEventListener('pointerdown', (e) => {
    audio(); drag = { x: e.clientX, y: e.clientY, moved: false, id: e.pointerId }; canvas.setPointerCapture(e.pointerId);
    if (tool === 'sling' && (game.free || game.phase === 'play')) { view = 'aim'; if (!game.free && game.boulders <= 0) deny('tool-sling'); else if (reload <= 0) { pull.on = true; pull.power = 0; pull.yaw = 0; pull.sx = e.clientX; pull.sy = e.clientY; sfx.play('scuff', { vol: 0.2, ui: true }); } }
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!drag || drag.id !== e.pointerId) return;
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    if (pull.on) { pull.power = clamp((e.clientY - pull.sy) / (canvas.clientHeight * 0.3), 0, 1); pull.yaw = clamp(-(e.clientX - pull.sx) / (canvas.clientWidth * 0.5) * 0.5, -0.3, 0.3); return; }
    if (!drag.moved && Math.hypot(dx, dy) < 7) return;
    drag.moved = true;
    if (view === 'watch') { cam.yaw = clamp(cam.yaw + dx * 0.006, -2.6, 2.6); cam.pitch = clamp(cam.pitch + dy * 0.005, 0.04, 1.3); }
    drag.x = e.clientX; drag.y = e.clientY;
  });
  const endDrag = (e) => {
    if (!drag || drag.id !== e.pointerId) return;
    const wasClick = !drag.moved; drag = null;
    if (pull.on) { pull.on = false; if (e.type !== 'pointercancel' && pull.power > 0.08) fire(pull.power, pull.yaw); pull.power = 0; pull.yaw = 0; return; }
    if (!wasClick || e.type === 'pointercancel' || tool !== 'pistol') return;
    const r = canvas.getBoundingClientRect();
    shoot(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
  };
  canvas.addEventListener('pointerup', endDrag); canvas.addEventListener('pointercancel', endDrag);
  canvas.addEventListener('wheel', (e) => { cam.dist = clamp(cam.dist * (1 + Math.sign(e.deltaY) * 0.08), 3.5, 15); e.preventDefault(); }, { passive: false });
  $('tool-sling').addEventListener('click', () => { audio(); setTool('sling'); }); $('tool-pistol').addEventListener('click', () => { audio(); setTool('pistol'); });
  $('rack').addEventListener('click', () => { audio(); if (game.free) { rack(); sfx.play('stamp', { ui: true, vol: 0.4 }); } else if (stats.balls + stats.shots === 0) deny('rack'); else startCount(); });
  $('crowd').addEventListener('click', () => { audio(); rack({ 10: 15, 15: 21, 21: 10 }[count]); });
  $('free').addEventListener('click', () => { audio(); game.free = !game.free; game.frame = 1; game.scores = []; rack(10); });
  $('result-next').addEventListener('click', () => { audio(); nextFrame(); });
  $('sound').addEventListener('click', () => { audio(); sfx.setMuted(!sfx.muted); $('sound').textContent = sfx.muted ? 'Sound off' : 'Sound on'; });
  addEventListener('keydown', (e) => { if (e.target.closest('button')) return; if (e.key === '1') setTool('sling'); else if (e.key === '2') setTool('pistol'); else if (e.key === ' ') { e.preventDefault(); setTool(tool === 'sling' ? 'pistol' : 'sling'); } else if ((e.key === 'r' || e.key === 'R') && game.free) rack(); else if (e.key === 'Enter') nextFrame(); });

  function resize() { const w = canvas.clientWidth, h = canvas.clientHeight; renderer.setPixelRatio(ratio); renderer.setSize(w, h, false); camera.aspect = w / h; camera.fov = w < h ? 54 : 42; camera.updateProjectionMatrix(); }
  addEventListener('resize', resize);

  // ---- the loop ----------------------------------------------------------------------------
  let last = performance.now(), manual = false, fps = 60, physMs = 0, hudT = 0, slowT = 0;
  function tick(real, draw = true) {
    hitSlow = Math.max(0, hitSlow - real);
    const goal = hitSlow > 0.5 ? 0.18 : hitSlow > 0 ? 0.18 + (1 - hitSlow / 0.5) * 0.82 : game.fast ? 3 : 1;
    timeScale += (goal - timeScale) * Math.min(1, real * 14);
    const simDt = Math.min(real * timeScale, (game.fast ? 6.2 : 5) / 120), n = Math.max(1, Math.ceil(simDt * 120 - 1e-6)), p0 = performance.now();
    sfx.setSlow(Math.min(1, timeScale)); stepsHeard = 0;
    if (simDt > 1e-5) for (let i = 0; i < n; i++) handle(world.step(simDt / n));
    physMs += (performance.now() - p0 - physMs) * 0.08;
    syncBodies(); bleed(simDt); dust.step(simDt); blood.step(simDt, drip);
    balls.forEach((b, i) => { if (!b.live) return; b.transform(xf); ballMeshes[i].position.set(xf[0], xf[1], xf[2]); ballMeshes[i].quaternion.set(xf[3], xf[4], xf[5], xf[6]); });
    reload = Math.max(0, reload - simDt); quiet += simDt;
    if (flight) { flight.t += simDt; if (view === 'follow' && (flight.t > 2.4 || ballMeshes[flight.k].position.x > 3.5 || ballMeshes[flight.k].position.y < -1)) view = 'watch'; }
    if (tool === 'sling' && view === 'watch' && quiet > 2.2 && flight && flight.t > 3.5 && game.phase === 'play') view = 'aim';     // it has calmed down: back behind the slingshot
    // out of one thing: you are handed the other
    if (!game.free && game.phase === 'play' && view !== 'follow' && !pull.on) { if (tool === 'sling' && game.boulders <= 0 && game.bullets > 0 && reload <= 0) setTool('pistol'); else if (tool === 'pistol' && game.bullets <= 0 && game.boulders > 0 && hitSlow <= 0) setTool('sling'); }
    drawSling(); tracer.material.opacity = Math.max(0, tracer.material.opacity - real * 5);
    updateCamera(real); stepCallouts(real); stepTags();
    hudT += real;
    if (hudT > 0.15) { tally(); referee(hudT); hudT = 0; $('perf').textContent = `${Math.round(fps)} fps · physics ${physMs.toFixed(1)} ms`; }
    if (draw) renderer.render(scene, camera);
  }
  function frame(now) {
    if (manual) return;
    const real = Math.max(0, Math.min(0.05, (now - last) / 1000)); last = now;
    if (real > 0) fps += (1 / real - fps) * 0.05;
    // a machine that cannot keep up gets a softer picture before it gets a slower game
    slowT = fps < 40 ? slowT + real : 0; if (slowT > 2.5 && ratio > 1) { ratio = Math.max(1, ratio - 0.5); slowT = 0; resize(); }
    tick(real); requestAnimationFrame(frame);
  }
  rack(10); setTool('sling'); resize();
  $('loading').hidden = true;
  requestAnimationFrame(frame);

  // Handle for tests and recordings.
  window.__bowl = {
    world, stats, fire, rack, setTool, shoot, pick, tally, cam, game, T, status, nextFrame, startCount,
    get view() { return view; }, get tool() { return tool; }, get perf() { return { fps, physMs, ratio }; },
    standing: () => world.dummies.filter((d) => d.present && standing(d)).length,
    screen(d, name) { const i = PARTS.findIndex((p) => p.name === name), o = (d * NP + i) * 7; v1.set(pose[o], pose[o + 1], pose[o + 2]).project(camera); return [v1.x, v1.y]; },
    manual() { manual = true; }, advance(sec, draw = false) { for (let t = 0; t < sec - 1e-9; t += 1 / 60) tick(1 / 60, false); if (draw) renderer.render(scene, camera); },
  };
}

loadJolt().then(start).catch((err) => { console.error(err); $('loading').textContent = 'Could not start the physics engine in this browser.'; });
