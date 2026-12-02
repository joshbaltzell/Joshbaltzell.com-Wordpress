# News kit

One pattern for toys that explain the mechanism under a news story. The kit draws the page; a toy is one
definition object with a `model()` function. `news-tariff-shelf/` is the worked example, `news-template/` is a
blank one to copy.

## What every toy gets

- **Question, hook and as-of date.** The title is the question the toy answers. The hook says what happened and
  when. The date says when the real-world numbers were checked.
- **Inputs.** Sliders with units, or choice chips. A notch under a slider marks the real-world value. Each input
  says where its number came from: a source link, *Assumption*, or *Your choice*.
- **Presets** and **Reset to real-world numbers.**
- **A live readout**: one sentence that says the result in words, and two or three headline numbers.
- **Charts**: `line` (a value over time, optional log scale), `stack` (one bar split into parts: who pays, where
  the money goes), `bars` (one value per category), `hist` (counts in bins, for agent simulations).
- **Pin this as A**: freezes the current result; the charts then draw it faintly behind the live one and the
  numbers show the difference.
- **Copy link to this scenario**: the inputs that differ from the defaults go in the address
  (`?tariff=25&eat=50`), so a reader can share exactly what they found.
- **What this assumes**: every input and extra assumption in a table, with where each came from. Then *What it
  leaves out* and *Sources*.

## The definition

```js
NewsKit.toy({
  el: '#toy',
  asOf: '2 Dec 2026',
  question: 'How much of a tariff reaches the shelf price, and how fast?',
  hook: 'What happened, when, and what this toy follows.',

  inputs: [
    // a slider; `source` links it, `assumed: true` labels it an assumption, `choice: true` the reader's pick
    { id: 'tariff', label: 'Tariff rate', min: 0, max: 60, step: 1, value: 10, unit: '%', help: '…', choice: true },
    { id: 'absorb', label: 'Exporters absorb', min: 0, max: 50, value: 10, unit: '%', source: { label: '…', url: '…' } },
    // `real` puts the real-world notch somewhere other than the default
    // a choice: options instead of min/max
    { id: 'policy', label: 'Policy', value: 'none', options: [{ value: 'none', label: 'None' }, { value: 'cap', label: 'Price cap' }] }
  ],
  presets: [{ label: 'Mostly imported', values: { imported: 85 } }],

  // values: { id: number or string }. kit: fmt, range, clamp, phase, settle, rng (seeded), normal.
  model: function (v, kit) {
    return {
      readout: 'One sentence that says the result.',
      numbers: [{ label: 'Shelf price, a year on', value: 2.6, unit: '%', digits: 1 }],
      charts: [
        { type: 'line', title: '…', note: 'units', x: { label: 'months', values: [0, 1, 2] }, y: { unit: '%', log: false },
          series: [{ name: 'Total', values: [0, 1, 2] }, { name: 'Part', values: [0, .5, 1], dashed: true, color: 'var(--olive)' }] },
        { type: 'stack', title: 'Who pays', unit: '$', parts: [{ name: 'Shoppers', value: 1.8 }, { name: 'Exporters', value: .2 }] },
        { type: 'bars', title: 'By product', unit: '$', bars: [{ name: 'Sneakers', value: .4 }, { name: 'Sofa', value: 120 }] },
        { type: 'hist', title: 'What each shopper paid', bins: [3, 9, 14, 6], labels: ['$0', '$5', '$10', '$15'], x: { label: 'price' } }
      ]
    };
  },

  assumptions: [{ label: 'Item', value: '$100 at the old price' }],   // extra rows; add `source` when there is one
  limits: ['What the model leaves out, in plain words.'],
  sources: [{ label: 'Title of the source', url: '…', note: 'optional' }],
  credit: 'A toy model by Josh Baltzell. It shows the mechanism, not a forecast.'
});
```

A line chart's `x` can take `mark: index` and `markLabel: 'You are here'` to draw a marker at one position.

Units: `'%'`, `'$'`, `'×'`, or any word (`'GW'`, `'days'`). Units are only for display; the model works in plain
numbers.

## Three shapes of model, one output

1. **Calculator.** Compute the answer straight from the inputs (freight per unit, break-even price).
2. **Time steps.** Loop over months or weeks, carrying a state forward (a workforce pipeline, AI spend). Return
   each step's value as a `line` series. `kit.settle(t, lag)` and `kit.phase(t, mid, width)` are ready-made
   "arrives with a lag" and "phases in around month N" curves.
3. **Agents.** Make a population with `kit.rng(seed)` (seeded, so the same inputs always give the same picture),
   let each one decide, and count. Return a `hist` of the population and `numbers` for the totals.

A toy is often a mix: the tariff toy is a calculator with a time path.

## Building one

1. **The question.** One line, the thing you wanted to know when you read the story. Find the mechanism under
   it; that is what stays useful after the news moves on.
2. **Numbers first.** Find two to five real numbers in a primary source (a central bank, a statistics office, a
   regulator, a company filing, a named study). Anything you can't source is an input marked `assumed: true`.
3. **Copy `news-template/`** to `news-<topic>/`, write the definition, open it with any static server
   (`python3 -m http.server` in `toys/`).
4. **Check the defaults land near the real-world answer** the source reports. If they don't, the model is missing
   something. Say so in `limits`, or fix it.
5. **Write the post**: what you expected, what the toy showed, where it falls short. 300 to 600 words.
6. **Package and upload**: the ZIP needs `kit/` and `news-kit/` copied in with the `../` paths rewritten (as the
   Lemonade lessons do), then Posts → Toy files.

When the news moves (a new rate, a new study), update the defaults, the sources and `asOf`. The code stays.
