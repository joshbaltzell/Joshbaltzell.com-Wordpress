# Promotion material for a post

`bin/promo.mjs` makes a clip, a still and a draft of the words for one published post or page. You review them and post them by hand. It never posts, uploads, signs in or sends anything.

```
node bin/promo.mjs a-patch-of-sky
node bin/promo.mjs https://www.joshbaltzell.com/beat-drop/
node bin/promo.mjs books --site local --claude
```

It needs Node 22 or newer, Google Chrome and ffmpeg (`brew install ffmpeg`), and no npm packages. A run takes 20 to 60 seconds.

| Option | What it does |
|---|---|
| `--site live` or `--site local` | Where to read the post. Live is the default. Drafts can't be read. |
| `--out <folder>` | Where the new folder goes. The default is `~/Documents/joshbaltzell-promo`. |
| `--claude` | The `claude` command on this Mac drafts the words. It gets the page as plain data and has no tools. If it isn't there or fails, you get the plain draft. The page's text goes to Anthropic. |
| `--no-clip` | Only `post.md`. |
| `--force` | Replaces the folder if it is already there, including anything you edited in it. |

`CHROME` and `FFMPEG` in the environment point at other copies of those programs.

## What you get

A folder named `<date>-<slug>`:

- `clip.mp4`: 1080 × 1350, H.264, 30 frames a second, no sound, 10 to 20 seconds.
- `still.png`: a frame from the clip. `card.png`: its end card.
- `post.md`: a LinkedIn post, its first comment with the link, a shorter version, an X post with its length, alt text, and a list to check before posting. The words are always a draft. Without `--claude` they are the page's own sentences.

## How the clip is made

- **A toy post** plays its Play page. **An article with toys** plays the first one. With no recipe, the script presses the buttons that look like Start, then follows the toy's own key hints. That suits simple toys. A game that draws its buttons on a canvas, or needs skill, usually wants a recipe.
- **An article with only pictures** gets slow moves over them.
- **The Books page** opens a book that has no cover picture. Covers belong to their publishers, so the script never loads them.
- Captions are the sentences of the post's Excerpt. The end card is the title, featured image and address.
- Image credits come from the page's captions ("Image: …") and the "Started from" field, and show under the clip.

Recording doesn't touch the site's numbers. Every request that isn't a GET is refused, `sendBeacon` does nothing, and the analytics hosts are blocked, so no visit, guess or Most read count is added.

## Recipes

`content/promo/<slug>.json` replaces the automatic choices for one post. Everything in it is optional. `a-patch-of-sky.json` is an example.

| Key | Value |
|---|---|
| `captions` | A list of `"text"` or `{ "text": "…", "seconds": 4 }`. With the 2.7-second end card, at most 20 seconds in all. |
| `toy` | Which toy in the article: `2`, or its name, such as `"patch-of-sky-3-old-light"`. |
| `url` | A page on the site to record instead, starting with `/`. |
| `before`, `steps` | What to do before the recording starts, and during it (see below). With either one, the script does nothing on its own. |
| `theme` | `"light"` (the default) or `"dark"`. |
| `width` | How wide the toy thinks its screen is, 320 to 1600. Smaller makes everything in it bigger. |
| `hide` | A CSS selector for parts to make invisible. They can still be clicked. |
| `credit`, `end`, `still`, `seconds` | The credit line, `{ "title", "line" }` for the end card, the second to take the still from, and the least total length. |
| `note` | A note to yourself. |

Steps run in order. A place is a CSS selector, `"text=Start"` for a button by its words, or `[0.5, 0.4]` (across and down, 0 to 1).

```json
{ "wait": 1.5 }
{ "click": "#next", "quiet": true }
{ "key": "ArrowRight", "hold": 0.5, "times": 3, "gap": 0.4 }
{ "drag": [[0.3, 0.6], [0.7, 0.4]], "seconds": 1.2 }
{ "wheel": -600, "at": [0.5, 0.5], "seconds": 2 }
{ "scroll": 400, "seconds": 2 }
```

`quiet` leaves out the circle that marks a tap.

## Tests

`node --test tests/promo.test.mjs` checks odd titles, bad slugs, missing programs and folders that already exist, against a pretend site.
