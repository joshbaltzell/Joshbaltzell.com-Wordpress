/* Two small things that turn up when you poke at the site.

   Lost and found: anything that falls off a page (a screw from the home page cabinet, a letter from the name at
   the top) ends up in the footer, and a line in the small print keeps count. The count is kept in this browser
   (localStorage 'jb-lost-found'), so it follows you from page to page. "Give them back" empties it.
   Other scripts add to it with window.jbLost.add('screw') or window.jbLost.add('letter J').

   Loose letters: one letter of the name in the header sits a little crooked. Drag it and it comes off, falls
   down the window and lands in the lost and found. Then another one works loose. A visit can lose three at
   most; they are all back on the next page load. */
(function () {
  'use strict';
  var KEY = 'jb-lost-found';
  var reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;

  function read() { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { return {}; } }
  function write(o) { try { localStorage.setItem(KEY, JSON.stringify(o)); } catch (e) {} }

  /* ---- the line in the footer ---- */
  var meta = document.querySelector('.site-footer__meta'), line = null, words = null;
  if (meta) {
    line = document.createElement('span');
    line.className = 'lost-found';
    line.hidden = true;
    words = document.createElement('span');
    var give = document.createElement('button');
    give.type = 'button';
    give.className = 'link lost-found__give';
    give.textContent = 'Give them back';
    give.addEventListener('click', function () { write({}); render(); });
    line.appendChild(words);
    line.appendChild(document.createTextNode(' '));
    line.appendChild(give);
    meta.appendChild(document.createTextNode(' '));
    meta.appendChild(line);
  }

  function plural(n, one) { return n + ' ' + one + (n === 1 ? '' : 's'); }
  function render() {
    if (!line) return;
    var o = read(), parts = [], letters = [];
    if (o.screw) parts.push(plural(o.screw, 'screw'));
    Object.keys(o).forEach(function (k) {
      if (k.indexOf('letter ') === 0) for (var i = 0; i < o[k]; i++) letters.push(k.slice(7));
    });
    if (letters.length === 1) parts.push('a letter ' + letters[0]);
    else if (letters.length) parts.push(plural(letters.length, 'letter') + ' (' + letters.slice(0, 12).join(', ') + (letters.length > 12 ? ', …' : '') + ')');
    line.hidden = !parts.length;
    words.textContent = 'Lost and found: ' + parts.join(', ') + '.';
  }

  function add(kind) {
    var o = read();
    o[kind] = (o[kind] || 0) + 1;
    write(o);
    render();
    var footer = document.querySelector('.site-footer');
    if (footer && footer.animate && !reduce) {
      footer.animate([{ translate: '0 0' }, { translate: '0 3px' }, { translate: '0 -1px' }, { translate: '0 0' }], { duration: 260, easing: 'ease-out' });
    }
  }
  window.jbLost = { add: add };
  render();
  // Another tab changed it.
  window.addEventListener('storage', function (e) { if (e.key === KEY) render(); });

  /* ---- loose letters in the name ---- */
  var title = document.querySelector('.site-header > .site-title');
  if (!title || !title.textContent.trim()) return;
  var name = title.textContent.trim(), spans = [], lost = 0, MAX = 3;
  title.setAttribute('aria-label', name);
  title.draggable = false;
  title.textContent = '';
  name.split('').forEach(function (ch) {
    var s = document.createElement('span');
    s.setAttribute('aria-hidden', 'true');
    s.className = 'site-title__ch';
    s.textContent = ch;
    title.appendChild(s);
    if (ch.trim()) spans.push(s);
  });

  function loosen() {
    if (lost >= MAX) return;
    var left = spans.filter(function (s) { return !s.classList.contains('is-gone'); });
    if (!left.length) return;
    var s = left[Math.floor(Math.random() * left.length)];
    s.classList.add('is-loose');
    s.style.setProperty('--crook', (Math.random() < 0.5 ? -1 : 1) * (7 + Math.random() * 5) + 'deg');
  }

  var drag = null, swallow = false;
  title.addEventListener('pointerdown', function (e) {
    var s = e.target.closest && e.target.closest('.site-title__ch.is-loose');
    if (!s || e.button) return;
    drag = { s: s, id: e.pointerId, x: e.clientX, y: e.clientY, fly: null, hist: [] };
    try { title.setPointerCapture(e.pointerId); } catch (er) {}
  });
  title.addEventListener('pointermove', function (e) {
    if (!drag || e.pointerId !== drag.id) return;
    var dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    if (!drag.fly) {
      if (Math.hypot(dx, dy) < 20) return;
      drag.fly = pluck(drag.s);
    }
    drag.fly.style.translate = dx.toFixed(1) + 'px ' + dy.toFixed(1) + 'px';
    drag.hist.push({ t: performance.now(), x: e.clientX, y: e.clientY });
    if (drag.hist.length > 6) drag.hist.shift();
    e.preventDefault();
  });
  function end(e) {
    if (!drag || (e && e.pointerId !== drag.id)) return;
    var d = drag; drag = null;
    if (!d.fly) return;
    swallow = true; setTimeout(function () { swallow = false; }, 0);
    var h = d.hist, vx = 0, vy = 0;
    if (h.length > 1) {
      var a = h[0], b = h[h.length - 1], dt = Math.max(16, b.t - a.t) / 1000;
      vx = (b.x - a.x) / dt; vy = (b.y - a.y) / dt;
    }
    fall(d.fly, e ? e.clientX - d.x : 0, e ? e.clientY - d.y : 0, vx, vy);
  }
  title.addEventListener('pointerup', end);
  title.addEventListener('pointercancel', end);
  // A drag that pulled a letter off is not a click on the name.
  title.addEventListener('click', function (e) { if (swallow) { e.preventDefault(); e.stopPropagation(); } }, true);

  // Lift the letter out of the name: a gap stays where it was, and a copy flies in front of the page.
  function pluck(s) {
    var r = s.getBoundingClientRect(), cs = getComputedStyle(s);
    var fly = document.createElement('span');
    fly.className = 'site-title__fly';
    fly.setAttribute('aria-hidden', 'true');
    fly.textContent = s.textContent;
    fly.style.left = r.left + 'px';
    fly.style.top = r.top + 'px';
    fly.style.font = cs.font;
    fly.style.letterSpacing = cs.letterSpacing;
    fly.style.rotate = cs.getPropertyValue('--crook') || '0deg';
    document.body.appendChild(fly);
    s.classList.remove('is-loose');
    s.classList.add('is-gone');
    fly.dataset.ch = s.textContent;
    tick();
    return fly;
  }

  function tick() {
    try {
      if (localStorage.getItem('jb-sound') === 'off') return;
      var A = window.AudioContext || window.webkitAudioContext, ac = tick.ac || (tick.ac = new A());
      var o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime;
      o.type = 'triangle'; o.frequency.setValueAtTime(700, t); o.frequency.exponentialRampToValueAtTime(1400, t + .08);
      g.gain.setValueAtTime(.03, t); g.gain.exponentialRampToValueAtTime(.0001, t + .1);
      o.connect(g); g.connect(ac.destination); o.start(t); o.stop(t + .12);
    } catch (e) {}
  }

  function fall(fly, x, y, vx, vy) {
    var ch = fly.dataset.ch, top = parseFloat(fly.style.top);
    lost++;
    function done() { fly.remove(); add('letter ' + ch); loosen(); }
    if (reduce) { done(); return; }
    vx = Math.max(-900, Math.min(900, vx)); vy = Math.max(-900, Math.min(900, vy));
    var spin = parseFloat(fly.style.rotate) || 0, t0 = performance.now(), bounced = 0;
    (function step(now) {
      var dt = Math.min(0.04, (now - t0) / 1000); t0 = now;
      vy += 2200 * dt; x += vx * dt; y += vy * dt; spin += vx * dt * 0.6;
      if (bounced < 2 && top + y > innerHeight - 30 && vy > 0) { bounced++; vy = -vy * 0.35; vx *= 0.7; }
      fly.style.translate = x.toFixed(1) + 'px ' + y.toFixed(1) + 'px';
      fly.style.rotate = spin.toFixed(1) + 'deg';
      if (top + y < innerHeight + 80 || vy < 0) requestAnimationFrame(step); else done();
    })(t0);
  }

  loosen();
})();
