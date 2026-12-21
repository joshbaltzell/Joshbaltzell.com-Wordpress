# Lemonade 4: Two competitors

<!-- Draft of a toy post on joshbaltzell.com. No post exists yet. Describes the published v5.
     Post settings:
       Slug:       lemonade-4-two-competitors
       Kind:       Toys            Type: Game     Tags: game
       Excerpt:    the lead paragraph below
       Featured:   poster-lemonade-4-two-competitors-v4-light.jpg (already in the Media Library)
       Play:       /play/lemonade-4-two-competitors/
       Version:    5
       Plays on:   Keyboard, mouse or touch
       Controls:   [1] to [9] pick a price · [Enter] one day · [R] a week
       Started from:  Thompson sampling, the bot's method (William R. Thompson, 1933)
       Their address: https://doi.org/10.1093/biomet/25.3-4.285
     Day 13 and the $3.30 example were run in the published v5 engine on 2026-12-21. -->

**Lead (Excerpt):** Two competitors, each with a simple price rule that reacts to you and to the other one. Some pairs of rules settle down. Others spiral.

Two other stands now. One stays 25 cents under the lowest price it can see. The other matches the lowest price it can see. Neither one is trying to start a price war.

[game name="Lemonade 4: Two competitors" version="5" toy="lemonade-4-two-competitors" poster="/wp-content/uploads/2026/11/poster-lemonade-4-two-competitors-v4-light.jpg" poster_dark="/wp-content/uploads/2026/11/poster-lemonade-4-two-competitors-v4-dark.jpg" height="720" alt="Your price and two competitors' over 90 days, theirs sliding to their lowest" keys="{1} to {9} pick a price | {Enter} one day | {R} a week"]

## Try this first

- **Do nothing.** Pick $4.00 and hold it. Both competitors open at $3.50. By day 13 both are at $2.00, the lowest price allowed, and you never touched yours.
- **Swap one of them for "Hold $3.50."** The slide has nobody to feed it.
- **Set both to "10% above the lowest" and hold $3.00.** They come down to $3.30 and stop, because there's nobody left to chase.

## What to look for

A cut only needs an answer to become a spiral. One competitor goes 25 cents under. The other matches. Now the lowest price has moved, so the first one goes under again. Each step follows the rule exactly, and at no point does either rule check what the lemonade cost or whether anyone was buying.

A line of text keeps track as you go. It says when the two are undercutting each other, and when they're following you down instead.

Then there's your own part. You can follow them down, or keep your price and live on the regulars and whoever doesn't mind paying more. Which one works better depends on the round.

## How the model works

About one visitor in seven is loyal to each stand. The rest lean toward the cheapest, then decide whether to buy. Every rule looks at yesterday's prices, so reactions run a day behind. You can play by hand or write a rule with up to three lines. A bot faces its own copies of both competitors and learns only from its sales.

## Keep going

- [The Repricer Spiral](/repricer-spiral/) speeds this up, with bots that check prices every few minutes.
- All six pricing toys, in order: [Pricing and repricing](/pricing-and-repricing/).
