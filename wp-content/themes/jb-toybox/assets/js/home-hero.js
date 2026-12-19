// The home page opening: "Say it another way" moves to the next headline (the first is picked at random by a
// small script right after the headline, before it paints), and the featured spot shows one of its blocks,
// at random or the newest, with "Show me another" to go round them.
(() => {
  const headline = document.querySelector('[data-headlines]');
  const nextLine = document.querySelector('[data-headline-next]');
  if (headline && nextLine) {
    const lines = JSON.parse(headline.dataset.headlines);
    let at = Number(headline.dataset.at) || 0;
    nextLine.hidden = false;
    nextLine.addEventListener('click', () => {
      at = (at + 1) % lines.length;
      headline.textContent = lines[at];
    });
  }

  const feature = document.querySelector('[data-home-feature]');
  if (!feature) return;
  const slots = [...feature.querySelectorAll('.cabinet__features > li')];
  if (slots.length < 2) return;
  let shown = feature.dataset.homeFeature === 'random' ? Math.floor(Math.random() * slots.length) : 0;
  const show = (i) => slots.forEach((li, n) => { li.hidden = n !== i; });
  show(shown);
  const another = feature.querySelector('[data-feature-next]');
  if (another) {
    another.hidden = false;
    another.addEventListener('click', () => {
      shown = (shown + 1) % slots.length;
      show(shown);
    });
  }
})();
