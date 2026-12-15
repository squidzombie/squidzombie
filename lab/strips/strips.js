/* The strips lab: one engine for all three variants.
   The page sets window.STRIPS_MODE to "swell", "twist" or "chain" first.

   Canvas 2D, on purpose. Thin strips mean hundreds of them, too many to move
   as elements; and none of the three needs real 3D. A blind turning on its
   own axis is its slice drawn narrower by the cosine of the angle, with the
   back's slice once it passes edge-on. Each layer is painted once to a hidden
   canvas and the strips are cut from it. Strips at rest are drawn together in
   one copy, and the loop stops when everything has settled.

   The curtain (chain) is the exception: every link of every strand leans its
   own way, which is thousands of small skewed copies a frame. So its strands
   are one WebGL mesh on a second, see-through canvas laid over the first,
   drawn in a single call. Without WebGL it falls back to the skewed copies. */
(function () {
  "use strict";

  var MODE = window.STRIPS_MODE || "twist";
  var DEFAULTS = {
    swell: { w: 8,  r: 150, k: 60,  d: 6,  c1: "#050a12", c2: "#8a6cff" },
    twist: { w: 22, r: 190, k: 70,  d: 6,  c1: "#050a12", c2: "#8aff5a" },
    chain: { w: 10, r: 130, k: 90,  d: 5,  c1: "#0a1220", c2: "#3dfbd8" }
  }[MODE];
  var RANGES = {
    w: { label: "Strip width", min: 3, max: 60, step: 1, unit: "px" },
    r: { label: "Force radius", min: 40, max: 420, step: 5, unit: "px" },
    k: { label: "Stiffness", min: 15, max: 400, step: 5, unit: "" },
    d: { label: "Damping", min: 1, max: 40, step: 0.5, unit: "" }
  };
  var SEG = 22;                                  // chain: the height of one link, in CSS pixels
  var calm = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  // ---- settings live in the address, so a setting you like is a link ----
  var P = {};
  function readHash() {
    var got = {};
    location.hash.slice(1).split("&").forEach(function (kv) { var p = kv.split("="); if (p[0]) got[p[0]] = decodeURIComponent(p[1] || ""); });
    Object.keys(DEFAULTS).forEach(function (key) {
      var v = got[key];
      if (RANGES[key]) { v = parseFloat(v); P[key] = isFinite(v) ? Math.min(RANGES[key].max, Math.max(RANGES[key].min, v)) : DEFAULTS[key]; }
      else P[key] = /^[0-9a-f]{6}$/i.test(v || "") ? "#" + v.toLowerCase() : DEFAULTS[key];
    });
  }
  var hashTimer = 0;
  function writeHash() {
    clearTimeout(hashTimer);
    hashTimer = setTimeout(function () {
      var parts = [];
      Object.keys(DEFAULTS).forEach(function (key) { if (P[key] !== DEFAULTS[key]) parts.push(key + "=" + String(P[key]).replace("#", "")); });
      history.replaceState(null, "", parts.length ? "#" + parts.join("&") : location.pathname);
    }, 200);
  }
  readHash();

  // ---- colour helpers ----
  function rgb(hex) { return [1, 3, 5].map(function (i) { return parseInt(hex.slice(i, i + 2), 16); }); }
  function luma(hex) { var c = rgb(hex); return (0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]) / 255; }
  function rgba(hex, a) { var c = rgb(hex); return "rgba(" + c[0] + "," + c[1] + "," + c[2] + "," + a + ")"; }
  function inkFor(hex) { return luma(hex) < 0.45 ? "#dff7ef" : "#06121c"; }
  function accentOn(bg, want) { return Math.abs(luma(bg) - luma(want)) > 0.28 ? want : inkFor(bg); }

  // ---- the squid mark, read from the site's favicon so it cannot drift ----
  var mark = null;                               // [{ path, rule }] in a 100 x 128 box
  function loadMark() {
    return fetch("/favicon.svg").then(function (r) { return r.text(); }).then(function (text) {
      var doc = new DOMParser().parseFromString(text, "image/svg+xml"), out = [];
      Array.prototype.forEach.call(doc.querySelectorAll("g path"), function (el) {
        var p = new Path2D(el.getAttribute("d"));
        if (el.getAttribute("transform")) { var m = new Path2D(); m.addPath(p, new DOMMatrix([-1, 0, 0, 1, 100, 0])); p = m; }   // the mirrored arms
        out.push({ path: p, rule: el.getAttribute("fill-rule") || "nonzero" });
      });
      if (out.length) mark = out;
    }).catch(function () { /* no mark: the type carries it */ });
  }
  // Draw the mark `h` tall with its middle at (cx, cy). look = where the pupils point, each -1..1.
  function drawMark(g, cx, cy, h, colour, pupil, look) {
    if (!mark) return;
    var s = h / 128;
    g.save();
    g.translate(cx - 50 * s, cy - 64 * s); g.scale(s, s);
    g.fillStyle = colour;
    mark.forEach(function (m) { g.fill(m.path, m.rule); });
    if (pupil) {
      g.fillStyle = pupil;
      [42.1, 57.9].forEach(function (ex) {
        g.beginPath(); g.arc(ex + (look ? look[0] * 1.25 : 0), 68.7 + (look ? look[1] * 1.25 : 0.2), 1.95, 0, Math.PI * 2); g.fill();
      });
    }
    g.restore();
  }

  // ---- the layers ----
  var canvas = document.getElementById("strips"), ctx = canvas.getContext("2d");
  var front = document.createElement("canvas"), back = document.createElement("canvas");
  var W = 0, H = 0, dpr = 1, Wd = 0, Hd = 0;     // CSS pixels, then device pixels

  function speckle(g, colour) {                  // the site's drifting lights, held still
    var seed = 7;
    function r() { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }
    for (var i = 0; i < 90; i++) {
      g.globalAlpha = 0.12 + r() * 0.4;
      g.fillStyle = colour;
      g.beginPath(); g.arc(r() * W, r() * H, 0.6 + r() * 1.8, 0, Math.PI * 2); g.fill();
    }
    g.globalAlpha = 1;
  }
  function fitFont(g, lines, weight, family, maxW, maxSize) {
    var size = maxSize;
    g.font = weight + " " + size + "px " + family;
    var widest = 1;
    lines.forEach(function (l) { widest = Math.max(widest, g.measureText(l).width); });
    return Math.min(maxSize, size * maxW / widest);
  }
  function wrap(g, text, maxW) {
    var words = text.split(" "), lines = [], line = "";
    words.forEach(function (w) {
      var next = line ? line + " " + w : w;
      if (g.measureText(next).width > maxW && line) { lines.push(line); line = w; } else line = next;
    });
    if (line) lines.push(line);
    return lines;
  }

  // The front: an alternate home screen, in the home page's own words.
  function paintFront() {
    var g = front.getContext("2d"), bg = P.c1, ink = inkFor(bg), accent = accentOn(bg, P.c2), wide = W >= 820;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.fillStyle = bg; g.fillRect(0, 0, W, H);
    var glow = g.createRadialGradient(W / 2, -H * 0.2, 0, W / 2, -H * 0.2, Math.max(W, H));
    glow.addColorStop(0, rgba(ink, 0.11)); glow.addColorStop(0.6, rgba(ink, 0));
    g.fillStyle = glow; g.fillRect(0, 0, W, H);
    speckle(g, accent);

    var pad = Math.max(22, W * 0.06);
    // wordmark
    drawMark(g, pad + 9, pad + 13, 34, accent, bg);
    g.textBaseline = "middle"; g.textAlign = "left";
    g.font = "700 15px 'Space Grotesk', sans-serif";
    try { g.letterSpacing = "0.18em"; } catch (e) { /* older browsers: plain spacing */ }
    g.fillStyle = ink; g.fillText("SQUID", pad + 28, pad + 14);
    g.fillStyle = accent; g.fillText("ZOMBIE", pad + 28 + g.measureText("SQUID").width, pad + 14);
    try { g.letterSpacing = "0px"; } catch (e) { /* as above */ }

    // the seal's squid
    var textW = wide ? W * 0.56 : W - pad * 2;
    if (wide) {
      var mh = Math.min(H * 0.66, W * 0.4), mx = W * 0.78, my = H * 0.52;
      var halo = g.createRadialGradient(mx, my, 0, mx, my, mh * 0.75);
      halo.addColorStop(0, rgba(accent, 0.2)); halo.addColorStop(1, rgba(accent, 0));
      g.fillStyle = halo; g.fillRect(mx - mh, my - mh, mh * 2, mh * 2);
      g.save(); g.shadowColor = rgba(accent, 0.55); g.shadowBlur = 26 * dpr;
      drawMark(g, mx, my, mh, accent, bg);
      g.restore();
    } else {
      g.globalAlpha = 0.13; drawMark(g, W * 0.62, H * 0.42, H * 0.8, accent, null); g.globalAlpha = 1;
    }

    // headline
    var plain = wide ? ["Private software,"] : ["Private", "software,"], soft = wide ? ["risen from the deep."] : ["risen from", "the deep."];
    var size = Math.min(
      fitFont(g, plain, "600", "'Fraunces', Georgia, serif", textW, 132),
      fitFont(g, soft, "italic 600", "'Fraunces', Georgia, serif", textW, 132));
    var lh = size * 1.08, lede = "I’m Max. I design and build small, careful software for problems I actually have. No accounts, no trackers, no guilt.";
    g.font = "400 " + Math.max(15, Math.min(20, W * 0.045)) + "px 'Space Grotesk', sans-serif";
    var ledeLines = wrap(g, lede, Math.min(textW, 560)), ledeLh = Math.max(15, Math.min(20, W * 0.045)) * 1.6;
    var block = lh * (plain.length + soft.length) + size * 0.45 + ledeLines.length * ledeLh;
    var y = Math.max(pad + 70, (H - block) / 2 + (wide ? 0 : H * 0.04)) + lh / 2;
    g.fillStyle = ink; g.font = "600 " + size + "px 'Fraunces', Georgia, serif";
    plain.forEach(function (l) { g.fillText(l, pad, y); y += lh; });
    g.fillStyle = accent; g.font = "italic 600 " + size + "px 'Fraunces', Georgia, serif";
    soft.forEach(function (l) { g.fillText(l, pad, y); y += lh; });
    y += size * 0.45 - lh / 2 + ledeLh / 2;
    g.fillStyle = rgba(ink, 0.66); g.font = "400 " + Math.max(15, Math.min(20, W * 0.045)) + "px 'Space Grotesk', sans-serif";
    ledeLines.forEach(function (l) { g.fillText(l, pad, y); y += ledeLh; });
  }

  // The backs of the blinds: the seal's other line, on the second colour.
  function paintBack() {
    var g = back.getContext("2d"), bg = P.c2, ink = inkFor(bg);
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.fillStyle = bg; g.fillRect(0, 0, W, H);
    var shade = g.createRadialGradient(W / 2, H / 2, 0, W / 2, H / 2, Math.max(W, H) * 0.7);
    shade.addColorStop(0, rgba(ink, 0)); shade.addColorStop(1, rgba(ink, 0.22));
    g.fillStyle = shade; g.fillRect(0, 0, W, H);
    g.globalAlpha = 0.16; drawMark(g, W / 2, H / 2, Math.max(H * 1.05, W * 0.5), ink, null); g.globalAlpha = 1;
    var lines = ["made in", "the deep."], size = fitFont(g, lines, "italic 600", "'Fraunces', Georgia, serif", W * 0.84, 220), lh = size * 1.02;
    size = Math.min(size, H * 0.3); lh = size * 1.02;
    g.fillStyle = ink; g.textAlign = "center"; g.textBaseline = "middle";
    g.font = "italic 600 " + size + "px 'Fraunces', Georgia, serif";
    lines.forEach(function (l, i) { g.fillText(l, W / 2, H / 2 + (i - 0.5) * lh); });
    g.font = "500 14px 'Space Grotesk', sans-serif";
    try { g.letterSpacing = "0.3em"; } catch (e) { /* plain spacing */ }
    g.fillText("SQUIDZOMBIE  ✦  EST. 2026", W / 2, H / 2 + lh + 34);
    try { g.letterSpacing = "0px"; } catch (e) { /* as above */ }
  }

  // Behind the bead curtain: something is back there, and it watches the cursor.
  // Its body is painted once; only the pupils are drawn each frame.
  var lurk = { h: 0, cx: 0, cy: 0 };
  function paintLurker() {
    var g = back.getContext("2d"), bg = P.c2, ink = inkFor(bg);
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.fillStyle = bg; g.fillRect(0, 0, W, H);
    var shade = g.createRadialGradient(W / 2, H * 0.5, 0, W / 2, H * 0.5, Math.max(W, H) * 0.65);
    shade.addColorStop(0, rgba("#ffffff", luma(bg) > 0.45 ? 0.35 : 0.08)); shade.addColorStop(1, rgba(ink, 0.25));
    g.fillStyle = shade; g.fillRect(0, 0, W, H);
    lurk.h = Math.max(H * 1.5, W * 0.9); lurk.cx = W / 2; lurk.cy = H * 0.5 + lurk.h * (64 - 68.7) / 128;   // the eyes sit mid-screen
    drawMark(g, lurk.cx, lurk.cy, lurk.h, ink, null);
  }
  function drawLurker(g) {
    g.drawImage(back, 0, 0);
    if (!mark) return;
    var s = lurk.h / 128 * dpr, ox = (lurk.cx - 50 * lurk.h / 128) * dpr, oy = (lurk.cy - 64 * lurk.h / 128) * dpr;
    var dx = ptr.x - lurk.cx, dy = ptr.y - H * 0.5, len = Math.sqrt(dx * dx + dy * dy) || 1, reach = ptr.seen ? Math.min(1, len / (Math.min(W, H) * 0.35)) : 0;
    g.fillStyle = inkFor(P.c2);
    [42.1, 57.9].forEach(function (ex) {
      g.beginPath(); g.arc(ox + (ex + dx / len * reach * 1.25) * s, oy + (68.7 + dy / len * reach * 1.25) * s, 1.95 * s, 0, Math.PI * 2); g.fill();
    });
  }

  // ---- the curtain's strands as one mesh (chain only) ----
  var gl = null, glc = null, glOff = null, glOffBuf = null, glTex = null, glCount = 0, glSize = null;
  function glStart() {
    glc = document.createElement("canvas");
    glc.setAttribute("aria-hidden", "true");
    glc.style.cssText = "position:fixed;inset:0;width:100%;height:100%;display:block;pointer-events:none";
    try { gl = glc.getContext("webgl", { alpha: true, antialias: true, premultipliedAlpha: true }); } catch (e) { gl = null; }
    if (!gl) return;
    function shader(type, src) { var sh = gl.createShader(type); gl.shaderSource(sh, src); gl.compileShader(sh); return sh; }
    var prog = gl.createProgram();
    gl.attachShader(prog, shader(gl.VERTEX_SHADER,
      "attribute vec2 p; attribute float o; uniform vec2 size; varying vec2 uv;" +
      "void main() { uv = p / size; gl_Position = vec4((p.x + o) / size.x * 2.0 - 1.0, 1.0 - p.y / size.y * 2.0, 0.0, 1.0); }"));
    gl.attachShader(prog, shader(gl.FRAGMENT_SHADER,
      "precision mediump float; uniform sampler2D t; varying vec2 uv; void main() { gl_FragColor = texture2D(t, uv); }"));
    gl.bindAttribLocation(prog, 0, "p"); gl.bindAttribLocation(prog, 1, "o");
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) { gl = null; return; }
    gl.useProgram(prog);
    glSize = gl.getUniformLocation(prog, "size");
    glTex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, glTex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    glc.posBuf = gl.createBuffer(); glOffBuf = gl.createBuffer();
    canvas.insertAdjacentElement("afterend", glc);
  }
  function glBuild() {                           // two triangles for every link of every strand
    if (!gl) return;
    glc.width = Wd; glc.height = Hd;
    gl.viewport(0, 0, Wd, Hd); gl.uniform2f(glSize, Wd, Hd);
    glCount = n * (segs - 1) * 6;
    var p = new Float32Array(glCount * 2), q = 0, step = SEG * dpr;
    for (var i = 0; i < n; i++) for (var j = 0; j < segs - 1; j++) {
      var x0 = edge[i], x1 = edge[i + 1], y0 = j * step, y1 = (j + 1) * step;
      p[q++] = x0; p[q++] = y0; p[q++] = x1; p[q++] = y0; p[q++] = x0; p[q++] = y1;
      p[q++] = x1; p[q++] = y0; p[q++] = x1; p[q++] = y1; p[q++] = x0; p[q++] = y1;
    }
    gl.bindBuffer(gl.ARRAY_BUFFER, glc.posBuf); gl.bufferData(gl.ARRAY_BUFFER, p, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    glOff = new Float32Array(glCount);
    gl.bindBuffer(gl.ARRAY_BUFFER, glOffBuf); gl.bufferData(gl.ARRAY_BUFFER, glOff, gl.DYNAMIC_DRAW);
    gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 1, gl.FLOAT, false, 0, 0);
  }
  function glPaint() {                            // the front layer becomes the mesh's texture
    if (!gl) return;
    gl.bindTexture(gl.TEXTURE_2D, glTex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, front);
  }
  function glDraw() {
    var q = 0;
    for (var i = 0; i < n; i++) for (var j = 0, b = i * segs; j < segs - 1; j++) {
      var top = pos[b + j] * dpr, bottom = pos[b + j + 1] * dpr;
      glOff[q++] = top; glOff[q++] = top; glOff[q++] = bottom; glOff[q++] = top; glOff[q++] = bottom; glOff[q++] = bottom;
    }
    gl.bindBuffer(gl.ARRAY_BUFFER, glOffBuf); gl.bufferSubData(gl.ARRAY_BUFFER, 0, glOff);
    gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
    gl.drawArrays(gl.TRIANGLES, 0, glCount);
  }

  // ---- the strips: each one a damped spring ----
  var n = 0, edge = null;                        // edge[i] = strip i's left edge in device pixels
  var pos = null, vel = null, segs = 1;          // swell: pixels up or down; twist: radians; chain: n * segs pixels sideways
  function build() {
    n = Math.ceil(W / P.w);
    edge = new Int32Array(n + 1);
    for (var i = 0; i <= n; i++) edge[i] = Math.min(Wd, Math.round(i * P.w * dpr));
    segs = MODE === "chain" ? Math.ceil(H / SEG) + 1 : 1;
    pos = new Float32Array(n * segs); vel = new Float32Array(n * segs);
    glBuild();
  }
  function resize() {
    W = window.innerWidth; H = window.innerHeight;
    dpr = Math.min(2, window.devicePixelRatio || 1);
    Wd = Math.round(W * dpr); Hd = Math.round(H * dpr);
    [canvas, front, back].forEach(function (c) { c.width = Wd; c.height = Hd; });
    build(); repaint();
  }
  function repaint() {
    paintFront();
    if (MODE === "twist") paintBack();
    if (MODE === "chain") { paintLurker(); glPaint(); }
    wake();
  }

  // ---- the cursor: only its speed matters ----
  var ptr = { x: 0, y: 0, vx: 0, vy: 0, t: 0, seen: false, fresh: false };
  function feed(x, y, t, jump) {
    if (!ptr.seen || jump) { ptr.x = x; ptr.y = y; ptr.t = t; ptr.seen = true; if (jump) { ptr.vx = ptr.vy = 0; } wake(); return; }
    var dt = Math.max(0.004, (t - ptr.t) / 1000);
    var ix = (x - ptr.x) / dt, iy = (y - ptr.y) / dt, cap = 5000;
    ix = Math.max(-cap, Math.min(cap, ix)); iy = Math.max(-cap, Math.min(cap, iy));
    ptr.vx += (ix - ptr.vx) * 0.5; ptr.vy += (iy - ptr.vy) * 0.5;
    ptr.x = x; ptr.y = y; ptr.t = t; ptr.fresh = true;
    wake();
  }
  var real = false;
  canvas.addEventListener("pointerdown", function (e) { real = true; feed(e.clientX, e.clientY, e.timeStamp, e.pointerType !== "mouse"); });
  canvas.addEventListener("pointermove", function (e) {
    real = true;
    var list = e.getCoalescedEvents ? e.getCoalescedEvents() : null, last = list && list.length ? list[list.length - 1] : e;
    feed(last.clientX, last.clientY, e.timeStamp);
  });

  // ---- one step of the springs ----
  function simulate(dt) {
    var k = P.k, d = calm ? Math.max(P.d, 2 * Math.sqrt(k)) : P.d, push = calm ? 0.35 : 1;
    var speed = Math.sqrt(ptr.vx * ptr.vx + ptr.vy * ptr.vy), r2 = P.r * P.r, moving = 0, i, j;
    if (MODE === "swell") {
      // Strips ride up and down and each pulls on its neighbours, so a push
      // becomes a ripple that runs to the screen's edges and comes back.
      var steps = 4, hs = dt / steps, pace = Math.min(900 / P.w, 0.3 / hs);   // strips a ripple crosses each second, capped to stay stable
      if (calm) pace /= 3;
      var pull = pace * pace, home = k * 0.2, drag = calm ? 12 : P.d * 0.3, lim = H * 0.32;
      for (var st = 0; st < steps; st++) {
        for (i = 0; i < n; i++) {
          var cs = (i + 0.5) * P.w, ds = cs - ptr.x, fs = 0;
          if (speed > 1 && ds * ds < r2 * 6.25) fs = push * 6.5 * Math.exp(-ds * ds / r2) * (0.9 * ptr.vy - 0.55 * Math.abs(ptr.vx));   // a sideways pass lifts them, like a hand under a sheet
          var lf = i ? pos[i - 1] : pos[i], rt = i < n - 1 ? pos[i + 1] : pos[i];
          vel[i] += (fs + pull * (lf + rt - 2 * pos[i]) - home * pos[i] - drag * vel[i]) * hs;
        }
        for (i = 0; i < n; i++) {
          pos[i] += vel[i] * hs;
          if (pos[i] > lim) { pos[i] = lim; vel[i] *= -0.3; } else if (pos[i] < -lim) { pos[i] = -lim; vel[i] *= -0.3; }
          if (pos[i] > 0.05 || pos[i] < -0.05 || vel[i] > 1 || vel[i] < -1) moving = 1;
        }
      }
      return moving;
    }
    var h = dt / 2;
    for (var sub = 0; sub < 2; sub++) {
      if (MODE === "chain") {
        var tension = k * 7, hold = k * 0.12;
        if (calm) d = Math.max(P.d, 2.4 * Math.sqrt(hold));   // the weak pull home sets how much damping is "no wobble" here
        for (i = 0; i < n; i++) {
          var cx = (i + 0.5) * P.w, dx = cx - ptr.x, side = dx < 0 ? -1 : 1, base = i * segs;
          var near = dx * dx < r2 * 6.25;          // beyond 2.5 radii the force is nothing
          for (j = 1; j < segs; j++) {
            var q = base + j, f = 0;
            if (near && speed > 1) {
              var dy = j * SEG - ptr.y, fall = Math.exp(-(dx * dx + dy * dy) / r2);
              f = push * 8 * fall * (0.75 * ptr.vx + 0.55 * side * speed);
            }
            var below = j === segs - 1 ? pos[q] : pos[q + 1];
            vel[q] += (f + tension * (pos[q - 1] + below - 2 * pos[q]) - hold * pos[q] - d * vel[q]) * h;
          }
          for (j = 1; j < segs; j++) {
            pos[base + j] += vel[base + j] * h;
            if (pos[base + j] > 0.05 || pos[base + j] < -0.05 || vel[base + j] > 1 || vel[base + j] < -1) moving = 1;
          }
        }
      } else {
        var gain = 0.03, limit = Math.PI;
        for (i = 0; i < n; i++) {
          var c = (i + 0.5) * P.w, ddx = c - ptr.x, f2 = 0;
          if (speed > 1 && ddx * ddx < r2 * 6.25) {
            var s = ddx < 0 ? -1 : 1;
            f2 = push * gain * Math.exp(-ddx * ddx / r2) * (ptr.vx + 0.8 * s * Math.abs(ptr.vy)) * 10;
          }
          vel[i] += (f2 - k * pos[i] - d * vel[i]) * h;
          pos[i] += vel[i] * h;
          if (pos[i] > limit) { pos[i] = limit; vel[i] *= -0.3; } else if (pos[i] < -limit) { pos[i] = -limit; vel[i] *= -0.3; }
          var tiny = 0.002;
          if (pos[i] > tiny || pos[i] < -tiny || vel[i] > tiny * 20 || vel[i] < -tiny * 20) moving = 1;
        }
      }
    }
    return moving;
  }

  // ---- drawing ----
  function draw() {
    var i, j, a, run = -1;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    if (MODE === "chain") { drawLurker(ctx); if (gl) { glDraw(); return; } }
    else { ctx.fillStyle = MODE === "twist" ? "#010305" : P.c2; ctx.fillRect(0, 0, Wd, Hd); }

    function flush(to) {                           // every strip at rest from `run` up to `to`, in one copy
      if (run < 0) return;
      var x0 = edge[run], w = edge[to] - x0;
      if (w > 0) ctx.drawImage(front, x0, 0, w, Hd, x0, 0, w, Hd);
      run = -1;
    }
    var active = [];
    for (i = 0; i < n; i++) {
      var still;
      if (MODE === "chain") {
        still = true;
        for (j = 1; j < segs && still; j++) if (pos[i * segs + j] > 0.2 || pos[i * segs + j] < -0.2) still = false;
      } else still = MODE === "twist" ? Math.abs(pos[i]) < 0.002 : Math.abs(pos[i]) < 0.05;
      if (still) { if (run < 0) run = i; } else { flush(i); active.push(i); }
    }
    flush(n);

    if (MODE === "swell") {
      for (a = 0; a < active.length; a++) {
        i = active[a];
        var y = pos[i] * dpr, w = edge[i + 1] - edge[i];
        ctx.drawImage(front, edge[i], 0, w, Hd, edge[i], y, w, Hd);
        // light on the slope: the side of a ripple facing up is brighter
        var slope = (pos[Math.min(n - 1, i + 1)] - pos[Math.max(0, i - 1)]) / (2 * P.w), glint = Math.max(-0.4, Math.min(0.4, slope * 0.4));
        if (glint > 0.01 || glint < -0.01) {
          ctx.fillStyle = glint > 0 ? "rgba(0,0,0," + glint.toFixed(3) + ")" : "rgba(255,255,255," + (-glint * 0.35).toFixed(3) + ")";
          ctx.fillRect(edge[i], y, w, Hd);
        }
      }
    } else if (MODE === "twist") {
      for (a = 0; a < active.length; a++) {
        i = active[a];
        var w2 = edge[i + 1] - edge[i], cos = Math.cos(pos[i]), sin = Math.abs(Math.sin(pos[i])), seen = Math.max(0.6, w2 * Math.abs(cos));
        var x2 = edge[i] + (w2 - seen) / 2;
        ctx.drawImage(cos >= 0 ? front : back, edge[i], 0, w2, Hd, x2, 0, seen, Hd);
        ctx.fillStyle = "rgba(0,0,0," + (0.5 * sin).toFixed(3) + ")"; ctx.fillRect(x2, 0, seen, Hd);   // turned away from the light
      }
    } else {
      var step = SEG * dpr;
      for (a = 0; a < active.length; a++) {
        i = active[a];
        var w3 = edge[i + 1] - edge[i], base = i * segs;
        j = 0;
        while (j < segs - 1 && j * step < Hd) {
          // join links that lean alike into one piece: fewer copies, same picture
          var o0 = pos[base + j] * dpr, shear = (pos[base + j + 1] * dpr - o0) / step, end = j + 1;
          while (end < segs - 1 && Math.abs((pos[base + end + 1] - pos[base + end]) * dpr / step - shear) < 0.012) end++;
          shear = (pos[base + end] * dpr - o0) / ((end - j) * step);
          var y0 = j * step, tall = (end - j) * step + 1;
          ctx.setTransform(1, 0, shear, 1, o0 - shear * y0, 0);     // each piece leans from one offset to the next
          ctx.drawImage(front, edge[i], y0, w3, tall, edge[i], y0, w3, tall);
          j = end;
        }
      }
      ctx.setTransform(1, 0, 0, 1, 0, 0);
    }
  }

  // ---- the loop: runs only while something is moving ----
  var running = false, last = 0, idle = 0;
  function wake() { if (!running) { running = true; last = performance.now(); requestAnimationFrame(frame); } }
  function frame(now) {
    var dt = Math.min(1 / 30, (now - last) / 1000) || 1 / 60; last = now;
    if (!ptr.fresh) { var fade = Math.exp(-dt * 10); ptr.vx *= fade; ptr.vy *= fade; }   // a cursor that has stopped loses its push
    ptr.fresh = false;
    var moving = simulate(dt);
    draw();
    var pushing = Math.abs(ptr.vx) + Math.abs(ptr.vy) > 2;
    idle = moving || pushing ? 0 : idle + 1;
    if (idle < 3) requestAnimationFrame(frame);
    else {                                       // asleep: drop the last hair of offset so the surface is exactly flush
      running = false; idle = 0;
      pos.fill(0); vel.fill(0);
      draw();
    }
  }

  // A first pass of an unseen hand, so a still page shows what it does.
  function demo() {
    if (calm) return;
    var t0 = performance.now(), dur = 1100;
    (function sweep() {
      if (real) return;
      var now = performance.now(), f = (now - t0) / dur;
      if (f > 1) return;
      var e = f < 0.5 ? 2 * f * f : 1 - Math.pow(-2 * f + 2, 2) / 2;
      feed(W * (0.08 + 0.84 * e), H * (0.55 + 0.12 * Math.sin(f * Math.PI * 2)), now, f === 0);
      requestAnimationFrame(sweep);
    })();
  }

  // ---- the panel ----
  function node(tag, cls, text) { var el = document.createElement(tag); if (cls) el.className = cls; if (text != null) el.textContent = text; return el; }
  function panel() {
    var box = node("aside", "lab-panel"), toggle = node("button", "lab-toggle", "Controls"), body = node("div", "lab-body");
    toggle.type = "button"; toggle.setAttribute("aria-expanded", "false");
    toggle.addEventListener("click", function () { var open = box.classList.toggle("open"); toggle.setAttribute("aria-expanded", open ? "true" : "false"); });
    box.appendChild(toggle); box.appendChild(body);
    var inputs = {};
    Object.keys(RANGES).forEach(function (key) {
      var r = RANGES[key], row = node("label", "lab-row"), out = node("output", null, P[key] + r.unit), input = node("input");
      input.type = "range"; input.min = r.min; input.max = r.max; input.step = r.step; input.value = P[key];
      input.addEventListener("input", function () {
        P[key] = parseFloat(input.value); out.textContent = P[key] + r.unit;
        if (key === "w") { build(); wake(); }
        writeHash();
      });
      row.appendChild(node("span", null, r.label)); row.appendChild(out); row.appendChild(input);
      body.appendChild(row); inputs[key] = { input: input, out: out, unit: r.unit };
    });
    var names = { swell: ["Surface", "Underneath"], twist: ["Fronts", "Backs"], chain: ["Curtain", "Behind it"] }[MODE];
    ["c1", "c2"].forEach(function (key, i) {
      var row = node("label", "lab-row"), input = node("input");
      input.type = "color"; input.value = P[key];
      input.addEventListener("input", function () { P[key] = input.value; repaint(); writeHash(); });
      row.appendChild(node("span", null, names[i])); row.appendChild(input);
      body.appendChild(row); inputs[key] = { input: input };
    });
    var reset = node("button", "lab-reset", "Reset");
    reset.type = "button";
    reset.addEventListener("click", function () {
      Object.keys(DEFAULTS).forEach(function (key) {
        P[key] = DEFAULTS[key]; inputs[key].input.value = P[key];
        if (inputs[key].out) inputs[key].out.textContent = P[key] + inputs[key].unit;
      });
      build(); repaint(); writeHash();
    });
    body.appendChild(reset);
    body.appendChild(node("p", "lab-note", calm ? "Reduced motion is on: strips part gently and return without wobbling." : "Settings are kept in the address, so this page’s link carries them."));
    document.body.appendChild(box);
  }

  window.addEventListener("resize", resize);
  window.addEventListener("hashchange", function () { readHash(); build(); repaint(); });
  panel();
  if (MODE === "chain") glStart();
  resize();
  var ready = [loadMark()];
  if (document.fonts && document.fonts.load) {
    ready.push(document.fonts.load("600 64px Fraunces"), document.fonts.load("italic 600 64px Fraunces"), document.fonts.load("400 18px 'Space Grotesk'"), document.fonts.load("700 15px 'Space Grotesk'"));
  }
  Promise.all(ready.map(function (p) { return p.catch(function () {}); })).then(function () { repaint(); setTimeout(demo, 450); });
})();
