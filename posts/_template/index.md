---
layout: post
title: Post title
date: 2026-01-01
code: https://github.com/MaxZischka1/your-repo   # optional, delete the line if there's no repo
description: One sentence for search results and link previews.
math: true                                     # optional, turns on LaTeX math
# subtitle: McGill Rocket Team                 # optional, shown after the date
# status: In progress                          # optional, shown after the date and in the Writing list
# image: /posts/your-post-name/photo.jpg       # optional, preview image when the link is shared
# css: [demo.css]                              # optional, extra stylesheets in this folder
# js: [demo.js]                                # optional, extra scripts in this folder
---

<!--
NEW POST: copy this whole folder to posts/your-post-name/ (no leading underscore,
folders starting with _ are not published) and put your images next to index.md.
The Writing page and RSS feed pick the post up automatically from its front matter.
Push, and GitHub Pages builds it.

Write normally. Leave a blank line between paragraphs and wrap lines wherever you
like, since a single newline does not start a new paragraph.
-->

**Contents**

* TOC
{:toc}

The two lines above build a clickable table of contents from your ## and ### headings.
Delete them if the post doesn't need one.

Opening paragraph. **Bold**, *italic*, `code`, and a [link](https://example.com).

## A section heading

Math goes in double dollar signs. Inline: $$e^{i\pi} + 1 = 0$$. On its own line:

$$
X_k = \sum_{n=0}^{N-1} x_n \, e^{-2\pi i k n / N}
$$

A side note goes in the margin on wide screens and becomes an inline note on phones.
Put it just before the paragraph it belongs next to.
{: .aside}

Text continues here, with the note sitting beside it.

![Alt text describing the photo](photo.jpg)
*A caption under the image.*
{: .fig .right}

This image floats to the right and the text wraps around it. Use `.left` to float
it to the left. On phones it goes back to full width. Headings clear the float, so
the next section starts below the image.

## Wider than the text

![Alt text](big-diagram.png)
{: .wide}

`.wide` lets a figure, table or video spread out past the text column.

## Side by side

![First](a.jpg) ![Second](b.jpg)
{: .pair}

<div class="split" markdown="1">
<div markdown="1">
**Left column.** Any Markdown at all, including lists and code.

- one
- two
</div>
<div markdown="1">
**Right column.** Both columns stack on top of each other on phones.
</div>
</div>

## Code

```verilog
always @(posedge clk) q <= d;
```

## Raw HTML still works

<video src="clip.mp4" controls playsinline preload="metadata"></video>
