/* Smash Bites — data the scroll scripts read.
   Every fact here comes from the live site (smashbitestruck.com): menu, prices, add-ons, service area,
   event counts and the eight Google reviews the owner supplied. Headlines and section copy that is not
   scroll-driven lives in index.html. To update a price, change it here. */
window.SB = {
  SITE: 'https://smashbitestruck.com',

  // Reel order: six burgers, then three Phillys. Photos are the owner's studio shots (media/).
  MENU: [
    { cat: 'Smash Burgers', name: 'Classic Smash', tags: ["American cheese", "Smash sauce", "Pickle chips", "Grilled onions"], price: 15, img: 'media/menu-classic.webp',
      desc: 'Our classic double smash burger with American cheese, smash sauce, pickle chips & grilled onions. Served on our toasted buttery buns!',
      add: 'Add bacon $2 · Add an extra patty $3' },
    { cat: 'Smash Burgers', name: 'Jalapeño Cheddar Smash', tags: ["Cheddar", "Pickle chips", "Grilled onions", "Pickled jalapeños"], price: 15, img: 'media/menu-jalapeno.webp',
      desc: 'Our classic double smash burger with cheddar cheese, pickle chips, grilled onions & pickled jalapeños. Served on our toasted buttery buns!',
      add: 'Add bacon $2 · Add an extra patty $3' },
    { cat: 'Smash Burgers', name: 'BBQ Bacon Smash', tags: ["Cheddar", "Garlic aioli", "Thick cut bacon", "Onion strings", "Pickle chips", "BBQ drizzle"], price: 16, img: 'media/menu-bbq.webp',
      desc: 'Our classic double smash burger with cheddar cheese, garlic aioli, thick cut bacon, fried onion strings & pickle chips, finished with a BBQ drizzle.',
      add: 'Add an extra patty $3' },
    { cat: 'Smash Burgers', name: 'Mac & Smash', tags: ["American cheese", "Bacon", "Mac & cheese", "Smash Sauce"], price: 16, img: 'media/menu-mac.webp',
      desc: '2 patties, American cheese, bacon, a scoop of mac & cheese, Smash Sauce.',
      add: 'Add an extra patty $3' },
    { cat: 'Smash Burgers', name: 'Hot Honey Smash', tags: ["American cheese", "Fried onions", "Jalapeños", "Garlic aioli", "Pickle chips", "Mike's Hot Honey"], price: 16, img: 'media/menu-hothoney.webp',
      desc: "Our classic double smash burger with American cheese, topped with fried onions, jalapeño slices, garlic aioli & pickle chips, with a drizzle of Mike's Hot Honey.",
      add: 'Add bacon $2 · Add an extra patty $3' },
    { cat: 'Smash Burgers', name: 'Jalapeño Popper Smash', tags: ["White American", "Cream cheese spread", "Jalapeños", "Onion strings", "Raspberry jam"], price: 18, img: 'media/menu-popper.webp',
      desc: '2 smash patties with white American cheese, cream cheese spread, jalapeños, crispy fried onion strings, and raspberry jam spread.',
      add: '' },
    { cat: 'Philly Steaks', name: 'House Philly', tags: ["Sirloin steak", "Grilled onions", "Red bell peppers", "White American"], price: 18, img: 'media/menu-house.webp',
      desc: '"The original house philly" with thin sliced sirloin steak, grilled onions & red bell peppers, with white American cheese. Piled on a toasted buttery hoagie roll.',
      add: 'Add jalapeños, no extra charge' },
    { cat: 'Philly Steaks', name: 'Buffalo Chicken Philly', tags: ["Chicken", "Grilled onions", "Red bell peppers", "Pickled jalapeños", "Buffalo sauce", "White American"], price: 18, img: 'media/menu-buffalo.webp',
      desc: 'Our thin sliced chicken philly meat with grilled onions, red bell peppers & pickled jalapeños, tossed in buffalo sauce with white American cheese.',
      add: '' },
    { cat: 'Philly Steaks', name: 'Chicken Bacon Ranch Philly', tags: ["Chicken", "Grilled onions", "Thick cut bacon", "White American", "Homestyle ranch"], price: 18, img: 'media/menu-cbr.webp',
      desc: 'Our thin sliced chicken philly meat with grilled onions & thick cut bacon strips, with white American cheese, drizzled in a homestyle ranch.',
      add: '' }
  ],

  // Event types offered in the live site's booking form.
  EVENTS: ['Apartment complex','Office or business','Neighborhood or HOA','School','Church','Brewery or bar','Wedding','Private party','Community event'],

  // The drawn route: the communities listed as the service area on the live site.
  // Schematic order, not a map. The count is how many are lit.
  AREA: [
    { name: 'Omaha', st: 'NE' }, { name: 'Papillion', st: 'NE' }, { name: 'La Vista', st: 'NE' },
    { name: 'Bellevue', st: 'NE' }, { name: 'Council Bluffs', st: 'IA' }, { name: 'Elkhorn', st: 'NE' },
    { name: 'Gretna', st: 'NE' }, { name: 'Lincoln', st: 'NE' }
  ]
};
