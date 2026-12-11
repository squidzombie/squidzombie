/* Loot Run: the rules, with no page in them.
   generate(day) builds that day's pile and bag from the day number alone,
   and solves it, so every player gets the same loot and the same best haul. */
(function (root) {
  "use strict";

  var W = 6, H = 6;

  var RARITY = [
    { key: "common",    name: "Common",    rate: 10, w: 34 },
    { key: "uncommon",  name: "Uncommon",  rate: 15, w: 28 },
    { key: "rare",      name: "Rare",      rate: 22, w: 20 },
    { key: "epic",      name: "Epic",      rate: 32, w: 12 },
    { key: "legendary", name: "Legendary", rate: 48, w: 6 }
  ];

  // cells are [x, y] in the item's first orientation; bonus pays for awkward shapes.
  // Pieces turn but never flip, so the axe and the bow are different problems.
  var ITEMS = [
    { key: "ring",   name: "Ring",       w: 4, bonus: 1.5,  cells: [[0, 0]] },
    { key: "gem",    name: "Gem",        w: 4, bonus: 1.6,  cells: [[0, 0]] },
    { key: "key",    name: "Vault Key",  w: 4, bonus: 1.2,  cells: [[0, 0], [0, 1]] },
    { key: "potion", name: "Potion",     w: 5, bonus: 1.1,  cells: [[0, 0], [0, 1]] },
    { key: "scroll", name: "Scroll",     w: 4, bonus: 1.15, cells: [[0, 0], [1, 0]] },
    { key: "sword",  name: "Sword",      w: 7, bonus: 1.0,  cells: [[0, 0], [0, 1], [0, 2]] },
    { key: "boots",  name: "Boots",      w: 7, bonus: 1.05, cells: [[0, 0], [0, 1], [1, 1]] },
    { key: "staff",  name: "Staff",      w: 5, bonus: 1.0,  cells: [[0, 0], [0, 1], [0, 2], [0, 3]] },
    { key: "shield", name: "Shield",     w: 6, bonus: 0.95, cells: [[0, 0], [1, 0], [0, 1], [1, 1]] },
    { key: "axe",    name: "Axe",        w: 6, bonus: 1.05, cells: [[0, 0], [1, 0], [0, 1], [0, 2]] },
    { key: "bow",    name: "Bow",        w: 6, bonus: 1.05, cells: [[0, 0], [1, 0], [1, 1], [1, 2]] },
    { key: "helmet", name: "Helmet",     w: 6, bonus: 1.1,  cells: [[0, 0], [1, 0], [2, 0], [1, 1]] },
    { key: "ingots", name: "Gold Bars",  w: 5, bonus: 1.15, cells: [[1, 0], [2, 0], [0, 1], [1, 1]] },
    { key: "tome",   name: "Tome",       w: 5, bonus: 1.05, cells: [[0, 0], [1, 0], [0, 1], [1, 1], [0, 2]] },
    { key: "crown",  name: "Crown",      w: 4, bonus: 1.2,  cells: [[0, 0], [2, 0], [0, 1], [1, 1], [2, 1]] },
    { key: "armor",  name: "Chestplate", w: 4, bonus: 1.25, cells: [[1, 0], [0, 1], [1, 1], [2, 1], [1, 2]] }
  ];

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

  function weighted(list, r) {
    var sum = 0, i;
    for (i = 0; i < list.length; i++) sum += list[i].w;
    var x = r() * sum;
    for (i = 0; i < list.length; i++) { x -= list[i].w; if (x < 0) return i; }
    return list.length - 1;
  }

  // Quarter turns clockwise, moved back to the corner and put in reading order.
  function turn(cells, rot) {
    var out = cells.map(function (c) { return [c[0], c[1]]; }), r, i, h;
    for (r = 0; r < (rot & 3); r++) {
      h = 0;
      for (i = 0; i < out.length; i++) h = Math.max(h, out[i][1] + 1);
      out = out.map(function (c) { return [h - 1 - c[1], c[0]]; });
    }
    out.sort(function (a, b) { return a[1] - b[1] || a[0] - b[0]; });
    return out;
  }

  function size(cells) {
    var w = 0, h = 0;
    cells.forEach(function (c) { w = Math.max(w, c[0] + 1); h = Math.max(h, c[1] + 1); });
    return { w: w, h: h };
  }

  function fits(grid, cells, gx, gy) {
    for (var i = 0; i < cells.length; i++) {
      var x = gx + cells[i][0], y = gy + cells[i][1];
      if (x < 0 || y < 0 || x >= W || y >= H || grid[y * W + x]) return false;
    }
    return true;
  }

  /* The best haul, proved. Walk the bag in reading order; at the first open
     slot either start a piece there or leave the slot empty for good. A branch
     is dropped once even an impossibly tidy packing of what is left could not
     beat the best found. Gives up (null) past `cap` steps so a page never hangs. */
  function solve(pieces, blocked, cap) {
    var grid = new Uint8Array(W * H), i;
    blocked.forEach(function (b) { grid[b] = 1; });
    var free = W * H - blocked.length;

    var order = pieces.map(function (p, n) {
      var seen = {}, shapes = [];
      for (var r = 0; r < 4; r++) {
        var c = turn(p.cells, r), k = c.join(";");
        if (seen[k]) continue;
        seen[k] = 1;
        shapes.push({ rot: r, ax: c[0][0], cells: c });   // c[0] is the top row's leftmost cell
      }
      return { n: n, v: p.value, a: p.cells.length, shapes: shapes, kind: p.cells.join(";") + "=" + p.value };
    }).sort(function (a, b) { return b.v / b.a - a.v / a.a || a.n - b.n; });

    var used = new Uint8Array(order.length), spot = [], best = -1, bestSpot = [], steps = 0, over = false;

    function bound(room) {
      var v = 0;
      for (var k = 0; k < order.length && room > 0; k++) {
        if (used[k]) continue;
        var o = order[k];
        if (o.a <= room) { v += o.v; room -= o.a; } else { v += o.v * room / o.a; room = 0; }
      }
      return v;
    }

    // The same question answered exactly for slot counts alone (shapes ignored):
    // slower than bound(), but it prunes far more.
    var dp = new Int32Array(W * H + 1);
    function knap(room) {
      dp.fill(0, 0, room + 1);
      for (var k = 0; k < order.length; k++) {
        if (used[k]) continue;
        var a = order[k].a, v = order[k].v;
        for (var c = room; c >= a; c--) if (dp[c - a] + v > dp[c]) dp[c] = dp[c - a] + v;
      }
      return dp[room];
    }

    function walk(pos, value, room) {
      if (over) return;
      if (++steps > cap) { over = true; return; }
      if (value > best) { best = value; bestSpot = spot.slice(); }
      while (pos < W * H && grid[pos]) pos++;
      if (pos >= W * H) return;
      if (value + bound(room) <= best || value + knap(room) <= best) return;
      var px = pos % W, py = (pos / W) | 0, tried = {};
      for (var k = 0; k < order.length; k++) {
        if (used[k]) continue;
        var o = order[k];
        if (o.a > room || tried[o.kind]) continue;
        tried[o.kind] = 1;
        for (var s = 0; s < o.shapes.length; s++) {
          var sh = o.shapes[s], gx = px - sh.ax;
          if (!fits(grid, sh.cells, gx, py)) continue;
          var j;
          for (j = 0; j < sh.cells.length; j++) grid[(py + sh.cells[j][1]) * W + gx + sh.cells[j][0]] = 2;
          used[k] = 1;
          spot.push({ id: o.n, rot: sh.rot, x: gx, y: py });
          walk(pos + 1, value + o.v, room - o.a);
          spot.pop();
          used[k] = 0;
          for (j = 0; j < sh.cells.length; j++) grid[(py + sh.cells[j][1]) * W + gx + sh.cells[j][0]] = 0;
        }
      }
      grid[pos] = 3;                           // leave this slot empty
      walk(pos + 1, value, room - 1);
      grid[pos] = 0;
    }

    walk(0, 0, free);
    if (over) return null;
    return { best: best, pack: bestSpot, steps: steps };
  }

  // What a hasty player does: richest per slot first, into the first gap it fits.
  function greedy(pieces, blocked) {
    var grid = new Uint8Array(W * H), total = 0;
    blocked.forEach(function (b) { grid[b] = 1; });
    pieces.slice().sort(function (a, b) { return b.value / b.cells.length - a.value / a.cells.length; })
      .forEach(function (p) {
        for (var r = 0; r < 4; r++) {
          var c = turn(p.cells, r);
          for (var pos = 0; pos < W * H; pos++) {
            var gx = pos % W, gy = (pos / W) | 0;
            if (fits(grid, c, gx, gy)) {
              c.forEach(function (q) { grid[(gy + q[1]) * W + gx + q[0]] = 1; });
              total += p.value;
              return;
            }
          }
        }
      });
    return total;
  }

  function attempt(seed) {
    var r = rng(seed), blocked = [], pieces = [], i;

    var holes = [0, 0, 1, 2, 2, 3, 4][(r() * 7) | 0];   // sewn-shut slots
    while (blocked.length < holes) {
      var b = (r() * W * H) | 0;
      if (blocked.indexOf(b) === -1) blocked.push(b);
    }
    blocked.sort(function (a, b) { return a - b; });

    // Twelve pieces that add up to well over a bagful. Each draw is nudged
    // towards the size still needed, so the pile never comes up short.
    var free = W * H - blocked.length, area = 0, want = free * (1.42 + r() * 0.2), COUNT = 12;
    while (pieces.length < COUNT) {
      var need = (want - area) / (COUNT - pieces.length), item = null;
      for (var tries = 0; tries < 8; tries++) {
        item = ITEMS[weighted(ITEMS, r)];
        if (Math.abs(item.cells.length - need) <= 2.2) break;
      }
      var tier = pieces.length === 0 ? 3 + ((r() * 2) | 0) : weighted(RARITY, r);   // always one prize
      var rar = RARITY[tier];
      var raw = item.cells.length * rar.rate * item.bonus * (0.82 + r() * 0.4);
      pieces.push({
        id: pieces.length, item: item.key, rarity: rar.key, tier: tier,
        name: rar.name + " " + item.name,
        cells: turn(item.cells, 0),
        value: Math.max(5, Math.round(raw / 5) * 5)
      });
      area += item.cells.length;
    }
    if (area < free * 1.3) return null;   // the bag must not hold nearly everything

    var solved = solve(pieces, blocked, 150000);
    if (!solved) return null;
    if (greedy(pieces, blocked) >= solved.best) return null;   // too easy: grabbing the shiniest wins
    return { blocked: blocked, pieces: pieces, best: solved.best, pack: solved.pack, steps: solved.steps };
  }

  function generate(day) {
    for (var nonce = 0; nonce < 60; nonce++) {
      var seed = (Math.imul(day, 2654435761) ^ Math.imul(nonce + 1, 40503) ^ 0x10075) >>> 0;
      var p = attempt(seed);
      if (p) { p.day = day; p.nonce = nonce; return p; }
    }
    return null;
  }

  var api = { W: W, H: H, RARITY: RARITY, ITEMS: ITEMS, turn: turn, size: size, fits: fits, solve: solve, greedy: greedy, generate: generate };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.LOOTRUN = api;
})(this);
