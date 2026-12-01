/* ==========================================================================
   NITRO PIZZA — SITE CONFIG
   --------------------------------------------------------------------------
   This is the only file you need to touch to run the website day to day:
   links, menu, prices, schedule. Save it, refresh the page, done.

   Anything marked  >>> VERIFY  or  >>> NEEDED  was NOT supplied in the
   brand kit and must be filled in (or confirmed) before launch.
   ========================================================================== */

window.NITRO = {

  /* PREVIEW MODE
     true  = shows a "Preview" badge with a launch checklist and fills the
             schedule with clearly-labelled SAMPLE stops so you can see the
             page working.
     false = real mode. Nothing fake is ever shown. Set this before launch. */
  preview: true,

  business: {
    name: "Nitro Pizza",
    website: "nitropizzatruck.com",
    phone: "402-316-2283",
    handle: "@nitropizzatruck",
    area: "Omaha, NE",               // >>> VERIFY — not stated in the brand kit (402 area code + old trailer)
    timezone: "America/Chicago"      // all schedule times are entered and shown in this timezone
  },

  links: {
    orderDirect: "",                 // >>> NEEDED — Square / Toast / Clover online-ordering URL
    doordash: "",                    // >>> NEEDED — your DoorDash store URL
    instagram: "https://www.instagram.com/nitropizzatruck/",  // >>> VERIFY the profile exists
    facebook: "https://www.facebook.com/nitropizzatruck"      // >>> VERIFY the page URL
  },

  catering: {
    /* Optional. Paste a form endpoint (Formspree, Basin, Getform...) to receive
       catering requests by email. Leave empty and the form opens a pre-filled
       text message to the truck phone instead — works today, no account needed. */
    formEndpoint: ""
  },

  media: {
    /* Optional cinematic layer behind the hero. Drop a short, muted, looping
       clip of YOUR kitchen (dough stretch, oven, cheese pull) into assets/video/
       and point to it here. Keep it under ~6 MB, 1080p, H.264 MP4. */
    heroVideo: "",                   // e.g. "assets/video/kitchen.mp4"
    heroPoster: ""                   // e.g. "assets/video/kitchen-poster.jpg"
  },

  /* MENU ---------------------------------------------------------------------
     Item fields (all optional except name):
       name:        "Item name"
       description: "What's on it"
       price:       12            (number)  or  "12 / 18"  (text, e.g. sizes)
       photo:       "assets/img/menu/item.jpg"   (your own photo, 4:3 looks best)
       tags:        ["Spicy", "New"]
       soldOut:     true
     Categories with no items show a designed "lineup dropping soon" state.
     Do NOT publish items or prices that aren't final.                         */
  menu: [
    {
      id: "pizza",
      name: "Pizza",
      tagline: "The main event.",
      items: [ /* >>> NEEDED — final pizzas + prices */ ]
    },
    {
      id: "bread-bites",
      name: "Bread Bites",
      tagline: "The tag-team partner.",
      items: [ /* >>> NEEDED */ ]
    },
    {
      id: "finishes",
      name: "Signature Finishes",
      tagline: "The finishing move.",
      items: [ /* >>> NEEDED */ ]
    },
    {
      id: "lemonade",
      name: "Lemonade",
      tagline: "The cool-down.",
      style: "lemonade",
      items: [
        { name: "Classic",    color: "#FED504" },
        { name: "Strawberry", color: "#FA0244" },
        { name: "Mango",      color: "#FF9A1F" }
      ]
    },
    {
      id: "drinks",
      name: "Drinks",
      tagline: "In your corner.",
      style: "list",
      items: [
        { name: "Coke" },
        { name: "Diet Coke" },
        { name: "Sprite" },
        { name: "Dr Pepper" },
        { name: "Water" }
      ]
    }
  ],

  /* SCHEDULE -----------------------------------------------------------------
     Option A (easiest to keep fresh): a Google Sheet.
       1. Make a sheet with these column headers in row 1:
            date | start | end | name | address | note
          e.g. 2026-12-04 | 11:00 AM | 2:00 PM | Midtown Lunch | 123 Example St, Omaha, NE |
       2. File → Share → Publish to web → choose the sheet → CSV → Publish.
       3. Paste the link below. The site reads it live on every visit.
     Option B: type stops straight into the `stops` list below.
     Both can be used together. Times are in the timezone set above.         */
  schedule: {
    sheetCsvUrl: "",
    stops: [
      // { date: "2026-12-04", start: "11:00", end: "14:00", name: "Midtown Lunch", address: "123 Example St, Omaha, NE", note: "" },
    ]
  }
};
