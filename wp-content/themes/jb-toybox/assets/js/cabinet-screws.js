/* The home page cabinet's two screws. Turn one out (drag round it anticlockwise, or press it: each press is a
   quarter turn) and it drops away. With one screw gone the cabinet swings on the other until its edge meets the
   side of the window; with both gone it falls and lands on the footer. The pile inside leans with it (stack.js
   listens for 'jb-cabinet'). "Screw it back on" puts everything right. Nothing is saved: a reload resets it. */
(function () {
  'use strict';
  var cab = document.querySelector('[data-cabinet]');
  var screws = cab ? cab.querySelectorAll('[data-screw]') : [];
  if (!screws.length) return;

  var reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  var TURNS = 720;                       // degrees to get a screw out: two full turns
  var turned = { l: 0, r: 0 }, gone = { l: false, r: false };
  var pose = { a: 0, y: 0 };             // the cabinet: angle (deg, clockwise) and drop (px)
  var origin = null, raf = 0, putBack = null, footerLine = null, footerText = '';
  screws.forEach(function (s) { s.hidden = false; });

  /* ---- sound: a click per quarter turn, a thud on landing; only if the site's sound is on ---- */
  var ac = null;
  function soundOn() { try { return localStorage.getItem('jb-sound') !== 'off'; } catch (e) { return true; } }
  function tone(type, freq, dur, gain, to) {
    if (!soundOn()) return;
    try {
      ac = ac || new (window.AudioContext || window.webkitAudioContext)();
      var o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime;
      o.type = type; o.frequency.setValueAtTime(freq, t);
      if (to) o.frequency.exponentialRampToValueAtTime(to, t + dur);
      g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(g); g.connect(ac.destination); o.start(t); o.stop(t + dur + 0.02);
    } catch (e) {}
  }
  function click() { tone('square', 2200 + Math.random() * 500, 0.025, 0.015); }
  function thud(big) { tone('sine', big ? 90 : 140, big ? 0.35 : 0.18, big ? 0.16 : 0.07, big ? 40 : 70); }

  /* ---- turning a screw ---- */
  function setTurn(s, deg) {
    var k = s.getAttribute('data-screw'), before = turned[k];
    if (gone[k]) return;
    turned[k] = Math.max(0, Math.min(TURNS, deg));
    if (Math.floor(turned[k] / 90) !== Math.floor(before / 90)) click();
    s.style.setProperty('--turn', (-turned[k]).toFixed(1) + 'deg');
    s.style.setProperty('--out', (turned[k] / TURNS).toFixed(3));
    if (turned[k] >= TURNS) loose(s);
  }

  screws.forEach(function (s) {
    var drag = null, fromPointer = false;
    function centre() { var r = s.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; }
    s.addEventListener('pointerdown', function (e) {
      if (e.button) return;
      var c = centre();
      drag = { id: e.pointerId, c: c, prev: Math.atan2(e.clientY - c.y, e.clientX - c.x), moved: 0 };
      s.setPointerCapture(e.pointerId); s.classList.add('is-turning'); e.preventDefault();
    });
    s.addEventListener('pointermove', function (e) {
      if (!drag || e.pointerId !== drag.id) return;
      var a = Math.atan2(e.clientY - drag.c.y, e.clientX - drag.c.x), d = a - drag.prev;
      if (d > Math.PI) d -= 2 * Math.PI; else if (d < -Math.PI) d += 2 * Math.PI;
      drag.prev = a; drag.moved += Math.abs(d);
      // On screen, y points down, so anticlockwise (lefty-loosey) is a falling angle.
      var k = s.getAttribute('data-screw');
      setTurn(s, turned[k] - d * 180 / Math.PI);
    });
    function end(e) {
      if (!drag || (e && e.pointerId !== drag.id)) return;
      var tap = drag.moved < 0.25;
      drag = null; s.classList.remove('is-turning');
      fromPointer = true; setTimeout(function () { fromPointer = false; }, 0);
      if (tap) setTurn(s, turned[s.getAttribute('data-screw')] + 90);
    }
    s.addEventListener('pointerup', end);
    s.addEventListener('pointercancel', end);
    // Keyboard (and any click that didn't come through the pointer handlers): a quarter turn.
    s.addEventListener('click', function () { if (!fromPointer) setTurn(s, turned[s.getAttribute('data-screw')] + 90); });
  });

  /* ---- a screw comes out and falls down the window ---- */
  function loose(s) {
    var k = s.getAttribute('data-screw');
    gone[k] = true;
    var r = s.getBoundingClientRect(), other = cab.querySelector('[data-screw]:not([data-screw="' + k + '"])');
    tone('triangle', 900, 0.12, 0.04, 1600);
    if (other && document.activeElement === s) other.focus({ preventScroll: true });
    if (reduce) { s.hidden = true; found(); } else {
      document.body.appendChild(s);
      s.classList.add('cabinet__screw--loose');
      s.style.left = r.left + 'px'; s.style.top = r.top + 'px'; s.style.right = 'auto';
      var x = 0, y = 0, vx = (k === 'l' ? -1 : 1) * (60 + Math.random() * 80), vy = -260, spin = 0, t0 = performance.now(), bounced = false;
      (function fall(now) {
        var dt = Math.min(0.05, (now - t0) / 1000); t0 = now;
        vy += 2200 * dt; x += vx * dt; y += vy * dt; spin += vx * dt * 4;
        if (!bounced && r.top + y > innerHeight - 24) { bounced = true; vy = -vy * 0.35; tone('square', 3000, 0.02, 0.02); }
        s.style.translate = x.toFixed(1) + 'px ' + y.toFixed(1) + 'px';
        s.style.rotate = spin.toFixed(0) + 'deg';
        if (r.top + y < innerHeight + 60 || vy < 0) requestAnimationFrame(fall); else { s.hidden = true; found(); }
      })(t0);
    }
    if (gone.l && gone.r) drop(); else tip(k === 'l' ? 'r' : 'l');
    offerPutBack();
  }

  // A screw that falls off the page ends up in the footer's lost and found (lost-found.js). Putting the cabinet
  // back uses spares, so the count stays.
  function found() { if (window.jbLost) window.jbLost.add('screw'); }

  /* ---- the cabinet ---- */
  function apply() {
    cab.style.transform = 'translateY(' + pose.y.toFixed(1) + 'px) rotate(' + pose.a.toFixed(3) + 'deg)';
    window.dispatchEvent(new CustomEvent('jb-cabinet', { detail: { lean: pose.a * Math.PI / 180 } }));
  }
  function layout() {
    var keep = cab.style.transform;
    cab.style.transform = 'none';
    var r = cab.getBoundingClientRect();
    cab.style.transform = keep;
    return r;
  }

  // Hanging from one screw, the cabinet swings until its free edge meets the side of the window.
  // Only the part of the edge you can see counts, so the swing is as big as it looks.
  function tip(pivot) {
    var r = layout(), sr = cab.querySelector('[data-screw="' + pivot + '"]').getBoundingClientRect();
    var px = sr.left + sr.width / 2 - r.left, py = sr.top + sr.height / 2 - r.top;
    origin = px.toFixed(1) + 'px ' + py.toFixed(1) + 'px';
    cab.style.transformOrigin = origin;
    document.documentElement.style.overflowX = 'clip';
    var W = document.documentElement.clientWidth, dir = pivot === 'l' ? 1 : -1;
    var depth = Math.max(40, Math.min(r.height, innerHeight - r.top) - py); // the lowest visible point of the edge, below the pivot
    var dx = pivot === 'l' ? -px : r.width - px, room = pivot === 'l' ? r.left + px : W - (r.left + px);
    var max = 0;
    for (var a = 0; a < 30; a += 0.02) { // degrees
      var t = a * Math.PI / 180, x = Math.abs(dx) * Math.cos(t) + depth * Math.sin(t);
      if (x >= room - 1) break;
      max = a;
    }
    swing(dir * max);
  }

  function swing(target) {
    cancelAnimationFrame(raf);
    if (reduce) { pose.a = target; apply(); return; }
    var w = 0, t0 = performance.now(), hits = 0, sign = target >= 0 ? 1 : -1;
    (function step(now) {
      var dt = Math.min(0.04, (now - t0) / 1000); t0 = now;
      w += sign * 60 * dt; pose.a += w * dt;               // it falls faster the further it goes
      if ((pose.a - target) * sign >= 0) {                  // against the wall
        pose.a = target;
        if (Math.abs(w) > 1.5 && hits < 4) { thud(false); w = -w * 0.3; hits++; } else { apply(); return; }
      }
      apply(); raf = requestAnimationFrame(step);
    })(t0);
  }

  // Both screws out: it falls straight down, lands flat on the footer, bounces once or twice and settles.
  function drop() {
    cancelAnimationFrame(raf);
    var footer = document.querySelector('.site-footer');
    if (!footer) return;
    var r = layout(), f = footer.getBoundingClientRect();
    var base = parseFloat(getComputedStyle(cab).fontSize) * 0.625; // the cabinet's solid shadow underneath
    var floor = Math.max(0, f.top - r.bottom - base);
    cab.style.zIndex = '5';
    document.documentElement.style.overflowX = 'clip';
    footerLine = footer.querySelector('.site-footer__line');
    if (reduce) { pose.y = floor; pose.a = 0; apply(); landed(true); return; }
    var vy = 0, a0 = pose.a, t0 = performance.now(), bounces = 0;
    (function step(now) {
      var dt = Math.min(0.04, (now - t0) / 1000); t0 = now;
      vy += 2600 * dt; pose.y += vy * dt;
      pose.a = a0 * Math.max(0, 1 - pose.y / Math.max(1, floor)); // it rights itself on the way down
      if (pose.y >= floor) {
        pose.y = floor; pose.a = 0;
        if (bounces === 0) landed(false);
        if (vy > 220 && bounces < 3) { vy = -vy * 0.22; bounces++; if (bounces > 1) thud(false); } else { apply(); return; }
      }
      apply(); raf = requestAnimationFrame(step);
    })(t0);
  }

  function landed(quiet) {
    thud(true);
    window.dispatchEvent(new CustomEvent('jb-cabinet', { detail: { lean: 0, jolt: true } }));
    if (footerLine) { footerText = footerLine.textContent; footerLine.textContent = 'Ow.'; }
    if (quiet) return;
    var page = document.body;
    page.animate([{ translate: '0 0' }, { translate: '0 6px' }, { translate: '0 -3px' }, { translate: '0 1px' }, { translate: '0 0' }], { duration: 380, easing: 'ease-out' });
  }

  /* ---- putting it back ---- */
  function offerPutBack() {
    if (putBack) return;
    putBack = document.createElement('button');
    putBack.type = 'button';
    putBack.className = 'btn btn--small cabinet-put-back';
    putBack.textContent = 'Screw it back on';
    putBack.addEventListener('click', reset);
    document.body.appendChild(putBack);
  }
  function reset() {
    cancelAnimationFrame(raf);
    cab.style.transition = reduce ? '' : 'transform 0.6s cubic-bezier(.2,.8,.2,1)';
    pose.a = 0; pose.y = 0; apply();
    setTimeout(function () {
      cab.style.transition = ''; cab.style.transform = ''; cab.style.transformOrigin = ''; cab.style.zIndex = '';
      document.documentElement.style.overflowX = '';
    }, reduce ? 0 : 650);
    if (footerLine && footerText) footerLine.textContent = footerText;
    footerLine = null;
    var first = cab.firstChild;
    ['r', 'l'].forEach(function (k) {
      var s = document.querySelector('[data-screw="' + k + '"]');
      s.classList.remove('cabinet__screw--loose');
      s.style.left = s.style.top = s.style.right = s.style.translate = s.style.rotate = '';
      cab.insertBefore(s, first); first = s;
      gone[k] = false; turned[k] = 0;
      s.style.setProperty('--turn', '0deg'); s.style.setProperty('--out', '0');
      s.hidden = false;
    });
    tone('square', 2400, 0.03, 0.02);
    if (putBack) { putBack.remove(); putBack = null; }
  }
})();
