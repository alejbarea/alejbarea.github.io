# alejbarea.github.io

Personal and academic webpage of Alejandro Barea Moreno, served by GitHub Pages at
**https://alejbarea.github.io**.

Plain HTML + CSS + a little vanilla JavaScript. **No frameworks, no third-party
requests.** You edit a JSON file and push; a tiny build step bakes it into the page and
GitHub Pages deploys automatically.

## How the site is organized

| File / folder | What it is |
|---|---|
| `data/*.json` | **The content of each section — this is what you edit** |
| `index.html` | Page structure only (a template); the build fills in the content |
| `build.cjs` | Bakes `data/*.json` into `index.html` at deploy time (`node build.cjs` → `dist/`) |
| `css/tokens.css` | Every color, font and spacing step, light and dark (`[data-theme="dark"]`) |
| `css/base.css`, `css/style.css` | Shared base rules, then the page's own styling |
| `js/render.js` | Turns the JSON into HTML — shared by the build and the browser |
| `js/main.js` | Renders sections when not pre-baked, plus menu, theme, background |
| `js/theme.js` | Applies dark/light theme before the page paints |
| `.github/workflows/deploy.yml` | Runs the build and deploys `dist/` to Pages on every push |
| `fonts/` | Self-hosted fonts (Hanken Grotesk for headings, Newsreader for text, IBM Plex Mono for dates) |
| `img/` | Images and logos |
| `uploads/` | CV and other PDFs |
| `404.html` | Shown when someone opens a URL that doesn't exist |
| `tools/make-map.cjs` | Regenerates the Journey map outlines (`data/journey-map.json`); rarely needed |
| `dist/` | Generated build output (git-ignored) — never edit by hand |

### How the build works

You never edit `index.html`. It ships empty section containers; `build.cjs` reads the
`data/*.json` files and, using the shared renderer in `js/render.js`, fills those
containers in and writes the finished page to `dist/`. GitHub Actions runs this on every
push and publishes `dist/`, so the live page contains the real text (good for search
engines and for visitors with JavaScript off). The same `render.js` also runs in the
browser as a fallback, so opening the un-built site locally still shows everything.

## How to update the content

Each section is a separate JSON file in `data/` — **edit the file, save, push. No HTML
to touch.** Every file is a list of items; to add one, copy the previous item (mind the
commas between items) and edit the values.

| Section | File | Notes |
|---|---|---|
| Intro, interests, contact | `data/profile.json` | Name, bio, interest chips, email/phone/links |
| Journey (map) | `data/journey.json` | See below |
| Education | `data/education.json` | `points` is a list — one point shows as a line, several show as bullets |
| Experience | `data/experience.json` | Same shape as education |
| Teaching | `data/teaching.json` | `course`, `role`, `institution`, `term`, `logo` |
| **Papers, talks & posters** | `data/publications.json` | See below |
| Projects | `data/projects.json` | `tags` are the little labels; leave `url` empty for no link |
| Certifications | `data/certifications.json` | |
| Hobbies | `data/hobbies.json` | |

### Adding a stop to the Journey map (`data/journey.json`)

This file has two parts:

- `cities` — each place on the map, with its `name`, `country` (shaded on the map),
  `lon`/`lat` in degrees, and `label` (`"above"` or `"below"` the dot, whichever keeps the
  name clear of the route).
- `stops` — your path **in chronological order**. Each stop names a `city` from the list
  above plus a `title`, `org`, `date` and `logo`. The route, the numbered badges and the
  plane follow this order automatically.

The map covers Europe. If a new city falls outside it, widen `BOUNDS` at the top of
`tools/make-map.cjs` and re-run it (instructions are in that file) to regenerate
`data/journey-map.json`. Country names must match the ones in that file.

### Adding a paper, talk, or poster (`data/publications.json`)

This file has two lists, `articles` and `talks`:

- **A journal article** goes in `articles`. List every author under `authors`; mark
  yourself with `"me": true` (that name is shown in bold). Add `title`, `venue`, `year`,
  and any number of `links` (arXiv, journal, code…).
- **A talk or a poster** goes in `talks`. Each entry is
  `{ "title": "…", "kind": "Talk", "event": "…", "place": "…", "date": "…" }`.
  Use `"kind": "Poster"` for a poster. While `talks` is empty, the section shows a
  friendly "nothing yet" note automatically.

Images: drop the file in `img/` first, then reference it as `img/yourfile.png`. Project
and hobby images are cropped to a 3:2 rectangle, so any size works.

To update the CV, just replace `uploads/main.pdf` with the new file
(same filename, nothing else to change).

### Changing the look

Open `css/tokens.css`: the `:root` block defines every color, font and spacing step as
variables, and `[data-theme="dark"]` re-defines the colors for dark mode. Change
`--color-accent` in both to re-theme the site. The chemotaxis cells in the background
take `--color-cell` and `--color-cell-nucleus` from the same file.

## Previewing locally

From a terminal in this folder:

```
python -m http.server 8000
```

then visit http://localhost:8000. The un-built site renders its content in the browser,
so you see your JSON edits immediately — no build needed just to preview.

To preview exactly what gets deployed (content baked into the HTML), build first and
serve the output:

```
node build.cjs
python -m http.server 8000 --directory dist
```

## Publishing

```
git add -A
git commit -m "Describe your change"
git push
```

Pushing to `master` triggers the **Build and deploy to Pages** GitHub Action, which runs
`node build.cjs` and publishes `dist/`. The live site updates within a minute or two.

> **One-time setup:** in the repository's **Settings → Pages**, set **Source** to
> **GitHub Actions** (instead of "Deploy from a branch"). This lets the workflow publish
> the built site. You only do this once.

## Security notes

- The page sends a strict Content-Security-Policy: only files from this repository can
  load — no third-party scripts, styles, fonts, or images. `connect-src 'self'` lets the
  browser fallback read the `data/*.json` files; that is still same-origin only. If you
  ever embed something external, you must add its origin to the CSP `<meta>` tag in
  `index.html`.
- The deployed page has its content baked into the HTML by the build, so it works with
  JavaScript off and is fully indexable. JavaScript only adds the theme toggle, mobile
  menu, and the animated background.
- All external links carry `rel="noopener noreferrer"`.
- Fonts are self-hosted in `fonts/` (SIL Open Font License), so visitors make no
  requests to Google.
