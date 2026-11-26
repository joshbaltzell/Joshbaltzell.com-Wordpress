# Homepage cabinet implementation plan

**Goal** — Make the personal site feel like a working prize cabinet. A visitor can play a game immediately, browse at reading speed, or pull a surprise from the whole collection.

**Handoff** — Use the subagent-driven-development workflow. Work on the WordPress branch `codex/homepage-cabinet`, based on `171bdb6`. The theme directory used below is `wp-content/themes/jb-toybox/`. PHP templates, WordPress queries, plain CSS, vanilla JavaScript and the existing Matter.js stack are sufficient. The approved brief is the next section.

## Approved brief

1. Connect the marquee, rail, well, prize tray and drawer into one olive cabinet, with orange working parts and paper for reading. Use the theme's Bricolage display face, Atkinson body face and monospaced labels.
2. Open with “I like complicated problems.” and “Sometimes I build a little game to figure one out.” Feature Beat Drop with one ball, one bar, room to fall, “Drop a ball. Every bar it hits plays a note.” and “Play Beat Drop”. Put the feature before controls on mobile.
3. Let one press of Surprise me send a little claw across the rail. It descends, grips, lifts, swings slightly and deposits a prize. Each press delivers.
4. Put the result in a stable, readable tray with its title, a Play or Read destination and Pick another. Sample the full public post catalog without replacement. Use a little ant for Picnic Raid.
5. Outside the cover art, give the batch lever a side hatch and an accurate “Pull for N more” label. Show the first newly added item when the visitor pulls it.
6. Keep Pile and Shelf in reach on desktop and phone. Give writing a paperback spine and retain the custom toy covers in both.
7. Put secondary controls and telemetry in a small drawer. Preserve the existing motion, sound, shake, tilt and tidy functionality.
8. Give three game boxes a folded corner that opens a legible, upright back. Keep the existing cover link and play link.
9. Write short, sourced making-of notes for Beat Drop, Picnic Raid and Hal's Honest Minigolf. Preserve meaningful details and avoid game spoilers.
10. A visible seam in the cabinet base opens an accessible false bottom. Its first “On paper” note tells the story of Beat Drop's proposed chaos switch.

## Constraints and review focus

- Only the home template opts in. Preserve archive stacks, individual posts, WordPress metadata, live covers, category navigation, About and Work. Keep production, analytics, the database and the Browser-Games checkout untouched.
- Scope styles to the cabinet. Keep the shipped tokens, bundle, fonts and Matter.js. Use dark/light tokens, native links and buttons, visible focus, touch targets and reduced-motion behavior.
- Five regression targets: an empty or protected catalog (A), rapid clicks or cancellation mid-flight (B), 320px layout and reduced motion (A/B/C), a shelf or pile reveal with keyboard focus (C), and an old archive or a browser without JavaScript (A/C).
- Coordinate through the attributes below. A owns the outside wrapper and story reader. B owns the claw and tray inside it. C owns the existing stack and folded-corner triggers. Each owns a separate stylesheet. The lead registers the three assets, integrates and reviews the finished page.

## Task A • Cabinet frame, featured game and editorial details

**Files** — `front-page.php`, new `inc/home-cabinet.php`, new `assets/css/cabinet.css`, new `assets/js/cabinet-stories.js`. Theme functions and shared templates belong to other owners.

- [x] First inspect the current homepage, tokens, `jb_card()`, `jb_site_url()`, categories and post slugs. Record the old behavior with a local page check. A home with an old custom excerpt must still show the approved introduction. Render that sentence directly without modifying the stored excerpt.
- [x] Wrap the feature, draw, stack and base in `[data-cabinet]`. Render exactly one h1 and a prominent featured link. Resolve published, password-free Beat Drop by slug `beat-drop`. For a playable URL use the toy meta, normalize with `jb_site_url()` and accept only HTTP(S) destinations. For a game lacking a playable URL use an honest Read link. If the post is absent, link to the Toys archive with appropriate copy. Keep the existing published About, Work and social links available.
- [x] Provide `jb_cabinet_catalog()` returning a list of public entries with `id` (positive integer), `title`, `url`, `action` (“Play” or “Read”), `slug`. Include published password-free posts of all kinds, including those beyond 36. Safe toy URL → Play. Otherwise permalink → Read. Use bulk term/meta cache where appropriate. Keep selectors and data out of untrusted HTML. B owns the renderer `jb_cabinet_draw($entries)`, which A invokes.
- [x] Call `jb_stack($posts, ...)` with the new `cabinet => true` flag. Use `has_password => false` for the homepage's newest 36 as well. Implement `jb_cabinet_story($post)` returning the note or an empty string. C calls it only for homepage cards. Use the actual WordPress slug or verified equivalent; games and posts can have different names.
- [x] Write 25–45 words per note from the originals in the sibling Browser-Games repo: `games/drop-machine/NOTES.md` (a precomputed path and adjusted drawn hit time), `games/picnic-raid/NOTES.md` (ants could overtake the leading beetle), and `games/honest-minigolf/NOTES.md` (moving Back clear of Hal's speech bubble). Include the Play link when valid. Use an upright native dialog or a stable inset reader; open from `[data-cabinet-flip]`, close via button or Escape and restore focus to its trigger. C outputs `data-cabinet-note`, `data-cabinet-title` and optional validated `data-cabinet-play` on the trigger.
- [x] Put the false bottom in native details/summary. Attribute the early collisions idea to the plan and accurately describe the MVP's pass-through behavior. Source: `docs/superpowers/specs/2026-11-25-drop-machine-ideas.md` and the release notes in `games/drop-machine/NOTES.md`. The ant can be drawn with CSS in B's tray.
- [x] Use the existing fonts and theme colors; strong display headline, readable paper labels, crisp bevels, subtle fasteners and intentional spacing. Keep mobile reading order, long labels, dark mode and static rendering legible. PHP lint modified templates, JS syntax check, then verify public/excluded entries, no-JS paths, reader and false bottom on Local. Commit only owned files.

## Task B • Animated draw and stable tray

**Files** — new `inc/cabinet-draw.php`, `assets/js/cabinet-draw.js`, `assets/css/cabinet-draw.css` and `tests/cabinet-draw.test.cjs` at repository root for the test.

- [x] Write a Node built-in test for the deck first. `node --test tests/cabinet-draw.test.cjs` must initially fail for the missing module. Cover empty, single, nonrepeating draws within a full cycle, no duplicate at the boundary when size >1, and a set larger than 36.
- [x] Implement `jb_cabinet_draw($entries)` as an accessible action, rail with decorative claw and parcel, and fixed tray with live status. Safely serialize the data with WordPress JSON hex flags. Empty data or absent JavaScript must leave no dead controls. Preserve keyboard focus between repeated draws.
- [x] Keep a shuffled deck for this visit in memory, with a consumed index. Pick once per accepted activation. Render titles as text. Show the site's Play link behavior (new tab with an accessible cue) and normal Read link. Reveal a tiny ant only for Picnic Raid. Clicking a link is a separate action from the draw.
- [x] Animate the actual carriage and articulated grip with a lightweight proxy parcel. It should visibly travel, lower, close, lift, sway, move to the tray and release. Do not move the real physics card. Reserve space so the result doesn't shift its button. Normal duration about 1–2 seconds. Collapse to an instant reveal on reduced motion, pause, missing animation support or an interrupted draw. Honor existing `jb:motion` events, current setting on startup, changes during flight, rapid presses, resize and history restoration. Don't duplicate awards.
- [x] Run deck and syntax tests. Check keyboard, touch, Pick another, queue exhaustion and stable geometry in the real local browser. Commit only owned files.

## Task C • Shelf, drawer, lever and card interactions

**Files** — `inc/template-tags.php`, `assets/js/stack.js`, and new `assets/css/cabinet-stack.css`. Check interactions with `assets/js/site.js` without changing shared site behavior unless coordinated.

- [x] Record current first count, button visibility and archive behavior on Local. Extend `jb_stack()` default arguments with `cabinet => false` and `jb_card()` with a fourth optional cabinet flag. Existing callers keep their defaults. Preserve .rack, .pile, .blk and the existing initialization scope.
- [x] Render always-available Pile and Shelf controls once in cabinet mode and one disclosure containing the actual secondary controls. Keep their hooks and current saved choices. Tilt lives in the drawer. On phones check the legacy mobile Controls CSS/JS and avoid a second toggle. Give writing blocks a paperback treatment without covering the title, disabling post links or replacing per-post media.
- [x] Add a separate folded-corner button to eligible cards via A's helper and fields. It must work with keyboard and touch; the existing drag start, click suppression, live covers and Peek/Play should leave it operable. Hide the JS-only trigger until the reader is ready.
- [x] Reuse the current `more()` path for the cabinet lever. Calculate remaining count from the home stack; handle partial/final batches. Keep hatch outside card content, including at 320px. Allow shelf, paused and reduced-motion pulls. Bring the first newly revealed card into view after layout, honoring reduced motion; keyboard pulls transfer focus to its normal link. Protect against a pending second increment and avoid forced scroll on page load or view change. Leave a usable list without JS.
- [x] Check first pull, repeated finish, view persistence after reload, tabs across actionable elements, dark mode and archive behavior. Run `node --check` and `php -l` on changed files. Commit only owned files.

## Task D • Integration, tests and local handoff

**Owner** — lead and independent lower-cost browser reviewer. Lead owns `functions.php` integration and any fixes crossing ownership.

- [x] Require both PHP includes and enqueue all cabinet CSS/JS only on the front page. Use the theme's existing asset versioning. Respect footer/deferred dependency order. Confirm the no-content case can still display the cabinet frame.
- [x] Keep Local's existing untracked theme files and all plugins. For each changed file compare the Local copy with the branch's base before updating; only copy new files into unused paths and existing files whose previous bytes match. Recheck the serving URL and actual returned asset contents. No push to WP Engine.
- [x] Run `node --test tests/cabinet-draw.test.cjs`, lint every touched PHP/JS file and run `git diff --check`. Run browser checks against the real WordPress homepage at 1440px and 390px, plus a 320px overflow check. Exercise all ten approved features, no-JS navigation, dark mode, reduced motion including a mid-flight change, focus restoration, and one archive control and one individual post. Inspect desktop and mobile screenshots for clipped controls, shifted tray, hierarchy and contrast. Check console/page exceptions and HTTP errors for changed assets.
- [x] Check repeat and boundary cases with deterministic unit fixtures; compare WordPress published content with the embedded catalog. Document any genuine environmental gap. Leave Local serving the finished branch's theme files. Report the branch, local address, verification and any review limits.

## Work order

After the plan commit, A, B and C can work against these contracts. Run D's registration and baseline checks meanwhile. Review each implementation against its work order, run the integrated acceptance pass and commit the verified result. Keep production separate from the local preview.

## Local verification

Local serves the branch at [localhost:10058](http://localhost:10058/). Its 28 public posts matched the prize pool by ID. The featured Play link returned the Beat Drop game, all three notes matched the source games, and invalid Play URLs fell back to the article. The original homepage excerpt is still stored in WordPress.

Desktop Chromium and WebKit exercised an animated pull, card focus after settling, tilt, sound preference, pause and both views. Phone checks exercised the tray, story reader, false bottom and 320px layout. All public cards remained accessible without JavaScript. An automated accessibility scan of the cabinet reported no WCAG A/AA violations in the tested light and dark shelf views.

The shuffle regression suite runs with `node --test tests/cabinet-draw.test.cjs`. The local browser regressions run with `node --test tests/cabinet-browser.cjs` after installing the test-only Playwright dependency as described at the top of that file. They cover focus after a moving batch settles, keyboard navigation during the final pull, and a mid-draw motion change. The tests also check the position of the tray across long titles.

Local uses file copies. The changed theme files were compared with their previous versions before copying. The six CSS and interactive JavaScript assets served over HTTP matched the worktree byte-for-byte. The branch also tracks the existing theme index template, which the repository's general WordPress ignore rule had previously excluded.
