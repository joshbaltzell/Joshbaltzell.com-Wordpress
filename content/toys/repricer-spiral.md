# The Repricer Spiral

<!-- Draft of a toy post on joshbaltzell.com. No post exists yet. Describes the published v2.
     Post settings:
       Slug:       repricer-spiral
       Kind:       Toys            Type: Toy      Tags: toy
       Excerpt:    the lead paragraph below
       Featured:   poster-repricer-spiral-light.jpg (already in the Media Library)
       Play:       /play/repricer-spiral/
       Version:    2
       Plays on:   Keyboard, mouse or touch
       Controls:   [Space] play or pause · [S] step · [R] reset · [L] log scale
       Started from:  Amazon's $23,698,655.93 book about flies (Michael Eisen, 2011)
       Their address: https://web.archive.org/web/20110426170150/http://www.michaeleisen.org/blog/?p=358
     Eisen's own address, michaeleisen.org/blog/?p=358, now opens his blog's front page, not the post (checked
     2026-12-21). The archived copy is the original. The toy's credit line and the live pricing article still use the old address.
     Every fly-book number is from that copy. The preset results were run in the published v2 on 2026-12-21. -->

**Lead (Excerpt):** Three repricing bots, each with a sensible rule, and what they do to a price in a week.

In the spring of 2011, you could buy a used copy of The Making of a Fly, a biology book from 1992, for about $35 on Amazon. On April 18, a new one was $23,698,655.93, plus $3.99 shipping.

Nobody typed that number in. Two sellers had software setting their prices, and each program was watching the other.

[game name="The Repricer Spiral" version="2" toy="repricer-spiral" poster="/wp-content/uploads/2026/11/poster-repricer-spiral-light.jpg" poster_dark="/wp-content/uploads/2026/11/poster-repricer-spiral-dark.jpg" height="720" alt="Two sellers' prices over a week, and who held the Buy Box" keys="{Space} play or pause | {S} step | {L} log scale"]

## Four ways it can go

Each preset sets up the sellers for you. One tick is one minute, and a week takes a few seconds.

- **Race to the floor.** All three undercut the lowest price by 1% or less. They start near $30. By Tuesday evening two of them have hit the lowest price they allow, and the third sits just under them at $13.86. It stays that way for the rest of the week.
- **Sawtooth.** One bot jumps back up to its highest price each time it hits bottom. The other follows it up, to just under your price, and the slide starts again.
- **Matchers.** Everyone matches the lowest price, and everyone starts at $24. Nothing moves all week.
- **The $23.7 million book.** This is the fly book, with its real rules.

Then change something. Give a bot a higher floor, or a slower clock, and press Play again.

## How the book got there

Michael Eisen, a biologist, watched the listing for days and worked it out. Once a day, one seller set its price to 0.9983 times the other's, just enough to be cheapest. Later, the other seller set its price to 1.270589 times the first one's.

Multiply those together and you get about 1.268. So both prices rose by about 27% a day, and neither program had a limit.

Why would anyone price above the competition on purpose? Eisen's best guess was that the second seller didn't have the book. It had a strong feedback record, and if someone ordered, it could buy the other copy and send that. The gap was its margin. That part is a guess. The multipliers aren't.

The price peaked on April 18. The next day, one seller dropped to $106.23, and the other soon followed, to $134.97.

The preset starts both sellers at $35, which is the toy's own starting point, not a recorded one. From there it's about $185 after a week, about $44,000 after 30 days, and past $20 million at the end of week eight.

## Where it's simplified

The strip under the chart shows who holds the Buy Box, the main buy button on a product page. The real formula isn't public. The toy scores price, delivery and rating with weights I made up, and you can move them. The sellers are made up too.

## Keep going

- A slower version, with lemonade: [Two competitors](/lemonade-4-two-competitors/).
- All six pricing toys, in order: [Pricing and repricing](/pricing-and-repricing/).

## Sources

- Michael Eisen, [Amazon's $23,698,655.93 book about flies](https://web.archive.org/web/20110426170150/http://www.michaeleisen.org/blog/?p=358) (April 22, 2011, archived copy)
