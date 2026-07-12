# alejbarea.github.io

Personal and academic webpage of Alejandro Barea Moreno, served by GitHub Pages at
**https://alejbarea.github.io**.

Plain HTML + CSS + a little vanilla JavaScript. **No frameworks, no build step, no
third-party requests** — you edit a file, push, and the site updates.

## How the site is organized

| File / folder | What it is |
|---|---|
| `index.html` | The whole site — every section's content lives here |
| `css/style.css` | All styling; colors and fonts are defined once at the top |
| `js/main.js` | Menu, theme toggle, scroll highlighting (site works without it) |
| `js/theme.js` | Applies dark/light theme before the page paints |
| `fonts/` | Self-hosted fonts (Newsreader for headings, Inter for text) |
| `img/` | Images and logos |
| `uploads/` | CV and other PDFs |
| `404.html` | Shown when someone opens a URL that doesn't exist |

## How to update the content

All content is in `index.html`. Each section is marked with a big
`════ SECTION NAME ════` comment. To add a new item, **copy the previous block of the
same kind and edit the text**:

- **Education / Experience / Teaching** → copy an `<article class="entry">` block.
- **Publications** → copy an `<article class="publication">` block. Put your name in
  `<strong>`, the title in `<span class="pub-title">`, and add link pills for
  arXiv / journal / code.
- **Projects / Hobbies** → copy an `<article class="card">` block. Put the image in
  `img/` first; any size works (it is cropped to a 3:2 rectangle).
- **Certifications** → copy an `<article class="cert">` block.

To update the CV, just replace `uploads/CV_AlejandroBareaMoreno.pdf` with the new file
(same filename, nothing else to change).

### Changing the look

Open `css/style.css` — the first block (`:root`) defines every color, font, and radius
as variables. Change `--accent` there (and in `[data-theme="dark"]`) to re-theme the
entire site.

## Previewing locally

Open a terminal in this folder and run one of:

```
python -m http.server 8000
```

then visit http://localhost:8000. (Opening `index.html` directly in the browser also
works, but a local server matches GitHub Pages behavior exactly.)

## Publishing

```
git add -A
git commit -m "Describe your change"
git push
```

GitHub Pages redeploys automatically within a minute or two.

## Security notes

- The page sends a strict Content-Security-Policy: only files from this repository can
  load — no third-party scripts, styles, fonts, or images. If you ever embed something
  external, you must add its origin to the CSP `<meta>` tag in `index.html`.
- All external links carry `rel="noopener noreferrer"`.
- Fonts are self-hosted in `fonts/` (SIL Open Font License), so visitors make no
  requests to Google.
