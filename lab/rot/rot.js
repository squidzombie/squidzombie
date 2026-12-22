/* Rot.
   The page decays while you watch: stains, then moss, then holes, and the
   elements themselves sag, slip and fall. Rubbing with the cursor cleans it,
   and a while later it comes back.

   One grid of numbers in document coordinates (0 fresh, 1 gone) drives it all:
   - a WebGL layer over the page turns the grid into stain, moss and holes.
     Nothing is cut from the real page: a hole is the dark behind it, painted
     with a crumbling rim, so every link still works once it is cleaned;
   - the page's own words, cards and pictures read the grid where they stand,
     and move when it gets bad enough;
   - a 2D layer grows mushrooms on ledges and roots from undersides. */
(function () {
  "use strict";
  var $ = function (q) { return document.querySelector(q); }, $$ = function (q) { return Array.prototype.slice.call(document.querySelectorAll(q)); };
  var calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var note = $("#note"), speedBtn = $("#speed");
  document.body.classList.add("alt-rot");
  function rand(a, b) { return a + Math.random() * (b - a); }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }

  var LIFE = 95, SPREAD = 62;                     // seconds for one spot to go from fresh to gone, and for rot to reach everywhere
  var speeds = [1, 4, 0.4], speed = 1, clock = 0, touched = false;

  // ---- the layers ----
  var layer = document.createElement("div"), cv = document.createElement("canvas"), cv2 = document.createElement("canvas"), g = cv2.getContext("2d");
  layer.className = "alt-layer"; layer.setAttribute("aria-hidden", "true"); layer.appendChild(cv); layer.appendChild(cv2); document.body.appendChild(layer);
  var PAD = 160, vw = 0, vh = 0, dw = 0, dh = 0, res = 1, dpr = 1, top = 0;

  // ---- the grid ----
  var CELL = 8, gw = 0, gh = 0, V = null, hold = null, arrive = null, solid = null, ledge = null, tex = null;
  var ledges = [], hangs = [], pieces = [], boxes = [], shrooms = [], roots = [], bits = [];
  function docRect(el) { var r = el.getBoundingClientRect(); return { x: r.left + scrollX, y: r.top + scrollY, w: r.width, h: r.height }; }

  function survey() {                             // measure the page as it is when nothing has moved
    pieces.concat(boxes).forEach(function (p) { p.el.style.transition = "none"; p.el.style.translate = p.el.style.rotate = ""; });
    var oldV = V, oldH = hold, ow = gw, oh = gh, sx, sy;
    vw = document.documentElement.clientWidth; vh = window.innerHeight; dw = vw; dh = document.body.offsetHeight;
    gw = Math.ceil(dw / CELL); gh = Math.ceil(dh / CELL);
    var N = gw * gh, x, y, i;
    V = new Float32Array(N); hold = new Float32Array(N); arrive = new Float32Array(N); tex = new Uint8Array(N * 4);
    if (oldV) for (y = 0; y < gh; y++) for (x = 0; x < gw; x++) { sx = Math.min(ow - 1, (x * ow / gw) | 0); sy = Math.min(oh - 1, (y * oh / gh) | 0); V[y * gw + x] = oldV[sy * ow + sx]; hold[y * gw + x] = oldH[sy * ow + sx]; }

    // where there is something to rot, and the ledges where moss gathers first
    var c = document.createElement("canvas"), k = c.getContext("2d", { willReadFrequently: true }); c.width = gw; c.height = gh;
    function fill(r, col) { k.fillStyle = col; k.fillRect(r.x / CELL, r.y / CELL, Math.max(1, r.w / CELL), Math.max(1, r.h / CELL)); }
    ledges = []; hangs = [];
    var cards = $$(".case, .tenet"), bars = $$(".btn, .now-pill, .case-icon, .ledger, .phones img, .windows img:nth-child(4), .seal, .case-facts li, .spec > div");
    cards.forEach(function (el) { var r = docRect(el); fill(r, "rgb(120,0,0)"); });
    bars.forEach(function (el) { fill(docRect(el), "rgb(210,0,0)"); });
    pieces.forEach(function (p) { var r = docRect(p.el); p.x = r.x + r.w / 2; p.y = r.y + r.h / 2; p.w = r.w; p.h = r.h; fill(r, "rgb(255,0,0)"); });
    boxes.forEach(function (b) { var r = docRect(b.el); b.x = r.x; b.y = r.y; b.w = r.w; b.h = r.h; });
    cards.concat(bars).forEach(function (el) {
      if (el.closest(".seal, .case-facts")) return;
      var r = docRect(el); if (r.w < 40) return;
      var pic = el.tagName === "IMG";
      ledges.push({ x: r.x, y: r.y, w: r.w }); if (!pic) hangs.push({ x: r.x, y: r.y + r.h, w: r.w });
      k.fillStyle = "rgba(0,255,0,1)"; k.globalCompositeOperation = "lighter"; k.fillRect(r.x / CELL, r.y / CELL - 2, r.w / CELL, 4); k.globalCompositeOperation = "source-over";
    });
    [$(".home-title"), $(".site-footer")].concat($$(".section h2")).forEach(function (el) { var r = docRect(el); ledges.push({ x: r.x, y: r.y + r.h - 4, w: Math.min(r.w, 520) }); });
    hangs.push({ x: 0, y: 0, w: dw });
    var px = k.getImageData(0, 0, gw, gh).data; solid = new Uint8Array(N); ledge = new Uint8Array(N);
    for (i = 0; i < N; i++) { solid[i] = px[i * 4]; ledge[i] = px[i * 4 + 1]; tex[i * 4 + 1] = solid[i]; tex[i * 4 + 2] = ledge[i]; tex[i * 4 + 3] = 255; }

    // colonies: each spreads outwards, the first ones where you are looking
    var seeds = [], many = Math.max(14, Math.round(dw * dh / 62000)), j;
    function seed(sx, sy, t) { seeds.push([sx / CELL, sy / CELL, t]); }
    var t0 = docRect($(".home-title")), s0 = docRect($(".seal"));
    seed(t0.x + t0.w * 0.55, t0.y + t0.h, 2); seed(s0.x + s0.w * 0.2, s0.y + s0.h * 0.85, 4); seed(0, vh * 0.5, 6); seed(vw, 0, 7); seed(t0.x, t0.y, 14);
    var rs = 11; function r01() { rs = (rs * 16807) % 2147483647; return rs / 2147483647; }
    for (j = 0; j < many; j++) { var L = ledges[(r01() * ledges.length) | 0]; if (j % 3) seed(L.x + r01() * L.w, L.y, 3 + r01() * SPREAD * 0.7); else seed(r01() * dw, r01() * dh, 6 + r01() * SPREAD * 0.8); }
    for (y = 0; y < gh; y++) for (x = 0; x < gw; x++) {
      var best = 1e9; i = y * gw + x;
      for (j = 0; j < seeds.length; j++) { var ddx = x - seeds[j][0], ddy = y - seeds[j][1], tt = seeds[j][2] + Math.sqrt(ddx * ddx + ddy * ddy) * 1.15; if (tt < best) best = tt; }
      arrive[i] = Math.min(best, SPREAD + 8) + noiseAt(x * CELL, y * CELL, 1) * 16 - ledge[i] / 255 * 5 - 7;
    }

    // what will sprout, and where
    if (!shrooms.length || Math.abs(ow - gw) > 2 || Math.abs(oh - gh) > 6) {
      shrooms = []; roots = [];
      ledges.forEach(function (l) {
        for (var x = l.x + rand(8, 50); x < l.x + l.w - 8; x += rand(34, 170)) { var n = Math.random() < 0.45 ? 3 : 1; while (n--) shrooms.push({ x: x + n * rand(7, 13) * (n % 2 ? -1 : 1), y: l.y + 3, s: rand(0.45, 1.2) * (n ? 0.65 : 1), lean: rand(-0.3, 0.3), g: 0, vg: 0, at: rand(0.5, 0.8), glow: Math.random() < 0.4, ph: rand(0, 9), kind: Math.random() < 0.5 ? 0 : 1 }); }
      });
      hangs.forEach(function (h) { for (var x = h.x + rand(10, 60); x < h.x + h.w - 8; x += rand(26, 110)) roots.push({ x: x, y: h.y - 2, len: rand(28, h.y ? 105 : 190), g: 0, at: rand(0.35, 0.7), ph: rand(0, 9), leaf: Math.random() < 0.6 }); });
    }
    pieces.concat(boxes).forEach(function (p) { p.state = ""; });
    size();
  }
  var detail = 1;                                 // drops on machines that cannot keep up
  function size() {
    dpr = Math.min(2, window.devicePixelRatio || 1); res = Math.min(dpr, 1.25) * detail;
    var h = vh + PAD * 2;
    cv.width = Math.round(vw * res); cv.height = Math.round(h * res); cv2.width = Math.round(vw * dpr); cv2.height = Math.round(h * dpr);
    [cv, cv2].forEach(function (c) { c.style.width = vw + "px"; c.style.height = h + "px"; });
    if (gl) { gl.viewport(0, 0, cv.width, cv.height); gl.bindTexture(gl.TEXTURE_2D, gridTex); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gw, gh, 0, gl.RGBA, gl.UNSIGNED_BYTE, tex); }
  }

  // ---- noise: one tile, four independent fields, each spread evenly over 0..1 so a threshold is a coverage ----
  var NS = 256, noise = new Uint8Array(NS * NS * 4);
  (function () {
    var seed = 5; function r() { seed = (seed * 48271) % 2147483647; return seed / 2147483647; }
    [[3, 6], [4, 6], [16, 4], [8, 5]].forEach(function (spec, ch) {
      var f = new Float32Array(NS * NS), amp = 1, per = spec[0], o, x, y, i;
      for (o = 0; o < spec[1] && per <= NS; o++) {
        var lat = new Float32Array(per * per); for (i = 0; i < lat.length; i++) lat[i] = r();
        for (y = 0; y < NS; y++) for (x = 0; x < NS; x++) {
          var u = x * per / NS, v = y * per / NS, x0 = u | 0, y0 = v | 0, fx = u - x0, fy = v - y0; fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy);
          var x1 = (x0 + 1) % per, y1 = (y0 + 1) % per, a = lat[y0 * per + x0], b = lat[y0 * per + x1], c = lat[y1 * per + x0], d = lat[y1 * per + x1];
          f[y * NS + x] += amp * (a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy);
        }
        amp *= 0.55; per *= 2;
      }
      var idx = new Uint32Array(NS * NS); for (i = 0; i < idx.length; i++) idx[i] = i;
      idx.sort(function (a, b) { return f[a] - f[b]; });
      for (i = 0; i < idx.length; i++) noise[idx[i] * 4 + ch] = i * 255 / (idx.length - 1);
    });
  })();
  function noiseAt(x, y, ch) { return noise[((((y / 3) | 0) & 255) * NS + (((x / 3) | 0) & 255)) * 4 + ch] / 255; }

  // ---- the rot itself, one full-screen shader ----
  var gl = cv.getContext("webgl", { premultipliedAlpha: true, alpha: true, antialias: false }), gridTex = null, U = {};
  (function () {
    if (!gl) return;
    function sh(t, s) { var o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(o)); return o; }
    var pr = gl.createProgram();
    gl.attachShader(pr, sh(gl.VERTEX_SHADER, "attribute vec2 p; void main(){ gl_Position = vec4(p, 0.0, 1.0); }"));
    gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, [
      "precision highp float;",
      "uniform sampler2D G, N; uniform vec2 view, grid; uniform float top, res, H;",
      "vec4 n(vec2 d, float s){ return texture2D(N, d / s); }",
      "vec4 over(vec4 u, vec3 c, float a){ return vec4(c * a + u.rgb * (1.0 - a), a + u.a * (1.0 - a)); }",
      "float mossy(vec2 d, float v, float lg){",
      "  vec4 a = n(d, 830.0), b = n(d + 71.0, 330.0), c = n(d, 170.0);",
      "  float f = a.g * 0.62 + b.a * 0.25 + c.b * 0.13;",
      "  return v * 0.56 + lg * smoothstep(0.08, 0.5, v) * 0.36 - f + 0.02; }",
      "void main(){",
      "  vec2 d = vec2(gl_FragCoord.x / res, H - gl_FragCoord.y / res + top);",
      "  vec4 b = n(d, 300.0), c = n(d + 33.0, 160.0);",
      "  vec4 q = texture2D(G, (d + (c.ba - 0.5) * 20.0) / grid);",
      "  float v = q.r, el = q.g, lg = q.b;",
      "  if (v < 0.004) { gl_FragColor = vec4(0.0); return; }",
      "  vec4 a = n(d, 910.0), f = n(d, 110.0);",
      "  vec4 o = vec4(0.0);",
      // stain: rings of damp, then a brown wash that dulls what is under it
      "  float damp = smoothstep(0.02, 0.45, v) * (0.3 + 0.7 * b.a);",
      "  o = over(o, mix(vec3(0.16, 0.10, 0.045), vec3(0.09, 0.10, 0.04), b.g), damp * (0.12 + 0.5 * el));",
      "  float ring = smoothstep(0.035, 0.0, abs(v - 0.16 - 0.1 * b.a)); o = over(o, vec3(0.36, 0.24, 0.10), ring * 0.34 * (0.35 + el));",
      "  float speck = smoothstep(0.80, 0.90, f.b * 0.55 + c.b * 0.45 + v * 0.1); o = over(o, vec3(0.03, 0.045, 0.03), speck * smoothstep(0.08, 0.4, v) * 0.75);",
      // holes: rotted through, with a crumbling rim lit from above
      "  float e = a.r * 0.58 + b.a * 0.27 + c.b * 0.15;",
      "  float cut = v * 1.12 - 0.16 - e * 0.8;",
      "  float hole = smoothstep(0.0, 0.012, cut);",
      "  float rim = smoothstep(-0.075, 0.0, cut) * (1.0 - hole);",
      "  o = over(o, mix(vec3(0.10, 0.055, 0.025), vec3(0.42, 0.27, 0.12), f.b * smoothstep(-0.04, 0.0, cut)), rim * (0.25 + 0.75 * el));",
      "  vec3 pit = mix(vec3(0.075, 0.05, 0.03), vec3(0.006, 0.010, 0.014), smoothstep(0.0, 0.09, cut - f.b * 0.03));",
      "  float thread = smoothstep(0.045, 0.0, abs(b.g - 0.5)) * smoothstep(0.02, 0.2, cut) * 0.10; pit += vec3(0.5, 0.42, 0.3) * thread;",
      "  o = over(o, pit, hole * (0.55 + 0.43 * smoothstep(0.0, 0.25, el)));",
      // moss: soft clumps with their own light and shadow
      "  float m = mossy(d, v, lg), mu = mossy(d - vec2(2.0, 5.0), v, lg);",
      "  o = over(o, vec3(0.0, 0.01, 0.0), smoothstep(-0.03, 0.05, mu) * (1.0 - smoothstep(0.0, 0.02, m)) * 0.55);",
      "  vec2 fd = d + (c.rg - 0.5) * 9.0; float fz = n(fd, 84.0).b, fz2 = n(fd + vec2(0.9, 2.2), 84.0).b, tuft = n(d, 230.0).b, tuft2 = n(d + vec2(2.5, 6.0), 230.0).b;",
      "  float edge = m + (fz - 0.5) * 0.05, cover = smoothstep(0.0, 0.016, edge);",
      "  float light = clamp(0.30 + (fz - fz2) * 0.55 + (tuft - tuft2) * 0.75 + (tuft - 0.5) * 0.3 + smoothstep(0.0, 0.14, edge) * 0.16, 0.0, 1.0);",
      "  vec3 mc = mix(vec3(0.03, 0.07, 0.035), vec3(0.23, 0.37, 0.12), light); mc = mix(mc, vec3(0.60, 0.73, 0.27), smoothstep(0.66, 1.0, light) * 0.8);",
      "  mc = mix(mc, mc.grb * vec3(0.8, 1.0, 0.9) , smoothstep(0.62, 0.9, a.a) * 0.45);",
      "  o = over(o, mc, cover * 0.985);",
      "  float bud = smoothstep(0.978, 0.995, n(d, 150.0).b) * cover * smoothstep(0.5, 0.9, v); o = over(o, vec3(0.24, 0.98, 0.85), bud * 0.8);",
      "  gl_FragColor = o;",
      "}"].join("\n")));
    gl.linkProgram(pr); gl.useProgram(pr);
    var buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    var loc = gl.getAttribLocation(pr, "p"); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    ["G", "N", "grid", "top", "res", "H"].forEach(function (k) { U[k] = gl.getUniformLocation(pr, k); });
    function mk(unit, wrap) { var t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t); [[gl.TEXTURE_WRAP_S, wrap], [gl.TEXTURE_WRAP_T, wrap], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]].forEach(function (a) { gl.texParameteri(gl.TEXTURE_2D, a[0], a[1]); }); return t; }
    mk(1, gl.REPEAT); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, NS, NS, 0, gl.RGBA, gl.UNSIGNED_BYTE, noise); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gridTex = mk(0, gl.CLAMP_TO_EDGE); gl.uniform1i(U.G, 0); gl.uniform1i(U.N, 1);
  })();
  function paint() {
    if (!gl) return;
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gw, gh, gl.RGBA, gl.UNSIGNED_BYTE, tex);
    gl.uniform2f(U.grid, gw * CELL, gh * CELL); gl.uniform1f(U.top, top); gl.uniform1f(U.res, res); gl.uniform1f(U.H, vh + PAD * 2);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  // ---- growing ----
  function grow(dt) {
    clock += dt;
    var i, x, y, sum = 0, n = 0;
    for (y = 0; y < gh; y++) for (x = 0; x < gw; x++) {
      i = y * gw + x; var v = V[i];
      if (hold[i] > 0) hold[i] -= dt;
      else if (clock > arrive[i] && v < 1) {
        var near = ((x ? V[i - 1] : 0) + (x < gw - 1 ? V[i + 1] : 0) + (y ? V[i - gw] : 0) + (y < gh - 1 ? V[i + gw] : 0)) / 4;
        V[i] = v = Math.min(1, v + dt / LIFE * (0.75 + Math.max(0, near - v) * 9));      // rot next door pulls it along
      }
      tex[i * 4] = v * 255;
      if (solid[i] > 100) { sum += v; n++; }
    }
    return n ? sum / n : 0;
  }
  function at(x, y) { return V[clamp((y / CELL) | 0, 0, gh - 1) * gw + clamp((x / CELL) | 0, 0, gw - 1)]; }

  // ---- the page's own pieces giving way ----
  function collect() {
    [$(".home-title")].concat($$(".section h2")).forEach(function (h) { window.splitText(h, "letters").forEach(function (el) { pieces.push({ el: el, big: true }); }); });
    $$(".home-lede, .section-blurb, .case-title, .case-lede, .card-tag, .case-progress p, .case-cta, .case-note, .case-ext, .tenet h3, .tenet p, .about-text p, .spec dt, .spec dd, .site-footer p").forEach(function (el) { window.splitText(el, "words").forEach(function (w) { pieces.push({ el: w }); }); });
    $$(".site-header nav a, .now-pill, .btn, .case-icon, .case-facts li, .tenet-num, .wordmark, .mini-road li").forEach(function (el) { pieces.push({ el: el, big: true }); });
    $$(".phones img, .windows img, .ledger, .seal").forEach(function (el) { boxes.push({ el: el, slip: el.tagName === "IMG" ? 150 : 14, tilt: el.tagName === "IMG" ? 16 : 3, tint: true }); });
    $$(".case, .tenet, .spec").forEach(function (el) { boxes.push({ el: el, slip: 16, tilt: el.classList.contains("case") ? 1.5 : 4 }); });
    pieces.forEach(function (p) { p.at = rand(0.44, 0.88); p.r = rand(-1, 1); p.dx = rand(-1, 1); });
    boxes.forEach(function (p) { p.r = Math.random() < 0.5 ? -1 : 1; });
  }
  function sag() {
    pieces.forEach(function (p) {
      var v = at(p.x, p.y), fall = v > p.at || (p.state === "fall" && v > p.at - 0.3), st = fall ? "fall" : v > 0.16 ? "sag" + ((v * 9) | 0) : "ok";
      if (st === p.state) return;
      var was = p.state, s = p.el.style; p.state = st;
      if (calm) { s.transition = "opacity 1.5s"; s.opacity = fall ? 0 : ""; return; }
      if (st === "fall") { s.transition = "translate 1.15s cubic-bezier(0.55, 0, 0.9, 0.5), rotate 1.15s ease-in, opacity 0.35s 0.85s"; s.translate = (p.dx * 34).toFixed(0) + "px " + rand(110, 260).toFixed(0) + "px"; s.rotate = (p.r * 95).toFixed(0) + "deg"; s.opacity = 0; }
      else if (st === "ok") { s.transition = "translate 0.7s cubic-bezier(0.2, 1.5, 0.4, 1), rotate 0.7s cubic-bezier(0.2, 1.5, 0.4, 1), opacity 0.2s"; s.translate = s.rotate = s.opacity = ""; }
      else { var k = (v - 0.16) * 1.7; s.transition = was === "fall" ? "translate 0.7s ease-out, rotate 0.7s ease-out, opacity 0.2s" : "translate 4s ease, rotate 4s ease"; s.opacity = ""; s.translate = (p.dx * 3 * k).toFixed(1) + "px " + ((p.big ? 9 : 5) * k * (0.4 + Math.abs(p.r))).toFixed(1) + "px"; s.rotate = (p.r * (p.big ? 17 : 11) * k).toFixed(1) + "deg"; }
    });
    boxes.forEach(function (b) {
      var v = 0, i, j; for (i = 0; i < 4; i++) for (j = 0; j < 4; j++) v += at(b.x + b.w * (i + 0.5) / 4, b.y + b.h * (j + 0.5) / 4) / 16;
      var st = Math.round(v * 16); if (st === b.state) return; b.state = st;
      var k = clamp((v - 0.45) / 0.5, 0, 1), s = b.el.style; k *= k;
      if (b.tint) s.filter = v > 0.08 ? "sepia(" + (v * 0.85).toFixed(2) + ") saturate(" + (1 - v * 0.55).toFixed(2) + ") brightness(" + (1 - v * 0.6).toFixed(2) + ")" : "";
      if (calm) return;
      s.transition = "translate 2.4s ease, rotate 2.4s ease, filter 2.4s"; s.translate = k ? "0 " + (b.slip * k).toFixed(1) + "px" : ""; s.rotate = k ? (b.r * b.tilt * k).toFixed(2) + "deg" : "";
    });
    // the squid in the seal goes first: colour, then an eye
    var sq = $(".seal-squid"), sv = at(sealAt.x, sealAt.y), eye = $$(".seal .pupil")[1];
    sq.style.transition = "fill 2s"; sq.style.fill = sv > 0.7 ? "#4b5a3a" : sv > 0.4 ? "#7f9a4c" : sv > 0.18 ? "#8fd97a" : "";
    eye.style.transition = "translate 1.2s cubic-bezier(0.5, 0, 0.7, 1.4)"; eye.style.translate = sv > 0.5 ? "2px 9px" : "";
    $(".seal-ring").style.animationPlayState = sv > 0.45 ? "paused" : "";
  }
  var sealAt = { x: 0, y: 0 };

  // ---- mushrooms, roots, crumbs ----
  function drawLife(dt, t) {
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, cv2.width, cv2.height); g.setTransform(dpr, 0, 0, dpr, 0, -top * dpr);
    var y0 = top - 200, y1 = top + vh + PAD * 2 + 60, sway = calm ? 0 : 1;
    g.lineCap = "round";
    roots.forEach(function (r) {
      if (r.y < y0 || r.y > y1) return;
      var v = at(r.x, r.y - 6), want = v > r.at ? clamp((v - r.at) / 0.35, 0, 1) : 0; r.g += (want - r.g) * Math.min(1, dt * (want < r.g ? 5 : 0.7 * Math.max(1, speed)));
      if (r.g < 0.03) return;
      var L = r.len * r.g, w = Math.sin(t * 0.9 + r.ph) * 5 * r.g * sway, mx = r.x + Math.sin(r.ph) * 9 * r.g, ex = r.x + w + Math.cos(r.ph * 3) * 7 * r.g;
      g.strokeStyle = r.leaf ? "#3d5a24" : "#4a3722"; g.lineWidth = 2.1; g.beginPath(); g.moveTo(r.x, r.y); g.quadraticCurveTo(mx, r.y + L * 0.5, ex, r.y + L); g.stroke();
      if (r.leaf) for (var u = 0.25; u <= 1.01; u += 0.19) { var lx = (1 - u) * (1 - u) * r.x + 2 * u * (1 - u) * mx + u * u * ex, ly = r.y + L * u, sd = ((u * 100) | 0) % 2 ? 1 : -1; g.fillStyle = sd > 0 ? "#64882f" : "#4d7029"; g.beginPath(); g.ellipse(lx + sd * 4 * r.g, ly, 5 * r.g, 2.5 * r.g, sd * 0.6, 0, 7); g.fill(); }
    });
    shrooms.forEach(function (m) {
      if (m.y < y0 || m.y > y1) return;
      var v = at(m.x, m.y + 4), want = v > m.at ? 1 : 0;
      if (!want && m.g > 0.3 && v < 0.2) { crumbs(m.x, m.y - 12 * m.s, 5, m.glow ? "#3dfbd8" : "#d9c7a0", 90); m.g = m.vg = 0; }
      m.vg += ((want - m.g) * 26 - m.vg * 5) * dt; m.g += m.vg * dt; if (m.g < 0.03) return;
      var s = m.s * m.g, h = (m.kind ? 27 : 17) * s, r = (m.kind ? 9 : 14) * s;
      g.save(); g.translate(m.x, m.y); g.rotate(m.lean + Math.sin(t * 1.1 + m.ph) * 0.035 * sway);
      if (m.glow) { g.globalCompositeOperation = "lighter"; g.globalAlpha = 0.5 + 0.2 * Math.sin(t * 1.4 + m.ph) * sway; g.drawImage(haze, -30 * s, -h - 30 * s, 60 * s, 60 * s); g.globalAlpha = 1; g.globalCompositeOperation = "source-over"; }
      g.strokeStyle = m.glow ? "#a9e8d6" : "#cdbf9c"; g.lineWidth = 4 * s; g.beginPath(); g.moveTo(0, 2); g.quadraticCurveTo(2.5 * s, -h * 0.5, 0, -h); g.stroke();
      g.fillStyle = m.glow ? "#0f5f55" : "#5b3a22"; g.beginPath(); g.ellipse(0, -h, r, r * 0.3, 0, 0, 7); g.fill();
      g.fillStyle = m.glow ? "#37d9bd" : m.kind ? "#b9773f" : "#9c4f2c"; g.beginPath(); g.moveTo(-r, -h); g.bezierCurveTo(-r, -h - r * 1.35, r, -h - r * 1.35, r, -h); g.quadraticCurveTo(0, -h - r * 0.3, -r, -h); g.fill();
      g.fillStyle = "rgba(255,250,225,0.6)"; g.beginPath(); g.arc(-r * 0.35, -h - r * 0.55, r * 0.13, 0, 7); g.arc(r * 0.25, -h - r * 0.68, r * 0.1, 0, 7); g.fill();
      g.restore();
    });
    if (!calm && Math.random() < dt * 9) { var sx = rand(0, vw), sy = rand(scrollY, scrollY + vh); if (at(sx, sy) > 0.6) bits.push({ x: sx, y: sy, vx: rand(-6, 6), vy: rand(-22, -8), g: 0, life: rand(2, 4), r: rand(0.7, 1.7), c: Math.random() < 0.4 ? "#3dfbd8" : "#c9d18a" }); }
    bits = bits.filter(function (b) { b.life -= dt; b.vy += b.g * dt; b.x += b.vx * dt; b.y += b.vy * dt; g.globalAlpha = clamp(b.life, 0, 0.9); g.fillStyle = b.c; g.beginPath(); g.arc(b.x, b.y, b.r, 0, 7); g.fill(); return b.life > 0; });
    g.globalAlpha = 1;
  }
  var haze = document.createElement("canvas"); (function () { haze.width = haze.height = 64; var k = haze.getContext("2d"), q = k.createRadialGradient(32, 32, 0, 32, 32, 32); q.addColorStop(0, "rgba(61,251,216,0.6)"); q.addColorStop(1, "rgba(61,251,216,0)"); k.fillStyle = q; k.fillRect(0, 0, 64, 64); })();
  function crumbs(x, y, n, col, pow) { if (calm) return; while (n-- && bits.length < 260) bits.push({ x: x + rand(-8, 8), y: y + rand(-8, 8), vx: rand(-pow, pow), vy: rand(-pow, pow * 0.3), g: 420, life: rand(0.4, 1), r: rand(0.9, 2.7), c: col }); }

  // ---- scrubbing ----
  var lastP = null, dirty = true, R = 48;
  function rub(x, y) {                           // page coordinates; cleans along the stroke since the last call
    var from = lastP || { x: x, y: y }, len = Math.hypot(x - from.x, y - from.y); lastP = { x: x, y: y };
    if (len < 1) return;
    if (len > 700) return;                        // a jump, not a stroke
    var steps = Math.max(1, Math.ceil(len / 16)), power = clamp(len / steps / 16, 0.1, 1) * 0.42, took = 0;
    for (var s = 1; s <= steps; s++) {
      var px = from.x + (x - from.x) * s / steps, py = from.y + (y - from.y) * s / steps, cr = Math.ceil((R + 14) / CELL), cx = (px / CELL) | 0, cy = (py / CELL) | 0;
      for (var j = Math.max(0, cy - cr); j <= Math.min(gh - 1, cy + cr); j++) for (var i = Math.max(0, cx - cr); i <= Math.min(gw - 1, cx + cr); i++) {
        var q = j * gw + i, d = Math.hypot(i * CELL + 4 - px, j * CELL + 4 - py), edge = R * (0.8 + noiseAt(i * CELL, j * CELL, 3) * 0.45);
        if (d > edge) continue;
        var cut = Math.min(V[q], power * (1.25 - d / edge)); if (V[q] > 0.02) { took += cut; V[q] -= cut; tex[q * 4] = V[q] * 255; }
        if (V[q] < 0.12) { V[q] = 0; tex[q * 4] = 0; hold[q] = 9 + noiseAt(i * CELL, j * CELL, 1) * 13; }     // clean for a while, patchily
      }
    }
    if (took > 0.4) { touched = true; dirty = true; var col = ["#5f8a35", "#33521f", "#6b4a28", "#9db24d"]; crumbs(x, y, Math.min(7, 1 + took), col[(Math.random() * 4) | 0], 150); }
  }
  window.addEventListener("pointermove", function (e) { if (e.pointerType === "mouse" || e.pointerType === "pen") rub(e.pageX, e.pageY); }, { passive: true });
  document.documentElement.addEventListener("mouseleave", function () { lastP = null; });
  window.addEventListener("touchstart", function () { lastP = null; }, { passive: true });
  window.addEventListener("touchmove", function (e) { var t = e.changedTouches[0]; rub(t.pageX, t.pageY); }, { passive: true });
  window.addEventListener("scroll", function () { dirty = true; }, { passive: true });
  speedBtn.addEventListener("click", function () { speed = speeds[(speeds.indexOf(speed) + 1) % speeds.length]; speedBtn.textContent = "Speed " + speed + "×"; });
  $("#restore").addEventListener("click", function () { V.fill(0); hold.fill(0); clock = 0; touched = false; for (var i = 0; i < gw * gh; i++) tex[i * 4] = 0; bits = []; sag(); dirty = true; });

  function tell(m) {
    var hand = window.matchMedia("(pointer: coarse)").matches ? "Rub sideways with a finger" : "Rub it with the cursor", pct = Math.round(m * 100);
    var t = m < 0.02 ? "Fresh. Give it a moment." : m > 0.97 ? "Gone. " + hand + " to bring it back." : pct + "% rotted. " + (touched ? "It keeps coming back." : m > 0.12 ? hand + "." : "");
    if (note.textContent !== t) note.textContent = t;
  }

  // ---- go ----
  var last = 0, slow = 16, gT = 0, sT = 0, pT = 0, health = 0;
  function frame(ms) {
    var dt = clamp((ms - last) / 1000, 0.001, 1); slow += (Math.min(250, ms - last) - slow) * 0.06; last = ms;
    if (slow > 42 && detail > 0.45) { detail *= 0.72; slow = 16; size(); dirty = true; } gT += dt; sT += dt; pT += dt;
    if (gT > 0.1) { health = grow(gT * speed); gT = 0; }
    if (sT > 0.3) { sag(); tell(health); sT = 0; }
    var nt = Math.round((scrollY - PAD) * res) / res, moved = nt !== top;
    if (moved || dirty || pT > 0.1) {              // the slow layer: ten times a second, or at once when you scroll or rub
      top = nt; dirty = false; pT = 0; paint(); cv.style.transform = "translateY(" + top + "px)"; cv2.style.transform = "translateY(" + top + "px)";
    }
    drawLife(Math.min(dt, 0.034), ms / 1000);
    requestAnimationFrame(frame);
  }
  function begin() {
    collect(); survey(); var s = docRect($(".seal")); sealAt = { x: s.x + s.w / 2, y: s.y + s.h * 0.45 };
    var q = /speed=([\d.]+)/.exec(location.search); if (q) { speed = clamp(parseFloat(q[1]) || 1, 0.1, 40); speedBtn.textContent = "Speed " + speed + "×"; }
    var timer = 0, seen = document.body.offsetHeight, wide = vw;
    new ResizeObserver(function () {
      clearTimeout(timer); timer = setTimeout(function () {
        if (document.documentElement.clientWidth !== wide || Math.abs(document.body.offsetHeight - seen) > 3) { wide = document.documentElement.clientWidth; seen = document.body.offsetHeight; survey(); var s = docRect($(".seal")); sealAt = { x: s.x + s.w / 2, y: s.y + s.h * 0.45 }; }
      }, 200);
    }).observe(document.body);
    window.addEventListener("resize", function () { if (window.innerHeight !== vh) { vh = window.innerHeight; size(); dirty = true; } });
    requestAnimationFrame(function (t) { last = t; frame(t); });
  }
  (document.fonts && document.fonts.ready ? document.fonts.ready : Promise.resolve()).then(begin);
  window.__rot = { state: function () { return { detail: detail, rot: health, clock: clock, at: at, fallen: pieces.filter(function (p) { return p.state === "fall"; }).length, pieces: pieces.length }; }, at: at };
})();
