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
  dlg.addEventListener('close', function () { dlg.classList.remove('is-open'); spread.innerHTML = ''; if (from) from.focus({ preventScroll: true }); });

  function open(b) {
    from = b.querySelector('.book__link');
    var inside = b.querySelector('.book__inside');
    spread.innerHTML = inside.innerHTML;
    dlg.dataset.part = b.dataset.part;
    dlg.querySelector('.book-open__cover-title').textContent = b.querySelector('.book__heading').textContent;
    dlg.querySelector('.book-open__cover-by').textContent = b.querySelector('.book__by').textContent;
    dlg.setAttribute('aria-label', b.querySelector('.book__heading').textContent);
    dlg.classList.remove('is-open');
    dlg.showModal();
    var go = function () { dlg.classList.add('is-open'); };
    if (reduce) go(); else requestAnimationFrame(function () { requestAnimationFrame(go); });
    var link = spread.querySelector('.book__links a');
    if (link) link.focus({ preventScroll: true });
  }
  list.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('.book__link');
    if (!a || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button) return;
    e.preventDefault();
    open(a.closest('.book'));
  });

  setView(view, false);
  render();
})();
