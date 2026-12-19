/* The Books page: shelf chips, sorting, and Shelf or List view (kept in localStorage 'jb-books-view').
   On a touch screen the first tap on a spine lifts it and shows its card; the second follows the link.
   Without this script the books are a plain list in the order they were added. */
(function () {
  'use strict';
  var root = document.querySelector('[data-books]');
  if (!root) return;
  var list = root.querySelector('[data-books-list]'), status = root.querySelector('[data-books-status]');
  var books = [].slice.call(list.children), shelf = '', sort = 'order', view = 'shelf';
  var chips = [].slice.call(root.querySelectorAll('[data-books-shelf]')), select = root.querySelector('[data-books-sort]');
  var views = [].slice.call(root.querySelectorAll('[data-books-view]'));
  root.querySelector('[data-books-bar]').hidden = false;
  try { view = localStorage.getItem('jb-books-view') === 'list' ? 'list' : 'shelf'; } catch (e) {}

  var SORTS = {
    order: function (a, b) { return a.dataset.order - b.dataset.order; },
    title: function (a, b) { return a.dataset.title.localeCompare(b.dataset.title); },
    author: function (a, b) { return a.dataset.author.localeCompare(b.dataset.author) || a.dataset.order - b.dataset.order; },
    rating: function (a, b) { return b.dataset.rating - a.dataset.rating || a.dataset.order - b.dataset.order; }
  };
  var SAID = { order: 'most recently added first', title: 'by title', author: 'by author', rating: 'my favorites first' };

  function render() {
    books.slice().sort(SORTS[sort]).forEach(function (b) { list.appendChild(b); });
    var n = 0;
    books.forEach(function (b) { var on = !shelf || b.dataset.shelf === shelf; b.hidden = !on; if (on) n++; b.classList.remove('is-out'); });
    chips.forEach(function (c) { var on = c.getAttribute('data-books-shelf') === shelf; c.classList.toggle('is-on', on); c.setAttribute('aria-pressed', String(on)); });
    var chip = chips.filter(function (c) { return c.getAttribute('data-books-shelf') === shelf; })[0];
    var what = shelf && chip ? chip.firstChild.textContent.trim().toLowerCase() + ' ' : '';
    status.textContent = n + ' ' + what + (n === 1 ? 'book' : 'books') + ', ' + SAID[sort] + '.';
    if (sort === 'rating') status.textContent += ' Unrated ones come after the rated ones.';
  }
  function setView(v, save) {
    view = v;
    root.classList.toggle('books--shelf', v === 'shelf');
    views.forEach(function (b) { b.setAttribute('aria-pressed', String(b.getAttribute('data-books-view') === v)); });
    if (save) { try { localStorage.setItem('jb-books-view', v); } catch (e) {} }
  }

  chips.forEach(function (c) { c.addEventListener('click', function () { shelf = c.getAttribute('data-books-shelf'); render(); }); });
  if (select) select.addEventListener('change', function () { sort = select.value; render(); });
  views.forEach(function (b) { b.addEventListener('click', function () { setView(b.getAttribute('data-books-view'), true); }); });

  // Keep a spine's card inside the window.
  function place(b) {
    var card = b.querySelector('.book__more');
    if (!card) return;
    card.style.setProperty('--nudge', '0px');
    var r = card.getBoundingClientRect(), pad = 8, W = document.documentElement.clientWidth, nudge = 0;
    if (r.left < pad) nudge = pad - r.left; else if (r.right > W - pad) nudge = W - pad - r.right;
    card.style.setProperty('--nudge', nudge.toFixed(0) + 'px');
  }
  list.addEventListener('pointerover', function (e) { var b = e.target.closest && e.target.closest('.book'); if (b && view === 'shelf') place(b); });
  list.addEventListener('focusin', function (e) { var b = e.target.closest && e.target.closest('.book'); if (b && view === 'shelf') place(b); });

  // Touch: lift first, follow the link on the second tap.
  var touch = false;
  list.addEventListener('pointerdown', function (e) { touch = e.pointerType === 'touch'; });
  list.addEventListener('click', function (e) {
    if (view !== 'shelf' || !touch) return;
    var b = e.target.closest && e.target.closest('.book');
    if (!b || b.classList.contains('is-out')) return;
    e.preventDefault();
    books.forEach(function (o) { if (o !== b) o.classList.remove('is-out'); });
    b.classList.add('is-out'); place(b);
  });
  document.addEventListener('pointerdown', function (e) { if (!list.contains(e.target)) books.forEach(function (b) { b.classList.remove('is-out'); }); });

  setView(view, false);
  render();
})();
