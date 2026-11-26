(function () {
  'use strict';

  function createDeck(entries, random = Math.random) {
    let deck = [];
    let index = 0;
    let last;

    return function draw() {
      if (!entries.length) return undefined;
      if (index === deck.length) {
        deck = entries.slice();
        for (let i = deck.length - 1; i > 0; i--) {
          const j = Math.floor(random() * (i + 1));
          [deck[i], deck[j]] = [deck[j], deck[i]];
        }
        // Preserve the new shuffle unless its first prize would repeat.
        if (deck.length > 1 && deck[0] === last) {
          const j = 1 + Math.floor(random() * (deck.length - 1));
          [deck[0], deck[j]] = [deck[j], deck[0]];
        }
        index = 0;
      }
      last = deck[index++];
      return last;
    };
  }

  if (typeof module === 'object' && module.exports) module.exports = { createDeck };
  if (typeof document === 'undefined') return;

  // The two horizontal coordinates are the claw and parcel positions along
  // the rail. Depth, sway and pinch animate the tether and its two fingers.
  const poses = [
    { time: 0,    claw: 12, depth: 0,  sway: 0,  pinch: 0, parcel: 40, drop: 34 },
    { time: 0.18, claw: 40, depth: 0,  sway: 0,  pinch: 0, parcel: 40, drop: 34 },
    { time: 0.34, claw: 40, depth: 34, sway: 0,  pinch: 0, parcel: 40, drop: 34 },
    { time: 0.43, claw: 40, depth: 34, sway: 0,  pinch: 1, parcel: 40, drop: 34 },
    { time: 0.57, claw: 40, depth: 0,  sway: 0,  pinch: 1, parcel: 40, drop: 0 },
    { time: 0.68, claw: 62, depth: 0,  sway: 10, pinch: 1, parcel: 62, drop: 0 },
    { time: 0.76, claw: 83, depth: 0,  sway: -5, pinch: 1, parcel: 83, drop: 0 },
    { time: 0.81, claw: 83, depth: 0,  sway: 0,  pinch: 0, parcel: 83, drop: 0 },
    { time: 0.9,  claw: 83, depth: 0,  sway: 0,  pinch: 0, parcel: 83, drop: 51 },
    { time: 1,    claw: 12, depth: 0,  sway: 0,  pinch: 0, parcel: 83, drop: 51 },
  ];
  const duration = 1840;

  function animateDraw(stage, onFinish) {
    let firstFrame;
    let frame = requestAnimationFrame(step);

    function step(now) {
      if (firstFrame === undefined) firstFrame = now;
      const progress = (now - firstFrame) / duration;
      if (progress >= 1) {
        onFinish();
        return;
      }

      const next = poses.findIndex((pose) => pose.time > progress);
      const from = poses[next - 1];
      const to = poses[next];
      const t = (progress - from.time) / (to.time - from.time);
      const ease = next === 8 ? t * t : t * t * (3 - 2 * t);
      const at = (name) => from[name] + (to[name] - from[name]) * ease;
      const sway = at('sway');
      const radians = sway * Math.PI / 180;
      // The parcel’s center is 28px below the tether pivot when held high.
      const drop = at('drop');
      const swingX = -28 * Math.sin(radians);
      const swingY = 28 * (Math.cos(radians) - 1);

      stage.style.setProperty('--draw-claw-x', `${at('claw')}%`);
      stage.style.setProperty('--draw-depth', `${at('depth')}px`);
      stage.style.setProperty('--draw-sway', `${sway}deg`);
      stage.style.setProperty('--draw-pinch', `${at('pinch') * 29}deg`);
      stage.style.setProperty('--draw-parcel-x', `calc(${at('parcel')}% + ${swingX}px)`);
      stage.style.setProperty('--draw-parcel-y', `${drop + swingY}px`);
      frame = requestAnimationFrame(step);
    }

    return function stop() {
      cancelAnimationFrame(frame);
      for (const property of ['claw-x', 'depth', 'sway', 'pinch', 'parcel-x', 'parcel-y']) {
        stage.style.removeProperty(`--draw-${property}`);
      }
    };
  }

  function mount(section) {
    let entries;
    try {
      entries = JSON.parse(section.querySelector('[data-draw-catalog]').textContent);
    } catch (error) {
      return;
    }
    if (!Array.isArray(entries) || !entries.length) return;

    const cabinet = section.closest('[data-cabinet]');
    const rack = cabinet.querySelector('.rack[data-stack]');
    const stage = section.querySelector('[data-draw-stage]');
    const button = section.querySelector('[data-draw-button]');
    const prize = section.querySelector('[data-draw-prize]');
    const title = section.querySelector('[data-draw-title]');
    const status = section.querySelector('[data-draw-status]');
    const ant = section.querySelector('[data-draw-ant]');
    const destination = section.querySelector('[data-draw-link]');
    const linkLabel = section.querySelector('[data-draw-link-label]');
    const newTab = section.querySelector('[data-draw-new-tab]');
    const reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)');
    const draw = createDeck(entries);
    let motion = !rack || !rack.__stack || rack.__stack.state().motion;
    let pending;
    let stop;

    function finish() {
      if (!pending) return;
      const entry = pending;
      pending = undefined;
      if (stop) stop();
      stop = undefined;

      const play = entry.action === 'Play';
      title.textContent = entry.title;
      status.textContent = entry.title;
      ant.hidden = entry.slug !== 'picnic-raid';
      destination.href = entry.url;
      linkLabel.textContent = play ? section.dataset.play : section.dataset.read;
      newTab.hidden = !play;
      if (play) {
        destination.target = '_blank';
        destination.rel = 'noopener';
      } else {
        destination.removeAttribute('target');
        destination.removeAttribute('rel');
      }
      prize.hidden = false;
      button.textContent = section.dataset.again;
      button.removeAttribute('aria-disabled');
    }

    button.addEventListener('click', () => {
      if (pending) return;
      pending = draw();
      if ((reduced && reduced.matches) || !motion ||
          !window.requestAnimationFrame || !window.cancelAnimationFrame || document.hidden) {
        finish();
        return;
      }
      button.setAttribute('aria-disabled', 'true');
      status.textContent = section.dataset.drawing;
      stop = animateDraw(stage, finish);
    });

    cabinet.addEventListener('jb:motion', (event) => {
      if (event.target !== rack || !event.detail) return;
      motion = event.detail.on;
      if (!motion) finish();
    });
    if (reduced && reduced.addEventListener) reduced.addEventListener('change', finish);
    else if (reduced && reduced.addListener) reduced.addListener(finish);
    window.addEventListener('resize', finish);
    window.addEventListener('pagehide', finish);
    window.addEventListener('pageshow', (event) => { if (event.persisted) finish(); });
    document.addEventListener('visibilitychange', () => { if (document.hidden) finish(); });
    section.hidden = false;
  }

  document.querySelectorAll('[data-cabinet-draw]').forEach(mount);
})();
