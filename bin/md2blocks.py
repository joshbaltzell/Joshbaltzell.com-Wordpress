#!/usr/bin/env python3
"""Turn a content/*.md article draft into block-editor markup.

    python3 bin/md2blocks.py content/patch-of-sky.md out.html lead.txt

Handles what the drafts use: ## headings, paragraphs with [links](…), **bold** and inline HTML, "- " lists,
[game …] and [guess_results …] shortcodes, ![alt](src "caption") images, raw HTML blocks (a block that starts with "<"), and the
"**Lead (Excerpt):**" line, which is written to the third file instead of the body. <!-- comments --> are dropped.
"""
import re
import sys

src = open(sys.argv[1]).read()
src = re.sub(r'<!--.*?-->', '', src, flags=re.S)
blocks = [b.strip() for b in src.split('\n\n') if b.strip()]


def inline(t):
    t = re.sub(r'&(?![a-z]+;|#\d+;)', '&amp;', t)
    t = t.replace('[*](#size-note)', '<sup><a href="#size-note">*</a></sup>')
    t = re.sub(r'\[([^\]]+)\]\(([^)\s]+)\)', r'<a href="\2">\1</a>', t)
    t = re.sub(r'\*\*(.+?)\*\*', r'<strong>\1</strong>', t)
    return t


out, lead = [], ''
for b in blocks:
    if b.startswith('# '):
        continue
    if b.startswith('**Lead (Excerpt):** '):
        lead = inline(b[len('**Lead (Excerpt):** '):])
        continue
    m = re.fullmatch(r'!\[([^\]]*)\]\((\S+)(?: "([^"]*)")?\)', b)
    if m:
        alt, url, cap = m.groups()
        cap_html = '<figcaption class="wp-element-caption">%s</figcaption>' % inline(cap) if cap else ''
        out.append('<!-- wp:image {"sizeSlug":"full","linkDestination":"none"} -->\n<figure class="wp-block-image size-full"><img src="%s" alt="%s"/>%s</figure>\n<!-- /wp:image -->' % (url, alt.replace('"', '&quot;'), cap_html))
    elif b.startswith('## '):
        out.append('<!-- wp:heading -->\n<h2 class="wp-block-heading">%s</h2>\n<!-- /wp:heading -->' % inline(b[3:]))
    elif b.startswith(('[game', '[guess_results')):
        out.append('<!-- wp:shortcode -->\n%s\n<!-- /wp:shortcode -->' % b)
    elif b.startswith('- '):
        items = re.split(r'\n(?=- )', b)
        li = '\n\n'.join('<!-- wp:list-item -->\n<li>%s</li>\n<!-- /wp:list-item -->' % inline(i[2:].replace('\n', ' ')) for i in items)
        out.append('<!-- wp:list -->\n<ul class="wp-block-list">%s</ul>\n<!-- /wp:list -->' % li)
    elif b.startswith('<span id="size-note">'):
        t = b.replace('<span id="size-note">\\*</span> ', '* ')
        out.append('<!-- wp:paragraph {"anchor":"size-note","fontSize":"small"} -->\n<p id="size-note" class="has-small-font-size">%s</p>\n<!-- /wp:paragraph -->' % inline(t))
    elif b.startswith('<'):
        out.append('<!-- wp:html -->\n%s\n<!-- /wp:html -->' % b)
    else:
        out.append('<!-- wp:paragraph -->\n<p>%s</p>\n<!-- /wp:paragraph -->' % inline(b))

open(sys.argv[2], 'w').write('\n\n'.join(out) + '\n')
if len(sys.argv) > 3:
    open(sys.argv[3], 'w').write(lead)
