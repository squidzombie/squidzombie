/* The squid is loose.
   The seal's squid breaks out and lives on the page. It is drawn on one canvas
   above the content, in document coordinates, so it scrolls with the page and
   the links underneath keep working.

   Body: the logo's own mantle and head paths. Arms: eight arms and two
   tentacles, each a chain of points that is dragged through the water, or
   stretched to something it has gripped. Mood picks where it goes; swimming is
   mantle first, in jets, as squid do.

   With the page open in two windows there is still one squid: the windows talk
   over a BroadcastChannel and it swims from one to the other. */
(function () {
  "use strict";
  var $ = function (q) { return document.querySelector(q); }, $$ = function (q) { return Array.prototype.slice.call(document.querySelectorAll(q)); };
  var calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var note = $("#note"), cageBtn = $("#cage");
  var TAU = Math.PI * 2;
  function rand(a, b) { return a + Math.random() * (b - a); }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function pick(l) { return l[(Math.random() * l.length) | 0]; }
  function wrap(a) { while (a > Math.PI) a -= TAU; while (a < -Math.PI) a += TAU; return a; }
  function say(t) { if (note.textContent !== t) note.textContent = t; }

  // ---- the canvas: a window onto the document, moved with the scroll ----
  var layer = document.createElement("div"), cv = document.createElement("canvas"), g = cv.getContext("2d");
  layer.className = "alt-layer"; layer.setAttribute("aria-hidden", "true"); layer.appendChild(cv); document.body.appendChild(layer);
  var PAD = 120, vw = 0, vh = 0, dpr = 1, top = 0, S = 1;
  function size() {
    vw = document.documentElement.clientWidth; vh = window.innerHeight; dpr = Math.min(2, window.devicePixelRatio || 1);
    cv.width = Math.round(vw * dpr); cv.height = Math.round((vh + PAD * 2) * dpr);
    cv.style.width = vw + "px"; cv.style.height = vh + PAD * 2 + "px";
    S = clamp(vw / 1080, 0.72, 1.15);
    letters.forEach(function (l) { l.w = 0; });
  }

  // ---- letters it can pull off, and things it can climb ----
  var letters = [], groups = [];
  [$(".home-title")].concat($$(".section h2")).forEach(function (h) {
    var group = { el: h, letters: window.splitText(h, "letters").map(function (el) {
      var l = { el: el, hx: 0, hy: 0, w: 0, h: 0, ox: 0, oy: 0, r: 0, vx: 0, vy: 0, vr: 0, mode: "home", t: 0, tx: 0, ty: 0, live: false };
      letters.push(l); return l;
    }) };
    groups.push(group);
  });
  var things = $$(".btn, .now-pill, .case-icon, .tenet, .wordmark, .site-header nav a, .phones img:nth-child(3), .windows img:nth-child(4), .ledger, .spec, .card-tag").map(function (el) {
    return { el: el, r: 0, vr: 0, y: 0, vy: 0, hold: 0, dir: 0, live: false };
  });
  function docRect(el) { var r = el.getBoundingClientRect(); return { x: r.left + scrollX, y: r.top + scrollY, w: r.width, h: r.height }; }
  function measureLetter(l) { var r = docRect(l.el); l.w = r.w; l.h = r.h; l.hx = r.x + r.w / 2 - l.ox; l.hy = r.y + r.h * 0.55 - l.oy; }

  // ---- the squid ----
  var paths = $$("#sz-body path").slice(0, 2).map(function (p) { return new Path2D(p.getAttribute("d")); });
  var seal = $(".seal"), sealSquid = $(".seal-squid"), rims = $$(".seal-rim");
  var q = { x: 0, y: 0, vx: 0, vy: 0, a: 0, va: 0, s: 1, puff: 0, jet: 0, lid: 0, blink: 2, look: [0, 0], col: [61, 251, 216], breath: 0 };
  var here = false;                              // is the squid in this window, and out of its seal
  var arms = [];
  for (var i = 0; i < 10; i++) {
    var tent = i > 7, t0 = tent ? (i === 8 ? -0.32 : 0.32) : (i - 3.5) / 3.5, n = tent ? 18 : 12;
    arms.push({ tent: tent, t: t0, side: t0 < 0 ? -1 : 1, n: n, len: tent ? 112 : 60 + (i % 3) * 7, w: tent ? 2.3 : 4.1, ph: Math.random() * 9, seg: 5,
      p: Array.from({ length: n + 1 }, function () { return { x: 0, y: 0, px: 0, py: 0 }; }), grip: null, until: 0, step: 1, fx: 0, fy: 0, reach: null });
  }
  function toDoc(mx, my) { var c = Math.cos(q.a) * q.s, s = Math.sin(q.a) * q.s; mx -= 50; my -= 60; return { x: q.x + mx * c - my * s, y: q.y + mx * s + my * c }; }
  function sealSpot() { var r = seal.getBoundingClientRect(), k = r.width / 300; return { x: r.left + scrollX + (84 + 50 * 1.32) * k, y: r.top + scrollY + (67.1 + 60 * 1.32) * k, s: 1.32 * k, r: 104 * k }; }
  function placeArms() {
    arms.forEach(function (m) {
      var b = toDoc(50 + m.t * 7, 75);
      m.p.forEach(function (p, k) {
        var a = q.a + Math.PI / 2 - m.t * 0.25, d = k * m.len * q.s / m.n * 0.75;
        p.x = p.px = b.x + Math.cos(a) * d; p.y = p.py = b.y + Math.sin(a) * d;
      });
      m.grip = null; m.reach = null; m.step = 1;
    });
  }

  var STRETCH = 1.3;                             // the furthest an arm goes, in its own lengths
  function stepArms(dt, now) {
    var speed = Math.hypot(q.vx, q.vy), trail = clamp(speed / 260, 0, 1), asleep = mood === "sleep";
    arms.forEach(function (m) {
      var base = toDoc(50 + m.t * 7, 75), n = m.n, tip = m.p[n], k, j;
      var full = m.len * q.s, want = full / n, most = full * STRETCH;
      if (m.grip) { var hp = gripPoint(m.grip); if (m.until && now > m.until || Math.hypot(hp.x - base.x, hp.y - base.y) > most) { m.grip = null; m.until = 0; } }
      var goal = m.reach || (m.grip ? gripPoint(m.grip) : null);
      if (goal) {
        m.step = Math.min(1, m.step + dt * (m.reach ? 2.6 : 4.2));
        var e = m.step * m.step * (3 - 2 * m.step), lift = Math.sin(m.step * Math.PI) * 16 * q.s;
        var gx = m.fx + (goal.x - m.fx) * e, gy = m.fy + (goal.y - m.fy) * e - lift, d = Math.hypot(gx - base.x, gy - base.y);
        if (d > most) { gx = base.x + (gx - base.x) * most / d; gy = base.y + (gy - base.y) * most / d; d = most; }
        want = clamp(d * 1.14, full * 0.4, full * STRETCH) / n;
        tip.x = gx; tip.y = gy;
      } else { m.fx = tip.x; m.fy = tip.y; m.step = 0; }
      m.seg += (want - m.seg) * 0.2;
      for (k = 1; k <= n; k++) {
        if (goal && k === n) break;
        var p = m.p[k], f = k / n, damp = 0.9;
        var vx = (p.x - p.px) * damp, vy = (p.y - p.py) * damp;
        p.px = p.x; p.py = p.y;
        // where this point would like to be: fanned out at rest, bunched behind when swimming
        var fan = m.t * (0.95 - 0.75 * trail) + m.side * f * f * (m.tent ? 1.5 : 0.9) * (1 - trail) * (asleep ? 1.7 : 1);
        var wave = Math.sin(now * (asleep ? 0.8 : 2.1) - k * 0.55 + m.ph) * 0.22 * f * (1 - trail * 0.6);
        var a = q.a + Math.PI / 2 - fan + wave, r = k * m.seg;
        var pull = goal ? 0.012 : 0.05 * (1 - f * 0.72);
        p.x += vx + (base.x + Math.cos(a) * r - p.x) * pull; p.y += vy + (base.y + Math.sin(a) * r - p.y) * pull;
      }
      for (j = 0; j < 7; j++) {
        m.p[0].x = base.x; m.p[0].y = base.y;
        for (k = 0; k < n; k++) {
          var u = m.p[k], v = m.p[k + 1], dx = v.x - u.x, dy = v.y - u.y, l = Math.hypot(dx, dy) || 0.01, diff = (l - m.seg) / l;
          var fu = k === 0 ? 0 : 0.5, fv = goal && k + 1 === n ? 0 : 1 - fu;
          if (!fv) fu = k === 0 ? 0 : 1;
          u.x += dx * diff * fu; u.y += dy * diff * fu; v.x -= dx * diff * fv; v.y -= dy * diff * fv;
        }
      }
      if (!goal) for (k = 0; k < n; k++) {         // and in a fast dash the arm keeps up with the body
        var h = m.p[k], o = m.p[k + 1], ex = o.x - h.x, ey = o.y - h.y, el = Math.hypot(ex, ey), cap = m.seg * 1.12;
        if (el > cap) { o.x = h.x + ex * cap / el; o.y = h.y + ey * cap / el; }
      }
    });
  }

  // ---- gripping: arms walk across whatever it is climbing ----
  function gripPoint(gr) { return gr.letter ? { x: gr.letter.hx + gr.letter.ox + gr.dx, y: gr.letter.hy + gr.letter.oy + gr.dy } : gr; }
  // leaving calmly, each arm clings a moment longer; stepArms drops it sooner if it is pulled too far
  function letGo(slowly) { arms.forEach(function (m) { if (slowly && m.grip) m.until = now + rand(0.1, 0.6); else m.grip = null; }); }
  function walkArms(points) {
    var busy = 0;
    arms.forEach(function (m) { if (m.grip && m.step < 1) busy++; });
    arms.forEach(function (m) {
      if (m.tent || busy > 2) return;
      var b = toDoc(50 + m.t * 7, 75), reach = m.len * q.s * 1.15, bad = !m.grip;
      if (m.grip) {
        var gp = gripPoint(m.grip);
        bad = m.step >= 1 && (Math.hypot(gp.x - b.x, gp.y - b.y) > reach * 1.08 || (gp.x - b.x) * m.side * (perch.under ? -1 : 1) < -34 * q.s || (m.grip.letter && m.grip.letter.mode !== "home"));
      }
      if (!bad) return;
      var wx = b.x + m.t * (perch.under ? -1 : 1) * reach * 0.7 + clamp(q.vx, -40, 40) * 0.5, best = null, bd = 1e9;
      points.forEach(function (p) {
        if (p.letter && p.letter.mode !== "home") return;
        var gp = gripPoint(p), d = Math.hypot(gp.x - b.x, gp.y - b.y);
        if (d > reach || d < 14 * q.s) return;
        var c = Math.abs(gp.x - wx) + Math.random() * 12;
        if (c < bd) { bd = c; best = p; }
      });
      if (best || m.grip) { m.fx = m.p[m.n].x; m.fy = m.p[m.n].y; m.step = 0; m.grip = best; m.until = 0; busy++; }
    });
  }

  // ---- moods ----
  var mood = "caged", moodT = 0, goal = { x: 0, y: 0 }, perch = null, carry = null, theft = null, food = null, bored = 0, scare = 0, visitTo = null, urgent = false;
  var lastTouch = performance.now() / 1000;
  function set(m) { mood = m; moodT = 0; urgent = false; letGo(m === "roam" || m === "perch" || m === "drowse"); if (perch && perch.thing) perch.thing.hold = 0; if (m !== "perch") perch = null; if (theft && m !== "perch") { theft = null; } arms.forEach(function (a) { a.reach = null; }); }
  function inView(x, y, m) { return x > m && x < vw - m && y > scrollY + m && y < scrollY + vh - m; }
  function roam() {
    set("roam");
    goal = { x: rand(vw * 0.1, vw * 0.9), y: scrollY + rand(vh * 0.18, vh * 0.8) };
  }
  var first = false;                             // its first climb is always the headline, with a theft
  function choosePerch() {
    var opts = [];
    groups.forEach(function (gr) { var r = docRect(gr.el); if (r.y > scrollY + 20 && r.y + r.h < scrollY + vh - 20) { var w = gr.el.tagName === "H1" ? 4 : 2; while (w--) opts.push({ group: gr, r: r }); } });
    things.forEach(function (th) { var r = docRect(th.el); if (r.w && r.y > scrollY - 4 && r.y + Math.min(r.h, 200) < scrollY + vh - 10) opts.push({ thing: th, r: r }); });
    if (!opts.length) return false;
    var o = pick(opts), show = first && opts.filter(function (x) { return x.group === groups[0]; })[0];
    if (show) { o = show; first = false; }
    set("perch");
    var pts = [], x0, x1, y0, y1;
    if (o.group) {
      o.group.letters.forEach(measureLetter);
      var ls = o.group.letters.filter(function (l) { return l.mode === "home"; });
      if (!ls.length) { roam(); return true; }
      var row = pick(ls).hy;                      // one line of the heading
      ls = ls.filter(function (l) { return Math.abs(l.hy - row) < 12; });
      ls.forEach(function (l) { pts.push({ letter: l, dx: 0, dy: -l.h * 0.12 }, { letter: l, dx: l.w * 0.3, dy: l.h * 0.1 }); });
      x0 = ls[0].hx; x1 = ls[ls.length - 1].hx; y0 = row - ls[0].h * 0.3; y1 = row + ls[0].h * 0.3;
    } else {
      x0 = o.r.x; x1 = o.r.x + o.r.w; y0 = o.r.y; y1 = o.r.y + o.r.h;
      for (var x = x0 + 6; x < x1 - 2; x += 13) pts.push({ x: x, y: y0 + 5 }, { x: x, y: y1 - 5 });
      o.thing.hold = 1;
    }
    var under = y0 - scrollY < 135 * S, fwd = Math.random() < 0.5, m = Math.min(26, (x1 - x0) / 4);
    perch = { pts: pts, thing: o.thing || null, group: o.group || null, under: under, y: under ? y1 + 40 * S : y0 - 40 * S, from: fwd ? x0 + m : x1 - m, to: fwd ? x1 - m : x0 + m, prog: 0, on: false, dur: clamp(Math.abs(x1 - x0) / 42, 4, 11), rob: o.group && (show || Math.random() < 0.7) ? rand(2, 4) : 0 };
    return true;
  }
  function next() {                              // finished with whatever it was doing
    if (peerList().length && visitDue < now) { startVisit(); return; }
    if ((first || Math.random() < 0.62) && choosePerch()) return;
    roam();
  }

  function steal() {                             // one tentacle takes hold of a letter and works it loose
    var out = letters.filter(function (l) { return l.mode !== "home"; }).length;
    if (carry || out > 4) return;
    var b = toDoc(50, 75), near = perch.group.letters.filter(function (l) { return l.mode === "home" && Math.abs(l.hx - b.x) < 95 * q.s && Math.abs(l.hy - b.y) < 110 * q.s && l.w > 4; });
    if (!near.length) return;
    var l = pick(near), m = l.hx < b.x ? arms[8] : arms[9];
    theft = { l: l, m: m, t: 0 };
    m.fx = m.p[m.n].x; m.fy = m.p[m.n].y; m.step = 0;
  }
  function drop() {
    if (!carry) return;
    var l = carry.l; carry = null;
    l.mode = "sink"; l.t = 0; l.vx = q.vx * 0.25 + rand(-30, 30); l.vy = rand(-20, 20); l.vr = rand(-1.2, 1.2);
  }

  function ink(n, power) {
    var b = toDoc(50, 84);
    for (var i = 0; i < n; i++) {
      var a = rand(0, TAU), d = rand(0, 1);
      puffs.push({ x: b.x, y: b.y, vx: Math.cos(a) * d * power - q.vx * 0.12, vy: Math.sin(a) * d * power - q.vy * 0.12, r: rand(10, 20) * S, grow: rand(26, 52) * S, life: 1, fade: rand(0.13, 0.22), glow: i % 4 === 0, seed: rand(0, 99) });
    }
  }
  function flee(fx, fy, hard) {
    if (scare > now) return;
    scare = now + 1.3;
    drop();
    var dx = q.x - fx, dy = q.y - fy, d = Math.hypot(dx, dy) || 1, k = hard ? 1050 : 760;
    dx /= d; dy /= d;
    // don't bolt straight at a wall it is already against
    if (q.x + dx * 300 < 20 || q.x + dx * 300 > vw - 20) { dx *= -0.2; dy = dy < 0 ? -1 : 1; }
    ink(calm ? 8 : 30, 230);
    set("flee"); urgent = true;
    q.vx = dx * k; q.vy = dy * k; q.puff = -1;
    goal = { x: clamp(q.x + dx * 700, 90, vw - 90), y: clamp(q.y + dy * 600, scrollY + 90, scrollY + vh - 110) };
    letters.forEach(function (l) {                // the jet rocks the letters it passes
      if (!l.w) measureLetter(l);
      var lx = l.hx - q.x, ly = l.hy - q.y, e = Math.hypot(lx, ly) || 1;
      if (e < 210 && l.mode === "home") { l.vx += lx / e * (210 - e) * 3.4; l.vy += ly / e * (210 - e) * 3.4; l.vr += rand(-6, 6); l.live = true; }
    });
  }

  // ---- the visitor ----
  var mouse = { cx: 0, cy: 0, seen: false, sp: 0, t: 0, moved: -99 };
  window.addEventListener("pointermove", function (e) {
    var t = e.timeStamp / 1000, d = Math.hypot(e.clientX - mouse.cx, e.clientY - mouse.cy), dt = Math.max(0.004, t - mouse.t);
    if (mouse.seen && dt < 0.3) mouse.sp += (Math.min(9000, d / dt) - mouse.sp) * 0.35;
    mouse.cx = e.clientX; mouse.cy = e.clientY; mouse.t = t; mouse.seen = e.pointerType === "mouse" || mouse.seen; if (d > 1) { mouse.moved = now; lastTouch = now; }
  }, { passive: true });
  document.documentElement.addEventListener("mouseleave", function () { mouse.seen = false; mouse.sp = 0; });
  window.addEventListener("scroll", function () { lastTouch = now; }, { passive: true });
  document.addEventListener("click", function (e) {
    lastTouch = now;
    if (!here || e.target.closest("a, button")) return;
    var x = e.pageX, y = e.pageY;
    if (Math.hypot(x - q.x, y - q.y) < 72 * q.s) { flee(x, y + 1, true); return; }
    if (mood === "home" || mood === "visit" || (food && food.t < 0.4)) return;
    food = { x: x, y: y, t: 0, vy: 0 };           // a click elsewhere drops something to eat
    drop(); set("hunt");
  });

  // ---- one tick of thinking and moving ----
  var now = 0;
  function swim(dt) {                            // towards goal: jets when far, a drift when close
    var dx = goal.x - q.x, dy = goal.y - q.y, d = Math.hypot(dx, dy) || 1, face;
    if (d > 130) {
      q.jet += dt / (urgent ? 0.42 : 1.05);
      if (q.jet >= 1) {
        q.jet = 0; q.puff = -1;
        var kick = clamp(d * 1.25, 170, urgent ? 640 : 400);
        q.vx += dx / d * kick; q.vy += dy / d * kick;
        var b = toDoc(50, 84);
        for (var i = 0; i < 4; i++) bubbles.push({ x: b.x + rand(-6, 6), y: b.y + rand(-6, 6), r: rand(1.2, 3.6), vx: -dx / d * rand(20, 70), vy: rand(-60, -20), life: rand(1, 2) });
      }
      face = Math.atan2(q.vx * 0.5 + dx / d * 90, -(q.vy * 0.5 + dy / d * 90));
    } else {
      q.vx += (dx * 5 - q.vx * 3.2) * dt; q.vy += (dy * 5 - q.vy * 3.2) * dt;
      face = clamp(q.vx / 260, -0.5, 0.5);
    }
    return { d: d, face: face };
  }
  function think(dt) {
    moodT += dt;
    var idle = now - lastTouch, mx = mouse.cx + scrollX, my = mouse.cy + scrollY, md = mouse.seen ? Math.hypot(mx - q.x, my - q.y) : 1e9;
    var face, st, free = mood === "roam" || mood === "perch" || mood === "curious" || mood === "sleep" || mood === "hunt";
    if (now - mouse.moved > 0.08) mouse.sp *= Math.exp(-dt * 9);
    if (free && md < 210 * S + 30 && mouse.sp > 1700) flee(mx, my, false);

    // left behind by the scroll: come back into view, from the nearest edge if it is far away
    if (mood !== "home" && mood !== "visit" && mood !== "enter") {
      if (q.y < scrollY - 260 || q.y > scrollY + vh + 260) { q.y = q.y < scrollY ? scrollY - 200 : scrollY + vh + 200; q.vx = q.vy = 0; placeArms(); drop(); roam(); }
      else if ((mood === "perch" || mood === "sleep") && (q.y < scrollY - 60 || q.y > scrollY + vh + 60)) roam();
    }
    if (free && mood !== "sleep" && mood !== "hunt" && idle > 75) { drop(); set("drowse"); var sp = sealSpot(); goal = inView(sp.x, sp.y, 40) ? { x: sp.x, y: sp.y } : { x: clamp(q.x, 120, vw - 120), y: scrollY + vh * 0.62 }; }

    if (mood === "roam" || mood === "flee" || mood === "enter") {
      st = swim(dt); face = st.face;
      if (carry && moodT > 3.2) drop();
      if (st.d < 60 && moodT > 0.8 || moodT > 9) next();
      if (mood === "roam" && md < 430 && mouse.sp < 420 && now - mouse.moved < 5 && bored < now && !carry) set("curious");
    } else if (mood === "curious") {              // sidles up to a slow cursor and feels it with its tentacles
      var ang = Math.atan2(q.y - my, q.x - mx), away = 118 * q.s;
      goal = { x: clamp(mx + Math.cos(ang) * away, 60, vw - 60), y: clamp(my + Math.sin(ang) * away, scrollY + 60, scrollY + vh - 60) };
      st = swim(dt); face = st.d > 130 ? st.face : Math.atan2(-(mx - q.x), my - q.y);
      [arms[8], arms[9], arms[3]].forEach(function (m, k) {
        if (md < 185 * q.s && moodT > 0.5 + k * 0.7) {
          if (!m.reach) { m.fx = m.p[m.n].x; m.fy = m.p[m.n].y; m.step = 0; }
          m.reach = { x: mx + Math.sin(now * 2.3 + k * 2) * 9 + (k - 1) * 6, y: my + Math.cos(now * 1.9 + k * 2) * 8 + 4 };
        } else m.reach = null;
      });
      if (!mouse.seen || md > 620 || moodT > 9) { bored = now + rand(7, 13); next(); }
    } else if (mood === "perch") {
      if (!perch.on) {
        goal = { x: perch.from, y: perch.y }; st = swim(dt); face = st.d > 130 ? st.face : perch.under ? Math.PI : 0;
        if (st.d < 30) { perch.on = true; moodT = 0; }
        if (moodT > 9) roam();
      } else {
        if (!theft) perch.prog += dt / perch.dur * (0.6 + 0.55 * Math.sin(now * 3.1));
        goal = { x: perch.from + (perch.to - perch.from) * clamp(perch.prog, 0, 1), y: perch.y + Math.sin(now * 1.7) * 4 };
        q.vx += ((goal.x - q.x) * 9 - q.vx * 5) * dt; q.vy += ((goal.y - q.y) * 9 - q.vy * 5) * dt;
        face = (perch.under ? Math.PI : 0) + clamp((perch.to > perch.from ? 1 : -1) * 0.16 + q.vx / 400, -0.4, 0.4);
        walkArms(perch.pts);
        if (perch.rob && moodT > perch.rob && !theft) { perch.rob = 0; steal(); }
        if (theft) {
          var l = theft.l, m = theft.m; theft.t += dt;
          m.reach = { x: l.hx + l.ox, y: l.hy + l.oy };
          if (theft.t > 0.45) {                     // tug, tug, pop
            var tug = Math.pow(Math.abs(Math.sin((theft.t - 0.45) * 5.2)), 3), dx = q.x - l.hx, dy = q.y - l.hy, dl = Math.hypot(dx, dy) || 1;
            l.live = true; l.ox += (dx / dl * tug * 13 - l.ox) * 0.4; l.oy += (dy / dl * tug * 13 - l.oy) * 0.4; l.r = Math.sin(now * 38) * tug * 0.14;
            q.vy += (perch.under ? 1 : -1) * tug * 300 * dt;
          }
          if (theft.t > 2.2) {
            l.mode = "held"; l.live = true; l.el.classList.add("loose"); carry = { l: l, m: m };
            q.vy += perch.under ? 190 : -190; theft = null;
            say("It took your “" + l.el.textContent + "”."); roam();
          }
        } else if (perch.prog >= 1 || moodT > 15) next();
        else if (md < 260 && mouse.sp < 300 && now - mouse.moved < 1 && bored < now && moodT > 2) set("curious");
      }
    } else if (mood === "hunt") {
      if (!food) { next(); } else {
        var fd = Math.hypot(food.x - q.x, food.y - q.y), an = Math.atan2(q.y - food.y, q.x - food.x);
        goal = { x: food.x + Math.cos(an) * 80 * q.s, y: food.y + Math.sin(an) * 80 * q.s }; urgent = fd > 260;
        st = swim(dt); face = st.d > 130 ? st.face : Math.atan2(-(food.x - q.x), food.y - q.y);
        [arms[8], arms[9]].forEach(function (m) {
          if (fd < 170 * q.s) { if (!m.reach) { m.fx = m.p[m.n].x; m.fy = m.p[m.n].y; m.step = 0; } m.reach = food; } else m.reach = null;
        });
        if (fd < 170 * q.s && arms[8].step >= 1) food.held = true;
        if (food.held) { var mouth = toDoc(50, 80); food.x += (mouth.x - food.x) * dt * 5; food.y += (mouth.y - food.y) * dt * 5; if (Math.hypot(mouth.x - food.x, mouth.y - food.y) < 9) { food = null; q.puff = 0.7; for (var i = 0; i < 9; i++) bubbles.push({ x: mouth.x, y: mouth.y, r: rand(1, 3), vx: rand(-60, 60), vy: rand(-70, 10), life: 1 }); set("roam"); goal = { x: q.x + rand(-60, 60), y: q.y - 50 }; } }
        if (moodT > 12) { food = null; next(); }
      }
    } else if (mood === "drowse") {
      st = swim(dt); face = st.face;
      if (idle < 1 && moodT > 1) roam(); else if (st.d < 26 || moodT > 12) set("sleep");
    } else if (mood === "sleep") {
      q.vx += ((goal.x - q.x) * 2 - q.vx * 3) * dt; q.vy += ((goal.y + Math.sin(now * 0.9) * 5 - q.y) * 2 - q.vy * 3) * dt; face = Math.sin(now * 0.45) * 0.09;
      if (Math.random() < dt * 0.7) bubbles.push({ x: q.x + 16, y: q.y - 34 * q.s, r: 0, z: rand(10, 17), vx: rand(6, 16), vy: -22, life: 2.6 });
      if (now - mouse.moved < 0.2 && (md < 300 || mouse.sp > 900) || now - lastTouch < 0.1 && !mouse.seen) { scare = now + 0.8; bored = 0; roam(); }
    } else if (mood === "home") {
      var h = sealSpot(); goal = { x: h.x, y: h.y }; urgent = Math.hypot(h.x - q.x, h.y - q.y) > 500;
      st = swim(dt); face = st.d > 130 ? st.face : 0;
      if (st.d < 7 && Math.hypot(q.vx, q.vy) < 40) { cageIt(); return; }
    } else if (mood === "visit") {
      st = swim(dt); face = st.face;
      if (q.x < -150 || q.x > vw + 150 || q.y < scrollY - 170 || q.y > scrollY + vh + 170) handOver();
    }

    // body
    var drag = Math.exp(-dt * (mood === "flee" ? 1.0 : 1.35));
    q.vx *= drag; q.vy *= drag; q.x += q.vx * dt; q.y += q.vy * dt;
    if (mood !== "visit" && mood !== "enter") q.x = clamp(q.x, 20, vw - 20);
    q.va += (wrap(face - q.a) * 26 - q.va * 7.5) * dt; q.a = wrap(q.a + q.va * dt);
    q.puff += ((d3(q.jet) - q.puff) * 5) * dt;
    var big = mood === "home" && Math.hypot(goal.x - q.x, goal.y - q.y) < 260 ? sealSpot().s : S;
    q.s += (big - q.s) * Math.min(1, dt * 2.4);
    // face
    q.blink -= dt; if (q.blink < -0.16) q.blink = rand(1.6, 5.5);
    var lid = mood === "sleep" ? 1 : mood === "drowse" ? 0.55 : q.blink < 0 ? 1 : 0; q.lid += (lid - q.lid) * Math.min(1, dt * (mood === "sleep" ? 3 : 26));
    var lx = food ? food.x : theft ? theft.l.hx : md < 700 ? mx : goal.x, ly = food ? food.y : theft ? theft.l.hy : md < 700 ? my : goal.y;
    var la = Math.atan2(ly - q.y, lx - q.x) - q.a, lk = Math.min(1, Math.hypot(lx - q.x, ly - q.y) / 60);
    q.look[0] += (Math.cos(la) * lk - q.look[0]) * dt * 9; q.look[1] += (Math.sin(la) * lk - q.look[1]) * dt * 9;
    // skin
    var c = mood === "flee" ? [224, 255, 247] : mood === "curious" ? [138, 255, 90] : mood === "sleep" ? [34, 134, 124] : mood === "hunt" || theft ? [150, 124, 255] : [61, 251, 216];
    for (var ci = 0; ci < 3; ci++) q.col[ci] += (c[ci] - q.col[ci]) * Math.min(1, dt * (mood === "flee" ? 14 : 2.6));
    if (!theft && moodT > 0.6) say({ roam: carry ? note.textContent : "The squid is loose. Click to feed it.", perch: "It’s climbing on your page.", curious: "It’s curious. Hold still.", flee: first ? "It’s out!" : "You startled it.", sleep: "Shh. It’s asleep.", drowse: "It’s getting sleepy.", hunt: "Dinner.", visit: "It’s off to your other window.", enter: "Here it comes.", home: "Back you go." }[mood] || note.textContent);
  }
  function d3(p) { return p < 0.35 ? -0.2 : (p - 0.35) * 1.1; }   // the mantle fills slowly, then the jet empties it

  // ---- letters and things settling back ----
  function settle(dt) {
    letters.forEach(function (l) {
      if (!l.live) return;
      if (l.mode === "held") { var tip = carry.m.p[carry.m.n]; l.ox += (tip.x - l.hx - l.ox) * 0.6; l.oy += (tip.y - l.hy - l.oy) * 0.6; l.r += (q.a * 0.4 + Math.sin(now * 3) * 0.2 - l.r) * 0.1; }
      else if (l.mode === "sink") {               // sinks like it is under water, then finds its way home
        l.t += dt; l.vx += (Math.sin(now * 1.6 + l.hx) * 26 - l.vx) * dt * 1.4; l.vy += (46 - l.vy) * dt * 1.2; l.vr += (Math.sin(now * 1.1 + l.hx) * 0.7 - l.vr) * dt;
        l.ox += l.vx * dt; l.oy += l.vy * dt; l.r += l.vr * dt;
        if (l.t > 6.5 || l.hy + l.oy > scrollY + vh - 30) l.mode = "back";
      } else {
        var k = l.mode === "back" ? 7 : 90, c = l.mode === "back" ? 3.6 : 9;
        l.vx += (-l.ox * k - l.vx * c) * dt; l.vy += (-l.oy * k - l.vy * c) * dt; l.vr += (-wrap(l.r) * k - l.vr * c) * dt;
        l.ox += l.vx * dt; l.oy += l.vy * dt; l.r = wrap(l.r + l.vr * dt);
        if (Math.abs(l.ox) + Math.abs(l.oy) + Math.abs(l.r) * 20 < 0.4 && Math.abs(l.vx) + Math.abs(l.vy) < 4) { l.ox = l.oy = l.r = l.vx = l.vy = l.vr = 0; l.mode = "home"; l.live = false; l.el.classList.remove("loose"); l.el.style.translate = l.el.style.rotate = ""; return; }
      }
      l.el.style.translate = l.ox.toFixed(1) + "px " + l.oy.toFixed(1) + "px"; l.el.style.rotate = l.r.toFixed(3) + "rad";
    });
    if (here && perch && perch.on) arms.forEach(function (m) { // gripped letters lean towards the body
      if (m.grip && m.grip.letter && m.step >= 1 && m.grip.letter.mode === "home") { var l = m.grip.letter; l.live = true; l.vx += clamp(q.x - l.hx, -50, 50) * 7 * dt; l.vy += clamp(q.y - l.hy, -50, 50) * 5 * dt; }
    });
    things.forEach(function (th) {
      var on = th.hold && perch && perch.on && perch.thing === th;
      if (!on && !th.live) return;
      th.live = true;
      var r = 0, y = 0;
      if (on) { var box = th.el.offsetWidth || 60; r = clamp((goal.x - (perch.from + perch.to) / 2) / box, -0.5, 0.5) * clamp(420 / box, 0.8, 7); y = perch.under ? 2 : 4; }
      th.vr += ((r - th.r) * 60 - th.vr * 6) * dt; th.r += th.vr * dt; th.vy += ((y - th.y) * 70 - th.vy * 7) * dt; th.y += th.vy * dt;
      if (!on && Math.abs(th.r) + Math.abs(th.y) + Math.abs(th.vr) < 0.05) { th.r = th.y = th.vr = th.vy = 0; th.live = false; th.el.style.rotate = th.el.style.translate = ""; return; }
      th.el.style.rotate = th.r.toFixed(2) + "deg"; th.el.style.translate = "0 " + th.y.toFixed(1) + "px";
    });
  }

  // ---- drawing ----
  var puffs = [], bubbles = [], shards = [];
  function blob(stops) { var c = document.createElement("canvas"), k = c.getContext("2d"), gr = k.createRadialGradient(64, 64, 0, 64, 64, 64); c.width = c.height = 128; stops.forEach(function (s) { gr.addColorStop(s[0], s[1]); }); k.fillStyle = gr; k.fillRect(0, 0, 128, 128); return c; }
  var inkDark = blob([[0, "rgba(1,3,9,0.95)"], [0.45, "rgba(2,6,16,0.75)"], [1, "rgba(3,8,20,0)"]]), inkGlow = blob([[0, "rgba(61,251,216,0.5)"], [0.4, "rgba(70,120,255,0.18)"], [1, "rgba(138,108,255,0)"]]), halo = blob([[0, "rgba(61,251,216,0.30)"], [1, "rgba(61,251,216,0)"]]);
  function rgb(c, k) { return "rgb(" + (c[0] * k | 0) + "," + (c[1] * k | 0) + "," + (c[2] * k | 0) + ")"; }
  function drawArm(m, fill) {
    var n = m.n, L = [], R = [], k;
    for (k = 0; k <= n; k++) {
      var p = m.p[k], a = m.p[Math.max(0, k - 1)], b = m.p[Math.min(n, k + 1)], dx = b.x - a.x, dy = b.y - a.y, l = Math.hypot(dx, dy) || 1, f = k / n;
      var w = m.tent ? m.w * (1 - f * 0.45) + (f > 0.78 ? Math.sin((f - 0.78) / 0.22 * Math.PI) * 2.6 : 0) : m.w * Math.pow(1 - f, 0.75) + 0.5;
      w *= q.s; L.push([p.x - dy / l * w, p.y + dx / l * w]); R.push([p.x + dy / l * w, p.y - dx / l * w]);
    }
    g.beginPath(); g.moveTo(L[0][0], L[0][1]);
    for (k = 1; k < n; k++) g.quadraticCurveTo(L[k][0], L[k][1], (L[k][0] + L[k + 1][0]) / 2, (L[k][1] + L[k + 1][1]) / 2);
    var tip = m.p[n]; g.quadraticCurveTo(L[n][0], L[n][1], tip.x, tip.y); g.quadraticCurveTo(R[n][0], R[n][1], (R[n][0] + R[n - 1][0]) / 2, (R[n][1] + R[n - 1][1]) / 2);
    for (k = n - 1; k > 0; k--) g.quadraticCurveTo(R[k][0], R[k][1], (R[k][0] + R[k - 1][0]) / 2, (R[k][1] + R[k - 1][1]) / 2);
    g.lineTo(R[0][0], R[0][1]); g.closePath();
    g.lineWidth = 2.4; g.strokeStyle = "rgba(5,10,18,0.7)"; g.stroke(); g.fillStyle = fill; g.fill();
    g.fillStyle = "rgba(5,10,18,0.32)";            // suckers
    for (k = m.tent ? 14 : 2; k < n - 1; k++) { var s = m.side > 0 ? L[k] : R[k], c = m.p[k], z = (m.tent ? 1 : 1.25 * (1 - k / n) + 0.35) * q.s; g.beginPath(); g.arc((s[0] + c.x) / 2, (s[1] + c.y) / 2, z, 0, TAU); g.fill(); }
  }
  function drawSquid() {
    g.globalCompositeOperation = "lighter"; var hs = 330 * q.s; g.globalAlpha = mood === "sleep" ? 0.2 : 0.45; g.drawImage(halo, q.x - hs / 2, q.y - hs / 2, hs, hs); g.globalAlpha = 1; g.globalCompositeOperation = "source-over";
    var body = rgb(q.col, 1), dim = rgb(q.col, 0.8);
    arms.forEach(function (m, i) { if (m.tent) drawArm(m, dim); });
    [0, 7, 2, 5].forEach(function (i) { drawArm(arms[i], dim); }); [1, 6, 3, 4].forEach(function (i) { drawArm(arms[i], body); });
    g.save(); g.translate(q.x, q.y); g.rotate(q.a); g.scale(q.s, q.s); g.translate(-50, -60);
    g.lineWidth = 2.2; g.strokeStyle = "rgba(5,10,18,0.7)"; g.fillStyle = body; g.lineJoin = "round";
    g.stroke(paths[1]);
    g.save(); g.translate(50, 62); g.transform(1, 0, clamp(-q.va * 0.05, -0.25, 0.25), 1, 0, 0);
    var breathe = Math.sin(now * (mood === "sleep" ? 1.3 : 2.6)) * 0.018; g.scale(1 + q.puff * 0.17 + breathe, 1 - q.puff * 0.09); g.translate(-50, -62);
    g.stroke(paths[0]); g.fill(paths[0]);
    g.fillStyle = "rgba(5,10,18,0.13)"; [[46, 22, 2.2], [54, 31, 1.7], [47, 41, 1.9], [55, 48, 1.3], [44, 53, 1.2], [51, 14, 1.3]].forEach(function (s) { g.beginPath(); g.arc(s[0], s[1], s[2], 0, TAU); g.fill(); });
    g.restore();
    g.fillStyle = body; g.fill(paths[1], "evenodd");
    [42.1, 57.9].forEach(function (ex) {
      g.save(); g.beginPath(); g.arc(ex, 68.6, 4.1, 0, TAU); g.fillStyle = "#050a12"; g.fill(); g.clip();
      g.fillStyle = body; g.beginPath(); g.arc(ex + q.look[0] * 1.6, 68.6 + q.look[1] * 1.6, mood === "flee" ? 1.3 : mood === "curious" ? 2.6 : 2.1, 0, TAU); g.fill();
      if (q.lid > 0.02) { g.fillStyle = dim; g.fillRect(ex - 5, 63, 10, q.lid * 10.4); }
      g.restore();
      if (q.lid > 0.9) { g.strokeStyle = "rgba(5,10,18,0.7)"; g.lineWidth = 0.9; g.beginPath(); g.arc(ex, 67.4, 3, 0.4, Math.PI - 0.4); g.stroke(); }
    });
    g.restore();
  }
  function draw(dt) {
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, cv.width, cv.height);
    top = scrollY - PAD; cv.style.transform = "translateY(" + top + "px)";
    g.setTransform(dpr, 0, 0, dpr, 0, -top * dpr);
    shards = shards.filter(function (s) {
      s.t += dt; s.vy += 60 * dt; s.x += s.vx * dt; s.y += s.vy * dt; s.r += s.vr * dt;
      g.save(); g.translate(s.x, s.y); g.rotate(s.r); g.globalAlpha = clamp(3.5 - s.t, 0, 1); g.strokeStyle = "rgba(61,251,216,0.75)"; g.lineWidth = 1.6; g.beginPath(); g.arc(-s.R, 0, s.R, -s.w, s.w); g.stroke(); g.restore(); g.globalAlpha = 1;
      return s.t < 3.5;
    });
    if (food) {
      food.t += dt; if (!food.held) { food.vy += (16 - food.vy) * dt; food.y += food.vy * dt; food.x += Math.sin(food.t * 3) * 8 * dt; }
      g.save(); g.translate(food.x, food.y); g.globalCompositeOperation = "lighter"; g.drawImage(halo, -26, -26, 52, 52); g.globalCompositeOperation = "source-over"; g.rotate(Math.sin(food.t * 5) * 0.4);
      g.strokeStyle = "#ffb27a"; g.lineCap = "round"; g.lineWidth = 4.5; g.beginPath(); g.arc(0, 0, 6, 0.4, 3.4); g.stroke(); g.lineWidth = 1; g.beginPath(); g.moveTo(6, 3); g.lineTo(12, -3); g.moveTo(6, 3); g.lineTo(13, 1); g.stroke(); g.restore();
    }
    if (here) drawSquid();
    bubbles = bubbles.filter(function (b) {
      b.life -= dt; b.x += (b.vx + Math.sin(now * 5 + b.y * 0.05) * 9) * dt; b.vx *= 1 - dt; b.y += b.vy * dt; g.globalAlpha = clamp(b.life, 0, 0.75);
      if (b.z) { g.fillStyle = "#8fb3a9"; g.font = "italic 600 " + b.z + "px Fraunces, Georgia, serif"; g.fillText("z", b.x, b.y); } else { g.strokeStyle = "#bff7ea"; g.lineWidth = 1; g.beginPath(); g.arc(b.x, b.y, b.r, 0, TAU); g.stroke(); }
      return b.life > 0;
    });
    puffs = puffs.filter(function (p) {
      p.life -= p.fade * dt; p.r += p.grow * dt * p.life; var a = Math.sin(p.x * 0.013 + p.seed) + Math.cos(p.y * 0.017 + now * 0.6);
      p.vx += Math.cos(a * 2.2) * 34 * dt; p.vy += Math.sin(a * 2.2) * 34 * dt; p.vx *= 1 - 1.5 * dt; p.vy *= 1 - 1.5 * dt; p.x += p.vx * dt; p.y += p.vy * dt;
      g.globalAlpha = clamp(p.life * 1.5, 0, p.glow ? 0.8 : 0.9);
      if (p.glow) g.globalCompositeOperation = "lighter";
      g.drawImage(p.glow ? inkGlow : inkDark, p.x - p.r, p.y - p.r, p.r * 2, p.r * 2); g.globalCompositeOperation = "source-over";
      return p.life > 0;
    });
    g.globalAlpha = 1;
  }

  // ---- in and out of the seal ----
  var escapeT = -1, bumps = 0;
  function breakSeal() {
    rims.forEach(function (r) { var c = TAU * r.getAttribute("r"); r.style.strokeDasharray = [c * 0.13, c * 0.05, c * 0.3, c * 0.09, c * 0.22, c * 0.03, c * 0.18].join(" "); });
    sealSquid.style.visibility = "hidden"; seal.style.rotate = "5deg"; seal.style.transition = "rotate 0.5s cubic-bezier(0.2, 2, 0.4, 1)";
  }
  function mendSeal() { rims.forEach(function (r) { r.style.strokeDasharray = ""; }); sealSquid.style.visibility = ""; sealSquid.style.translate = ""; seal.style.rotate = ""; seal.style.translate = ""; }
  function escape(dt) {
    escapeT += dt;
    var hits = [1.8, 2.7, 3.4], dirs = [[-1, 0.2], [1, -0.1], [0.3, -1]], k, ox = 0, oy = 0;
    for (k = 0; k < 3; k++) {
      var u = escapeT - hits[k];
      if (u > -0.35 && u < 0) { var e = (u + 0.35) / 0.35; ox = dirs[k][0] * 26 * e * e; oy = dirs[k][1] * 26 * e * e; }
      else if (u >= 0 && u < 0.4) { var b = Math.exp(-u * 8); ox = dirs[k][0] * 26 * b; oy = dirs[k][1] * 26 * b; seal.style.translate = (dirs[k][0] * 9 * b * Math.cos(u * 30)).toFixed(1) + "px " + (dirs[k][1] * 9 * b * Math.cos(u * 30)).toFixed(1) + "px"; if (bumps === k) { bumps++; chip(k + 1); } }
    }
    sealSquid.style.translate = ox.toFixed(1) + "px " + oy.toFixed(1) + "px";
    if (escapeT > 1 && escapeT < 3.6) say("It’s trying to get out.");
    if (escapeT > 3.95) {
      escapeT = -1; bumps = 0;
      var h = sealSpot(); chip(9); breakSeal(); seal.style.translate = "";
      own = true; here = true; q.x = h.x; q.y = h.y; q.s = h.s; q.a = 0; q.va = 0; q.vx = vw > 860 ? -260 : 120; q.vy = -330; placeArms(); ink(8, 120);
      set("flee"); goal = { x: vw * (vw > 860 ? 0.55 : 0.5), y: scrollY + vh * 0.45 }; scare = now + 2; first = true; lastTouch = now; cageBtn.hidden = false; cageBtn.textContent = "Put it back";
    }
  }
  function chip(n) { var h = sealSpot(); for (var i = 0; i < n; i++) { var a = rand(0, TAU), R = h.r * (i % 2 ? 1 : 1.375); shards.push({ x: h.x + Math.cos(a) * R, y: h.y + Math.sin(a) * R, r: a, R: R, w: rand(0.05, 0.16), vx: Math.cos(a) * rand(20, 120), vy: Math.sin(a) * rand(20, 90) - 30, vr: rand(-1.5, 1.5), t: 0 }); } }
  function cageIt() { here = false; mood = "caged"; mendSeal(); say("Safe and sound. For now."); cageBtn.textContent = "Let it out"; }
  cageBtn.addEventListener("click", function () {
    if (here) { drop(); food = null; set("home"); window.scrollTo({ top: 0, behavior: calm ? "auto" : "smooth" }); if (Math.abs(q.y - sealSpot().y) > vh * 1.5) { q.y = sealSpot().y + vh; placeArms(); } }
    else if (mood === "caged" && escapeT < 0) { escapeT = 0.9; cageBtn.hidden = true; window.scrollTo({ top: 0, behavior: calm ? "auto" : "smooth" }); }
  });

  // ---- one squid, many windows ----
  var id = Math.random().toString(36).slice(2), peers = {}, own = false, visitDue = 1e9, chan = null, decided = false;
  function rect() { return { x: window.screenX + (window.outerWidth - window.innerWidth) / 2, y: window.screenY + (window.outerHeight - window.innerHeight), w: window.innerWidth, h: window.innerHeight }; }
  function post(m) { if (chan) { m.id = id; chan.postMessage(m); } }
  function beat() { post({ k: "here", rect: rect(), vis: !document.hidden, own: own }); }
  function peerList() { var t = Date.now(); return Object.keys(peers).map(function (k) { return peers[k]; }).filter(function (p) { return t - p.at < 3500 && p.vis; }); }
  function gone(text) { drop(); own = false; here = false; food = null; if (escapeT >= 0) { escapeT = -1; } set("away"); breakSeal(); cageBtn.hidden = true; say(text); }
  function startVisit() {
    var p = pick(peerList()), a = rect(), dx = p.rect.x + p.rect.w / 2 - a.x - a.w / 2, dy = p.rect.y + p.rect.h / 2 - a.y - a.h / 2;
    if (Math.abs(dx) < 60 && Math.abs(dy) < 60) { dx = 1; dy = 0; }
    drop(); set("visit"); urgent = true; visitDue = now + rand(16, 28); visitTo = { id: p.id, side: Math.abs(dx) / a.w >= Math.abs(dy) / a.h };
    goal = visitTo.side ? { x: dx > 0 ? vw + 420 : -420, y: clamp(q.y, scrollY + 80, scrollY + vh - 80) } : { x: clamp(q.x, 80, vw - 80), y: dy > 0 ? scrollY + vh + 420 : scrollY - 420 };
    visitTo.dir = visitTo.side ? (dx > 0 ? 1 : -1) : (dy > 0 ? 1 : -1);
  }
  function handOver() {
    var a = rect();
    post({ k: "go", to: visitTo.id, side: visitTo.side, dir: visitTo.dir, sx: a.x + q.x, sy: a.y + q.y - scrollY });
    gone("It’s in your other window.");
  }
  function arrive(side, dir, sx, sy) {
    var a = rect(); own = true; here = true; breakSeal(); q.s = S; cageBtn.hidden = false; cageBtn.textContent = "Put it back";
    if (side) { q.x = dir > 0 ? -140 : vw + 140; q.y = scrollY + clamp(sy - a.y, 90, vh - 90); q.vx = dir * 420; q.vy = 0; q.a = dir * Math.PI / 2; }
    else { q.x = clamp(sx - a.x, 80, vw - 80); q.y = dir > 0 ? scrollY - 150 : scrollY + vh + 150; q.vx = 0; q.vy = dir * 420; q.a = dir > 0 ? Math.PI : 0; }
    placeArms(); set("enter"); goal = { x: clamp(q.x + (side ? dir * vw * 0.5 : 0), 100, vw - 100), y: clamp(q.y + (side ? 0 : dir * vh * 0.5), scrollY + 100, scrollY + vh - 100) }; visitDue = now + rand(14, 24); lastTouch = now;
  }
  if (window.BroadcastChannel) {
    chan = new BroadcastChannel("sz-loose");
    chan.onmessage = function (e) {
      var m = e.data;
      if (m.k === "bye") { delete peers[m.id]; return; }
      if (m.k === "here") {
        if (!peers[m.id]) { beat(); if (own) visitDue = Math.min(visitDue, now + 5); }
        m.at = Date.now(); peers[m.id] = m;
        if (m.own && own && m.vis && (document.hidden || m.id < id)) gone("It’s in your other window.");   // never two
      } else if (m.k === "go" && m.to === id) arrive(m.side, m.dir, m.sx, m.sy);
      else if (m.k === "claim" && own && document.hidden) gone("It’s in your other window.");
    };
    setInterval(function () {
      beat();
      if (!decided || own || document.hidden || mood === "caged") return;
      // nobody on screen has it any more: it comes here
      if (!peerList().some(function (p) { return p.own; }) && now - lostAt > 2.5) { post({ k: "claim" }); arrive(true, Math.random() < 0.5 ? 1 : -1, 0, rect().y + vh * 0.5); }
      else if (peerList().some(function (p) { return p.own; })) lostAt = now;
    }, 900);
    window.addEventListener("pagehide", function () { post({ k: "bye" }); });
    window.addEventListener("pageshow", beat);
  }
  var lostAt = 0;

  // ---- go ----
  var last = 0;
  function frame(ms) {
    var dt = clamp((ms - last) / 1000, 0.001, 0.034); last = ms; now = ms / 1000;
    if (escapeT >= 0) escape(dt);
    if (here) { think(dt); if (here) stepArms(dt, now); }
    settle(dt);
    if (here || puffs.length || bubbles.length || shards.length || food || cv.dirty) { draw(dt); cv.dirty = here || puffs.length || bubbles.length || shards.length; }
    requestAnimationFrame(frame);
  }
  size();
  window.addEventListener("resize", size);
  now = performance.now() / 1000; lastTouch = now; lostAt = now;
  beat();
  setTimeout(function () {
    decided = true;
    var other = peerList().some(function (p) { return p.own; });
    if (other) { lostAt = now; mood = "away"; breakSeal(); say("It’s in your other window. Wait for it."); }
    else if (calm) { say("Reduced motion is on, so the squid is staying in."); cageBtn.textContent = "Let it out"; cageBtn.hidden = false; }
    else { own = true; escapeT = 0; }
  }, 900);
  requestAnimationFrame(function (t) { last = t; frame(t); });
  window.__loose = { q: q, state: function () { return { mood: mood, here: here, own: own, carry: !!carry, x: q.x, y: q.y, out: letters.filter(function (l) { return l.mode !== "home"; }).length }; }, perchOn: choosePerch };
})();
