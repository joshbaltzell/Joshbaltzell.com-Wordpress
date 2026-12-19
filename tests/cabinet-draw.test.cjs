const assert = require('node:assert/strict');
const test = require('node:test');
const { createDeck } = require('../wp-content/themes/jb-toybox/assets/js/cabinet-draw.js');

test('an empty cabinet never awards an entry', () => {
  const draw = createDeck([]);
  assert.equal(draw(), undefined);
  assert.equal(draw(), undefined);
});

test('a single entry can be awarded again when the deck resets', () => {
  const game = { id: 1 };
  const draw = createDeck([game]);
  assert.equal(draw(), game);
  assert.equal(draw(), game);
});

test('a full cycle awards every entry exactly once', () => {
  const draw = createDeck(['game', 'essay', 'photograph'], () => 0);
  assert.deepEqual([draw(), draw(), draw()].sort(), ['essay', 'game', 'photograph']);
});

test('the last entry of a cycle cannot also start the next cycle', () => {
  const randomValues = [0.99, 0, 0.99];
  const draw = createDeck(['game', 'essay'], () => randomValues.shift());
  draw();
  const last = draw();
  const next = draw();
  assert.notEqual(next, last);
  assert.equal(draw(), last);
});

test('entries beyond the initial 36 cards are in the draw', () => {
  const ids = Array.from({ length: 50 }, (_, index) => index + 1);
  const draw = createDeck(ids, () => 0.5);
  const awarded = Array.from({ length: 50 }, () => draw());
  assert.deepEqual(new Set(awarded), new Set(ids));
});
