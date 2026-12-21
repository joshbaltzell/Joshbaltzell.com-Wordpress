# Shipping changes to joshbaltzell.com

The site is live on WP Engine production at https://www.joshbaltzell.com (the bare domain
redirects to www). This page covers how to ship a change, what is left from the launch,
and a short record of the launch itself.

## The one rule: never push the database

> **NEVER tick "Include database" in a Local push.** The live database is the real one.
> It holds the Most read counts (`jb_views`), readers' guesses (`jb_guesses`), comments,
> and every edit made in the live admin. A push with the database replaces all of it with
> Local's older copy, and disconnects Site Kit.

Where each kind of change goes:

| Change | How it goes live |
|---|---|
| Theme code | Files-only Local push of `wp-content/themes/jb-toybox` |
| Must-use plugins | The same push, with the changed `mu-plugins` files ticked, only when they changed |
| Text, posts, settings, the book list | Edited in the live admin |
| A new toy, or a new version of one | Live admin → Posts → Toy files |
| Pictures and other uploads | Live admin → Media. Don't push the `uploads` folder: live may hold newer files |

## How to ship a change now

1. **Commit first.** The copies in step 3 are taken from the repo's working files, so
   check that `git status` is clean and the right branch is checked out.
2. **Make a backup point.** WP Engine portal → production → Backup points → Back up now.
3. **Swap the links for copies:**
   ```sh
   cd ~/Documents/GitHub/joshbaltzell.com
   bin/local-links.sh copy
   bin/local-links.sh status   # every line should start with "copy"
   ```
   If a line said `skip … (already a copy)`, that copy may be old. See "Stale copies" below.
4. **Push files only.** Local → Josh Baltzell Website → Connect → Push to production.
   - Leave **Include database** unticked.
   - Tick `wp-content/themes/jb-toybox` and nothing else.
   - If a must-use plugin changed, tick that file explicitly too. Ours are
     `jb-comment-guard.php`, `jb-search-visibility.php`, `jb-toy-files.php` and
     `jb-toybox-content.php`.
   - Leave plugins and `uploads` unticked.
5. **Clear the caches.** WP Engine portal → production → Clear all caches.
6. **Smoke test** (below).
7. **Put the links back:** `bin/local-links.sh link`, then `status`. Every line should
   start with `link`.

Git push to WP Engine is not an option from this Mac (`git.wpengine.com` refuses its key),
so Local's Push is the route.

### Stale copies

While the site is in copy mode, repo edits don't show in Local. `copy` also skips anything
that is already a copy, so a commit made after `copy` is not in what gets pushed.

The fix is `bin/local-links.sh refresh`. It lists what differs, moves the old copies to
`app/old-copies/` in the Local site folder (outside what gets pushed), and copies again. If a
file on that list was edited in Local on purpose, bring the edit into the repo from there first.

### Smoke test

In a private window. The first four are for every push; the rest are for when that part changed.

- [ ] Home: the pile rises and settles, newest first. Blocks can be thrown, and the lever
      and the Pile/Shelf switch work.
- [ ] One toy post: Play goes to `/play/<game>/` and opens the game.
- [ ] `/books/` at phone size: tap a book. It turns, shows its cover and opens.
- [ ] The change you shipped is there. If not, clear the caches again and reload.
- [ ] Special blocks: Look Alive's microbes, Picnic Raid's ants, Pond Chorus's water,
      Nerf the Wolves' layers, Hal's Minigolf's pixels, Gyms of War's live cover.
- [ ] `/toys/` with the Games and Toys chips, and `/writing/`.
- [ ] `/a-patch-of-sky/`: all four toys load.
- [ ] `/pricing-and-repricing/`: Play on a lesson, then Open full page, then Close.
- [ ] `/work/`, `/about/` and `/privacy-policy/` load. A made-up address shows the 404 page.
- [ ] Phone: hold to pick up a block, and dark mode.
- [ ] After a must-use plugin push: Plugins → Must-Use lists JB Comment Guard, JB Search
      Visibility, JB Toy Files and JB Toybox Content. The home page source has no
      `noindex`. A test comment is held for moderation (wait a few seconds before sending
      it, then delete it).

### Rollback

- **A bad theme or plugin change:** revert the commit, then ship again with the steps
  above. This leaves the database alone, so try it first.
- **The site is down or the push went wrong:** WP Engine portal → Backup points → restore
  the one from step 2. Restoring a backup's **database** loses every count, guess, comment
  and admin edit made since that backup. If the portal offers files only, choose that.

## After launch, still to do

As of 2026-12-21, seen from outside the admin.

- [ ] **Ship the December 21 changes** (theme): covers load ahead on Books, toys fit a phone
      screen, the 404 page can be played with, and `[guess_results]`. In the repo, not live yet.
- [ ] **Update the live Privacy page** when that goes out: copy the "Toys and embedded things"
      section from `content/privacy.md` (Open Library wording, and Google Fonts in the games).
- [ ] **Ship the changed `jb-toy-files.php`** (tick it explicitly). The script upload in it stays off, but
      the Toy files screen uses the same new code, so do one test upload afterwards.
- [ ] **Turn analytics back on.** Site Kit's files are on production but it looks
      inactive, and the home page has no Google tag. Plugins → activate Site Kit,
      reconnect it, then check that Realtime shows a visit. Leave the theme's own Google
      Analytics field (Settings → General) empty while Site Kit is in use, or visits
      count twice.
- [ ] **Remove what the old site left behind,** after a backup point. These still have
      files on production, and nothing suggests they are active: Elementor, Starter
      Templates (`astra-sites`), Genesis Blocks, WPForms Lite, Akismet, and the Astra and
      Genesis Block Theme themes. Elementor Pro could not be confirmed from outside; look
      in Plugins. Akismet is the one to consider keeping, as a second line if spam gets
      past the comment guard. Keep one default WordPress theme as a fallback.
- [ ] **Check the Books page's featured image.** Without one its share card is the generic one.
- [ ] **Drafts, not live:** Customs House (post 1071) and the Books article (post 1120).

## History: the launch (late 2026)

A record only. **Don't follow this as a procedure.** The launch replaced production's old
database with Local's, once, before the new site had any readers' data to lose. That is no longer
true. The original steps are in this file's git history.

- Before launch: 567 spam comments were deleted, pingbacks were closed, and the comment
  guard was added. "Sample Page" and an old lorem-ipsum "Home" (ID 6) became drafts.
- Old plain links such as `/?p=1` redirect to the new addresses.
- On the first staging push the must-use plugins did not arrive until they were ticked
  explicitly. That is why step 4 says so.
- Staging came over with an `http://` WordPress Address. Both addresses in
  Settings → General should start with `https://`.
- Local's database from before the launch prep: `app/sql/before-launch-prep-2026-11-24.sql`
  in the Local site folder.
