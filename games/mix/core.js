/* Mix: the rules, with no page in them.
   generate(day) picks that day's four paints and a recipe from the day number
   alone, and checks that no other small recipe lands on the same colour. */
(function (root) {
  "use strict";

  var PAINTS = [
    { name: "Crimson",   hex: "#d7263d" },
    { name: "Lemon",     hex: "#f6d32d" },
    { name: "Cobalt",    hex: "#1f4fd8" },
    { name: "White",     hex: "#f5f3ee" },
    { name: "Black",     hex: "#1b1b1f" },
    { name: "Magenta",   hex: "#d6249f" },
    { name: "Turquoise", hex: "#17b8b0" },
    { name: "Orange",    hex: "#f47b20" },
    { name: "Violet",    hex: "#6a3fc9" },
    { name: "Leaf",      hex: "#3fa34d" }
  ];
  var POT = 12;                                // the pot holds this many drops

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

  function toLinear(hex) {
    return [1, 3, 5].map(function (i) {
      var c = parseInt(hex.slice(i, i + 2), 16) / 255;
      return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
    });
  }
  function toHex(lin) {
    return "#" + lin.map(function (c) {
      var s = c <= 0.0031308 ? c * 12.92 : 1.055 * Math.pow(c, 1 / 2.4) - 0.055;
      var n = Math.max(0, Math.min(255, Math.round(s * 255)));
      return (n < 16 ? "0" : "") + n.toString(16);
    }).join("");
  }

  /* Paint, not light: half an ordinary average and half a multiplying one, so
     lemon and cobalt make green, white lifts and black sinks. Returns linear
     RGB, or null for an empty pot. */
  function mix(paints, counts) {
    var total = 0, i, c;
    for (i = 0; i < counts.length; i++) total += counts[i];
    if (!total) return null;
    var out = [0, 0, 0];
    for (c = 0; c < 3; c++) {
      var sum = 0, log = 0;
      for (i = 0; i < counts.length; i++) {
        if (!counts[i]) continue;
        var v = paints[i].lin[c];
        sum += v * counts[i]; log += Math.log(Math.max(v, 0.002)) * counts[i];
      }
      out[c] = (sum / total + Math.exp(log / total)) / 2;
    }
    return out;
  }

  function oklab(lin) {
    var l = Math.cbrt(0.4122214708 * lin[0] + 0.5363325363 * lin[1] + 0.0514459929 * lin[2]);
    var m = Math.cbrt(0.2119034982 * lin[0] + 0.6806995451 * lin[1] + 0.1073969566 * lin[2]);
    var s = Math.cbrt(0.0883024619 * lin[0] + 0.2817188376 * lin[1] + 0.6299787005 * lin[2]);
    return [0.2104542553 * l + 0.7936177850 * m - 0.0040720468 * s,
            1.9779984951 * l - 2.4285922050 * m + 0.4505937099 * s,
            0.0259040371 * l + 0.7827717662 * m - 0.8086757660 * s];
  }
  function apart(a, b) {                        // how different two colours look; about 0.02 is just visible
    var x = oklab(a), y = oklab(b);
    return Math.sqrt((x[0] - y[0]) * (x[0] - y[0]) + (x[1] - y[1]) * (x[1] - y[1]) + (x[2] - y[2]) * (x[2] - y[2]));
  }
  function same(counts, recipe) {               // the same proportions, whatever the amount
    var k = -1, i;
    for (i = 0; i < recipe.length; i++) if (recipe[i]) { k = i; break; }
    if (!counts[k]) return false;
    for (i = 0; i < recipe.length; i++) if (counts[i] * recipe[k] !== recipe[i] * counts[k]) return false;
    return true;
  }
  function gcd(a, b) { return b ? gcd(b, a % b) : a; }

  function attempt(seed) {
    var r = rng(seed), pick = PAINTS.map(function (p, i) { return i; }), i;
    for (i = pick.length - 1; i > 0; i--) { var j = (r() * (i + 1)) | 0, t = pick[i]; pick[i] = pick[j]; pick[j] = t; }
    var paints = pick.slice(0, 4).sort(function (a, b) { return a - b; })
      .map(function (n) { return { name: PAINTS[n].name, hex: PAINTS[n].hex, lin: toLinear(PAINTS[n].hex) }; });

    var total = 4 + ((r() * 4) | 0), kinds = 2 + ((r() * 2) | 0), recipe = [0, 0, 0, 0];
    var which = [0, 1, 2, 3];                   // a real shuffle: sorting on random answers differs between browsers
    for (i = 3; i > 0; i--) { var k = (r() * (i + 1)) | 0, tmp = which[i]; which[i] = which[k]; which[k] = tmp; }
    which = which.slice(0, kinds);
    which.forEach(function (w) { recipe[w] = 1; });
    for (i = kinds; i < total; i++) recipe[which[(r() * kinds) | 0]]++;
    var g = recipe.reduce(gcd);
    if (g !== 1 || Math.max.apply(null, recipe) > 4) return null;

    var target = mix(paints, recipe), c = [0, 0, 0, 0];
    for (i = 0; i < 4; i++) { var one = [0, 0, 0, 0]; one[i] = 1; if (apart(target, mix(paints, one)) < 0.09) return null; }
    // no other small recipe may land on the same colour: a bigger potful can
    // drift close, but only the right proportions count as a match
    var cap = total + 1;
    for (c[0] = 0; c[0] <= cap; c[0]++) for (c[1] = 0; c[0] + c[1] <= cap; c[1]++)
      for (c[2] = 0; c[0] + c[1] + c[2] <= cap; c[2]++) for (c[3] = 0; c[0] + c[1] + c[2] + c[3] <= cap; c[3]++) {
        if (c[0] + c[1] + c[2] + c[3] === 0 || same(c, recipe)) continue;
        if (apart(target, mix(paints, c)) < 0.015) return null;
      }
    return { paints: paints, recipe: recipe, total: total, target: target, targetHex: toHex(target) };
  }

  function generate(day) {
    for (var nonce = 0; nonce < 200; nonce++) {
      var p = attempt((Math.imul(day, 2654435761) ^ Math.imul(nonce + 1, 2246822519) ^ 0x3119) >>> 0);
      if (p) { p.day = day; return p; }
    }
    return null;
  }

  var api = { POT: POT, PAINTS: PAINTS, generate: generate, mix: mix, toHex: toHex, apart: apart, same: same };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.MIX = api;
})(this);
