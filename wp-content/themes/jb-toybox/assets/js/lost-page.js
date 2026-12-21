/* The 404 page: the "Not found" block is off balance because a 0 is stuck under it.
   Everything on the ledge can be picked up, thrown and stacked. Take the 0 out, or stand the block up some
   other way, and a line under the ledge says so, once. That is all there is to it.

   The block is the one 404.php prints. This script adds three tiles (always 4, 0, 4, never anything read from
   the address), a line of help and the line that answers. Without the script, without Matter.js, or under
   reduced motion, the page keeps the still picture. Nothing is saved.

   Coordinates are pixels from the top-left corner of .lost; the ledge's top edge is at y = H. The ledge has
   ends: a piece that goes over one drops, fades, and comes back in from above. The loop runs only while
   something is moving and the ledge is on screen. */
(function () {
  'use strict';
  var M = window.Matter;
  var box = document.querySelector('.jb-lost'), stage = box && box.querySelector('.lost');
  var blk = stage && stage.querySelector('.blk'), ledge = box && box.querySelector('.floor');
  if (!M || !blk || !ledge || !window.matchMedia || !window.IntersectionObserver || !window.ResizeObserver) return;

  var still = matchMedia('(prefers-reduced-motion: reduce)');
  var head = document.querySelector('.l-head');
  var STEP = 1000 / 60, TILT = -12 * Math.PI / 180, HOLD = 320, FAST = 26;
  var on = false, seen = false, dropped = false, touched = false, upright = false, told = false;
  var engine = null, parts = [], W = 0, H = 0, left = 0, right = 0, shape = '';
  var raf = 0, last = 0, owed = 0, level = 0, hold = null, grab = null;

  /* ---- the added pieces ---- */
  function make(tag, cls, text) { var n = document.createElement(tag); n.className = cls; if (text) n.textContent = text; return n; }
  var tiles = ['4', '0', '4'].map(function (d) { return make('span', 'lost__tile', d); });
  tiles[1].classList.add('lost__tile--stuck');
  var says = make('div', 'jb-lost-says');
  var help = make('p', 'jb-lost-says__line', matchMedia('(hover: hover)').matches
    ? 'A 0 is stuck under it. Things can be picked up.'
    : 'A 0 is stuck under it. Press and hold to lift.');
  var answer = make('p', 'jb-lost-says__line');
  help.setAttribute('aria-hidden', 'true');
  answer.setAttribute('role', 'status');
  says.appendChild(help); says.appendChild(answer);

  /* ---- the world ---- */
  function measure() {
    W = stage.clientWidth; H = stage.clientHeight;
    var x = stage.getBoundingClientRect().left;
    left = 2 - x; right = document.documentElement.clientWidth - 6 - x; // the sides of the window, less a shadow
    return [W, H, Math.round(x), Math.round(right), blk.offsetWidth, blk.offsetHeight].join();
  }

  function build() {
    dropGrab();
    shape = measure();
    if (engine) { M.Composite.clear(engine.world, false); M.Engine.clear(engine); }
    engine = M.Engine.create({ enableSleeping: true, positionIterations: 10, velocityIterations: 8 });
    engine.gravity.y = 1.5;
    M.Events.on(engine, 'collisionStart', knock);

    var w = blk.offsetWidth, h = blk.offsetHeight, s = Math.round(w * .16), x0 = W * .18;
    stage.style.setProperty('--tile', s + 'px');
    // The ledge is the drawn one: it reaches a little past the stage at both ends.
    var over = (ledge.offsetWidth - W) / 2, deep = 60, fixed = { isStatic: true, friction: 1 };
    M.Composite.add(engine.world, [
      M.Bodies.rectangle(W / 2, H + deep / 2, W + over * 2, deep, fixed),
      M.Bodies.rectangle(left - 100, H - 1500, 200, 6000, { isStatic: true, friction: 0 }),
      M.Bodies.rectangle(right + 100, H - 1500, 200, 6000, { isStatic: true, friction: 0 })
    ]);

    var up = upright, c = Math.cos(TILT), n = Math.sin(TILT);
    parts = [];
    // Leaning, exactly as the still picture has it: turned about its bottom-left corner. The 0 fits under the far end.
    if (up) put(blk, x0 + w / 2, H - h / 2, w, h, 0);
    else put(blk, x0 + w / 2 * c + h / 2 * n, H + w / 2 * n - h / 2 * c, w, h, TILT);
    var fall = dropped ? 0 : 1;
    // The other two drop a short way onto the ledge the first time, clear of the block's overhanging corners.
    put(tiles[0], Math.max(s * .5, x0 - s * 1.2), H - s / 2 - fall * s, s, s, fall * -.06);
    if (up) put(tiles[1], x0 + w * .7, H - h - s / 2, s, s, 0);
    else put(tiles[1], x0 + s / Math.tan(-TILT) + s / 2 + 1, H - s / 2, s, s, 0);
    put(tiles[2], Math.min(W - s * .6, x0 + w + s * 1.2), H - s / 2 - fall * s * 1.3, s, s, fall * .06);
    level = 0;
    draw();
  }

  function put(el, x, y, w, h, a) {
    var b = M.Bodies.rectangle(x, y, w, h, { angle: a, friction: el === blk ? .6 : 1, frictionStatic: 1.5, restitution: .12, density: .001, sleepThreshold: 40 });
    M.Composite.add(engine.world, b);
    parts.push({ el: el, b: b, w: w, h: h, out: 0 });
  }

  function draw() {
    parts.forEach(function (p) {
      var a = p.b.angle, c = Math.cos(a), s = Math.sin(a), x = p.b.position.x, y = p.b.position.y;
      p.el.style.transform = 'translate(' + (x - p.w / 2).toFixed(2) + 'px,' + (y - p.h / 2).toFixed(2) + 'px) rotate(' + a.toFixed(4) + 'rad)';
      // The shadow falls the same way whichever way up the piece is.
      p.el.style.setProperty('--sx', (3 * c + 4 * s).toFixed(2) + 'px');
      p.el.style.setProperty('--sy', (4 * c - 3 * s).toFixed(2) + 'px');
      var o = Math.max(0, Math.min(1, 1 - (y - H) / 130));
      p.el.style.opacity = o < 1 ? o.toFixed(2) : '';
    });
  }

  /* ---- time ---- */
  function kick() { if (!raf && on && (seen || grab)) { last = 0; raf = requestAnimationFrame(frame); } }
  function frame(now) {
    raf = 0;
    if (!on || !(seen || grab)) return;
    owed = Math.min(owed + (last ? now - last : STEP), STEP * 4); last = now;
    while (owed >= STEP - .5) { owed -= STEP; step(); }
    draw();
    if (grab || !parts.every(function (p) { return p.b.isSleeping; })) raf = requestAnimationFrame(frame);
  }
  function step() {
    if (grab) { grab.c.pointA = reach(grab.x, grab.y); M.Sleeping.set(grab.p.b, false); }
    M.Engine.update(engine, STEP);
    parts.forEach(function (p) {
      var b = p.b, x = b.position.x;
      if (grab && grab.p === p) { p.out = 0; return; }
      // Over an end, or caught between an end and the window: count, then bring it back.
      p.out = x < 0 || x > W ? p.out + 1 : 0;
      if (b.position.y > H + 130 || p.out > 90 || !isFinite(x + b.position.y)) back(p);
    });
    stood();
  }
  function wakeAll() { parts.forEach(function (p) { M.Sleeping.set(p.b, false); }); }

  function back(p) {
    var x = p.b.position.x < W / 2 ? W * .3 : W * .7;
    p.out = 0;
    M.Body.setPosition(p.b, { x: x, y: -p.h });
    M.Body.setVelocity(p.b, { x: 0, y: 0 });
    M.Body.setAngle(p.b, x < W / 2 ? -.1 : .1);
    M.Body.setAngularVelocity(p.b, 0);
    M.Sleeping.set(p.b, false);
  }

  /* ---- is it standing? ---- */
  function stood() {
    var b = parts[0].b, turn = Math.abs(Math.atan2(Math.sin(b.angle), Math.cos(b.angle)));
    var flat = touched && !(grab && grab.p === parts[0]) && turn < .03 && b.speed < .3 && b.angularSpeed < .004
      && b.position.x > 0 && b.position.x < W && b.position.y < H;
    level = flat ? level + 1 : 0;
    if (turn > .1) upright = false;
    if (level < 24) return;
    upright = true;
    if (told) return;
    told = true;
    help.hidden = true;
    answer.textContent = 'Back on its feet. There is still no page here.';
  }

  /* ---- hands: a mouse or pen picks up at once, a finger presses and holds, so a swipe is still a scroll ---- */
  function reach(cx, cy) {
    var r = stage.getBoundingClientRect(), top = -(r.top + window.scrollY);
    return { x: Math.max(left, Math.min(right, cx - r.left)), y: Math.max(top, Math.min(H - 4, cy - r.top)) };
  }
  function take(p, id, x, y) {
    var pt = reach(x, y), b = p.b;
    touched = true;
    wakeAll();
    var c = M.Constraint.create({ pointA: pt, bodyB: b, pointB: { x: pt.x - b.position.x, y: pt.y - b.position.y }, length: 0, stiffness: .16, damping: .12 });
    M.Composite.add(engine.world, c);
    grab = { p: p, id: id, x: x, y: y, c: c };
    box.classList.add('jb-lost--held');
    kick();
  }
  function dropGrab() {
    if (hold) { clearTimeout(hold.timer); hold = null; }
    if (!grab) return;
    var b = grab.p.b, v = b.velocity, f = Math.hypot(v.x, v.y);
    M.Composite.remove(engine.world, grab.c);
    if (f > FAST) M.Body.setVelocity(b, { x: v.x * FAST / f, y: v.y * FAST / f });
    if (b.angularSpeed > .25) M.Body.setAngularVelocity(b, b.angularVelocity > 0 ? .25 : -.25);
    grab = null;
    box.classList.remove('jb-lost--held');
    wakeAll();
    kick();
  }
  stage.addEventListener('pointerdown', function (e) {
    if (!on || e.button || grab || hold) return;
    var p = parts.filter(function (q) { return q.el.contains(e.target); })[0];
    if (!p) return;
    if (e.pointerType !== 'touch') { take(p, e.pointerId, e.clientX, e.clientY); e.preventDefault(); return; }
    hold = { id: e.pointerId, x: e.clientX, y: e.clientY, timer: setTimeout(function () {
      var h = hold; hold = null;
      take(p, h.id, h.x, h.y);
      if (navigator.vibrate) navigator.vibrate(12);
    }, HOLD) };
  });
  window.addEventListener('pointermove', function (e) {
    if (hold && e.pointerId === hold.id && Math.hypot(e.clientX - hold.x, e.clientY - hold.y) > 10) { clearTimeout(hold.timer); hold = null; }
    if (grab && e.pointerId === grab.id) { grab.x = e.clientX; grab.y = e.clientY; }
  });
  function letGo(e) { if ((grab && e.pointerId === grab.id) || (hold && e.pointerId === hold.id)) dropGrab(); }
  window.addEventListener('pointerup', letGo);
  window.addEventListener('pointercancel', letGo);
  window.addEventListener('blur', dropGrab);
  // While a finger holds a piece, the page must not scroll under it.
  stage.addEventListener('touchmove', function (e) { if (grab && e.cancelable) e.preventDefault(); }, { passive: false });
  stage.addEventListener('contextmenu', function (e) { if (grab || hold) e.preventDefault(); });
  stage.addEventListener('dragstart', function (e) { e.preventDefault(); });

  /* ---- a short, quiet knock, as in the pile; never before the visitor has picked something up ---- */
  var ac = null, knocked = 0;
  function knock(e) {
    if (!touched) return;
    var hit = 0;
    e.pairs.forEach(function (p) {
      var a = p.bodyA, b = p.bodyB;
      hit = Math.max(hit, Math.hypot(a.velocity.x - b.velocity.x, a.velocity.y - b.velocity.y) * (Math.max(a.isStatic ? 0 : a.area, b.isStatic ? 0 : b.area) > 9000 ? 1 : .6));
    });
    var now = performance.now();
    if (hit < 3 || now - knocked < 90) return;
    knocked = now;
    try {
      if (localStorage.getItem('jb-sound') === 'off') return;
      ac = ac || new (window.AudioContext || window.webkitAudioContext)();
      var o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime, f = 210 - Math.min(90, hit * 6);
      o.type = 'triangle'; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f * .55, t + .07);
      g.gain.setValueAtTime(Math.min(.04, hit * .003), t); g.gain.exponentialRampToValueAtTime(.0001, t + .09);
      o.connect(g); g.connect(ac.destination); o.start(t); o.stop(t + .11);
    } catch (er) {}
  }

  /* ---- on and off ---- */
  function start() {
    if (on || still.matches) return;
    on = true;
    tiles.forEach(function (t) { stage.appendChild(t); });
    box.insertAdjacentElement('afterend', says);
    box.classList.add('jb-lost--live');
    if (head) head.classList.add('jb-lost-head');
    build();
    kick();
  }
  function stop() {
    if (!on) return;
    dropGrab();
    on = false;
    cancelAnimationFrame(raf); raf = 0;
    tiles.forEach(function (t) { t.remove(); });
    says.remove();
    box.classList.remove('jb-lost--live');
    if (head) head.classList.remove('jb-lost-head');
    ['transform', '--sx', '--sy', 'opacity'].forEach(function (k) { blk.style.removeProperty(k); });
    parts = [];
  }
  function refit() { if (on && measure() !== shape) { build(); kick(); } }

  new IntersectionObserver(function (list) {
    seen = list[list.length - 1].isIntersecting;
    if (seen) { kick(); if (on) dropped = true; }
  }).observe(box);
  var ro = new ResizeObserver(refit);
  ro.observe(stage); ro.observe(blk);
  window.addEventListener('resize', refit);
  if (still.addEventListener) still.addEventListener('change', function () { if (still.matches) stop(); else start(); });
  start();
})();
