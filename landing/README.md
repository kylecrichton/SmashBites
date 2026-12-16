# Smash Bites scroll landing page

Static, no build step. Open `index.html` through any local server (`python3 -m http.server`) and scroll.

- `index.html`   page copy and structure
- `content.js`   menu, prices and service area read by the scroll sections
- `main.js`      one rAF loop (Lenis, vendored in `vendor/`) driving the hero, menu reel and route
- `styles.css`   tokens from smashbitestruck.com (#0a0a0a / #ffc600 / #f4f1e8, its own Headline, Label and Body fonts)
- `media/`, `fonts/`   the live site's own logo, cutouts, menu photos and fonts, downloaded (nothing is hotlinked)

Before shipping: confirm the prices in `content.js`, and that the links to smashbitestruck.com (/book, /find-the-truck, /privacy) are where you want them.

## Simple scroll and skipping

- **Simple scroll** (nav toggle, also in the mobile menu) turns every pinned animation into an ordinary section: the hero shows its finished frame, the menu reel becomes a card grid, the route is a static map. The choice is remembered in `localStorage` (`sb-simple`) and defaults to on for visitors with reduced motion set.
- Each pinned stage also has a **Skip** button that jumps straight to the next section.

## Editing content

Menu items (with ingredient `tags`), event types and the service area live in `content.js`. The board, simple-mode grid and event chips are rendered from it.
