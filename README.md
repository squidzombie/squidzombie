# squidzombie.com

Max's portfolio, built collaboratively with Claude.
Private software, risen from the deep. Expect it to mutate.

## Structure

- `index.html` — homepage: hero with the seal, selected work (one case card
  per project, each in its Work-page colour), how I build, about
- `css/style.css` — all styles; palette lives in `:root` custom properties
- `js/main.js` — bioluminescent particle canvas + the seal squid's
  cursor-tracking pupils
- `favicon.svg`, `apple-touch-icon.png`, `og-card.jpg` — the logo mark as
  favicon, iOS icon and social share card
- `work/` — portfolio: Sable Budget and FlowTime (shipped),
  Squid (in progress); each project's images live in `work/<project>/`
- `js/work.js` — the Work page's 3D screenshot showcase (one per project;
  add `showcase-wide` for landscape desktop screenshots)
- `js/ledger.js` — Squid's illustrated hash-chained ledger (Tock data only);
  used on the Work page and the homepage's Squid card
- `experiments/` — the archive: early toys and games, no longer on the
  homepage. `experiments/index.html` lists them (linked from the footer);
  each lives in its own folder with its own `index.html`
- `experiments/slimeball/` — build output of SLIMEBALL, published from the
  private `SlimeBall` repo with `npm run deploy:site`. Don't hand-edit: every
  deploy replaces it. Its card (SPECIMEN 004) lives in `experiments/index.html`.
- `games/` — the Games page (in the header nav on every page). One case card
  per game, built like the homepage's; card screenshots live in `games/img/`
- `games/imhit/` — build output of IMHIT (shown to players as IM HIT!), published from the private `IMHIT`
  repo with `npm run deploy:site`. Don't hand-edit: every deploy replaces it.
  Its card lives in `games/index.html`.

- `games/huedunnit/` — Huedunnit, a daily puzzle: name a video game from nine
  colours taken from its cover. Hand-written, one self-contained `index.html`
  plus `puzzles.js`. No cover image is stored or shown, only colour values:
  nine for the bar, and maps of 3x3, 6x6 and 12x12 flat squares. The 12x12
  map is the last clue and the closest the game gets to the artwork.
  Its card lives in `games/index.html`.
- `tools/huedunnit/` — builds `games/huedunnit/puzzles.js`. `games.tsv` is the
  list of games and their text clues; `build.py` reads each cover from
  Wikipedia once and writes only the colours. To add games, edit `games.tsv`
  and run `python3 -I tools/huedunnit/build.py <cache-dir>` (needs Pillow and
  numpy; keep the cache folder outside the repo). The first three rows stay
  as puzzles 1 to 3; the rest are shuffled in a fixed order.

- `games/lootrun/` — Loot Run, a daily packing puzzle: more loot than the
  backpack holds, so pack the most valuable haul, then extract once to see
  your score against the best possible. Hand-written, no build step.
  `core.js` is the rules with no page in them: it builds each day's pile from
  the day number and proves the best haul with an exact search, so there is no
  puzzle list to maintain. `index.html` is the page: dragging, the spring
  movement, sound, the record. Changing the generator in `core.js` changes
  every day's puzzle, past ones included, so saved packs may no longer fit.
  Its card lives in `games/index.html`.

- `games/tippingpoint/` — Tipping Point, a daily balance puzzle: hang the
  weights on a mobile so every bar sits level. `core.js` builds each day's
  mobile from the day number and checks it has exactly one answer.
- `games/mix/` — Mix, a daily colour puzzle: four paints and a target colour,
  matched by adding drops to a pot. `core.js` holds the paints, the mixing
  rule and the day's recipe.
- Loot Run, Tipping Point and Mix share one page shell (top bar, day picker,
  result card, record, sound, sparks), copied into each `index.html` so every
  game stays self-contained. A fix to the shell needs making in all three.
  In each, changing `core.js` changes every day's puzzle, past ones included.
  Never shuffle with `sort()` on random answers there: browsers disagree, and
  players would get different puzzles.

- `painting/` — the living painting: a full-screen oil painting that never
  finishes, linked from the homepage footer. No build step, no dependencies.
  - `painting.js` is the engine (WebGL 2). A few hundred brushes travel the
    canvas at once, each taking its colour from a source painting; they go
    wherever the canvas is furthest from the source, broad strokes first. The
    canvas is never cleared. The page keeps its own small copy of the canvas
    to steer by, so nothing is ever read back from the GPU. A second GPU
    layer holds how thick the paint is, and lighting that is what makes it
    look like oil.
  - A change of picture is only a change of what the brushes aim at: each
    grid cell is given a moment to switch from the old picture to the new,
    and the order (`orderMap`: wind, dark, differ, seeds, bloom) is what
    makes one change look different from another. Every few changes it
    lingers on a hybrid (`cross`: the old picture's light in the new one's
    colours; `pause`: the change stops partway).
  - `sound.js` is the opt-in microphone. Sound goes into an analyser and no
    further: nothing is recorded or sent. `page.js` is the label, the
    controls and the about panel.
  - `scenes.js`, `img/` and `CREDITS.md` are generated by
    `tools/painting/build.py` from `tools/painting/works.tsv` (the list of
    works, in journey order). The script checks each museum's public-domain
    flag for every work and stops if one fails. To change the pictures, edit
    `works.tsv` and run `python3 -I tools/painting/build.py <cache-dir>`
    (needs Pillow and numpy; keep the cache folder outside the repo).
  - For testing, add to the address: `?sound=voice|claps|music|quiet|tour`
    (synthesised sound through the same path as the mic; `&hear` to listen),
    `?change=wind|dark|differ|seeds|bloom`, `?blend=cross|pause|none`,
    `?hour=22`, `?scene=12`, `?calm` (the reduced-motion mode).

## The logo

The mark is a classic, symmetric squid: finned mantle, two eyes, three arms
and a long curling tentacle per side. Each page carries it inline as two SVG
`<symbol>`s at the top of `<body>`: `sz-body` (eye sockets open) and
`sz-mark` (with pupils). The header and footer use `sz-mark`; the homepage
seal uses `sz-body` plus its own pupils so they can follow the cursor. If the
mark changes, update every page's sprites (home, Work, Games, the archive) and `favicon.svg` together.

## Running locally

No build step. Open `index.html` directly, or serve it:

```sh
python3 -m http.server 8000
```

## Conventions

- Plain HTML/CSS/JS until an experiment genuinely needs tooling
- Palette: abyss `#050a12`, biolume teal `#3dfbd8`, zombie green `#8aff5a`, violet `#8a6cff`;
  FlowTime's ember `#ff8a3d`
- Fonts: Fraunces (wordmark, page titles, display), Space Grotesk (everything
  else), via Google Fonts. The archived experiments keep their own Rubik Glitch.
