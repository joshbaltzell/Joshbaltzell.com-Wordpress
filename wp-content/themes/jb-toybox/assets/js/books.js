/* The Books page: shelf chips, sorting, Shelf or List view (kept in localStorage 'jb-books-view'), series kept
   together, and a book that opens when you click it: its details and note inside, with links to Audible and
   Amazon. Without this script the books are a plain list and each one links to Audible. */
(function () {
  'use strict';
  var root = document.querySelector('[data-books]');
  if (!root) return;
  var list = root.querySelector('[data-books-list]'), status = root.querySelector('[data-books-status]');
  var books = [].slice.call(list.querySelectorAll('.book')), shelf = '', sort = 'author', view = 'shelf';
  var chips = [].slice.call(root.querySelectorAll('[data-books-shelf]')), select = root.querySelector('[data-books-sort]');
  var views = [].slice.call(root.querySelectorAll('[data-books-view]'));
  var reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  root.querySelector('[data-books-bar]').hidden = false;
  try { view = localStorage.getItem('jb-books-view') === 'list' ? 'list' : 'shelf'; } catch (e) {}

  /* ---- series: books that go together stand together, in order, with a label on the shelf ---- */
  var units = [], sets = {};
  books.forEach(function (b) {
    var s = b.dataset.series;
    if (!s) { units.push({ el: b, books: [b] }); return; }
    if (!sets[s]) {
      var li = document.createElement('li'), ol = document.createElement('ol'), plate = document.createElement('span');
      li.className = 'bookset'; li.dataset.part = b.dataset.part;
      ol.className = 'bookset__books';
      plate.className = 'bookset__plate t-readout';
      li.appendChild(ol); li.appendChild(plate);
      sets[s] = { el: li, books: [], ol: ol, plate: plate, name: s };
      units.push(sets[s]);
    }
    sets[s].books.push(b);
  });
  Object.keys(sets).forEach(function (k) {
    var u = sets[k];
    u.books.sort(function (a, b) { return a.dataset.num - b.dataset.num || a.dataset.title.localeCompare(b.dataset.title); });
    u.books.forEach(function (b) { u.ol.appendChild(b); });
    u.plate.textContent = u.name + ' · ' + u.books.length + ' books';
    u.ol.dataset.plate = u.name;
  });

  function first(u) { return u.books[0].dataset; }
  function least(u, key) { var v = u.books.map(function (b) { return +b.dataset[key] || Infinity; }); return Math.min.apply(null, v); }
  function name(u) { return u.name ? u.name.replace(/^(the|a|an)\s+/i, '') : first(u).title; }
  var SORTS = {
    author: function (a, b) { return first(a).author.localeCompare(first(b).author) || least(a, 'year') - least(b, 'year'); },
    title: function (a, b) { return name(a).localeCompare(name(b)); },
    order: function (a, b) { return Math.min.apply(null, a.books.map(function (x) { return +x.dataset.order; })) - Math.min.apply(null, b.books.map(function (x) { return +x.dataset.order; })); },
    year: function (a, b) { return least(a, 'year') - least(b, 'year'); },
    pages: function (a, b) { return least(a, 'pages') - least(b, 'pages'); }
  };
  var SAID = { author: 'by author', title: 'by title', order: 'most recently added first', year: 'oldest first', pages: 'shortest first' };

  function render() {
    units.slice().sort(SORTS[sort]).forEach(function (u) { list.appendChild(u.el); });
    var n = 0;
    units.forEach(function (u) {
      var any = false;
      u.books.forEach(function (b) { var on = !shelf || b.dataset.shelf === shelf; b.hidden = !on; if (on) { n++; any = true; } });
      if (u.name) u.el.hidden = !any;
    });
    chips.forEach(function (c) { var on = c.getAttribute('data-books-shelf') === shelf; c.classList.toggle('is-on', on); c.setAttribute('aria-pressed', String(on)); });
    var chip = chips.filter(function (c) { return c.getAttribute('data-books-shelf') === shelf; })[0];
    var what = shelf && chip ? chip.firstChild.textContent.trim().toLowerCase() + ' ' : '';
    status.textContent = n + ' ' + what + (n === 1 ? 'book' : 'books') + ', ' + SAID[sort] + '. A series stays together.';
  }
  function setView(v, save) {
    view = v;
    root.classList.toggle('books--shelf', v === 'shelf');
    views.forEach(function (b) { b.setAttribute('aria-pressed', String(b.getAttribute('data-books-view') === v)); });
    if (save) { try { localStorage.setItem('jb-books-view', v); } catch (e) {} }
  }
  chips.forEach(function (c) { c.addEventListener('click', function () { shelf = c.getAttribute('data-books-shelf'); render(); }); });
  if (select) { select.value = sort; select.addEventListener('change', function () { sort = select.value; render(); }); }
  views.forEach(function (b) { b.addEventListener('click', function () { setView(b.getAttribute('data-books-view'), true); }); });

  /* ---- the open book ----
     In Shelf view the book comes off the shelf: it slides out toward you, turns from its spine to its cover on the
     way to the middle of the screen (a real 3D box with a spine and a cover), and the cover swings open, its inside
     becoming the left page. The book beside the gap leans over into it. Closing runs it backwards: the cover shuts,
     the book turns back to its spine and slides into its gap, and the leaning book stands up to let it in. With
     reduced motion, or from List view, the book simply fades in and out. */
  var FLY = 640, SWING = 560, SHUT = 380, BACK = 520, P = 1100;
  var dlg = document.createElement('dialog'), from = null, away = null, leaner = null, state = 'shut', anims = [], timers = [];
  dlg.className = 'book-open';
  dlg.innerHTML =
    '<div class="book-open__book"><div class="book-open__spread"></div><div class="book-open__shade" aria-hidden="true"></div>' +
      '<div class="book-open__cover" aria-hidden="true"><div class="book-open__face book-open__front"></div>' +
      '<div class="book-open__face book-open__back"><div class="book-open__endpaper"></div><span class="book-open__dark"></span></div></div></div>' +
    '<button class="btn btn--small book-open__close" type="button">Close</button>' +
    '<div class="book-open__fly books--shelf" aria-hidden="true" hidden><div class="book-open__box"></div></div>';
  document.body.appendChild(dlg);
  function q(sel) { return dlg.querySelector(sel); }
  var bookEl = q('.book-open__book'), spread = q('.book-open__spread'), shade = q('.book-open__shade'), coverEl = q('.book-open__cover');
  var frontEl = q('.book-open__front'), endpaper = q('.book-open__endpaper'), backDark = q('.book-open__back .book-open__dark'), closeBtn = q('.book-open__close');
  var fly = q('.book-open__fly'), box = q('.book-open__box');
  var wide = window.matchMedia ? matchMedia('(min-width: 700px)') : { matches: true };
  var HALF = 'inset(-3rem -3rem -3rem 50%)', WHOLE = 'inset(-3rem -3rem -3rem -3rem)';

  function play(el, frames, opts) { var x = el.animate(frames, opts); anims.push(x); return x; }
  function then(x, fn) { x.finished.then(fn, function () {}); }
  function later(fn, ms) { timers.push(setTimeout(fn, ms)); }
  function stop() {
    anims.forEach(function (x) { try { x.cancel(); } catch (e) {} }); anims = [];
    timers.forEach(clearTimeout); timers = [];
    fly.hidden = true; box.textContent = '';
    if (away) { away.style.visibility = ''; away = null; }
    stand(false);
    dlg.classList.remove('is-flying', 'is-fading', 'is-closing');
    state = 'shut';
  }
  closeBtn.addEventListener('click', putBack);
  dlg.addEventListener('click', function (e) { if (e.target === dlg) putBack(); }); // the backdrop
  dlg.addEventListener('keydown', function (e) { if (e.key === 'Escape') { e.preventDefault(); putBack(); } });
  dlg.addEventListener('cancel', function (e) { e.preventDefault(); putBack(); }); // Escape, where the key got through
  dlg.addEventListener('close', function () { stop(); dlg.classList.remove('is-open'); spread.textContent = ''; endpaper.textContent = ''; if (from) from.focus({ preventScroll: true }); });

  // The cover: what it says on the front, in the dialog and on the book in flight.
  function front(el, b) {
    el.textContent = ''; el.classList.remove('has-art');
    var num = b.querySelector('.book__num'), kick = b.querySelector('.book__kicker');
    [['book-open__series', num ? num.textContent : kick ? kick.textContent : ''],
     ['book-open__cover-title', b.querySelector('.book__heading').textContent],
     ['book-open__cover-by', b.querySelector('.book__by').textContent]].forEach(function (x) {
      var s = document.createElement('span'); s.className = x[0]; s.textContent = x[1]; el.appendChild(s);
    });
    // The real cover from Open Library, if the book has one: usually fetched already (see the end of this file).
    if (b.dataset.cover) {
      var img = new Image();
      img.className = 'book-open__art'; img.alt = ''; img.decoding = 'async'; img.referrerPolicy = 'no-referrer';
      img.onload = function () { img.classList.add('is-in'); el.classList.add('has-art'); };
      img.onerror = function () { img.remove(); };
      img.src = b.dataset.cover;
      el.appendChild(img);
    }
    var d = document.createElement('span'); d.className = 'book-open__dark'; el.appendChild(d);
    return d;
  }

  // The book in flight: a box with the spine (a copy of the one on the shelf) on its face and the cover on its
  // right side, turned toward you as it travels. Built at the size of the spine; it grows by k on the way.
  function build(b, r, c) {
    var w = from.offsetWidth, h = from.offsetHeight, k = c.height / h, D = h * c.width / c.height;
    box.textContent = '';
    box.style.cssText = 'left:' + (r.left + r.width / 2 - w / 2) + 'px;top:' + (r.top + r.height / 2 - h / 2) + 'px;width:' + w + 'px;height:' + h +
      'px;transform-origin:50% 50% ' + (-D / 2) + 'px';
    var sp = document.createElement('div');
    sp.className = 'book book-open__boxspine'; sp.dataset.part = b.dataset.part;
    sp.setAttribute('style', b.getAttribute('style') || ''); // the spine's own colours, if it has them
    sp.style.setProperty('--h', h + 'px'); sp.style.setProperty('--w', w + 'px');
    var copy = from.cloneNode(true); copy.removeAttribute('href'); copy.tabIndex = -1; copy.style.visibility = '';
    sp.appendChild(copy);
    var sd = document.createElement('span'); sd.className = 'book-open__dark'; sp.appendChild(sd);
    var cv = document.createElement('div');
    cv.className = 'book-open__boxcover'; cv.dataset.part = b.dataset.part;
    cv.style.cssText = 'left:' + w + 'px;width:' + D + 'px';
    var inner = document.createElement('div');
    inner.className = 'book-open__face book-open__front';
    inner.style.cssText = 'inset:auto;left:0;top:0;width:' + c.width + 'px;height:' + c.height + 'px;transform:scale(' + (1 / k) + ');transform-origin:0 0';
    var cd = front(inner, b);
    cv.appendChild(inner);
    box.appendChild(sp); box.appendChild(cv);
    return { w: w, h: h, k: k, D: D, dx: c.left + c.width / 2 - (r.left + r.width / 2), dy: c.top + c.height / 2 - (r.top + r.height / 2), spineDark: sd, coverDark: cd };
  }
  // The path from the shelf (u = 0) to the closed book in the middle (u = 1), sampled so every part of it can have
  // its own timing: it lifts and comes toward you first, travels and grows, and turns mostly in the second half.
  function ease(t) { t = Math.max(0, Math.min(1, t)); return t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; }
  function path(g, n) {
    var out = { box: [], spine: [], cover: [], shadow: [] }, lift = Math.min(18, g.h * .06);
    for (var i = 0; i <= n; i++) {
      var u = i / n, go = ease((u - .14) / .86), turn = ease((u - .3) / .7), up = Math.sin(Math.PI * Math.min(1, u / .5));
      var s = 1 + (g.k - 1) * go, z = -g.D / 2 + (g.D / 2 - g.k * g.w / 2) * go + 90 * Math.sin(Math.PI * Math.min(1, u / .8));
      out.box.push({ transform: 'translate(' + (g.dx * go).toFixed(1) + 'px,' + (g.dy * go - lift * up).toFixed(1) + 'px) perspective(' + P + 'px) translateZ(' + z.toFixed(1) +
        'px) rotateY(' + (-90 * turn).toFixed(2) + 'deg) scale3d(' + s.toFixed(4) + ',' + s.toFixed(4) + ',' + s.toFixed(4) + ')' });
      out.spine.push({ opacity: (.6 * turn).toFixed(3) });
      out.cover.push({ opacity: (.6 * (1 - turn)).toFixed(3) });
      var sh = Math.sin(Math.PI * u);
      out.shadow.push({ filter: 'drop-shadow(' + (10 * sh).toFixed(1) + 'px ' + (4 + 18 * sh).toFixed(1) + 'px ' + (14 * sh).toFixed(1) + 'px rgb(0 0 0 / ' + (.35 * sh).toFixed(2) + '))' });
    }
    return out;
  }
  function flight(g, back) {
    var f = path(g, 24), d = back ? BACK : FLY, o = { duration: d, fill: 'forwards' };
    if (back) Object.keys(f).forEach(function (k) { f[k].reverse(); });
    play(fly, f.shadow, o); play(g.spineDark, f.spine, o); play(g.coverDark, f.cover, o);
    return play(box, f.box, o);
  }

  // The book to the right of the gap leans over into it, and stands up again when the book comes back.
  function lean(b, r) {
    var all = [].slice.call(list.querySelectorAll('.book')).filter(function (x) { return !x.hidden; }), n = all[all.indexOf(b) + 1];
    if (!n) return;
    var a = n.querySelector('.book__link'), nr = a.getBoundingClientRect();
    if (Math.abs(nr.bottom - r.bottom) > 30 || nr.left < r.left + r.width / 2 || nr.left - r.right > 24) return;
    var was = parseFloat(getComputedStyle(a).rotate) || 0;
    var deg = -Math.min(8, Math.asin(Math.min(1, r.width / a.offsetHeight)) * 180 / Math.PI * .85);
    leaner = { a: a, deg: deg, was: was, x: a.animate([{ rotate: was + 'deg', transformOrigin: '0 100%', easing: 'cubic-bezier(.55,0,1,.5)' }, { rotate: deg + 'deg', transformOrigin: '0 100%', offset: .7, easing: 'ease-out' },
      { rotate: deg * .8 + 'deg', transformOrigin: '0 100%', offset: .85, easing: 'ease-in' }, { rotate: deg + 'deg', transformOrigin: '0 100%' }], { duration: 420, delay: 160, fill: 'forwards' }) };
  }
  function stand(slow) {
    if (!leaner) return;
    var l = leaner; leaner = null;
    if (!slow) { l.x.cancel(); return; }
    var x = l.a.animate([{ rotate: l.deg + 'deg', transformOrigin: '0 100%' }, { rotate: l.was + 'deg', transformOrigin: '0 100%' }], { duration: 200, easing: 'ease-out', fill: 'forwards' });
    then(x, function () { l.x.cancel(); x.cancel(); });
  }

  // Sound, if the site's Sound switch is on: the cover landing, and the book knocking back into the shelf.
  var ac = null;
  function soundOn() { try { return localStorage.getItem('jb-sound') !== 'off'; } catch (e) { return true; } }
  function wake() { try { if (!ac && soundOn()) { var A = window.AudioContext || window.webkitAudioContext; if (A) ac = new A(); } if (ac && ac.state === 'suspended') ac.resume(); } catch (e) {} }
  function thud(f, peak, len) {
    if (!ac || !soundOn()) return;
    try {
      var t = ac.currentTime, n = Math.floor(ac.sampleRate * len), buf = ac.createBuffer(1, n, ac.sampleRate), d = buf.getChannelData(0);
      for (var i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 3);
      var src = ac.createBufferSource(), lp = ac.createBiquadFilter(), g = ac.createGain();
      src.buffer = buf; lp.type = 'lowpass'; lp.frequency.value = f; g.gain.value = peak;
      src.connect(lp); lp.connect(g); g.connect(ac.destination); src.start(t);
    } catch (e) {}
  }

  function open(b) {
    stop();
    from = b.querySelector('.book__link');
    spread.innerHTML = b.querySelector('.book__inside').innerHTML;
    dlg.dataset.part = b.dataset.part;
    front(frontEl, b);
    var lp = spread.querySelector('.book__page--left');
    endpaper.innerHTML = lp ? lp.outerHTML : '';
    dlg.setAttribute('aria-label', b.querySelector('.book__heading').textContent);
    dlg.classList.remove('is-open');
    wake();
    var r = from.getBoundingClientRect();
    var go = !reduce && view === 'shelf' && !!box.animate && r.width > 0 && r.bottom > 0 && r.top < innerHeight;
    dlg.classList.add(go ? 'is-flying' : 'is-fading');
    dlg.showModal();
    var link = spread.querySelector('.book__links a');
    if (link) link.focus({ preventScroll: true });
    if (!go) {
      dlg.classList.add('is-open');
      requestAnimationFrame(function () { dlg.classList.remove('is-fading'); state = 'open'; });
      return;
    }
    state = 'opening';
    var g = build(b, r, coverEl.getBoundingClientRect());
    away = from; from.style.visibility = 'hidden';
    fly.hidden = false;
    lean(b, r);
    then(flight(g, false), function () {
      if (state !== 'opening') return;
      fly.hidden = true; dlg.classList.remove('is-flying');
      // If the cover picture is still on its way, hold the closed book a moment (never long) so you see it.
      var art = frontEl.querySelector('.book-open__art'), held = false;
      function go() { if (held || state !== 'opening') return; held = true; then(swing(true), function () { if (state === 'opening') state = 'open'; }); }
      if (art && !art.complete) { art.addEventListener('load', go); art.addEventListener('error', go); later(go, 700); } else go();
    });
  }

  // The cover swings open (or shut). Each animation runs from the old state to the new one, which the class sets.
  function swing(opening) {
    var wasT = getComputedStyle(bookEl).translate;
    dlg.classList.toggle('is-open', opening);
    var nowT = getComputedStyle(bookEl).translate, two = wide.matches, d = opening ? SWING : SHUT;
    var e = 'cubic-bezier(.45,0,.3,1)', land = opening ? .82 : 1, o = { duration: d };
    function v(t) { return t === 'none' ? '0px' : t; }
    var shut = { transform: 'rotateY(0deg)', visibility: 'visible' }, flat = { transform: 'rotateY(-180deg)', visibility: 'visible' };
    var cv = opening
      ? [Object.assign({ easing: e }, shut), Object.assign({ offset: land, easing: 'ease-out' }, flat), { transform: 'rotateY(-173deg)', visibility: 'visible', offset: .91, easing: 'ease-in' }, flat]
      : [Object.assign({ easing: e }, flat), shut];
    var x = play(coverEl, cv, o);
    play(bookEl, opening ? [{ translate: v(wasT), easing: e }, { translate: v(nowT), offset: land }, { translate: v(nowT) }] : [{ translate: v(wasT), easing: e }, { translate: v(nowT) }], o);
    var dark = frontEl.querySelector('.book-open__dark');
    play(dark, opening ? [{ opacity: 0, easing: e }, { opacity: .8, offset: land }, { opacity: .8 }] : [{ opacity: .8, easing: e }, { opacity: 0 }], o);
    play(backDark, opening ? [{ opacity: .8, easing: e }, { opacity: 0, offset: land }, { opacity: 0 }] : [{ opacity: 0, easing: e }, { opacity: .8 }], o);
    play(shade, opening ? [{ opacity: 0 }, { opacity: .5, offset: .3 }, { opacity: 0, offset: .55 }] : [{ opacity: 0 }, { opacity: .5, offset: .6 }, { opacity: 0 }], o);
    if (opening) {
      if (two) play(spread, [{ clipPath: HALF }, { clipPath: HALF, offset: land }, { clipPath: WHOLE, offset: land + .001 }, { clipPath: WHOLE }], o);
      play(closeBtn, [{ opacity: 0 }, { opacity: 1 }], { duration: 220 });
      later(function () { thud(320, .09, .09); }, d * land);
    } else {
      play(closeBtn, [{ opacity: 1 }, { opacity: 0 }], { duration: 150, fill: 'forwards' });
    }
    return x;
  }

  function putBack() {
    if (state === 'closing' || !dlg.open) return;
    var spot = away && away.getBoundingClientRect();
    if (state !== 'open' || !spot || view !== 'shelf' || spot.bottom < 0 || spot.top > innerHeight) {
      var waited = state === 'opening';
      state = 'closing';
      if (waited) { dlg.close(); return; }
      dlg.classList.add('is-fading');
      later(function () { dlg.close(); }, 220);
      return;
    }
    state = 'closing';
    then(swing(false), function () {
      if (state !== 'closing') return;
      var b = away.closest('.book'), r = away.getBoundingClientRect();
      var g = build(b, r, coverEl.getBoundingClientRect());
      dlg.classList.add('is-flying', 'is-closing');
      fly.hidden = false;
      later(function () { stand(true); }, BACK * .55);
      later(function () { thud(900, .06, .05); }, BACK - 30);
      then(flight(g, true), function () { if (state === 'closing') dlg.close(); });
    });
  }

  // Cover pictures are fetched ahead of time, so one is there when its book turns round: for the books on screen
  // or about to be (eight at a time, because archive.org can take five seconds to answer for each), and at once for a book that is pointed at or
  // pressed. Nothing is fetched ahead for readers who have asked their browser to save data.
  var fetched = {}, queue = [], busy = 0;
  function pump() {
    while (busy < 8 && queue.length) {
      var i = new Image(); busy++;
      i.onload = i.onerror = function () { busy--; pump(); };
      i.referrerPolicy = 'no-referrer'; i.src = queue.shift();
    }
  }
  function fetchCover(bk, first) {
    var u = bk && bk.dataset.cover;
    if (!u) return;
    if (fetched[u]) {
      /* still waiting its turn: move it to the front */
      var at = first ? queue.indexOf(u) : -1;
      if (at > 0) queue.unshift(queue.splice(at, 1)[0]);
      return;
    }
    fetched[u] = 1; if (first) queue.unshift(u); else queue.push(u);
    pump();
  }
  var saving = navigator.connection && navigator.connection.saveData;
  if (!saving && 'IntersectionObserver' in window) {
    var seen = new IntersectionObserver(function (es) {
      es.forEach(function (e) { if (e.isIntersecting) { seen.unobserve(e.target); fetchCover(e.target); } });
    }, { rootMargin: '300px 0px' });
    [].forEach.call(list.querySelectorAll('.book[data-cover]'), function (bk) { seen.observe(bk); });
  }
  function eager(e) { fetchCover(e.target.closest && e.target.closest('.book'), true); }
  list.addEventListener('pointerover', eager);
  list.addEventListener('pointerdown', eager);
  list.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('.book__link');
    if (!a || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button) return;
    e.preventDefault();
    open(a.closest('.book'));
  });

  /* ---- spine sizes: the title and, one line down, the author should fit without wrapping. A spine grows taller
     first (up to the shelf), and only if the title still does not fit does it wrap onto a second line, with the
     spine made thicker to hold it. Thickness otherwise comes from the page count (set in the page). ---- */
  var ctx = null;
  function textWidth(text, el) {
    var cs = getComputedStyle(el);
    if (!ctx) ctx = document.createElement('canvas').getContext('2d');
    ctx.font = cs.fontStyle + ' ' + cs.fontWeight + ' ' + cs.fontSize + ' ' + cs.fontFamily;
    return ctx.measureText(text).width + (parseFloat(cs.letterSpacing) || 0) * text.length;
  }
  // Each spine's thickness from its page count, as the page set it, before size() changes anything.
  books.forEach(function (b) { b.dataset.w0 = b.style.getPropertyValue('--w'); });
  function size() {
    if (view !== 'shelf' || !books.length) return;
    var row = books[0].getBoundingClientRect().height || 300, maxH = row - 18;
    books.forEach(function (b) {
      b.style.setProperty('--w', b.dataset.w0);
      var a = b.querySelector('.book__link'), t = b.querySelector('.book__title'), au = b.querySelector('.book__author'), num = b.querySelector('.book__num');
      var cs = getComputedStyle(a), tcs = getComputedStyle(t), acs = getComputedStyle(au);
      var padB = parseFloat(cs.paddingTop) + parseFloat(cs.paddingBottom) + (num ? textWidth(num.textContent, num) + 10 : 0) + 8, padI = parseFloat(cs.paddingLeft) * 2 + 4;
      var tw = textWidth(t.textContent, t), aw = textWidth(au.textContent, au);
      var tLine = parseFloat(tcs.lineHeight) || 18, aLine = parseFloat(acs.lineHeight) || 12, gap = parseFloat(cs.rowGap) || 4;
      // Short shelves (phones): if the series line won't fit as well, leave it off; the shelf label names the series.
      b.classList.remove('no-num');
      if (num && Math.max(tw, aw) + padB > maxH) { b.classList.add('no-num'); padB -= textWidth(num.textContent, num) + 10; }
      var need = Math.max(tw, aw) + padB, base = row * (+b.dataset.h || .9), lines = need > maxH && tw + padB > maxH ? 2 : 1;
      b.dataset.hNow = Math.min(maxH, Math.max(base, need));
      var fit = lines * tLine + gap + aLine + padI;
      if (fit > a.getBoundingClientRect().width) b.style.setProperty('--w', fit.toFixed(1) + 'px');
    });
    // A series stands at one height: the tallest any of its books needs.
    var tall = {};
    books.forEach(function (b) { var k = b.dataset.series; if (k) tall[k] = Math.max(tall[k] || 0, +b.dataset.hNow); });
    books.forEach(function (b) { b.style.setProperty('--h', (b.dataset.series ? tall[b.dataset.series] : +b.dataset.hNow).toFixed(1) + 'px'); });
  }
  var rs = 0;
  window.addEventListener('resize', function () { cancelAnimationFrame(rs); rs = requestAnimationFrame(size); });
  views.forEach(function (b) { b.addEventListener('click', function () { requestAnimationFrame(size); }); });

  setView(view, false);
  render();
  size();
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(size);
})();
