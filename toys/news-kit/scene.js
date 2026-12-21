/* News kit scenes: a small animated picture of the mechanism, above the readout.
 *
 * model() can return a `scene` next to its charts. A scene is places (a store, a port, a home, a server…) and
 * flows of little things moving between them (people, agents, boxes, coins). Counts, price tags and colours come
 * from the model, so the picture changes as the sliders move.
 *
 *   scene: {
 *     places: [{ id: 'port', kind: 'ship', x: .1, y: .5, label: 'Imports', tag: '$40', note: 'Shown when tapped' }],
 *     flows:  [{ from: 'port', to: 'store', who: 'box', n: 4, travel: 3 }]
 *   }
 *
 * Place kinds: store, home, ship, gate, shelf, factory, server, bank, box. x and y are 0 to 1 across the scene.
 * `nx` and `ny` place it on a phone (under 480px wide): give them when the scene needs a second row to fit, and the
 * phone gets a taller scene. `tag` is a price tag: a string, or a list that changes every few seconds ({ text, value, sale }), which is how
 * random sales look. `badge` is a small count in the corner ("+15").
 * Flow `who`: person, bot, box, coin, dot. A box flow can carry `top` (0 to 1.5): an added cost stacked on each
 * box, as a share of the box, in `topColor` (ember by default). A tariff is the obvious one. `n` is how many are on the way at once, `travel` the seconds a trip
 * takes. `to` (and `from`) is an id, a list of ids or { id, w } weights, or { cheapest: [ids] }: the place whose
 * tag is lowest when the trip starts.
 *
 * Everything is a pure function of time on a 6-second loop, so the same inputs always draw the same frame, and a
 * recording loops without a seam. Under reduced motion the scene is one still frame.
 */
(function (root) {
  'use strict';

  var LOOP = 6;
  var TOKENS = ['ground', 'raised', 'sunk', 'ink', 'muted', 'line', 'edge', 'ember', 'on-ember', 'olive', 'moss', 'straw', 'slate', 'note', 'ok'];

  function hash(a, b) {
    var x = Math.imul((a | 0) ^ 0x9e3779b9, 0x85ebca6b) ^ Math.imul((b | 0) + 0x632be5ab, 0xc2b2ae35);
    x ^= x >>> 15; x = Math.imul(x, 0x2c1b3c6d); x ^= x >>> 12; x = Math.imul(x, 0x297a2d39); x ^= x >>> 15;
    return (x >>> 0) / 4294967296;
  }
  function frac(x) { return x - Math.floor(x); }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }

  /* Resolve the CSS tokens (which use light-dark()) to real colours for the canvas. */
  function palette(el) {
    var probe = document.createElement('span');
    probe.style.display = 'none';
    el.appendChild(probe);
    var cs, p = {};
    TOKENS.forEach(function (t) { probe.style.color = 'var(--' + t + ')'; p[t] = getComputedStyle(probe).color; });
    cs = getComputedStyle(el);
    p.display = cs.getPropertyValue('--font-display').trim() || 'system-ui, sans-serif';
    p.text = cs.getPropertyValue('--font-text').trim() || 'system-ui, sans-serif';
    p.mono = cs.getPropertyValue('--font-mono').trim() || 'ui-monospace, monospace';
    el.removeChild(probe);
    return p;
  }
  function col(p, c, fallback) {
    if (!c) return p[fallback];
    var m = /^var\(--([\w-]+)\)$/.exec(c);
    return m ? (p[m[1]] || p[fallback]) : c;
  }

  function rrect(g, x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2);
    g.beginPath();
    g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r);
    g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath();
  }

  /* ---------- the tag a place shows at time t ---------- */

  function tags(place) {
    var t = place.tag;
    if (t == null) return null;
    return (Array.isArray(t) ? t : [t]).map(function (x) {
      if (typeof x !== 'object') x = { text: String(x) };
      if (x.value == null) x.value = parseFloat(String(x.text).replace(/[^0-9.\-]/g, ''));
      return x;
    });
  }
  function tagAt(list, t) {
    if (!list) return null;
    var seg = LOOP / list.length;
    return list[Math.floor((((t % LOOP) + LOOP) % LOOP) / seg) % list.length];
  }

  /* ---------- places ---------- */

  var PLACES = {
    store: function (g, p, x, y, s, pl) {
      var w = s * 1.15, h = s * .8, x0 = x - w / 2, y0 = y - h / 2 + s * .12, c = col(p, pl.color, 'ember');
      rrect(g, x0, y0, w, h, s * .06); g.fillStyle = p.raised; g.fill(); g.lineWidth = Math.max(1, s * .035); g.strokeStyle = p.edge; g.stroke();
      g.fillStyle = p.sunk; rrect(g, x - s * .14, y0 + h * .38, s * .28, h * .62, s * .03); g.fill();
      g.fillStyle = p.straw; g.globalAlpha = .7; rrect(g, x0 + w * .1, y0 + h * .38, w * .22, h * .3, s * .02); g.fill();
      rrect(g, x0 + w * .68, y0 + h * .38, w * .22, h * .3, s * .02); g.fill(); g.globalAlpha = 1;
      var ay = y0 - s * .12, ah = s * .22, stripes = 5, sw = (w + s * .1) / stripes;
      for (var i = 0; i < stripes; i++) {
        var sx = x0 - s * .05 + i * sw;
        g.fillStyle = i % 2 ? p.raised : c;
        g.beginPath(); g.moveTo(sx, ay); g.lineTo(sx + sw, ay); g.lineTo(sx + sw, ay + ah);
        g.arc(sx + sw / 2, ay + ah, sw / 2, 0, Math.PI); g.closePath(); g.fill();
      }
      g.strokeStyle = p.edge; g.lineWidth = Math.max(1, s * .03); g.strokeRect(x0 - s * .05, ay, w + s * .1, ah);
    },
    home: function (g, p, x, y, s, pl) {
      var w = s * .8, h = s * .55, x0 = x - w / 2, y0 = y - h / 2 + s * .2;
      g.fillStyle = p.raised; g.strokeStyle = p.edge; g.lineWidth = Math.max(1, s * .035);
      g.fillRect(x0, y0, w, h); g.strokeRect(x0, y0, w, h);
      g.fillStyle = col(p, pl.color, 'moss'); g.beginPath(); g.moveTo(x0 - s * .1, y0 + 1); g.lineTo(x, y0 - s * .38); g.lineTo(x0 + w + s * .1, y0 + 1); g.closePath(); g.fill();
      g.fillStyle = p.sunk; g.fillRect(x - s * .09, y0 + h * .45, s * .18, h * .55);
      g.fillStyle = p.straw; g.fillRect(x0 + w * .12, y0 + h * .25, w * .2, h * .28);
    },
    ship: function (g, p, x, y, s, pl, t) {
      var bob = Math.sin(t * 2 * Math.PI / 3) * s * .03, w = s * 1.3, base = y + s * .3 + bob;
      var colors = [p.ember, p.olive, p.straw, p.note, p.ember, p.slate];
      for (var r = 0; r < 2; r++) for (var i = 0; i < 4 - r; i++) {
        g.fillStyle = colors[(i + r * 3) % colors.length];
        g.fillRect(x - w * .36 + i * w * .19 + r * w * .09, base - s * .32 - r * s * .2, w * .18, s * .18);
      }
      g.fillStyle = col(p, pl.color, 'slate');
      g.beginPath(); g.moveTo(x - w / 2, base - s * .14); g.lineTo(x + w / 2, base - s * .14); g.lineTo(x + w * .38, base + s * .1); g.lineTo(x - w * .42, base + s * .1); g.closePath(); g.fill();
      g.strokeStyle = p.note; g.lineWidth = Math.max(1, s * .04); g.beginPath();
      for (var k = 0; k <= 24; k++) { var wx = x - w * .65 + k * w * 1.3 / 24; g[k ? 'lineTo' : 'moveTo'](wx, base + s * .14 + Math.sin(k * 1.3 + t * 3) * s * .03); }
      g.stroke();
    },
    gate: function (g, p, x, y, s, pl, t) {
      var bw = s * .38, bh = s * .55, x0 = x - s * .42, y0 = y - bh / 2 + s * .1;
      g.fillStyle = p.raised; g.strokeStyle = p.edge; g.lineWidth = Math.max(1, s * .035);
      rrect(g, x0, y0, bw, bh, s * .05); g.fill(); g.stroke();
      g.fillStyle = col(p, pl.color, 'ember'); g.fillRect(x0, y0, bw, bh * .22);
      g.fillStyle = p.straw; g.fillRect(x0 + bw * .2, y0 + bh * .36, bw * .6, bh * .26);
      var lift = .5 + .5 * Math.sin(t * 2 * Math.PI / 2), ang = -lift * .9, px = x0 + bw, py = y0 + bh * .55, len = s * .85;
      g.save(); g.translate(px, py); g.rotate(ang);
      for (var i = 0; i < 6; i++) { g.fillStyle = i % 2 ? p.raised : p.ember; g.fillRect(i * len / 6, -s * .045, len / 6, s * .09); }
      g.restore();
    },
    shelf: function (g, p, x, y, s, pl) {
      var w = s * 1.05, h = s * .9, x0 = x - w / 2, y0 = y - h / 2 + s * .08, colors = [p.ember, p.note, p.olive, p.straw, p.slate];
      g.fillStyle = p.raised; g.strokeStyle = p.edge; g.lineWidth = Math.max(1, s * .035);
      rrect(g, x0, y0, w, h, s * .04); g.fill(); g.stroke();
      for (var r = 0; r < 3; r++) {
        var sy = y0 + h * (r + 1) / 3 - s * .03;
        g.fillStyle = p.edge; g.fillRect(x0 + s * .04, sy, w - s * .08, s * .03);
        for (var i = 0; i < 4; i++) {
          var ih = s * (.12 + .08 * hash(r * 7 + i, 3));
          g.fillStyle = colors[(r * 4 + i) % colors.length];
          g.fillRect(x0 + s * .08 + i * (w - s * .16) / 4, sy - ih, (w - s * .16) / 4 - s * .04, ih);
        }
      }
    },
    factory: function (g, p, x, y, s, pl, t) {
      var w = s * 1.1, h = s * .5, x0 = x - w / 2, y0 = y - h / 2 + s * .2;
      for (var k = 0; k < 3; k++) {
        var u = frac(t / 2.2 + k / 3);
        g.globalAlpha = (1 - u) * .5; g.fillStyle = p.muted;
        g.beginPath(); g.arc(x0 + w * .8 + u * s * .2, y0 - s * .45 - u * s * .4, s * (.06 + u * .1), 0, 7); g.fill();
      }
      g.globalAlpha = 1;
      g.fillStyle = p.edge; g.fillRect(x0 + w * .72, y0 - s * .45, s * .13, s * .5);
      g.fillStyle = col(p, pl.color, 'olive'); g.beginPath(); g.moveTo(x0, y0);
      for (var i = 0; i < 3; i++) { g.lineTo(x0 + w * i / 3, y0 - s * .2); g.lineTo(x0 + w * (i + 1) / 3, y0); }
      g.closePath(); g.fill();
      g.fillStyle = p.raised; g.strokeStyle = p.edge; g.lineWidth = Math.max(1, s * .035); g.fillRect(x0, y0, w, h); g.strokeRect(x0, y0, w, h);
      g.fillStyle = p.straw; for (var j = 0; j < 3; j++) g.fillRect(x0 + w * (.1 + j * .3), y0 + h * .3, w * .18, h * .3);
    },
    server: function (g, p, x, y, s, pl, t) {
      var w = s * .62, h = s * .95, x0 = x - w / 2, y0 = y - h / 2 + s * .05;
      rrect(g, x0, y0, w, h, s * .06); g.fillStyle = col(p, pl.color, 'slate'); g.fill();
      for (var r = 0; r < 4; r++) {
        var ry = y0 + s * .08 + r * (h - s * .12) / 4;
        g.fillStyle = p.edge; g.fillRect(x0 + s * .06, ry, w - s * .12, (h - s * .12) / 4 - s * .05);
        for (var i = 0; i < 3; i++) {
          g.fillStyle = hash(r * 3 + i, Math.floor(t * 5)) > .45 ? (i ? p.ok : p.ember) : p.sunk;
          g.beginPath(); g.arc(x0 + s * .14 + i * s * .1, ry + s * .07, s * .028, 0, 7); g.fill();
        }
      }
    },
    bank: function (g, p, x, y, s, pl) {
      var w = s * 1.05, x0 = x - w / 2, top = y - s * .2, bot = y + s * .38;
      g.fillStyle = col(p, pl.color, 'note'); g.beginPath(); g.moveTo(x0 - s * .05, top); g.lineTo(x, top - s * .3); g.lineTo(x0 + w + s * .05, top); g.closePath(); g.fill();
      g.fillStyle = p.raised; g.strokeStyle = p.edge; g.lineWidth = Math.max(1, s * .03);
      for (var i = 0; i < 4; i++) { var cx = x0 + s * .08 + i * (w - s * .16) / 3; g.fillRect(cx - s * .06, top + s * .04, s * .12, bot - top - s * .1); g.strokeRect(cx - s * .06, top + s * .04, s * .12, bot - top - s * .1); }
      g.fillStyle = p.edge; g.fillRect(x0 - s * .05, bot - s * .06, w + s * .1, s * .08);
    },
    box: function (g, p, x, y, s, pl) {
      rrect(g, x - s * .5, y - s * .35, s, s * .7, s * .1); g.fillStyle = col(p, pl.color, 'raised'); g.fill();
      g.strokeStyle = p.edge; g.lineWidth = Math.max(1, s * .035); g.stroke();
    }
  };

  /* ---------- things that move ---------- */

  var WHO = {
    person: function (g, p, x, y, s, c, t, k) {
      var bob = Math.abs(Math.sin(t * 9 + k)) * s * .05;
      g.fillStyle = c;
      g.beginPath(); g.arc(x, y - s * .5 - bob, s * .13, 0, 7); g.fill();
      rrect(g, x - s * .13, y - s * .36 - bob, s * .26, s * .34, s * .1); g.fill();
      g.fillRect(x - s * .1 + Math.sin(t * 9 + k) * s * .04, y - s * .06 - bob, s * .07, s * .08 + bob);
      g.fillRect(x + s * .03 - Math.sin(t * 9 + k) * s * .04, y - s * .06 - bob, s * .07, s * .08 + bob);
    },
    bot: function (g, p, x, y, s, c, t, k) {
      var hov = Math.sin(t * 6 + k * 1.7) * s * .05, by = y - s * .42 + hov;
      g.fillStyle = p.line; g.beginPath(); g.ellipse(x, y, s * .16, s * .04, 0, 0, 7); g.fill();
      g.strokeStyle = c; g.lineWidth = Math.max(1, s * .04);
      g.beginPath(); g.moveTo(x, by - s * .17); g.lineTo(x, by - s * .28); g.stroke();
      g.fillStyle = c; g.beginPath(); g.arc(x, by - s * .3, s * .05, 0, 7); g.fill();
      rrect(g, x - s * .18, by - s * .17, s * .36, s * .3, s * .08); g.fill();
      g.fillStyle = p.ground;
      g.beginPath(); g.arc(x - s * .07, by - s * .03, s * .045, 0, 7); g.arc(x + s * .07, by - s * .03, s * .045, 0, 7); g.fill();
    },
    box: function (g, p, x, y, s, c, t, k, f) {
      var bh = s * .28, top = f && f.top ? clamp(f.top, 0, 1.5) * bh : 0;
      g.fillStyle = c; g.fillRect(x - s * .2, y - bh - 2, s * .4, bh);
      g.strokeStyle = p.edge; g.lineWidth = Math.max(1, s * .03); g.strokeRect(x - s * .2, y - bh - 2, s * .4, bh);
      if (top) {                                  // an added cost riding on the box, to scale (f.top × the box)
        g.fillStyle = col(p, f.topColor, 'ember'); g.fillRect(x - s * .2, y - bh - 2 - top, s * .4, top);
        g.strokeRect(x - s * .2, y - bh - 2 - top, s * .4, top);
      }
    },
    coin: function (g, p, x, y, s, c, t, k) {
      var spin = Math.abs(Math.cos(t * 5 + k));
      g.fillStyle = c; g.strokeStyle = p.moss; g.lineWidth = Math.max(1, s * .03);
      g.beginPath(); g.ellipse(x, y - s * .25, s * .14 * (.3 + .7 * spin), s * .14, 0, 0, 7); g.fill(); g.stroke();
    },
    dot: function (g, p, x, y, s, c) { g.fillStyle = c; g.beginPath(); g.arc(x, y - s * .15, s * .1, 0, 7); g.fill(); }
  };
  var WHO_COLOR = { person: 'note', bot: 'ember', box: 'olive', coin: 'straw', dot: 'ink' };

  function targets(spec) {
    if (spec == null) return [];
    if (typeof spec === 'string') return [{ id: spec, w: 1 }];
    if (spec.cheapest) return { cheapest: spec.cheapest };
    return spec.map(function (x) { return typeof x === 'string' ? { id: x, w: 1 } : { id: x.id, w: x.w == null ? 1 : x.w }; });
  }
  function pick(list, r) {
    var sum = 0, i;
    for (i = 0; i < list.length; i++) sum += Math.max(0, list[i].w);
    if (!sum) return list[0] && list[0].id;
    r *= sum;
    for (i = 0; i < list.length; i++) { r -= Math.max(0, list[i].w); if (r < 0) return list[i].id; }
    return list[list.length - 1].id;
  }

  /* ---------- one frame ---------- */

  /* Draws spec into a w × h box at (ox, oy). Returns where each place landed, for tapping. */
  function draw(g, p, spec, ox, oy, w, h, t, opts) {
    opts = opts || {};
    var s = clamp(Math.min(w / 520, h / 230), .6, 1.6) * 56;
    var padX = s * .9, padT = s * 1.05, padB = s * .75;
    var at = {}, list = spec.places || [];
    list.forEach(function (pl) {
      var px = opts.narrow && pl.nx != null ? pl.nx : pl.x, py = opts.narrow && pl.ny != null ? pl.ny : pl.y;
      at[pl.id] = { x: ox + padX + clamp(px, 0, 1) * (w - 2 * padX), y: oy + padT + clamp(py, 0, 1) * (h - padT - padB), pl: pl, tags: tags(pl) };
    });

    g.save();
    g.strokeStyle = p.line; g.lineWidth = 1; g.setLineDash([2, 6]);
    g.beginPath(); g.moveTo(ox + s * .3, oy + h - s * .25); g.lineTo(ox + w - s * .3, oy + h - s * .25); g.stroke();
    g.setLineDash([]);

    list.forEach(function (pl) {
      var a = at[pl.id];
      if (opts.selected === pl.id) {
        g.fillStyle = p.straw; g.globalAlpha = .35; g.beginPath(); g.ellipse(a.x, a.y + s * .1, s * .9, s * .7, 0, 0, 7); g.fill(); g.globalAlpha = 1;
      }
      (PLACES[pl.kind] || PLACES.box)(g, p, a.x, a.y, s * (pl.size || 1), pl, t);
      if (pl.label) {
        g.fillStyle = p.muted; g.font = '600 ' + Math.max(10, Math.round(s * .25)) + 'px ' + p.mono; g.textAlign = 'center';
        g.textBaseline = pl.labelAbove ? 'bottom' : 'top';      // labelAbove: for a place up top, clear of the tags below it
        var half = g.measureText(pl.label).width / 2 + 4;
        g.fillText(pl.label, clamp(a.x, ox + half, ox + w - half), pl.labelAbove ? Math.max(oy + s * .3, a.y - s * (pl.size || 1) * .62) : a.y + s * (pl.size || 1) * .58);
      }
      if (pl.badge) {
        var bx = a.x + s * .6, by = a.y - s * .25, bt = String(pl.badge);
        g.font = '700 ' + Math.round(s * .24) + 'px ' + p.mono;
        var bw = Math.max(s * .42, g.measureText(bt).width + s * .2);
        rrect(g, bx - bw / 2, by - s * .17, bw, s * .34, s * .17); g.fillStyle = p.ink; g.fill();
        g.fillStyle = p.ground; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(bt, bx, by + 1);
      }
    });

    (spec.flows || []).forEach(function (f, fi) {
      var n = Math.round(clamp(f.n || 0, 0, 60));
      if (!n) return;
      var travel = f.travel || 3, m = Math.max(1, Math.round(LOOP / travel)), T = LOOP / m;
      var from = targets(f.from), to = targets(f.to), c = col(p, f.color, WHO_COLOR[f.who] || 'ink');
      var drawWho = WHO[f.who] || WHO.dot, ws = s * (f.size || .8);
      for (var k = 0; k < n; k++) {
        var raw = t / T + k / n + hash(k, fi * 31 + 7) * .6 / n, cyc = ((Math.floor(raw) % m) + m) % m, u = frac(raw);
        var r1 = hash(k * 13 + cyc, fi * 97 + 1), r2 = hash(k * 17 + cyc, fi * 53 + 2);
        var aId = from.cheapest ? from.cheapest[0] : pick(from, r1), bId;
        if (to.cheapest) {
          var start = t - u * T, best = null, bv = Infinity;
          to.cheapest.forEach(function (id) {
            var tg = at[id] && tagAt(at[id].tags, start);
            var v = tg ? tg.value : Infinity;
            if (v < bv - 1e-9 || (Math.abs(v - bv) < 1e-9 && r2 < .5)) { bv = v; best = id; }
          });
          bId = best;
        } else bId = pick(to, r2);
        var A = at[aId], B = at[bId];
        if (!A || !B) continue;
        var lane = (hash(k, fi + 400) - .5) * s * .5;
        var ax = A.x, ay = A.y + s * .45 + lane * .4, bx = B.x, by = B.y + s * .45 + lane * .4;
        var dx = bx - ax, dy = by - ay, len = Math.hypot(dx, dy) || 1;
        var arc = (f.arc == null ? .12 : f.arc) * len, cx = (ax + bx) / 2 - dy / len * arc, cy = (ay + by) / 2 + dx / len * arc;
        var e = f.who === 'bot' ? u * u * (3 - 2 * u) : u;
        var x = (1 - e) * (1 - e) * ax + 2 * (1 - e) * e * cx + e * e * bx;
        var y = (1 - e) * (1 - e) * ay + 2 * (1 - e) * e * cy + e * e * by;
        g.globalAlpha = clamp(Math.min(u, 1 - u) / .07, 0, 1);
        drawWho(g, p, x, y, ws, c, t, k, f);
      }
      g.globalAlpha = 1;
    });

    list.forEach(function (pl) {
      var a = at[pl.id], tg = tagAt(a.tags, t);
      if (!tg) return;
      var sz = s * (pl.size || 1), tx = a.x, ty = a.y - sz * .78;
      g.font = '700 ' + Math.max(11, Math.round(s * .3)) + 'px ' + p.mono;
      var tw = g.measureText(tg.text).width + s * .3, th = s * .44;
      g.strokeStyle = p.edge; g.lineWidth = 1; g.beginPath(); g.moveTo(tx, ty + th / 2); g.lineTo(tx, a.y - sz * .3); g.stroke();
      var bx = clamp(tx, ox + tw / 2 + 4, ox + w - tw / 2 - 4);     // keep the tag inside the scene; its string stays on the place
      g.save(); g.translate(bx, ty); g.rotate(Math.sin(t * 2 + tx) * .04);
      rrect(g, -tw / 2, -th / 2, tw, th, s * .08);
      g.fillStyle = tg.sale ? p.ember : p.raised; g.fill(); g.strokeStyle = tg.sale ? p.ember : p.edge; g.stroke();
      g.fillStyle = tg.sale ? p['on-ember'] : p.ink; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(tg.text, 0, 1);
      g.restore();
    });
    g.restore();
    return at;
  }

  /* ---------- the live scene in the page ---------- */

  function Scene(host) {
    var self = this;
    this.host = host;
    this.canvas = document.createElement('canvas');
    this.canvas.className = 'nk-scene__canvas';
    this.caption = document.createElement('p');
    this.caption.className = 'small muted nk-scene__caption';
    this.el = document.createElement('figure');
    this.el.className = 'nk-scene';
    this.el.append(this.canvas, this.caption);
    this.spec = null; this.selected = null; this.at = {}; this.visible = true; this.raf = 0;
    this.reduced = root.matchMedia && root.matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.t0 = performance.now();
    this.canvas.addEventListener('click', function (e) {
      var r = self.canvas.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top, best = null, bd = Infinity;
      Object.keys(self.at).forEach(function (id) { var a = self.at[id], d = Math.hypot(a.x - x, a.y - y); if (d < bd) { bd = d; best = id; } });
      self.selected = bd < 70 && best !== self.selected ? best : null;
      self.note(); self.frame();
    });
    if ('IntersectionObserver' in root) new IntersectionObserver(function (es) { self.visible = es[0].isIntersecting; self.loop(); }).observe(this.el);
    if (root.matchMedia) root.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', function () { self.pal = null; self.frame(); });
    root.addEventListener('resize', function () { self.frame(); });
    document.addEventListener('visibilitychange', function () { self.loop(); });
    if (document.fonts) document.fonts.ready.then(function () { self.frame(); });
  }
  Scene.prototype.set = function (spec) {
    this.spec = spec;
    this.el.hidden = !spec;
    if (!spec) return;
    if (this.selected && !(spec.places || []).some(function (pl) { return pl.id === this.selected; }, this)) this.selected = null;
    this.note(); this.frame(); this.loop();
  };
  Scene.prototype.note = function () {
    var s = this.spec, sel = this.selected, pl = s && (s.places || []).filter(function (x) { return x.id === sel; })[0];
    this.caption.textContent = pl ? (pl.label ? pl.label + ': ' : '') + (pl.note || '') : (s && s.caption) || 'Tap a place to see what it does.';
  };
  Scene.prototype.time = function () { return this.reduced ? 1.7 : (performance.now() - this.t0) / 1000; };
  Scene.prototype.frame = function () {
    if (!this.spec) return;
    var c = this.canvas, w = c.clientWidth || 600, dpr = root.devicePixelRatio || 1;
    var narrow = w < 480 && (this.spec.places || []).some(function (pl) { return pl.nx != null || pl.ny != null; });
    var h = Math.round(narrow ? clamp(w * .82, 250, 340) : clamp(w * .36, 210, 300));
    c.style.height = h + 'px';
    if (c.width !== Math.round(w * dpr) || c.height !== Math.round(h * dpr)) { c.width = Math.round(w * dpr); c.height = Math.round(h * dpr); }
    if (!this.pal) this.pal = palette(this.host);
    var g = c.getContext('2d');
    g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, w, h);
    this.at = draw(g, this.pal, this.spec, 0, 0, w, h, this.time(), { selected: this.selected, narrow: narrow });
  };
  Scene.prototype.loop = function () {
    var self = this;
    if (this.reduced || !this.visible || this.raf) return;
    (function tick() {
      if (!self.visible || document.hidden) { self.raf = 0; return; }
      self.frame(); self.raf = requestAnimationFrame(tick);
    })();
  };

  /* ---------- share card: a 1200 × 630 frame of the toy, for images and clips ---------- */

  function wrap(g, text, maxW, maxLines) {
    var words = String(text || '').split(/\s+/), lines = [], line = '';
    words.forEach(function (wd) {
      var tryL = line ? line + ' ' + wd : wd;
      if (g.measureText(tryL).width > maxW && line) { lines.push(line); line = wd; } else line = tryL;
    });
    if (line) lines.push(line);
    if (lines.length > maxLines) { lines = lines.slice(0, maxLines); lines[maxLines - 1] = lines[maxLines - 1].replace(/\s*\S*$/, '') + '…'; }
    return lines;
  }

  /* info: { question, readout, numbers: [{ label, text }], site }. Draws into canvas c (1200 × 630 unless set). */
  function card(c, p, spec, info, t) {
    var W = c.width, H = c.height, g = c.getContext('2d'), m = 56;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.fillStyle = p.ground; g.fillRect(0, 0, W, H);
    g.fillStyle = p.ember; g.fillRect(0, 0, W, 10);
    g.textBaseline = 'alphabetic'; g.textAlign = 'left';
    g.fillStyle = p.muted; g.font = '600 20px ' + p.mono;
    g.fillText((info.site || 'joshbaltzell.com').toUpperCase() + '  ·  A TOY FROM THE NEWS', m, 62);
    g.fillStyle = p.ink; g.font = '800 46px ' + p.display;
    var q = wrap(g, info.question, W - 2 * m, 2);
    q.forEach(function (l, i) { g.fillText(l, m, 116 + i * 52); });
    var nums = (info.numbers || []).slice(0, 3), nw = nums.length ? 250 : 0;
    var sy = 116 + q.length * 52 - 18, sh = H - sy - 100, sw = W - 2 * m - (nw ? nw + 24 : 0);
    rrect(g, m - 16, sy, sw + 32, sh, 14); g.fillStyle = p.raised; g.fill(); g.strokeStyle = p.line; g.lineWidth = 2; g.stroke();
    if (spec) draw(g, p, spec, m, sy + 6, sw, sh - 10, t);
    var ny = sy + 6, step = (sh - 6) / Math.max(1, nums.length);
    nums.forEach(function (n) {
      var x = W - m - nw + 16;
      g.font = '500 17px ' + p.text;
      var lab = wrap(g, n.label, nw - 22, 2);
      g.fillStyle = p.ember; g.fillRect(x, ny + 4, 5, lab.length * 21 + 42);
      g.fillStyle = p.muted; lab.forEach(function (l, k) { g.fillText(l, x + 16, ny + 20 + k * 21); });
      g.fillStyle = p.ink; g.font = '700 32px ' + p.mono; g.fillText(n.text, x + 16, ny + 20 + lab.length * 21 + 22);
      ny += step;
    });
    g.fillStyle = p.ink; g.font = '600 24px ' + p.text;
    wrap(g, String(info.readout || '').split(/(?<=[.!?])\s/)[0], W - 2 * m, 2).forEach(function (l, i) { g.fillText(l, m, sy + sh + 40 + i * 31); });
    return c;
  }

  root.NewsKitScene = { Scene: Scene, draw: draw, card: card, palette: palette, LOOP: LOOP };
})(window);
