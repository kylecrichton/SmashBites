# Nitro Pizza — nitropizzatruck.com

Static website for the Nitro Pizza food truck. No framework and no build step.
It runs on any static host (Netlify, Cloudflare Pages, GitHub Pages, Vercel, plain hosting).

```
index.html            page structure
nitro.config.js       ← THE ONLY FILE YOU EDIT DAY TO DAY (links, menu, prices, schedule)
assets/css/nitro.css  design system + layout + motion
assets/js/nitro.js    schedule engine, menu, ordering links, catering form, motion
assets/img/           web assets cut from the brand kit
docs/brand/           brand rules + website brief from the kit (reference)
```

Preview locally: `python3 -m http.server` in this folder, then open http://localhost:8000.

---

## How the site is built

It's built like an app, not a brochure. A food truck site has one main job: answer *where is it right now, and can I order?*

| Part | What it does |
|---|---|
| **Live tracker** (left rail on desktop, pull-up sheet on phones) | Always visible. Shows the live / next / wrapped status, a countdown bar, the stop name and address, Directions (Apple Maps on iPhone, Google elsewhere), add-to-calendar and share, plus a 7-day list you can tap to load any day, and the **Order direct / DoorDash** buttons. On phones it collapses to a bar at the bottom ("Live now · Midtown Lunch Run · Order"); tap it to pull up the full schedule. |
| **Hero** | Wide italic livery headline. The trailer (cut from the approved wrap) drives in from the left with wheels spinning to match the distance, then settles on the red planes. |
| **Menu** | A typeset menu board: categories with rules, dotted leaders to prices, flavour swatches for lemonade. Empty categories say "Announcing soon". No invented items. |
| **Catering** | WE CATER, contact lines, the opposite-side trailer, and a request form on a red plane. With no backend the form opens a pre-filled text to 402-316-2283 (on a computer it copies the request). Add a form endpoint and it emails instead. |
| **Footer** | Brand contact block (WE CATER / website / phone / handle), links, service area. |

Type is **Archivo** (variable): width 125% italic for display, 100% for everything else. Reduced-motion users get the parked truck and no entrance. All times are calculated in **America/Chicago**, whatever timezone the visitor is in.

## Running it day to day

### Post the schedule (pick one)
**A: Google Sheet (recommended; update from your phone).**
1. Make a sheet with headers `date | start | end | name | address | note`.
   Example row: `2026-12-04 | 11:00 AM | 2:00 PM | Midtown Lunch | 123 Example St, Omaha, NE |`
2. File → Share → **Publish to web** → that sheet → **CSV** → Publish.
3. Paste the link into `schedule.sheetCsvUrl` in `nitro.config.js`.
   The site reads it on every visit. Edit the sheet and the site updates.

**B: Type stops into `schedule.stops`** in `nitro.config.js`.

Several stops on one day are fine (lunch and dinner). If you leave out the end time, it defaults to start + 3 h.

### Update the menu
Add items under `menu → pizza / bread-bites / finishes → items`:
```js
{ name: "Item name", description: "What's on it", price: 14, photo: "assets/img/menu/item.jpg", tags: ["Spicy"] }
```
`price` can be text for sizes (`"12 / 18"`). Add `soldOut: true` to grey an item out for the day.

### Connect ordering
Set `links.orderDirect` (Square / Toast / Clover online-ordering URL) and `links.doordash`.

---

## Launch checklist (blunt version)

The brand kit didn't include any of the following. In preview mode the site shows a yellow
**"Preview · N to launch"** badge that tracks them live.

- [ ] **Direct-ordering URL.** Pick a provider (Square Online is the fastest for a truck). Don't build a custom checkout.
- [ ] **DoorDash store URL.**
- [ ] **Real menu:** pizza names, Bread Bites, Signature Finishes, **prices**. Nothing was invented. The brief forbids it.
- [ ] **Real schedule.** Connect the Google Sheet. Sample stops are clearly labelled and disappear when preview is off.
- [ ] **Your own food photography / video.** This is the biggest gap between this site and "ultra-realistic". Shoot it on a phone at 4K/60:
      cheese pull, dough stretch, oven/fire, lemonade pour with ice, the window hand-off at golden hour.
      Drop a 6–10 s muted loop into `media.heroVideo`. Add a photo to each menu item.
- [ ] **Verify** the Instagram / Facebook URLs open *your* profiles.
- [ ] **Confirm** the service area (`business.area`, currently "Omaha, NE", inferred, not stated in the kit).
- [ ] **QR code:** once the domain is live, point the trailer QR at `https://nitropizzatruck.com/#today`.
- [ ] Set **`preview: false`**.
- [ ] Optional: add a catering form endpoint (Formspree / Basin) to get requests by email.
- [ ] Remove the old `index (1).html` (obsolete Smash Bites site) before deploying. If it stays, it's publicly reachable.

### Brand compliance notes
- The logo is always the supplied master artwork. `logo-cut.webp` only removes the **outer black margin**
  (every inner pixel is untouched; composited over black it is identical to the master). Have your designer sign off,
  or swap in a professional cutout.
- The logo is never stretched, recoloured, rotated or redrawn, and it sits on black.
- The trailer images are cut from the approved option 03 HALFTONE board. No Smash Bites graphics are used anywhere.
- Barlow Condensed is a stand-in for the wrap's bold condensed italic type. It is **not** claimed to be the original font.
