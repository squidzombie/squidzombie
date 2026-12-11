/* Tipping Point: the rules, with no page in them.
   generate(day) builds that day's mobile from the day number alone and checks
   that its weights can hang level in exactly one way. */
(function (root) {
  "use strict";

  function rng(seed) {                         // mulberry32: same numbers in every browser
    var a = seed >>> 0;
    return function () {
      a = (a + 0x6D2B79F5) >>> 0;
      var t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function shuffle(list, r) {
    for (var i = list.length - 1; i > 0; i--) { var j = (r() * (i + 1)) | 0, t = list[i]; list[i] = list[j]; list[j] = t; }
    return list;
  }

  // n hook distances from the pivot, at least one on each side
  function reach(n, r) {
    for (;;) {
      var d = shuffle([-3, -2, -1, 1, 2, 3], r).slice(0, n).sort(function (a, b) { return a - b; });
      if (d[0] < 0 && d[n - 1] > 0) return d;
    }
  }

  /* A bar's turning force: each hook's distance times what hangs from it.
     A hanging bar pulls with the total of everything on it. `on` maps a slot
     to the weight hung there (0 or missing for an empty hook). */
  function load(bars, b, on) {
    var t = 0;
    bars[b].hooks.forEach(function (h) { t += h.child >= 0 ? load(bars, h.child, on) : (on[h.slot] || 0); });
    return t;
  }
  function torque(bars, b, on) {
    var t = 0;
    bars[b].hooks.forEach(function (h) { t += h.d * (h.child >= 0 ? load(bars, h.child, on) : (on[h.slot] || 0)); });
    return t;
  }
  function level(bars, slots, on) {
    for (var s = 0; s < slots; s++) if (!on[s]) return false;
    for (var b = 0; b < bars.length; b++) if (torque(bars, b, on) !== 0) return false;
    return true;
  }

  /* Every way to hang `pool` (distinct weights) so all bars sit level, up to
     `limit` answers. Bars are filled lowest first, so each can be checked as
     soon as its own hooks are full. */
  function hangings(bars, order, slotCount, pool, r, limit) {
    var on = [], used = {}, found = [];
    var seq = [];                               // slots in filling order, with the bar to check after each
    order.forEach(function (b) {
      var mine = bars[b].hooks.filter(function (h) { return h.child < 0; });
      mine.forEach(function (h, i) { seq.push({ slot: h.slot, check: i === mine.length - 1 ? b : -1 }); });
      if (!mine.length) seq.push({ slot: -1, check: b });
    });
    function go(i) {
      if (found.length >= limit) return;
      if (i === seq.length) { found.push(on.slice(0, slotCount)); return; }
      var s = seq[i];
      if (s.slot < 0) { if (torque(bars, s.check, on) === 0) go(i + 1); return; }
      var vals = r ? shuffle(pool.slice(), r) : pool;
      for (var k = 0; k < vals.length; k++) {
        var v = vals[k];
        if (used[v]) continue;
        used[v] = 1; on[s.slot] = v;
        if (s.check < 0 || torque(bars, s.check, on) === 0) go(i + 1);
        used[v] = 0; on[s.slot] = 0;
      }
    }
    go(0);
    return found;
  }

  function attempt(seed) {
    var r = rng(seed), bars = [], slots = 0;
    function bar(parent, col, band, n) {
      var b = { id: bars.length, parent: parent, col: col, band: band, hooks: reach(n, r).map(function (d) { return { d: d, child: -1, slot: -1 }; }) };
      bars.push(b);
      return b;
    }
    function hang(from, hookIndex, band, n) {
      var h = from.hooks[hookIndex], b = bar(from.id, from.col + h.d, band, n);
      h.child = b.id;
      return b;
    }
    var shape = ["pair", "fork", "chain", "fork", "chain", "chain"][(r() * 6) | 0];
    var top = bar(-1, 0, 0, 3 + ((r() * 2) | 0));
    if (shape === "pair") {
      hang(top, (r() * top.hooks.length) | 0, 1, 2 + ((r() * 2) | 0));
    } else if (shape === "chain") {
      var mid = hang(top, (r() * top.hooks.length) | 0, 1, 3);
      hang(mid, (r() * 3) | 0, 2, 2 + ((r() * 2) | 0));
    } else {
      var left = top.hooks.filter(function (h) { return h.d < 0; }), right = top.hooks.filter(function (h) { return h.d > 0; });
      var a = top.hooks.indexOf(left[(r() * left.length) | 0]), c = top.hooks.indexOf(right[(r() * right.length) | 0]);
      var first = hang(top, a, 1, 2 + ((r() * 2) | 0)), second = hang(top, c, 2, 2);
      // the lower bar's string must not cross the upper bar
      var lo = first.col + first.hooks[0].d, hi = first.col + first.hooks[first.hooks.length - 1].d;
      if (second.col >= lo - 0.5 && second.col <= hi + 0.5) return null;
    }
    var min = 0, max = 0;
    bars.forEach(function (b) {
      b.hooks.forEach(function (h) {
        min = Math.min(min, b.col + h.d); max = Math.max(max, b.col + h.d);
        if (h.child < 0) h.slot = slots++;
      });
    });
    if (max - min > 7 || slots < 5 || slots > 7) return null;

    var order = bars.map(function (b) { return b.id; }).sort(function (a, b) { return bars[b].band - bars[a].band; });
    var any = hangings(bars, order, slots, [1, 2, 3, 4, 5, 6, 7, 8, 9], r, 1)[0];
    if (!any) return null;
    var weights = any.slice().sort(function (a, b) { return a - b; });
    if (hangings(bars, order, slots, weights, null, 2).length !== 1) return null;   // one answer only
    return { bars: bars, slots: slots, weights: weights, answer: any, min: min, max: max, shape: shape };
  }

  function generate(day) {
    for (var nonce = 0; nonce < 400; nonce++) {
      var p = attempt((Math.imul(day, 2246822519) ^ Math.imul(nonce + 1, 3266489917) ^ 0x71991) >>> 0);
      if (p) { p.day = day; return p; }
    }
    return null;
  }

  var api = { generate: generate, torque: torque, load: load, level: level };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.TIPPING = api;
})(this);
