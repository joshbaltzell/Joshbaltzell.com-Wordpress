# joshbaltzell.com

The code behind [joshbaltzell.com](https://www.joshbaltzell.com), a personal workshop of
toys, games, and notes on design, code and AI. It runs on WordPress, hosted on WP Engine.

This repo holds the custom code and some article drafts. WordPress itself, plugins,
uploads and published posts are not here.

## What's here

| Path | What it is |
|---|---|
| `wp-content/themes/jb-toybox/` | The live theme: the pile of blocks on the home page, the Books page, posts and lists |
| `wp-content/mu-plugins/` | Must-use plugins: post details, toy uploads, a comment spam guard, and search visibility |
| `content/` | Article and page drafts in Markdown |
| `bin/local-links.sh` | Swaps the Local site's links to this repo for copies before a push, and back |
| `bin/md2blocks.py` | Turns a Markdown draft into WordPress block markup |
| `tests/` | A browser test for the home page cabinet |
| `frame-recommender/` | A separate project: a recommendation engine for picture frames. See `SETUP-INSTRUCTIONS.md` |

Left over from an earlier idea for the site, and not in use: the `joshbaltzell` theme,
`mu-plugins/jb-post-types.php`, `INTERVIEW-IDEAS.md`, `ARTWORK-PROMPTS.md`,
`content/DEPLOYMENT-GUIDE.md`, the interview in `content/`, and `docker-compose.yml`.

## Working on it

The site runs in [Local](https://localwp.com/), with the theme and must-use plugins linked
from this repo. The theme needs WordPress 6.6 and PHP 8.1 or newer, and has no build step.

- [`LAUNCH.md`](LAUNCH.md): how to ship a change. Code goes out as files only, never with the database.
- [`CLAUDE.md`](CLAUDE.md): how the theme works, in detail.

The games come from [Browser-Games](https://github.com/joshbaltzell/Browser-Games).
