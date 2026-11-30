# maxzischka.com

Writing a post: copy `posts/_template/` to `posts/<name>/` and write `index.md` in Markdown.
The template shows the layout helpers (margin notes, floated and wide figures, side-by-side columns, math).
GitHub Pages builds the HTML on push.

Preview locally (already installed: `gem install jekyll kramdown-parser-gfm erb`):

    ~/.local/share/gem/ruby/3.4.0/bin/jekyll serve --livereload    # open http://localhost:4000
