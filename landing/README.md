# Smash Bites scroll landing page

Static, no build step. Open `index.html` through any local server (`python3 -m http.server`) and scroll.

- `index.html`   page copy and structure
- `content.js`   menu, prices and service area read by the scroll sections
- `main.js`      one rAF loop (Lenis, vendored in `vendor/`) driving the hero, menu reel and route
- `styles.css`   tokens from smashbitestruck.com (#0a0a0a / #ffc600 / #f4f1e8, its own Headline, Label and Body fonts)
- `media/`, `fonts/`   the live site's own logo, cutouts, menu photos and fonts, downloaded (nothing is hotlinked)

Before shipping: confirm the prices in `content.js`, and that the links to smashbitestruck.com (/book, /find-the-truck, /privacy) are where you want them.
