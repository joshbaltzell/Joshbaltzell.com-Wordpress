# Lemonade 3: One competitor

<!-- Draft of a toy post on joshbaltzell.com. No post exists yet. Describes the published v4.
     Post settings:
       Slug:       lemonade-3-a-stand-across-the-street   (the toy's name; the title changed to "One competitor", the name didn't)
       Kind:       Toys            Type: Game     Tags: game
       Excerpt:    the lead paragraph below
       Featured:   poster-lemonade-3-a-stand-across-the-street-v3-light.jpg (already in the Media Library)
       Play:       /play/lemonade-3-a-stand-across-the-street/
       Version:    4
       Plays on:   Keyboard, mouse or touch
       Controls:   [1] to [9] pick a price · [Enter] one day · [R] a week
       Started from:  Thompson sampling, the bot's method (William R. Thompson, 1933)
       Their address: https://doi.org/10.1093/biomet/25.3-4.285
     The $5.00 and $3.00 example is round seed 5 in the published v4 engine, run 2026-12-21. -->

**Lead (Excerpt):** A competitor opens a second lemonade stand nearby and sets its price by a rule you can see. You have 90 days to find out what its rule does to your best price.

On day 1 somebody opens a lemonade stand near yours. They don't study the customers. They look at your price from yesterday and follow a rule, and the rule is written on the screen.

[game name="Lemonade 3: One competitor" version="4" toy="lemonade-3-a-stand-across-the-street" poster="/wp-content/uploads/2026/11/poster-lemonade-3-a-stand-across-the-street-v3-light.jpg" poster_dark="/wp-content/uploads/2026/11/poster-lemonade-3-a-stand-across-the-street-v3-dark.jpg" height="720" alt="Your price and a competitor's over 90 days" keys="{1} to {9} pick a price | {Enter} one day | {R} a week"]

## Try this first

- **Try to get under a competitor that stays 25 cents under you.** Cut your price a few days in a row and watch where you both end up.
- **Change the competitor's rule and play again.** It can match you, hold $3.50, undercut but stop at $2.50, or stay 10% above you.
- **Write a rule of your own.** You get up to three lines, such as "if the competitor's price is less than mine, match it." Then run all 90 days and see if you'd still sign it.

## What to look for

When you were alone, the best price depended on the customers. Now it also depends on how the other stand reacts.

The toy shows this at the end. It works out the best price to hold against the rule you faced, and against the other rules, with the same customers. In one round, the best price to hold was $5.00 against a competitor that always goes 25 cents under, and $3.00 against one that never moves from $3.50. The first will follow you down, so cutting buys you little. The second won't.

## How the model works

One visitor in five always comes to you, and one in five always goes to the competitor. The rest lean toward the cheaper stand. A 50-cent gap sends three out of four of them there. After picking a stand, they still decide whether to buy.

A bot plays the same 90 days against its own copy of the competitor. It learns only from what it sells, the same way it did in [lesson 1](/lemonade-1-find-your-price/), and it isn't told that a rule exists.

Real competitors change their minds, run out of lemons and go home. This one never does.

## Keep going

- Next lesson: [Two competitors](/lemonade-4-two-competitors/), who also watch each other.
- All six pricing toys, in order: [Pricing and repricing](/pricing-and-repricing/).
