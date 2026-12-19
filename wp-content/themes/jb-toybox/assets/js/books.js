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

  /* ---- the open book ---- */
  var dlg = document.createElement('dialog'), from = null;
  dlg.className = 'book-open';
  dlg.innerHTML = '<div class="book-open__book"><div class="book-open__spread"></div>' +
    '<div class="book-open__cover" aria-hidden="true"><span class="book-open__cover-title"></span><span class="book-open__cover-by"></span></div></div>' +
    '<button class="btn btn--small book-open__close" type="button">Close</button>';
  document.body.appendChild(dlg);
  var spread = dlg.querySelector('.book-open__spread');
  dlg.querySelector('.book-open__close').addEventListener('click', function () { dlg.close(); });
  dlg.addEventListener('click', function (e) { if (e.target === dlg) dlg.close(); }); // the backdrop
  dlg.addEventListener('close', function () { stop(); dlg.classList.remove('is-open'); spread.innerHTML = ''; if (from) from.focus({ preventScroll: true }); });

  /* Opening: the book slides up out of the shelf and comes forward, turns from its spine to its cover, then the
     cover swings open. With reduced motion (or from List view) it simply fades in. */
  var ghost = document.createElement('div');
  ghost.className = 'book-open__ghost'; ghost.setAttribute('aria-hidden', 'true'); ghost.hidden = true;
  dlg.appendChild(ghost);
  var bookEl = dlg.querySelector('.book-open__book'), coverEl = dlg.querySelector('.book-open__cover'), anims = [];
  var away = null; // the spine whose book is out, hidden on the shelf until it is put back
  function stop() { if (away) { away.style.visibility = ''; away = null; } anims.forEach(function (x) { try { x.cancel(); } catch (e) {} }); anims = []; ghost.hidden = true; dlg.classList.remove('is-arriving', 'is-fading'); }
  dlg.addEventListener('close', stop);

  function open(b) {
    stop();
    from = b.querySelector('.book__link');
    var inside = b.querySelector('.book__inside'), title = b.querySelector('.book__heading').textContent;
    spread.innerHTML = inside.innerHTML;
    dlg.dataset.part = b.dataset.part;
    dlg.querySelector('.book-open__cover-title').textContent = title;
    dlg.querySelector('.book-open__cover-by').textContent = b.querySelector('.book__by').textContent;
    dlg.setAttribute('aria-label', title);
    dlg.classList.remove('is-open');
    var r = from.getBoundingClientRect(), fly = !reduce && view === 'shelf' && ghost.animate && r.width > 0;
    dlg.classList.add(fly ? 'is-arriving' : 'is-fading');
    dlg.showModal();
    var link = spread.querySelector('.book__links a');
    if (link) link.focus({ preventScroll: true });
    if (!fly) { requestAnimationFrame(function () { dlg.classList.remove('is-fading'); dlg.classList.add('is-open'); }); return; }

    // 1. Off the shelf: a copy of the spine lifts, comes to the middle of the screen growing to the size of the
    //    closed book, and turns edge-on.
    var c = coverEl.getBoundingClientRect(), s = c.height / r.height;
    ghost.innerHTML = '<span>' + from.querySelector('.book__title').textContent + '</span>';
    ghost.style.cssText = 'left:' + r.left + 'px;top:' + r.top + 'px;width:' + r.width + 'px;height:' + r.height + 'px';
    ghost.hidden = false;
    away = from; from.style.visibility = 'hidden';
    var dx = c.left + c.width / 2 - (r.left + r.width / 2), dy = c.top + c.height / 2 - (r.top + r.height / 2);
    var g = ghost.animate([
      { transform: 'perspective(900px)', offset: 0 },
      { transform: 'perspective(900px) translate(0,' + (-r.height * 0.12).toFixed(0) + 'px)', offset: 0.25 },
      { transform: 'perspective(900px) translate(' + (dx * 0.6).toFixed(0) + 'px,' + (dy * 0.6).toFixed(0) + 'px) scale(' + (s * 0.8).toFixed(3) + ') rotateY(30deg)', offset: 0.7 },
      { transform: 'perspective(900px) translate(' + dx.toFixed(0) + 'px,' + dy.toFixed(0) + 'px) scale(' + s.toFixed(3) + ') rotateY(90deg)', offset: 1 }
    ], { duration: 650, easing: 'cubic-bezier(.4,0,.2,1)', fill: 'forwards' });
    anims.push(g);
    g.finished.then(function () {
      if (!dlg.open) return;
      ghost.hidden = true;
      // 2. The closed book turns the rest of the way to show its cover, then 3. opens.
      dlg.classList.remove('is-arriving');
      var t = bookEl.animate([{ transform: 'rotateY(-90deg)' }, { transform: 'none' }], { duration: 320, easing: 'cubic-bezier(.2,.6,.3,1)' });
      anims.push(t);
      t.finished.then(function () { if (dlg.open) dlg.classList.add('is-open'); }, function () {});
    }, function () {});
  }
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
      var padB = parseFloat(cs.paddingTop) * 2 + (num ? textWidth(num.textContent, num) + 10 : 0) + 8, padI = parseFloat(cs.paddingLeft) * 2 + 4;
      var tw = textWidth(t.textContent, t), aw = textWidth(au.textContent, au);
      var tLine = parseFloat(tcs.lineHeight) || 18, aLine = parseFloat(acs.lineHeight) || 12, gap = parseFloat(cs.rowGap) || 4;
      var need = Math.max(tw, aw) + padB, base = row * (+b.dataset.h || .9), lines = need > maxH && tw + padB > maxH ? 2 : 1;
      b.style.setProperty('--h', Math.min(maxH, Math.max(base, need)).toFixed(1) + 'px');
      var fit = lines * tLine + gap + aLine + padI;
      if (fit > a.getBoundingClientRect().width) b.style.setProperty('--w', fit.toFixed(1) + 'px');
    });
  }
  var rs = 0;
  window.addEventListener('resize', function () { cancelAnimationFrame(rs); rs = requestAnimationFrame(size); });
  views.forEach(function (b) { b.addEventListener('click', function () { requestAnimationFrame(size); }); });

  setView(view, false);
  render();
  size();
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(size);
})();
