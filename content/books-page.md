# A bookshelf you can pull books off

<!-- Draft of an article on joshbaltzell.com about the Books page (/books/) and how it is made. Post 1120 in Local (a draft).
     Pictures: media 1117 (shelf, also the featured image), 1118 (labels), 1119 (turning), placed after the
     paragraphs that start "I built it with Claude", "Real libraries do something similar" and "When you click a spine".
     Post settings:
       Slug:      a-bookshelf-you-can-pull-books-off
       Kind:      Code            Tags: none
       Excerpt:   the lead paragraph below
       Featured:  books-shelf.jpg (the shelf, light mode)
     Pictures are screenshots of the site itself. The turning-book picture uses a book without an Open Library
     cover on purpose, so the site never stores a copy of anyone's cover art.
     Check before publishing: the line about building it with Claude, and anything in your voice. A short
     closing section on what you'd still like to change would fit before the last line; only you can write it.
-->

**Lead (Excerpt):** My Books page started as a spreadsheet export from Audible. Here's how it became a shelf of spines you can take a book off of, and what each part is doing.

I made a [Books page](/books/): about a hundred books I'd hand you if you asked. It looks like a bookshelf. Click a spine and the book comes off the shelf, turns to show its cover, and opens.

I built it with Claude, an AI coding assistant, by describing what I wanted and reacting to what came back. Most of the interesting parts came from noticing something that looked wrong and asking why.

## It starts as a spreadsheet

I listen to almost everything, so my library lives in Audible. I exported it to a spreadsheet and added one column, Suggested. Anything I marked there is on the page.

The page has an upload form in WordPress. It reads the spreadsheet, keeps the marked rows, and links each one to its Audible page. Everything I add by hand later (which shelf a book is on, a note, a short summary) stays put when I upload a newer export.

There are no star ratings. If a book is on the list, I think more people should read it.

## Spines that look like the books

A shelf of identical rectangles looks like a bar chart, so each spine gets its size from the real book.

- **Thickness** comes from the print page count. I looked those up on [Open Library](https://openlibrary.org/), a free catalog, by title and author. A 150-page memoir is thin and a 600-page novel is fat.
- **Height** varies a little from book to book, so the tops don't line up perfectly. Books in a series stand at the same height, like a boxed set.
- **The title fits.** The page measures each title and author in the spine's typeface. If they don't fit, the spine grows taller first, and only wraps onto a second line, getting thicker to make room, if it has to.

A series stands together in reading order, with its name on a little plate on the shelf edge. Sorting by author, title, year or length moves a whole series as one block.

## Colours from the covers

Each spine takes its colours from the book's cover. I looked at every cover once, picked its main colour and a second colour for the lettering, and saved those two colours with the book. When the lettering colour wasn't readable enough against the spine, it falls back to near-white or near-black, or the spine gets nudged darker.

That made the shelf look like a real one, but it took away the only thing telling you what kind of book you were looking at. So every spine also has a library label: a little white sticker with a call number. The top line is the shelf (SF, FIC, MEM, BIO, SCI or BUS), the bottom line is the first three letters of the author's last name, and a coloured band matches the shelf buttons above the books. Real libraries do something similar, with an author code under the subject number.

## Taking a book off the shelf

When you click a spine, the book you see moving is a stand-in: a small 3D box with the spine on its face and the cover on its side. It slides up and toward you, travels to the middle of the screen, and turns as it goes, so you watch the spine swing away and the cover come round. Then the cover swings open.

A few details make it read as one object:

- **It's one box, not two pictures.** My first version flipped a flat spine edge-on until it disappeared, then showed a separate cover. It looked like a card trick. As a box, the spine and cover turn together and never vanish.
- **The inside of the cover is the left page.** When the cover swings open, its back carries the book's details, so the left page is already there when it lands. Before that, a blank white page sat next to the closed cover, and it looked broken.
- **The neighbour leans.** When a book comes out, the one beside the gap tips over into it. When you close the book, it turns back into a spine, slides into its gap, and the neighbour stands back up to let it in.
- **It respects your settings.** If your device is set to reduce motion, the book simply fades in. Unless you've turned sound off in the footer, the cover lands with a soft thud and the book knocks back into the shelf.

The whole thing uses the browser's built-in animation tools: CSS 3D transforms and the Web Animations API, with no libraries.

## Covers, done politely

The cover pictures come from Open Library too. They ask websites to load covers from their servers rather than copy them, so the site doesn't store any cover art. The covers for the books on your screen, and the ones just past it, load ahead of time, eight at a time, so a cover is there when its book turns around. Press a book before its cover has arrived and that one loads right away. If your browser asks sites to save data, a cover loads only when you point at its book or open it. If a book has no cover there, it keeps a plain lettered cover in its shelf colour.

I looked at other sources first. Amazon's images are only for sites whose main purpose is sending shoppers to Amazon, and Audible doesn't offer its images for other sites to use. The short summaries inside each book I wrote for the site, rather than copying the publishers' blurbs.

If you want a recommendation, [the shelf is here](/books/). Pull one off.
