(() => {
  const cabinet = document.querySelector('[data-cabinet]');
  const reader = cabinet?.querySelector('#cabinet-story');
  if (typeof reader?.showModal !== 'function') return;

  const title = reader.querySelector('#cabinet-story-title');
  const note = reader.querySelector('#cabinet-story-note');
  const play = reader.querySelector('[data-cabinet-story-play]');
  let trigger;

  cabinet.addEventListener('click', (event) => {
    const button = event.target.closest('[data-cabinet-flip]');
    if (!button || reader.open) return;

    trigger = button;
    title.textContent = button.dataset.cabinetTitle;
    note.textContent = button.dataset.cabinetNote;
    play.hidden = true;
    play.removeAttribute('href');

    if (button.dataset.cabinetPlay) {
      try {
        const url = new URL(button.dataset.cabinetPlay);
        if (url.protocol === 'http:' || url.protocol === 'https:') {
          play.href = url.href;
          play.hidden = false;
        }
      } catch {
        // The reader can still open without a Play destination.
      }
    }

    reader.showModal();
  });

  reader.addEventListener('close', () => {
    if (trigger?.isConnected) trigger.focus({ preventScroll: true });
    trigger = null;
  });

  cabinet.querySelectorAll('[data-cabinet-flip]').forEach((button) => {
    button.hidden = false;
  });
})();
