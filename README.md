# maxzischka.com

Writing a post: copy `posts/_template/` to `posts/<name>/` and write `index.md` in Markdown.
The template shows the layout helpers (margin notes, floated and wide figures, side-by-side columns, math).
It shows up on the Writing page and in the RSS feed automatically. GitHub Pages builds the HTML on push.

Every page uses `_layouts/default.html` (head, nav, preview tags); posts add `_layouts/post.html` (title and date line).

Preview locally (installed with Homebrew Ruby: `/opt/homebrew/opt/ruby/bin/gem install --user-install jekyll kramdown-parser-gfm webrick`):

    ~/.local/share/gem/ruby/4.0.0/bin/jekyll serve --livereload    # open http://localhost:4000
