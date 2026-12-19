# A Patch of Sky

<!-- Draft of an article on joshbaltzell.com, laid out like "Pricing and repricing" (post 1012). Post 1076 in Local.
     Post settings:
       Slug:      a-patch-of-sky   (leaves patch-of-sky free for a toy post of the full explorer later)
       Kind:      Writing         Tags: none (like the pricing post)
       Excerpt:   the lead paragraph below
       Featured:  the full explorer's poster (1085)
       Toys:      patch-of-sky-1-how-small v3, -2-zoom-in v2, -3-old-light v5, -4-anyone-out-there v3, at 720px
       Full explorer: /play/patch-of-sky/
     Build the block markup with: python3 bin/md2blocks.py content/patch-of-sky.md out.html lead.txt
     and update the post with --user=1 (the HTML blocks hold inputs and buttons, which need unfiltered_html).
     The slider, the guess and the year bar are explorables (theme: inc/explorables.php).
     Every number below is from docs/research/patch-of-sky-facts.md in Browser-Games (branch patch-of-sky-fixes).
     Beyond the cluster, say "its light left X ago", never "X light-years away".
     For Josh: the opening promises one toy per question. If you want, add one line per chapter on what surprised
     you (for example, in How small is it?: what you expected the patch's size to be). Only you can write those. -->

**Lead (Excerpt):** The first big picture from NASA's [Nancy Grace Roman Space Telescope](https://science.nasa.gov/asset/roman/abell-3128/) covers a patch of sky about two full Moons wide, and about 300,000 galaxies. Four small toys to find out how small that is, what's in it, how old its light is, and who might be out there.

![Roman's picture of the galaxy cluster Abell 3128: thousands of small galaxies on black, with the outlines of two full Moons drawn over it to scale](/wp-content/uploads/2026/12/roman-abell-3128-moons.jpg "Roman's picture of Abell 3128, with two full Moons drawn to scale. Image: NASA, Caltech/IPAC, STScI. Moon: NASA's Scientific Visualization Studio.")

Hold two full Moons side by side in the night sky. To your eyes, the sky behind them is nearly empty: a few faint stars and a lot of dark.

Roman looked at that patch and found about 300,000 galaxies.

The patch is in a dim southern constellation called Horologium, and the crowd near its middle is a cluster of galaxies called Abell 3128. I'll never see it from my backyard. It never rises anywhere north of about 37° latitude, which rules out most of the US and Europe.

I built an explorer around that one picture, then cut it into four small toys, one for each question I couldn't stop asking. You can play each one right here, and each takes a minute or two.

- [How small is it?](#how-small-is-it)
- [What's in it?](#whats-in-it)
- [How old is the light?](#how-old-is-the-light)
- [Is anyone out there?](#is-anyone-out-there)

Some of the numbers on the way are measured, some are estimates, and some are guesses. The big ones carry a tag, so you can tell which: <span class="sure sure--measured">measured</span> <span class="sure sure--estimate">estimate</span> <span class="sure sure--guess">guess</span>

## How small is it?

Start with the size. Roman's picture is about two full Moons wide and a little over one tall,[*](#size-note) so about three Moons' worth of sky. <span class="sure sure--measured">measured</span> The full Moon looks big when it rises, but it's a small thing in a very big sky.

So how much sky is that? Press Play, then keep pressing Next (or Enter). You'll see where Roman looked, then the sky over the horizon tiled with Moons, then the whole sky cut into patches.

[game name="A Patch of Sky 1: How small is it?" version="3" toy="patch-of-sky-1-how-small" poster="/wp-content/uploads/2026/12/poster-patch-of-sky-1-how-small-v3-light.jpg" poster_dark="/wp-content/uploads/2026/12/poster-patch-of-sky-1-how-small-v3-dark.jpg" height="720" alt="The sky above a treeline tiled edge to edge with full Moons, with a gold ring around Roman's patch near the horizon" keys="{Enter} next | tap the map to look closer"]

Covering the whole sky takes about 200,000 full Moons. Cut it into patches the size of Roman's and you get about 70,000 of them. <span class="sure sure--measured">measured</span>

Roman's is the gold speck on the map. Hold on to that speck. Next we go inside it.

## What's in it?

From the ground, this patch looks empty. Roman sees it differently. Its picture is 31,000 pixels wide and 21,000 tall. Printed at photo quality, it would be about 2.6 metres (8½ feet) wide. The toy streams it in pieces as you zoom, the way a map app does.

Zoom in anywhere you like. The readouts keep count of what's in view: how many galaxies, how many stars inside them, and how many Milky Ways would fit across.

[game name="A Patch of Sky 2: Zoom in" version="2" toy="patch-of-sky-2-zoom-in" poster="/wp-content/uploads/2026/12/poster-patch-of-sky-2-zoom-in-v2-light.jpg" poster_dark="/wp-content/uploads/2026/12/poster-patch-of-sky-2-zoom-in-v2-dark.jpg" height="720" alt="Roman's picture of Abell 3128, crowded with galaxies, with counts of the galaxies and stars in view" keys="{+} {−} zoom | arrows move | scroll or pinch"]

Nearly every smudge you passed is a galaxy, not a star. The whole picture holds about 300,000 of them. <span class="sure sure--estimate">estimate</span> At the cluster's distance, about 130 Milky Ways would fit side by side across it.

To tell them apart: stars are sharp points, often with thin spikes from the telescope's optics. Galaxies are soft smudges. Go back in and try to find:

- a spiral galaxy seen face-on
- a galaxy seen edge-on, a thin bright streak
- two galaxies running into each other
- a thin curved arc, which is light bent by gravity (look a little left of centre, just below the middle)
- a star, given away by its spikes

To check your finds, [open the whole thing](/play/patch-of-sky/). It labels about 900 objects.

So how many stars are in there? That depends on how many each galaxy has, and nobody knows the average for these. Try it yourself:

<div class="explorable" data-explorable="stars" data-galaxies="300000"><p>If each galaxy has about <output data-x="per">10 billion</output> stars, the picture holds about <output data-x="total">3 quadrillion</output> stars. Counting one a second, without stopping, would take about <output data-x="years">95 million years</output>.<span data-x="note"></span></p><div class="explorable__controls" hidden data-x="controls"><label for="stars-per-galaxy">Stars in an average galaxy</label><input id="stars-per-galaxy" type="range" min="6" max="12.5" step="0.05" value="10" data-x="slider"><div class="explorable__presets"><button class="btn btn--small" type="button" data-stars="7">Mostly dwarfs</button><button class="btn btn--small" type="button" data-stars="10">A modest average</button><button class="btn btn--small" type="button" data-stars="11.3">Like the Milky Way</button><button class="btn btn--small" type="button" data-stars="12">Giant ellipticals</button></div></div></div>

The default, 10 billion, is a modest average. Real galaxies range from millions of stars to trillions, and the Milky Way has 100 to 400 billion. So the total is a maybe. <span class="sure sure--estimate">estimate</span> Even at the default, 3 quadrillion is a 3 followed by 15 zeros. If you'd started counting when dinosaurs were alive, you'd be finishing about now.

There's one more thing hiding in all those smudges: they aren't all from the same time.

## How old is the light?

Light is fast, but it isn't instant. Everything in this picture is seen as it was when its light set out, and different things set out at very different times.

Press Play, then keep pressing Next (or Enter). The toy visits five objects in the picture, and a timeline shows when each one's light left. Between stops the camera pulls back to the whole picture, then dives in. The older the light, the deeper it dives. Tap a dot on the timeline to jump straight to a stop. After the tour, tap any ring to see what it is and how old its light is.

[game name="A Patch of Sky 3: Old light" version="5" toy="patch-of-sky-3-old-light" poster="/wp-content/uploads/2026/12/poster-patch-of-sky-3-old-light-v4-light.jpg" poster_dark="/wp-content/uploads/2026/12/poster-patch-of-sky-3-old-light-v4-dark.jpg" height="720" alt="A ring around one object in Roman's picture, with a timeline running back to the Big Bang" keys="{Enter} next stop | tap a dot on the timeline or a ring"]

One star's light left around 1870. That star is in our own galaxy, so it's close. The cluster's light left about 800 million years ago. A second cluster, far behind it, sent its light about 4.5 billion years ago, around when the Sun formed. A galaxy seen through a gravitational lens sent its light about 9.2 billion years ago. And a quasar's light left 11.4 billion years ago. <span class="sure sure--measured">measured</span>

That quasar's light had already been travelling for nearly 7 billion years when the Sun formed. When it set out, the universe was about 2 billion years old, less than a fifth of its age today.

Numbers that big are hard to hold. Carl Sagan had a trick for it, the Cosmic Calendar: squeeze the universe's 13.8 billion years into one calendar year, with the Big Bang at midnight on January 1.

<figure class="year-bar"><ol class="year-bar__track"><li style="--at:17.4%"><b>Mar 5</b>The quasar's light leaves</li><li style="--at:33.3%"><b>May 2</b>The lensed galaxy's light leaves</li><li style="--at:66.7%"><b>Sep 1</b>The Sun forms</li><li style="--at:67.4%"><b>Sep 3</b>The far cluster's light leaves</li><li style="--at:94.2%"><b>Dec 10</b>Abell 3128's light leaves</li><li style="--at:100%"><b>Dec 31</b>The star's light leaves</li></ol><ol class="year-bar__months" aria-hidden="true"><li>Jan</li><li>Feb</li><li>Mar</li><li>Apr</li><li>May</li><li>Jun</li><li>Jul</li><li>Aug</li><li>Sep</li><li>Oct</li><li>Nov</li><li>Dec</li></ol><figcaption>The picture's five stops on Carl Sagan's Cosmic Calendar, where the whole history of the universe is one year. The star's light leaves about a third of a second before midnight on New Year's Eve.</figcaption></figure>

So the picture isn't one moment. It's a stack of moments, and the deeper you look, the further back you go.

Here's the strangest part. That quasar isn't 11.4 billion light-years away. Space kept stretching while its light was on the way, so the quasar is now about 21 billion light-years away. That's why I say when its light left, not how far away it is.

## Is anyone out there?

That's a lot of stars, from a lot of times. So here's the question everybody asks next: did anyone out there ever look back?

The toy works through the odds one step at a time. The first steps are measured. Nearly every star has planets, and about 1 in 5 Sun-like stars has a rocky planet where water could stay liquid. <span class="sure sure--measured">measured</span> After that, nobody knows. How often does life start? How often does it get to thinking, and then to space? You set those odds. <span class="sure sure--guess">guess</span>

Before you press Play, make a guess.

<div class="guess" data-guess="patch-of-sky"><p><strong>Your guess:</strong> how many civilizations ever reached space in this one patch?</p><div class="guess__picks" hidden data-x="controls" role="group" aria-label="Your guess"><button class="btn btn--small" type="button" data-guess-pick="none" aria-pressed="false">None</button><button class="btn btn--small" type="button" data-guess-pick="few" aria-pressed="false">A few</button><button class="btn btn--small" type="button" data-guess-pick="thousands" aria-pressed="false">Thousands</button><button class="btn btn--small" type="button" data-guess-pick="millions" aria-pressed="false">Millions</button><button class="btn btn--small" type="button" data-guess-pick="billions" aria-pressed="false">Billions or more</button></div><p class="guess__said" data-guess-said aria-live="polite"></p></div>

[game name="A Patch of Sky 4: Is anyone out there?" version="3" toy="patch-of-sky-4-anyone-out-there" poster="/wp-content/uploads/2026/12/poster-patch-of-sky-4-anyone-out-there-v2-light.jpg" poster_dark="/wp-content/uploads/2026/12/poster-patch-of-sky-4-anyone-out-there-v2-dark.jpg" height="720" alt="A chain of odds, from stars to planets to life to space travel, with the reader's guesses" keys="{←} {→} change the odds | {Enter} next"]

<div class="guess-result" data-guess-result="patch-of-sky" hidden aria-live="polite"></div>

The answer counts every civilization that ever reached space in this patch, over all of history, not the ones out there right now. Most of the steps are guesses, and the toy says so. Published guesses for them run from "almost certain" to 1 in a number with hundreds of zeros. Nudge one of them and watch how far the answer moves.

When you reach the answer, it shows up just above this paragraph, next to everyone else's so far. If your odds are far from the crowd's, tell me why in the comments. I'm curious where people land.

## Back to the box

Everything you just explored fits inside that little box, two full Moons wide.

And there's nothing special about the box. Point Roman at almost any of the other 70,000 patches and you'd expect the same kind of crowd. The exception is the band of the Milky Way, where our own galaxy's dust and stars get in the way. At this depth, the whole sky would hold about 20 billion galaxies. <span class="sure sure--estimate">estimate</span>

Next time you're under a dark sky, pick any spot two Moons wide. That's what's behind it.

## Keep going

- [Open the whole thing ↗](/play/patch-of-sky/) It runs all four toys in one go, with a guided tour and labels on about 900 objects.
- **Jump straight to** [the lens](/play/patch-of-sky/#v=11216,11188,0.6), [the quasar](/play/patch-of-sky/#v=11497,6017,0.8), [the far cluster](/play/patch-of-sky/#v=11200,11033,0.15), [IC 1945](/play/patch-of-sky/#v=18323,4367,0.3) or [the heart of Abell 3128](/play/patch-of-sky/#v=16396,7807,0.08). Found something good? The explorer's "Share this view" button copies a link to exactly what you're looking at. Post it in the comments.
- **See this patch through other telescopes.** [Aladin Lite](https://aladin.cds.unistra.fr/AladinLite/?target=52.65%20-52.59&fov=1.3&survey=CDS%2FP%2FDSS2%2Fcolor) opens the same spot in surveys from ground telescopes. Compare it with Roman's view to see how much Roman adds.
- **Look up the stops yourself** in the NASA/IPAC Extragalactic Database: [Abell 3128](https://ned.ipac.caltech.edu/byname?objname=ABELL%203128), [IC 1945](https://ned.ipac.caltech.edu/byname?objname=IC%201945), [the far cluster](https://ned.ipac.caltech.edu/byname?objname=SPT-CL%20J0330-5228), [the lens](https://ned.ipac.caltech.edu/byname?objname=DES%20J0330-5228%3A%5BNBL2016%5D%20A) and [the quasar](https://ned.ipac.caltech.edu/byname?objname=%5BMMK2007%5D%20J032956.24-522625.5).
- **Download the objects the toys label** as a [spreadsheet (CSV)](/wp-content/uploads/2026/12/patch-of-sky-objects.csv): 909 rows, each with its name, kind, how long ago its light left and where it sits in the picture. Or see [how the list was built](https://github.com/joshbaltzell/Browser-Games/blob/roman-scale-prototype/games/patch-of-sky/dev/build-labels.py).
- **Read about the pictures that started this:** [Hubble's Deep Fields](https://science.nasa.gov/mission/hubble/science/universe-uncovered/hubble-deep-fields/) and [Webb's First Deep Field](https://webbtelescope.org/contents/media/images/2022/035/01G7DCWB7137MYJ05CSH1Q5Z1Z), both of patches of sky that looked empty.
- **An open question:** the quasar is the oldest light anyone has catalogued in this picture. That doesn't make it the oldest light in it. Something fainter and older could be in there, waiting for someone to look.
- **New toys** show up in the [RSS feed](/feed/).

## Sources

- NASA, [Abell 3128 from the Nancy Grace Roman Space Telescope](https://science.nasa.gov/asset/roman/abell-3128/), the picture and its caption.
- The [NASA/IPAC Extragalactic Database (NED)](https://ned.ipac.caltech.edu/), for the galaxies, clusters, the lens and the quasar.
- ESA's [Gaia](https://www.cosmos.esa.int/gaia) mission (data release 3), for the stars in our own galaxy.
- Erik Petigura, Andrew Howard and Geoffrey Marcy, [Prevalence of Earth-size planets orbiting Sun-like stars](https://doi.org/10.1073/pnas.1319909110) (2013), for the 1 in 5.
- Carl Sagan, The Dragons of Eden (1977), for the Cosmic Calendar.

Image: NASA, Caltech/IPAC, STScI. Moon picture: NASA's Scientific Visualization Studio. This research has made use of the NASA/IPAC Extragalactic Database (NED), which is funded by the National Aeronautics and Space Administration and operated by the California Institute of Technology. This work has made use of data from the European Space Agency (ESA) mission Gaia, processed by the Gaia Data Processing and Analysis Consortium (DPAC). Each toy also has an "About & sources" panel with how each number was estimated.

<span id="size-note">\*</span> The picture is about 56 × 38 arcminutes. NASA's caption says 64 × 46, but the sky coordinates in NASA's own image file, checked against star positions from Gaia, say 56 × 38.
