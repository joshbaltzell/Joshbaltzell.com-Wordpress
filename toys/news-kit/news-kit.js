/* News kit: one pattern for toys that explain the mechanism under a news story.
 *
 * A toy is a definition object passed to NewsKit.toy(). The kit draws everything around the model:
 *   question, hook and as-of date · inputs (sliders and choices) with a marker at the real-world value ·
 *   presets and Reset · a one-line live readout · headline numbers · charts · Pin as A to compare a scenario ·
 *   a link to this exact scenario (state in the address) · the assumptions table (sourced or assumed) ·
 *   limits · sources.
 *
 * The toy writes only model(values, kit), which returns { readout, numbers, charts }. A calculator computes
 * them directly; a time-step or agent simulation loops inside model() and returns series. Same output either way.
 *
 * A model can also return `scene` (scene.js): places and little things moving between them, drawn live above the
 * readout. The same picture makes the share image and the looping clip (Save image, Record a clip, clip.mjs).
 *
 * Chart types: line (series over x, optional log scale), stack (one bar split into parts: "who pays"),
 * bars (one value per category), hist (counts in bins, for agent simulations).
 *
 * See README.md for the definition fields and the build steps.
 */
(function (root) {
  'use strict';
  root.NewsKit = root.NewsKit || {};

  var COLORS = ['var(--ember)', 'var(--note)', 'var(--olive)', 'var(--straw)', 'var(--muted)', 'var(--slate)'];
  var SVGNS = 'http://www.w3.org/2000/svg';

  function h(tag, attrs, kids) {
    var el = document.createElement(tag);
    for (var k in attrs || {}) {
      if (attrs[k] == null || attrs[k] === false) continue;
      if (k === 'text') el.textContent = attrs[k];
      else if (k === 'html') el.innerHTML = attrs[k];
      else if (k.slice(0, 2) === 'on') el.addEventListener(k.slice(2), attrs[k]);
      else el.setAttribute(k, attrs[k] === true ? '' : attrs[k]);
    }
    (kids || []).forEach(function (c) { if (c != null) el.appendChild(typeof c === 'string' ? document.createTextNode(c) : c); });
    return el;
  }
  function s(tag, attrs) {
    var el = document.createElementNS(SVGNS, tag);
    for (var k in attrs) el.setAttribute(k, attrs[k]);
    return el;
  }

  /* Number formatting used by the readouts and charts. */
  function fmt(v, unit, digits) {
    if (v == null || !isFinite(v)) return '–';
    var d = digits != null ? digits : (Math.abs(v) >= 100 ? 0 : Math.abs(v) >= 10 ? 1 : 2);
    var n = Math.abs(v) >= 1e9 ? (v / 1e9).toFixed(1) + 'B' : Math.abs(v) >= 1e6 ? (v / 1e6).toFixed(1) + 'M' :
      v.toLocaleString('en-US', { minimumFractionDigits: unit === '$' && d > 0 && Math.abs(v) < 1000 && v !== Math.round(v) ? d : 0, maximumFractionDigits: d });
    if (!unit) return n;
    if (unit === '$') return (v < 0 ? '−$' + n.replace('-', '') : '$' + n);
    if (unit === '%' || unit === '×') return n + unit;
    return n + ' ' + unit;
  }

  /* Seeded random numbers, so an agent simulation gives the same result for the same inputs. */
  function rng(seed) {
    var a = seed >>> 0 || 1;
    return function () { a |= 0; a = a + 0x6D2B79F5 | 0; var t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  }
  function normal(r) { var u = 1 - r(), v = r(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); }

  var kitApi = {
    fmt: fmt,
    rng: rng,
    normal: normal,
    range: function (n, f) { var out = []; for (var i = 0; i < n; i++) out.push(f ? f(i) : i); return out; },
    clamp: function (v, a, b) { return Math.max(a, Math.min(b, v)); },
    /* 0 → 1 smoothly, half done at `mid`; for effects that phase in. */
    phase: function (t, mid, width) { return 1 / (1 + Math.exp(-(t - mid) / (width || 1))); },
    /* 0 → 1, fast at first; for effects that arrive with a lag of about `lag`. */
    settle: function (t, lag) { return t <= 0 ? 0 : 1 - Math.exp(-t / lag); }
  };

  /* ---------- charts (SVG, sized by viewBox, coloured by CSS variables) ---------- */

  var W = 640, H = 260, PAD = { l: 52, r: 16, t: 14, b: 34 };

  function niceTicks(lo, hi, n) {
    var span = hi - lo || 1, step = Math.pow(10, Math.floor(Math.log10(span / n))), err = span / n / step;
    step *= err >= 7.5 ? 10 : err >= 3 ? 5 : err >= 1.5 ? 2 : 1;
    var out = [];
    for (var v = Math.ceil(lo / step) * step; v <= hi + step * 1e-9; v += step) out.push(+v.toFixed(10));
    return out;
  }

  function lineChart(c, ghost) {
    var svg = s('svg', { viewBox: '0 0 ' + W + ' ' + H, role: 'img', 'aria-label': c.title || 'Chart' });
    var xs = c.x.values, all = [];
    c.series.forEach(function (se) { all = all.concat(se.values); });
    if (ghost) ghost.series.forEach(function (se) { all = all.concat(se.values); });
    var log = c.y.log;
    if (log) all = all.filter(function (v) { return v > 0; });    // a log axis can't show zero; it starts at the smallest value
    else if (c.y.zero !== false) all.push(0);
    if (!all.length) all = [1];
    var f = log ? function (v) { return Math.log10(Math.max(v, 1e-12)); } : function (v) { return v; };
    var lo = Math.min.apply(null, all.map(f)), hi = Math.max.apply(null, all.map(f));
    if (lo === hi) { hi += 1; }
    var ticks = log ? niceTicks(Math.floor(lo), Math.ceil(hi), 4).filter(function (t) { return t === Math.round(t); }) : niceTicks(lo, hi, 4);
    var tStep = ticks.length > 1 ? Math.abs(ticks[1] - ticks[0]) : 1, tickDigits = log ? Math.max(0, -Math.min.apply(null, ticks)) : tStep >= 1 ? 0 : tStep >= .1 ? 1 : 2;
    if (!log) { lo = Math.min(lo, ticks[0]); hi = Math.max(hi, ticks[ticks.length - 1]); } else { lo = Math.floor(lo); hi = Math.ceil(hi); }
    var X = function (i) { return PAD.l + (W - PAD.l - PAD.r) * (i / Math.max(1, xs.length - 1)); };
    var Y = function (v) { return H - PAD.b - (H - PAD.t - PAD.b) * ((Math.max(f(v), lo) - lo) / (hi - lo)); };
    ticks.forEach(function (t) {
      var v = log ? Math.pow(10, t) : t, y = H - PAD.b - (H - PAD.t - PAD.b) * ((t - lo) / (hi - lo));
      svg.appendChild(s('line', { x1: PAD.l, x2: W - PAD.r, y1: y, y2: y, class: t === 0 && !log ? 'nk-axis' : 'nk-grid' }));
      var tx = s('text', { x: PAD.l - 6, y: y + 4, 'text-anchor': 'end', class: 'nk-tick' }); tx.textContent = fmt(v, c.y.unit, tickDigits); svg.appendChild(tx);
    });
    var every = Math.max(1, Math.ceil(xs.length / (W < 500 ? 5 : 7)));
    xs.forEach(function (x, i) {
      var last = xs.length - 1;
      if (i % every && i !== last) return;
      if (i !== last && last - i < every * .6) return;           // leave room for the last label
      var tx = s('text', { x: X(i), y: H - PAD.b + 18, 'text-anchor': 'middle', class: 'nk-tick' }); tx.textContent = x; svg.appendChild(tx);
    });
    function path(values) { return values.map(function (v, i) { return (i ? 'L' : 'M') + X(i).toFixed(1) + ' ' + Y(v).toFixed(1); }).join(''); }
    if (ghost) ghost.series.forEach(function (se, i) {
      svg.appendChild(s('path', { d: path(se.values), class: 'nk-ghost', style: 'stroke:' + (se.color || COLORS[i % COLORS.length]) }));
    });
    if (c.x.mark != null) {
      /* A marker at one x position: "you are here". */
      var mx = X(c.x.mark);
      svg.appendChild(s('line', { x1: mx, x2: mx, y1: PAD.t, y2: H - PAD.b, class: 'nk-mark' }));
      if (c.x.markLabel) { var ml = s('text', { x: Math.min(mx + 6, W - PAD.r - 4), y: PAD.t + 10, 'text-anchor': mx > W - 120 ? 'end' : 'start', class: 'nk-label nk-mark-label' }); if (mx > W - 120) ml.setAttribute('x', mx - 6); ml.textContent = c.x.markLabel; svg.appendChild(ml); }
    }
    c.series.forEach(function (se, i) {
      svg.appendChild(s('path', { d: path(se.values), class: 'nk-line' + (se.dashed ? ' nk-line--dashed' : ''), style: 'stroke:' + (se.color || COLORS[i % COLORS.length]) }));
    });
    if (c.x.label) { var xl = s('text', { x: W - PAD.r, y: H - 4, 'text-anchor': 'end', class: 'nk-label' }); xl.textContent = c.x.label; svg.appendChild(xl); }
    return svg;
  }

  function stackChart(c, ghost) {
    var rows = [{ label: ghost ? 'Now' : '', parts: c.parts }];
    if (ghost) rows.push({ label: 'A', parts: ghost.parts });
    var total = Math.max.apply(null, rows.map(function (r) { return r.parts.reduce(function (a, p) { return a + Math.max(0, p.value); }, 0); })) || 1;
    var wrap = h('div', { class: 'nk-stack', role: 'img', 'aria-label': (c.title || '') + ': ' + c.parts.map(function (p) { return p.name + ' ' + fmt(p.value, c.unit); }).join(', ') });
    rows.forEach(function (r) {
      var bar = h('div', { class: 'nk-stack__bar' + (r.label === 'A' ? ' is-ghost' : '') });
      r.parts.forEach(function (p, i) {
        if (p.value <= 0) return;
        bar.appendChild(h('span', { style: 'width:' + (100 * p.value / total) + '%;background:' + (p.color || COLORS[i % COLORS.length]), title: p.name + ': ' + fmt(p.value, c.unit) }));
      });
      wrap.appendChild(h('div', { class: 'nk-stack__row' }, [r.label ? h('span', { class: 'tag', text: r.label }) : null, bar]));
    });
    var key = h('dl', { class: 'nk-key' });
    c.parts.forEach(function (p, i) {
      key.appendChild(h('div', { style: '--c:' + (p.color || COLORS[i % COLORS.length]) }, [h('dt', { text: p.name }), h('dd', { class: 't-mono', text: fmt(p.value, c.unit) })]));
    });
    wrap.appendChild(key);
    return wrap;
  }

  function barsChart(c, ghost) {
    var max = Math.max.apply(null, c.bars.map(function (b) { return Math.abs(b.value); }).concat(ghost ? ghost.bars.map(function (b) { return Math.abs(b.value); }) : [])) || 1;
    var list = h('div', { class: 'nk-bars', role: 'img', 'aria-label': (c.title || '') + ': ' + c.bars.map(function (b) { return b.name + ' ' + fmt(b.value, c.unit); }).join(', ') });
    c.bars.forEach(function (b, i) {
      var g = ghost && ghost.bars[i];
      list.appendChild(h('div', { class: 'nk-bars__row' }, [
        h('span', { class: 'nk-bars__name', text: b.name }),
        h('span', { class: 'nk-bars__track' }, [
          g ? h('span', { class: 'nk-bars__ghost', style: 'width:' + (100 * Math.abs(g.value) / max) + '%' }) : null,
          h('span', { class: 'nk-bars__fill', style: 'width:' + (100 * Math.abs(b.value) / max) + '%;background:' + (b.color || COLORS[0]) })
        ]),
        h('span', { class: 't-mono', text: fmt(b.value, c.unit, c.digits) })
      ]));
    });
    return list;
  }

  function histChart(c, ghost) {
    var bins = c.bins, n = bins.length, max = Math.max.apply(null, bins.concat(ghost ? ghost.bins : [])) || 1;
    var svg = s('svg', { viewBox: '0 0 ' + W + ' ' + H, role: 'img', 'aria-label': c.title || 'Histogram' });
    var bw = (W - PAD.l - PAD.r) / n;
    function draw(b, cls, color) {
      b.forEach(function (v, i) {
        var hgt = (H - PAD.t - PAD.b) * v / max;
        svg.appendChild(s('rect', { x: PAD.l + i * bw + 1, y: H - PAD.b - hgt, width: Math.max(1, bw - 2), height: hgt, class: cls, style: color ? 'fill:' + color : '' }));
      });
    }
    if (ghost) draw(ghost.bins, 'nk-hist-ghost');
    draw(bins, 'nk-hist', c.color || COLORS[0]);
    svg.appendChild(s('line', { x1: PAD.l, x2: W - PAD.r, y1: H - PAD.b, y2: H - PAD.b, class: 'nk-axis' }));
    (c.labels || []).forEach(function (l, i) {
      if (l == null) return;
      var tx = s('text', { x: PAD.l + (i + 0.5) * bw, y: H - PAD.b + 18, 'text-anchor': 'middle', class: 'nk-tick' }); tx.textContent = l; svg.appendChild(tx);
    });
    if (c.x && c.x.label) { var xl = s('text', { x: W - PAD.r, y: H - 4, 'text-anchor': 'end', class: 'nk-label' }); xl.textContent = c.x.label; svg.appendChild(xl); }
    return svg;
  }

  var CHARTS = { line: lineChart, stack: stackChart, bars: barsChart, hist: histChart };

  function legend(c) {
    if (c.type !== 'line' || c.series.length < 2) return null;
    return h('ul', { class: 'nk-legend' }, c.series.map(function (se, i) {
      return h('li', { style: '--c:' + (se.color || COLORS[i % COLORS.length]) + (se.dashed ? ';--dash:1' : '') }, [se.name]);
    }));
  }

  /* ---------- the toy ---------- */

  function toy(def) {
    var host = typeof def.el === 'string' ? document.querySelector(def.el) : def.el;
    var inputs = def.inputs || [];
    var defaults = {}, values = {}, pinned = null, pinnedValues = null;
    inputs.forEach(function (i) { defaults[i.id] = i.value; });

    /* State from the address: ?tariff=25&mode=b */
    function readUrl() {
      var q = new URLSearchParams(location.search), out = {};
      inputs.forEach(function (i) {
        if (!q.has(i.id)) return;
        var raw = q.get(i.id);
        if (i.options) { if (i.options.some(function (o) { return String(o.value) === raw; })) out[i.id] = raw; }
        else { var n = parseFloat(raw); if (isFinite(n)) out[i.id] = kitApi.clamp(n, i.min, i.max); }
      });
      return out;
    }
    function scenarioUrl() {
      var q = new URLSearchParams();
      inputs.forEach(function (i) { if (String(values[i.id]) !== String(defaults[i.id])) q.set(i.id, values[i.id]); });
      var qs = q.toString();
      return location.origin + location.pathname + (qs ? '?' + qs : '');
    }
    Object.assign(values, defaults, readUrl());

    /* Head */
    var head = h('header', { class: 'toy-head' }, [
      h('p', { class: 'tag', text: 'From the news' + (def.asOf ? ' · numbers as of ' + def.asOf : '') }),
      h('h1', { text: def.question }),
      def.hook ? h('p', { html: def.hook }) : null
    ]);

    /* Inputs */
    var controls = {};
    /* The key inputs (`key: true`, else the reader's choices, else the first) sit by the result; the rest go under
       "Change the assumptions", which starts closed on a phone so the result is on the first screen. */
    var keyIds = inputs.filter(function (i) { return i.key; });
    if (!keyIds.length) keyIds = inputs.filter(function (i) { return i.choice; });
    if (!keyIds.length) keyIds = inputs.slice(0, 1);
    keyIds = keyIds.map(function (i) { return i.id; });
    var form = h('div', { class: 'nk-inputs' }), formMore = h('div', { class: 'nk-inputs' });
    var narrow = root.matchMedia && root.matchMedia('(max-width: 760px)').matches;
    inputs.forEach(function (i) {
      var row;
      if (i.options) {
        var group = h('div', { class: 'nk-choice', role: 'group', 'aria-label': i.label });
        i.options.forEach(function (o) {
          group.appendChild(h('button', { type: 'button', class: 'chip', 'data-value': o.value, onclick: function () { set(i.id, String(o.value)); } }, [o.label]));
        });
        controls[i.id] = { group: group };
        row = h('div', { class: 'nk-input' }, [h('span', { class: 'nk-input__label', text: i.label }), group, i.help ? h('p', { class: 'small muted', text: i.help }) : null]);
      } else {
        var id = 'nk-' + i.id;
        var range = h('input', { type: 'range', id: id, min: i.min, max: i.max, step: i.step || 1, 'aria-describedby': id + '-help' });
        var out = h('output', { for: id, class: 't-mono' });
        range.addEventListener('input', function () { set(i.id, parseFloat(range.value)); });
        var mark = null;
        if (i.real != null || i.source) {
          var real = i.real != null ? i.real : i.value;
          mark = h('span', { class: 'nk-real', style: 'left:' + (100 * (real - i.min) / (i.max - i.min)) + '%', title: 'Real-world value: ' + fmt(real, i.unit) + (i.source ? ' (' + i.source.label + ')' : '') });
        }
        controls[i.id] = { range: range, out: out };
        row = h('div', { class: 'nk-input' }, [
          h('label', { for: id, class: 'nk-input__label' }, [i.label, out]),
          h('div', { class: 'nk-track' }, [range, mark]),
          h('p', { id: id + '-help', class: 'small muted' }, [
            i.help || '',
            i.source ? h('span', {}, [i.help ? ' ' : '', h('a', { href: i.source.url, target: '_blank', rel: 'noopener', text: 'Source: ' + i.source.label })]) : (i.assumed ? h('span', { class: 'nk-assumed', text: (i.help ? ' ' : '') + 'Assumption' }) : null)
          ])
        ]);
      }
      (keyIds.indexOf(i.id) > -1 ? form : formMore).appendChild(row);
    });

    /* Presets: the one that matches the current values is pressed, and its `note` shows under the row. */
    var presetRow = h('div', { class: 'row nk-presets' }), presetNote = h('p', { class: 'small nk-preset-note', 'aria-live': 'polite' });
    var presetBtns = (def.presets || []).map(function (p) {
      var b = h('button', { type: 'button', class: 'chip', 'aria-pressed': 'false', onclick: function () { Object.assign(values, defaults, p.values); sync(); } }, [p.label]);
      presetRow.appendChild(b);
      return b;
    });
    presetRow.appendChild(h('button', { type: 'button', class: 'chip', onclick: function () { Object.assign(values, defaults); sync(); } }, ['Reset to real-world numbers']));

    /* Output */
    var readout = h('p', { class: 'nk-readout', 'aria-live': 'polite' });
    var numbers = h('dl', { class: 'nk-numbers' });
    var charts = h('div', { class: 'nk-charts' });
    var pinBtn = h('button', { type: 'button', class: 'btn', onclick: function () {
      if (pinned) { pinned = null; pinnedValues = null; } else { pinned = def.model(Object.assign({}, values), kitApi); pinnedValues = Object.assign({}, values); }
      render();
    } });
    var linkBtn = h('button', { type: 'button', class: 'btn', onclick: function () {
      var url = scenarioUrl(), b = linkBtn;
      var done = function () { b.textContent = 'Link copied'; setTimeout(function () { b.textContent = 'Copy link to this scenario'; }, 1800); };
      if (navigator.clipboard) navigator.clipboard.writeText(url).then(done, function () { prompt('Copy this link', url); }); else prompt('Copy this link', url);
    } }, ['Copy link to this scenario']);
    var pinNote = h('p', { class: 'small muted nk-pin-note' });

    /* Scene, share image and clip */
    var SC = root.NewsKitScene, scene = SC ? new SC.Scene(host) : null, last = null;
    function slug() { return (location.pathname.replace(/\/(index\.html)?$/, '').split('/').pop() || 'toy').replace(/[^\w-]/g, ''); }
    function cardInfo() {
      return { question: def.question, readout: last.readout, site: def.site,
        numbers: (last.numbers || []).map(function (n) { return { label: n.label, text: fmt(n.value, n.unit, n.digits) }; }) };
    }
    function cardFrame(t, c) {
      c = c || document.createElement('canvas');
      if (!c.width || c.width === 300) { c.width = 1200; c.height = 630; }
      return SC.card(c, SC.palette(host), last.scene || null, cardInfo(), t);
    }
    function save(blob, name) {
      var a = h('a', { href: URL.createObjectURL(blob), download: name });
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(function () { URL.revokeObjectURL(a.href); }, 4000);
    }
    var imageBtn = SC ? h('button', { type: 'button', class: 'btn', onclick: function () {
      cardFrame(1.7).toBlob(function (b) { if (b) save(b, slug() + '.png'); });
    } }, ['Save image']) : null;
    var clipBtn = SC && root.MediaRecorder && HTMLCanvasElement.prototype.captureStream ? h('button', { type: 'button', class: 'btn', onclick: function () {
      if (clipBtn.disabled) return;
      var c = cardFrame(0), types = ['video/mp4;codecs=avc1', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm'];
      var type = types.filter(function (x) { return MediaRecorder.isTypeSupported(x); })[0];
      if (!type) return;
      var rec = new MediaRecorder(c.captureStream(30), { mimeType: type, videoBitsPerSecond: 6e6 }), chunks = [], t0 = performance.now();
      rec.ondataavailable = function (e) { if (e.data.size) chunks.push(e.data); };
      rec.onstop = function () { clipBtn.disabled = false; clipBtn.textContent = 'Record a clip'; save(new Blob(chunks, { type: type }), slug() + (type.indexOf('mp4') > -1 ? '.mp4' : '.webm')); };
      clipBtn.disabled = true;
      rec.start();
      (function tick() {
        var t = (performance.now() - t0) / 1000;
        if (t >= SC.LOOP) { rec.stop(); return; }
        cardFrame(t, c); clipBtn.textContent = 'Recording ' + Math.ceil(SC.LOOP - t) + '…';
        requestAnimationFrame(tick);
      })();
    } }, ['Record a clip']) : null;
    /* For clip.mjs: draw frame t of the share card and hand it back as a PNG. */
    root.NewsKit.current = { loop: SC ? SC.LOOP : 0, frame: function (t) { return cardFrame(t).toDataURL('image/png'); } };

    /* Notes */
    var assumptions = h('table', { class: 'nk-table' });
    var notes = h('section', { class: 'panel nk-notes' }, [
      h('h2', { text: 'What this assumes' }),
      assumptions,
      def.limits && def.limits.length ? h('div', {}, [h('h3', { text: 'What it leaves out' }), h('ul', {}, def.limits.map(function (l) { return h('li', { text: l }); }))]) : null,
      def.sources && def.sources.length ? h('div', {}, [h('h3', { text: 'Sources' }), h('ul', {}, def.sources.map(function (x) { return h('li', {}, [h('a', { href: x.url, target: '_blank', rel: 'noopener', text: x.label }), x.note ? ' · ' + x.note : '']); }))]) : null,
      def.credit ? h('p', { class: 'credit', html: def.credit }) : null
    ]);

    var moreCount = inputs.length - keyIds.length;
    var moreNote = h('span', { class: 'nk-more__note small muted' });
    var more = moreCount ? h('details', { class: 'nk-more', open: !narrow }, [
      h('summary', {}, [h('span', { class: 'nk-more__title', text: 'Change the assumptions' }), moreNote]),
      formMore
    ]) : null;
    var outPanel = h('section', { class: 'panel nk-out', 'aria-label': 'Result' }, [scene && scene.el, readout, numbers, charts, h('div', { class: 'row' }, [pinBtn, linkBtn, imageBtn, clipBtn]), pinNote]);

    /* On a phone, a bar at the bottom keeps the headline numbers in sight while the assumptions are open. */
    var peek = h('div', { class: 'nk-peek', 'aria-hidden': 'true' });
    var seen = { numbers: true, more: false };
    function showPeek() { peek.classList.toggle('is-on', !seen.numbers && seen.more); }
    if ('IntersectionObserver' in root) {
      new IntersectionObserver(function (es) { es.forEach(function (e) { seen[e.target === numbers ? 'numbers' : 'more'] = e.isIntersecting; }); showPeek(); }).observe(numbers);
    }

    host.classList.add('toy', 'nk');
    host.append(
      head,
      h('div', { class: 'nk-main' }, [
        h('div', { class: 'nk-controls' }, [
          h('section', { class: 'panel nk-try', 'aria-label': 'Try this' }, [form, presetRow, presetNote]),
          more ? h('section', { class: 'panel nk-more-panel', 'aria-label': 'Assumptions' }, [more]) : null
        ]),
        outPanel
      ]),
      notes,
      peek
    );
    if (more && 'IntersectionObserver' in root) new IntersectionObserver(function (es) { seen.more = es[0].isIntersecting && more.open; showPeek(); }).observe(formMore);
    if (more) more.addEventListener('toggle', function () { if (!more.open) { seen.more = false; showPeek(); } });

    function set(id, v) { values[id] = v; sync(); }
    var urlTimer;
    function sync() {
      inputs.forEach(function (i) {
        var c = controls[i.id];
        if (c.range) { c.range.value = values[i.id]; c.out.textContent = fmt(+values[i.id], i.unit, i.digits); }
        else [].forEach.call(c.group.children, function (b) { b.setAttribute('aria-pressed', String(b.getAttribute('data-value') === String(values[i.id]))); });
      });
      var on = -1;
      (def.presets || []).forEach(function (p, k) {
        var all = Object.assign({}, defaults, p.values);
        var match = inputs.every(function (i) { return String(values[i.id]) === String(all[i.id]); });
        if (match && on < 0) on = k;
        presetBtns[k].setAttribute('aria-pressed', String(match && on === k));
      });
      presetNote.textContent = on > -1 && def.presets[on].note ? def.presets[on].note : '';
      presetNote.hidden = !presetNote.textContent;
      if (more) {
        var changed = inputs.filter(function (i) { return keyIds.indexOf(i.id) < 0 && String(values[i.id]) !== String(defaults[i.id]); }).length;
        moreNote.textContent = moreCount + ' more' + (changed ? ' · ' + changed + ' changed' : ' · real-world values');
      }
      render();
      clearTimeout(urlTimer);
      urlTimer = setTimeout(function () { try { history.replaceState(null, '', scenarioUrl()); } catch (e) { /* sandboxed */ } }, 250);
    }

    function render() {
      var r = last = def.model(Object.assign({}, values), kitApi);
      if (scene) scene.set(r.scene || null);
      readout.textContent = r.readout || '';
      peek.replaceChildren.apply(peek, (r.numbers || []).slice(0, 2).map(function (n) {
        return h('div', {}, [h('span', { class: 'small muted', text: n.label }), h('b', { class: 't-mono', text: fmt(n.value, n.unit, n.digits) + (n.note ? ' ' : '') }, n.note ? [h('small', { text: n.note })] : null)]);
      }));
      numbers.replaceChildren.apply(numbers, (r.numbers || []).map(function (n, i) {
        var was = pinned && pinned.numbers && pinned.numbers[i];
        var delta = was ? n.value - was.value : null;
        return h('div', {}, [
          h('dt', { text: n.label }),
          h('dd', { class: 'readout', text: fmt(n.value, n.unit, n.digits) }),
          n.note ? h('dd', { class: 'small nk-number-note', text: n.note }) : null,
          was ? h('dd', { class: 'small muted', text: 'A: ' + fmt(was.value, n.unit, n.digits) + (Math.abs(delta) > 1e-9 ? ' (' + (delta > 0 ? '+' : '−') + fmt(Math.abs(delta), n.unit, n.digits) + ')' : '') }) : null
        ]);
      }));
      // Narrow screens get a narrower drawing, so chart text stays readable instead of shrinking with the SVG.
      var cw = charts.clientWidth || host.clientWidth || 640;
      W = cw < 520 ? 400 : 640; H = cw < 520 ? 250 : 260;
      charts.replaceChildren.apply(charts, (r.charts || []).map(function (c, i) {
        var g = pinned && pinned.charts && pinned.charts[i] && pinned.charts[i].type === c.type ? pinned.charts[i] : null;
        return h('figure', { class: 'nk-chart' }, [
          h('figcaption', {}, [h('span', { text: c.title || '' }), c.note ? h('span', { class: 'small muted', text: c.note }) : null]),
          CHARTS[c.type](c, g),
          legend(c)
        ]);
      }));
      pinBtn.textContent = pinned ? 'Clear A' : 'Pin this as A';
      pinNote.textContent = pinned ? 'Faint lines and bars are scenario A: ' + inputs.filter(function (i) { return String(pinnedValues[i.id]) !== String(values[i.id]); }).map(function (i) {
        return i.label.toLowerCase() + ' ' + (i.options ? (i.options.filter(function (o) { return String(o.value) === String(pinnedValues[i.id]); })[0] || {}).label : fmt(+pinnedValues[i.id], i.unit, i.digits));
      }).join(', ') + '.' : 'Pin a scenario, change something, and compare.';
      if (pinned && pinNote.textContent === 'Faint lines and bars are scenario A: .') pinNote.textContent = 'Scenario A is pinned. Change something to compare.';

      var rows = inputs.map(function (i) {
        var v = values[i.id], shown = i.options ? (i.options.filter(function (o) { return String(o.value) === String(v); })[0] || {}).label : fmt(+v, i.unit, i.digits);
        var changed = String(v) !== String(defaults[i.id]);
        return h('tr', {}, [
          h('th', { scope: 'row', text: i.label }),
          h('td', { class: 't-mono' }, [shown, changed ? h('span', { class: 'nk-changed', text: ' (yours)' }) : null]),
          h('td', {}, [i.source ? h('a', { href: i.source.url, target: '_blank', rel: 'noopener', text: i.source.label }) : h('span', { class: 'nk-assumed', text: i.choice ? 'Your choice' : 'Assumption' })])
        ]);
      }).concat((def.assumptions || []).map(function (a) {
        return h('tr', {}, [h('th', { scope: 'row', text: a.label }), h('td', { class: 't-mono', text: a.value }), h('td', {}, [a.source ? h('a', { href: a.source.url, target: '_blank', rel: 'noopener', text: a.source.label }) : h('span', { class: 'nk-assumed', text: 'Assumption' })])]);
      }));
      assumptions.replaceChildren(h('thead', {}, [h('tr', {}, [h('th', { text: 'Input' }), h('th', { text: 'Value' }), h('th', { text: 'From' })])]), h('tbody', {}, rows));
    }

    sync();
    return { values: values, set: set };
  }

  root.NewsKit.toy = toy; root.NewsKit.fmt = fmt; root.NewsKit.rng = rng;
})(window);
