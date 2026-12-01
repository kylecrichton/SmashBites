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
| **Header** | Logo, nav (Menu / Catering / Schedule / Contact), phone, Instagram/Facebook icons and an **Order** drop-down (Order direct / DoorDash). |
| **Live tracker** | On wide screens it's a sticky left rail. Below 1200px it's a strip under the header ("● Live now · Midtown Lunch Run · Schedule ▾") that expands into the full panel. It shows live/next/wrapped status, a countdown bar, the stop and address, Directions (Apple Maps on iPhone, Google elsewhere), add-to-calendar, share, a 7-day list you can tap, and the order buttons. |
| **Hero** | Wide italic livery headline. The trailer (cut from the approved wrap) drives in with its wheels spinning, then settles on the red planes. |
| **Menu** | Sticky category tabs with item counts. Each category opens and closes (Expand all / Collapse all). Item cards carry an illustration, price and description; tapping one opens a detail panel (side panel on desktop, bottom sheet on phones) with "Finish it with" add-ons and order buttons. Lemonade has a flavor picker that changes the glass colour. Drinks are tappable tiles. |
| **Catering** | WE CATER plus a 3-step booking flow: occasion + date + serving time, then guest count (stepper + presets) + location, then name + phone with a review summary. With no backend it sends a pre-filled text to 402-316-2283 (on a computer it copies the request). Add a form endpoint and it emails instead. |
| **Footer** | A red call-to-action band that changes with the live schedule ("We're live right now." / "Next stop: Friday"), the next four stops, links, and the brand contact block. |

**Preview mode:** while `preview: true`, any empty menu category is filled with clearly labelled *sample* items and prices so you can judge the layout, and the schedule shows sample stops. Both disappear automatically when you add real data or set `preview: false`.

Type is **Archivo** (variable): width 125% italic for display, 100% for everything else. Menu illustrations are drawn in code; add `photo:` to any item to use your own photo instead. Reduced-motion users get the parked truck and no entrance. All times are calculated in **America/Chicago**.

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
