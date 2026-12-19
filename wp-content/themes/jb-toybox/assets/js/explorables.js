/* Explorables: live pieces inside an article's text. See inc/explorables.php for the markup. */
(function () {
  'use strict';

  // 3e15 -> "3 quadrillion"; small numbers get commas.
  var NAMES = [[1e15, 'quadrillion'], [1e12, 'trillion'], [1e9, 'billion'], [1e6, 'million']];
  function words(n) {
    for (var i = 0; i < NAMES.length; i++) {
      if (n >= NAMES[i][0]) {
        var v = n / NAMES[i][0];
        return (v >= 10 ? Math.round(v) : Math.round(v * 10) / 10).toLocaleString('en-US') + ' ' + NAMES[i][1];
      }
    }
    return Math.round(n).toLocaleString('en-US');
  }
  function years(y) {
    if (y < 1) return Math.max(1, Math.round(y * 365)) + ' days';
    if (y < 1e6) return words(Number(y.toPrecision(2))) + ' years';
    return words(y) + ' years';
  }

  /* Stars per galaxy: the slider is log10 of stars in an average galaxy. */
  document.querySelectorAll('[data-explorable="stars"]').forEach(function (box) {
    var slider = box.querySelector('[data-x="slider"]');
    if (!slider) return;
    var galaxies = Number(box.getAttribute('data-galaxies')) || 300000;
    var out = function (k) { return box.querySelector('[data-x="' + k + '"]'); };
    var SECONDS_PER_YEAR = 365.25 * 86400, UNIVERSE = 13.8e9;
    function update() {
      var per = Math.pow(10, Number(slider.value)), total = per * galaxies, y = total / SECONDS_PER_YEAR;
      out('per').textContent = words(per);
      out('total').textContent = words(total);
      out('years').textContent = years(y);
      var note = out('note');
      if (note) note.textContent = y > UNIVERSE ? ' That\u2019s longer than the universe has existed.' : '';
      slider.setAttribute('aria-valuetext', words(per) + ' stars per galaxy');
    }
    box.querySelectorAll('[hidden][data-x="controls"]').forEach(function (el) { el.hidden = false; });
    slider.addEventListener('input', update);
    box.querySelectorAll('[data-stars]').forEach(function (b) {
      b.addEventListener('click', function () { slider.value = b.getAttribute('data-stars'); update(); });
    });
    update();
  });

  /* A guess before a toy, the toy's answer after it, and everyone's so far. */
  var LABEL = { none: 'none', few: 'a few (up to hundreds)', thousands: 'thousands', millions: 'millions', billions: 'billions or more' };
  var SHORT = { none: 'None', few: 'A few', thousands: 'Thousands', millions: 'Millions', billions: 'Billions+' };
  var ORDER = ['none', 'few', 'thousands', 'millions', 'billions'];
  function bucket(n) { return n < 1 ? 'none' : n < 1e3 ? 'few' : n < 1e6 ? 'thousands' : n < 1e9 ? 'millions' : 'billions'; }
  function civText(n) {
    if (n >= 1) return 'about ' + words(n < 100 ? Math.round(n) : Number(n.toPrecision(2))) + (Math.round(n) === 1 ? ' civilization' : ' civilizations');
    if (n <= 0) return 'none at all';
    var odds = 1 / n;
    return 'less than one: about a 1 in ' + words(Number(odds.toPrecision(2))) + ' chance there was even one';
  }

  document.querySelectorAll('[data-guess]').forEach(function (box) {
    var name = box.getAttribute('data-guess');
    var result = document.querySelector('[data-guess-result="' + name + '"]');
    var key = 'jb-guess-' + name, guess = null, sent = false;
    try { guess = localStorage.getItem(key); sent = !!localStorage.getItem(key + '-sent'); } catch (e) {}
    var buttons = box.querySelectorAll('[data-guess-pick]');
    box.querySelectorAll('[hidden][data-x="controls"]').forEach(function (el) { el.hidden = false; });
    function mark() {
      buttons.forEach(function (b) { b.setAttribute('aria-pressed', String(b.getAttribute('data-guess-pick') === guess)); });
      var said = box.querySelector('[data-guess-said]');
      if (said) said.textContent = guess ? 'Your guess: ' + LABEL[guess] + '. Now press Play.' : '';
    }
    buttons.forEach(function (b) {
      b.addEventListener('click', function () {
        guess = b.getAttribute('data-guess-pick');
        try { localStorage.setItem(key, guess); } catch (e) {}
        mark();
      });
    });
    mark();
    if (!result) return;

    function chart(counts, mine) {
      var total = 0;
      ORDER.forEach(function (b) { total += counts.answer[b] || 0; });
      if (total < 5) return '<p class="guess__few">Not enough answers yet to show everyone\u2019s. Yours is counted.</p>';
      var max = 1;
      ORDER.forEach(function (b) { max = Math.max(max, counts.guess[b] || 0, counts.answer[b] || 0); });
      var rows = ORDER.map(function (b) {
        var g = counts.guess[b] || 0, a = counts.answer[b] || 0;
        return '<tr' + (b === mine ? ' class="is-mine"' : '') + '><th scope="row">' + SHORT[b] + '</th>' +
          '<td><span class="guess__bar guess__bar--guess" style="--w:' + (g / max) + '"></span><span class="guess__n">' + g + '</span></td>' +
          '<td><span class="guess__bar guess__bar--answer" style="--w:' + (a / max) + '"></span><span class="guess__n">' + a + '</span></td></tr>';
      }).join('');
      return '<table class="guess__chart"><caption>Everyone so far: what they guessed, and what their odds gave</caption>' +
        '<thead><tr><th scope="col">Civilizations</th><th scope="col">Guessed</th><th scope="col">Odds gave</th></tr></thead><tbody>' + rows + '</tbody></table>';
    }

    window.addEventListener('message', function (e) {
      if (e.origin !== location.origin || !e.data || e.data.jb !== name || e.data.type !== 'answer') return;
      var n = Number(e.data.civilizations);
      if (!isFinite(n)) return;
      var b = bucket(n);
      var lead = (guess ? 'You guessed ' + LABEL[guess] + '. ' : '') + 'Your odds gave ' + civText(n) + '.';
      if (guess) lead += guess === b ? ' Right in your range.' : ORDER.indexOf(guess) < ORDER.indexOf(b) ? ' More than you guessed.' : ' Fewer than you guessed.';
      var counts = (window.jbGuess && window.jbGuess.counts) || null;
      result.hidden = false;
      result.innerHTML = '<p class="guess__lead">' + lead + '</p>' + (counts ? chart(counts, b) : '');
      if (sent || !window.jbGuess || document.body.classList.contains('logged-in')) return;
      sent = true;
      try { localStorage.setItem(key + '-sent', '1'); } catch (err) {}
      fetch(window.jbGuess.url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ guess: guess || '', answer: b }) })
        .then(function (r) { return r.ok ? r.json() : null; })
        .then(function (c) { if (c) { window.jbGuess.counts = c; result.innerHTML = '<p class="guess__lead">' + lead + '</p>' + chart(c, b); } })
        .catch(function () {});
    });
  });
})();
