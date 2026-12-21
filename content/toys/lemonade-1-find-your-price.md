# Lemonade 1: Find your price

<!-- Draft of a toy post on joshbaltzell.com. No post exists yet. Describes the published v1.
     Post settings:
       Slug:       lemonade-1-find-your-price   (matches the toy's name, so /play/ and the Toy files upload line up)
       Kind:       Toys            Type: Game     Tags: game
       Excerpt:    the lead paragraph below
       Featured:   poster-lemonade-1-find-your-price-light.jpg (already in the Media Library)
       Play:       /play/lemonade-1-find-your-price/
       Version:    1
       Plays on:   Keyboard, mouse or touch
       Controls:   [1] to [9] pick a price · [Enter] one day · [R] 5 days
       Started from:  Thompson sampling (William R. Thompson, 1933)
       Their address: https://doi.org/10.1093/biomet/25.3-4.285
     The bot figures come from 800 rounds run through the published v1 engine on 2026-12-21, 200 of each hidden curve. -->

**Lead (Excerpt):** You don't know what people will pay for lemonade. Pick a price each day for 30 days, beside a bot that is learning too, and see what finding the price costs.

You run a lemonade stand for 30 days. A cup costs $1.20 to make. Each day you pick a price from $2.00 to $6.00, and some of the people walking by buy one.

You can see what sold. You can't see how likely people are to buy at the prices you didn't try.

[game name="Lemonade 1: Find your price" version="1" toy="lemonade-1-find-your-price" poster="/wp-content/uploads/2026/11/poster-lemonade-1-find-your-price-light.jpg" poster_dark="/wp-content/uploads/2026/11/poster-lemonade-1-find-your-price-dark.jpg" height="720" alt="A lemonade stand's prices and profit over 30 days, beside a bot's" keys="{1} to {9} pick a price | {Enter} one day | {R} 5 days"]

## Try this first

- **Settle early.** Try two prices, keep the better one, and hold it to day 30.
- **Then start a new round and keep testing.** Give a price you've written off a second day in week two. See what the extra tests cost, and whether they found anything.

## The bot's trick

The bot sells to the same visitors on the same days. It uses a method called Thompson sampling, after William R. Thompson, who described it in 1933. His example was choosing between two medical treatments while the results are still coming in.

The bot keeps a guess for each price, and a sense of how sure it is. Each morning it draws one plausible answer from every guess and charges the price that comes out best. A price it knows little about can still draw a high number, so it gets another chance. As the bot grows surer, it tests less. Nobody tells it when to stop.

Testing isn't free. Over 800 practice rounds, the bot's first week made a bit more than half of what the best single price would have made. Its last week made nearly all of it. Across the whole month it came to about 89%.

## Where it's simplified

There are four hidden patterns of demand, and rounds cycle through them. Real customers don't come in four patterns. "Best price" here means the best one to hold all month, worked out afterwards, which no real seller gets to know.

## Keep going

- Next lesson: [Customers are human](/lemonade-2-customers-are-human/), where the price tag itself changes what people do.
- All six pricing toys, in order: [Pricing and repricing](/pricing-and-repricing/).

## Sources

- William R. Thompson, [On the Likelihood that One Unknown Probability Exceeds Another in View of the Evidence of Two Samples](https://doi.org/10.1093/biomet/25.3-4.285), Biometrika (1933)
