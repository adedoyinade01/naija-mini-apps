/*
 * Sapa Forecast: price and event data for Detty December 2026 (Lagos).
 * Researched 1 Dec 2026. Every source is listed in SOURCES and in README.md.
 * Ticket tiers keep their real names. A table tier is your share of the table:
 * where the table size isn't published we assume eight people.
 */
(function (root) {
  'use strict';

  var DATA = {
    updated: '2026-12-01',
    season: { start: '2026-12-01', dettyEnd: '2027-01-03', end: '2027-01-31' },

    // Street / fintech rates, late Nov 2026 (what IJGBs actually get), naira per unit.
    fx: { NGN: 1, USD: 1450, GBP: 1865, EUR: 1580, CAD: 1000 },
    currencySymbol: { NGN: '₦', USD: '$', GBP: '£', EUR: '€', CAD: 'C$' },
    minimumWage: 70000,

    // tags: headliner, intl, alte, street, party
    events: [
      { id: 'amapiano', short: 'Amapiano District', name: 'Amapiano District: Piano Party', venue: 'Casa 45, Victoria Island', dates: ['2026-12-04'], tags: ['party'],
        tiers: [['First Wave', 27500], ['Stage Access', 110000], ['Table share', 86000]] },
      { id: 'efmoon', short: 'Ef Moon', name: 'Ef Moon Live in Lagos', venue: 'The Good Village, Lekki', dates: ['2026-12-04'], tags: ['alte'],
        tiers: [['Regular', 21500], ['VIP', 53600]] },
      { id: 'ayomaff', short: 'Ayo Maff', name: 'Ayo Maff: Highstar Concert', venue: 'Lekki Coliseum', dates: ['2026-12-05'], tags: ['street'],
        tiers: [['Regular', 21700], ['VIP', 54100], ['Table share', 108100]] },
      { id: 'spyro', short: 'Spyro', name: 'Spyro Live in Concert', venue: 'POP Landmark Arena, Oniru', dates: ['2026-12-05'], tags: [],
        tiers: [['Sweet', 25000], ['Shope', 250000], ['Shutdown Table share', 250000]] },
      { id: 'ladydonli', short: 'Lady Donli', name: 'Lady Donli and The Lagos Panic', venue: 'The Good Village, Lekki', dates: ['2026-12-06'], tags: ['alte'],
        tiers: [['Regular', 15000], ['VIP', 30000]] },
      { id: 'shoday', short: 'Shoday', name: 'The Shoday Experience', venue: 'Balmoral Convention Centre, VI', dates: ['2026-12-06'], tags: ['alte'],
        tiers: [['Regular', 20000], ['Golden Circle', 30000]] },
      { id: 'paris', short: 'Lagos feat. Paris', name: 'Lagos feat. Paris', venue: 'Lagos', dates: ['2026-12-11'], tags: ['party'],
        tiers: [['Regular', 39500], ['Super Fan', 100000], ['VIP Table share', 187500]] },
      { id: 'lagbaja', short: 'Lagbaja', name: 'Lagbaja Live in Lagos', venue: 'Lagos Polo Club, Ikoyi', dates: ['2026-12-11'], tags: ['alte'],
        tiers: [['Regular', 50000], ['VIP', 100000], ['Golden', 500000]] },
      { id: 'lojay', short: 'Lojay', name: 'Lojay Live: The Odyssey', venue: 'Venue TBA', dates: ['2026-12-11'], tags: [],
        tiers: [['General Admission', 45999], ['VIP Access', 85999]] },
      { id: 'nairamarley', short: 'Naira Marley', name: 'Naira Marley Live in Concert', venue: 'Eagles Club, Surulere', dates: ['2026-12-12'], tags: ['street'],
        tiers: [['Regular', 20000], ['VIP', 50000], ['Table share', 187500]] },
      { id: 'mayorkun', short: 'Mayorkun', name: 'Mayorkun Live in Concert', venue: 'National Theatre, Iganmu', dates: ['2026-12-13'], tags: [],
        tiers: [['Side Balcony', 20000], ['Rear Floor', 80000], ['Stage Front', 150000]] },
      { id: 'kaytranada', short: 'Kaytranada', name: 'Blur Convergence ft. Kaytranada', venue: 'The Oasis Ground, VI', dates: ['2026-12-13'], tags: ['intl', 'party'],
        tiers: [['Blur Pass', 50000], ['Stage Access', 500000]] },
      { id: 'darkoo', short: 'Darkoo', name: 'Darkoo Live in Lagos', venue: 'Landmark Village, Oniru', dates: ['2026-12-14'], tags: [],
        tiers: [['General Admission', 30000], ['VIP', 150000], ['VVIP', 250000]] },
      { id: 'naetoc', short: 'Naeto C', name: 'Naeto C: Retrospective ’26', venue: 'The Jewel Aeida, Lekki', dates: ['2026-12-16'], tags: [],
        tiers: [['General Admission', 50000]] },
      { id: 'davido', short: 'Davido', name: 'Davido: ORIADÉ residency', venue: 'National Theatre, Iganmu', dates: ['2026-12-17', '2026-12-18', '2026-12-19'], tags: ['headliner'],
        tiers: [['Balcony Wings', 50000], ['Balcony Centre', 120000], ['Floor', 350000], ['VIP', 2000000]] },
      { id: 'wizkid', short: 'Wizkid', name: 'Wizkid opens Detty December Fest', venue: 'Detty December Village, Ilubirin', dates: ['2026-12-18'], tags: ['headliner'],
        tiers: [['General Access', 50000], ['Golden Circle', 150000], ['VIP Seating', 300000], ['Black Table share', 1250000]] },
      { id: 'ybnl', short: 'YBNL Reunion', name: 'YBNL: The Reunion', venue: 'The Oasis Ground, VI', dates: ['2026-12-18'], tags: ['headliner'],
        tiers: [['General Access', 100000], ['Bleachers', 200000], ['VIP Bleachers', 250000], ['VVIP Bleachers', 300000]] },
      { id: 'bnxn', short: 'BNXN', name: 'BNXN: The Captain Still in Charge', venue: 'Lekki Coliseum (ICONIQ Fest)', dates: ['2026-12-19'], tags: ['headliner'],
        tiers: [['Regular', 35000], ['Artist Pit', 50000], ['VIP', 80000], ['Silver Table share', 250000]] },
      { id: 'fola', short: 'FOLA', name: 'FOLA: Cloud 9', venue: 'Lekki Coliseum (ICONIQ Fest)', dates: ['2026-12-20'], tags: ['headliner', 'alte'],
        tiers: [['Regular', 35000], ['Artist Pit', 50000], ['VIP', 80000], ['Silver Table share', 250000]] },
      { id: 'smalldoctor', short: 'Small Doctor', name: 'Small Doctor: Omo Better Concert', venue: 'Agege Stadium', dates: ['2026-12-20'], tags: ['street'],
        tiers: [['Regular', 5000]] },
      { id: 'asake', short: 'Asake', name: 'Asake: M$NEY in Lagos', venue: 'The Oasis Ground, VI', dates: ['2026-12-20'], tags: ['headliner'],
        tiers: [['General Access', 100000], ['Bleachers', 200000], ['VIP Bleachers', 250000], ['VVIP Bleachers', 300000], ['Gold Table share', 1000000]] },
      { id: 'brandy', short: 'Brandy', name: 'House of R&B with Brandy', venue: 'Eko Convention Centre (Flytime)', dates: ['2026-12-20'], tags: ['intl'],
        tiers: [['Floor Standing', 400000]] },
      { id: 'oxlade', short: 'Oxlade', name: 'Oxlade at ICONIQ Fest', venue: 'Lekki Coliseum (ICONIQ Fest)', dates: ['2026-12-21'], tags: ['headliner'],
        tiers: [['Regular', 35000], ['Artist Pit', 50000], ['VIP', 80000], ['Silver Table share', 250000]] },
      { id: 'lauryn', short: 'Lauryn Hill', name: 'Lauryn Hill with YG & Zion Marley', venue: 'Detty December Village, Ilubirin', dates: ['2026-12-21'], tags: ['intl'],
        tiers: [['General Access', 50000], ['Golden Circle', 175000], ['VIP Standing', 350000]] },
      { id: 'rhythm', short: 'Rhythm Unplugged', name: 'Rhythm Unplugged: Lil Baby, Kehlani, Yung Miami', venue: 'Eko Convention Centre (Flytime)', dates: ['2026-12-21'], tags: ['intl'],
        tiers: [['Mezzanine Balcony', 350000], ['Floor Standing', 400000]] },
      { id: 'elite', short: 'Elite Fest', name: 'Elite Fest', venue: 'Balmoral Convention Centre, VI', dates: ['2026-12-21'], tags: ['party'],
        tiers: [['Elite Star', 50000], ['Elite Platinum', 100000]] },
      { id: 'ruger', short: 'Ruger', name: 'Ruger at ICONIQ Fest', venue: 'Lekki Coliseum (ICONIQ Fest)', dates: ['2026-12-22'], tags: ['headliner'],
        tiers: [['Regular', 35000], ['Artist Pit', 50000], ['VIP', 80000], ['Silver Table share', 250000]] },
      { id: 'flytime', short: 'Flytime Fest', name: 'Flytime Fest: Latto, A Boogie, Sexyy Red', venue: 'Eko Convention Centre', dates: ['2026-12-22'], tags: ['intl'],
        tiers: [['Mezzanine Balcony', 250000], ['Floor Standing', 350000]] },
      { id: 'mrp', short: 'Mr P', name: 'Mr P at ICONIQ Fest', venue: 'Lekki Coliseum (ICONIQ Fest)', dates: ['2026-12-23'], tags: [],
        tiers: [['VIP', 50000], ['Silver Table share', 375000]] },
      { id: 'asa', short: 'Asa & Babyface', name: 'Flytime Fest Live: Asa and Babyface', venue: 'Eko Convention Centre', dates: ['2026-12-23'], tags: ['intl', 'alte'],
        tiers: [['Floor Standing', 400000]] },
      { id: 'tunez', short: 'DJ Tunez', name: 'DJ Tunez & Friends: Christmas Eve', venue: 'Detty December Village, Ilubirin', dates: ['2026-12-24'], tags: ['party'],
        tiers: [['General Access', 25000], ['Golden Circle', 75000], ['VIP', 150000], ['Vibes Table share', 750000]] },
      { id: 'tungba', short: 'Tungba Christmas', name: 'Tungba Christmas', venue: 'Detty December Village, Ilubirin', dates: ['2026-12-25'], tags: ['street'],
        tiers: [['General Access', 35000]] },
      { id: 'agold', short: 'Adekunle Gold', name: 'Adekunle Gold: The Greatest Showman', venue: 'National Theatre, Iganmu (black-tie)', dates: ['2026-12-26'], tags: ['headliner'],
        tiers: [['Big Fish Family', 50000], ['Formation', 150000], ['Ogaranya', 500000], ['Gold', 1000000]] },
      { id: 'brymo', short: 'Brymo', name: 'Brymo: Ignored The Concert', venue: 'Bature Brewery, VI', dates: ['2026-12-26'], tags: ['alte'],
        tiers: [['Regular', 50000], ['VIP', 100000], ['Table share', 166700]] },
      { id: 'victony', short: 'Victony', name: 'Victony: Bonfire Experience', venue: 'Venue TBA', dates: ['2026-12-26'], tags: [],
        tiers: [['Rockstar', 18500], ['Legend', 75000], ['Section share', 166700]] },
      { id: 'summer', short: 'Summer Walker', name: 'Summer Walker & Fridayy', venue: 'Detty December Village, Ilubirin', dates: ['2026-12-27'], tags: ['intl'],
        tiers: [['General Access', 50000], ['Golden Circle', 175000], ['VIP Seating', 350000]] },
      { id: 'cavemen', short: 'The Cavemen', name: 'The Cavemen: Cavy Fest', venue: 'Muri Okunola Park, VI', dates: ['2026-12-27'], tags: ['alte'],
        tiers: [['Regular', 30000], ['VIP', 50000], ['Table share', 125000]] },
      { id: 'thug', short: 'Young Thug', name: 'Young Thug', venue: 'Detty December Village, Ilubirin', dates: ['2026-12-28'], tags: ['intl'],
        tiers: [['General Access', 50000], ['Golden Circle', 175000], ['VIP Seating', 350000]] },
      { id: 'seyivibez', short: 'Seyi Vibez', name: 'Seyi Vibez: Swaguu Live', venue: 'Tafawa Balewa Square', dates: ['2026-12-29'], tags: ['street'],
        tiers: [['Rockstar', 22500], ['Legend', 100000], ['GTA Section share', 166700]] }
    ],

    // Who you're rolling with. mult scales a whole spending category.
    // plusOne: new tickets default to two. invited: new tickets default to "someone else is paying".
    crews: {
      solo:        { label: 'Just me', tag: '', plural: 'people rolling solo', mult: {} },
      couple:      { label: 'Me and my babe', tag: 'paying for two', plural: 'people paying for two', plusOne: true, mult: { clubs: 1.6, food: 1.8, beach: 2, crossover: 2, owambe: 1.5 } },
      sponsored:   { label: 'My partner is sponsoring', tag: 'sponsored', plural: 'people whose December is sponsored', invited: true, mult: { clubs: 0.15, food: 0.4, beach: 0.3, crossover: 0.2, transport: 0.5, stay: 0.3 } },
      independent: { label: 'Independent babe', tag: 'independent babe', plural: 'independent babes', mult: {} },
      settings:    { label: 'Settings babe', tag: 'settings babe', plural: 'settings babes', invited: true, mult: { clubs: 0.1, food: 0.3, beach: 0.3, crossover: 0.3, transport: 0.5, owambe: 0.6 } },
      squad:       { label: 'The squad', tag: 'squad of four', plural: 'people splitting with the squad', mult: { clubs: 0.35, transport: 0.4, stay: 0.35, beach: 0.6 } }
    },

    prices: {
      ticketFees: 0.05,                        // booking fees where they aren't already in the listed price
      stayPerNight: { home: 0, family: 0, shortlet: 170000, shortlet_split: 60000, hotel: 230000 },
      localStayNights: ['2026-12-18', '2026-12-19', '2026-12-24', '2026-12-25', '2026-12-31'],
      club: { dance: 50000, split: 150000, bottle: 600000 },
      owambe: { mine: 20000, asoebi: 170000, glam: 350000 },
      transportPerOuting: { bolt: 18000, car: 14000, danfo: 3000, driver: 35000 },
      eatingOutTransport: 0.5,
      airportPickup: 30000,
      foodPerDay: { home: 3000, mix: 6000, restaurants: 15000, gram: 35000 },
      beachPerOuting: { home: 10000, mix: 20000, restaurants: 45000, gram: 70000 },
      family: {
        none: { pct: 0, min: 0, max: 0 },
        parents: { pct: 0.10, min: 20000, max: 300000 },
        siblings: { pct: 0.22, min: 50000, max: 800000 },
        village: { pct: 0.40, min: 100000, max: 2500000 }
      },
      familyIjgbMultiplier: 1.5,
      partnerGift: { vibes: 10000, perfume: 120000, staycation: 400000, iphone: 2600000 },
      crossover: { service: 15000, party: 150000, beach: 30000, sleep: 0 },
      fitPrice: 45000,                         // one new outfit for a night out (our estimate)
      bigNightFits: 4,
      maxFits: 12,                             // even 'a new fit every outing' rotates eventually
      glam: { none: { perOuting: 0, season: 0 }, fresh: { perOuting: 8000, season: 0 }, full: { perOuting: 20000, season: 114000 } },
      januarySurvival: 5200,                   // food + transport per day, from the national medians
      friend: { pay: 0.12, split: 0.05, forgot: -0.03, leave: 0 },
      ijgbTax: 0.10,
      audacityTax: 0.10,
      vibesTax: 0.08
    },

    calendar: {
      club: ['2026-12-18', '2026-12-19', '2026-12-26', '2026-12-24', '2026-12-12', '2026-12-11', '2026-12-25',
        '2026-12-20', '2026-12-27', '2026-12-05', '2026-12-04', '2026-12-22', '2026-12-23', '2026-12-21',
        '2026-12-28', '2026-12-29', '2026-12-30', '2027-01-01', '2027-01-02', '2026-12-13', '2026-12-17',
        '2026-12-10', '2026-12-06', '2026-12-03', '2026-12-16', '2026-12-15', '2026-12-14', '2026-12-09',
        '2026-12-08', '2026-12-07', '2026-12-02', '2026-12-01'],
      owambe: ['2026-12-19', '2026-12-26', '2026-12-12', '2027-01-02', '2026-12-05', '2026-12-27',
        '2026-12-20', '2026-12-13', '2026-12-18', '2026-12-11', '2026-12-04', '2026-12-06'],
      beach: ['2026-12-26', '2027-01-01', '2026-12-27', '2026-12-20', '2026-12-13', '2026-12-25',
        '2027-01-03', '2026-12-06', '2026-12-28', '2026-12-21', '2026-12-22', '2026-12-29'],
      family: '2026-12-24',
      nye: '2026-12-31',
      paydays: ['2027-01-22', '2027-01-25', '2027-01-29'],
      inflowDates: ['2026-12-18', '2026-12-24', '2026-12-31']
    },

    categories: {
      shows: 'Shows',
      clubs: 'Clubbing',
      owambe: 'Owambes',
      stay: 'Where you sleep',
      transport: 'Getting around',
      food: 'Food',
      glam: 'Drip & glam',
      beach: 'Beach days',
      family: 'Family & black tax',
      gift: 'Gift for your babe',
      crossover: 'Crossover night',
      vibes: 'Stuff you didn’t plan',
      januwary: 'January survival'
    },

    sources: [
      { topic: 'Show dates and ticket tiers', title: 'Brand Icon Image: 60 Detty December 2026 events with ticket prices', url: 'https://www.brandiconimage.com/2026/12/detty-december-2026-60-events-concerts.html' },
      { topic: 'Show dates and ticket tiers', title: 'TheRadar: Detty December 2026 shows with dates and prices', url: 'https://theradar.ng/lifestyle/detty-december-2026-in-lagos-the-shows-with-dates-and-prices-so-far-and-what-is-still-unpriced' },
      { topic: 'Show dates and ticket tiers', title: 'notJustOk: ICONIQ Fest nights (BNXN 19 Dec, FOLA 20 Dec)', url: 'https://notjustok.com/article/concerts-to-attend-in-lagos-for-detty-december-2026/' },
      { topic: 'Show dates and ticket tiers', title: 'Pulse: Detty December 2026 concert guide', url: 'https://www.pulse.ng/story/lagos-detty-december-concerts-wizkid-davido-lineup-2026111412561866036' },
      { topic: 'Show dates and ticket tiers', title: 'Lagos feat. Paris ticket tiers', url: 'https://lagosfeatparis.com/' },
      { topic: 'Shortlets', title: 'Nigeria Property Centre short-let index, Lekki 1-bed (Sept 2026)', url: 'https://nigeriapropertycentre.com/market-trends/average-prices/for-rent/short-let/lagos/lekki?bedrooms=1' },
      { topic: 'Shortlets', title: 'Nairametrics: December shortlet mark-ups', url: 'https://nairametrics.com/?p=524046' },
      { topic: 'Clubs and tables', title: 'Plot Insider: what a Lagos club night costs', url: 'https://plotinsider.com/lifestyle/night-clubs-in-lagos/' },
      { topic: 'Clubs and tables', title: 'AP via US News: Lagos table culture and bottle prices', url: 'https://www.usnews.com/news/entertainment/articles/2026-03-06/a-lagos-rave-rewrites-the-rules-of-nightlife-drawing-young-nigerians-priced-out-of-club-culture' },
      { topic: 'Aso-ebi and glam', title: 'Lagos.Cool: aso-ebi fabric and tailoring costs 2026', url: 'https://lagos.cool/weddings/asoebi' },
      { topic: 'Aso-ebi and glam', title: 'Elowell Max: what aso-ebi, hair and nails really cost', url: 'https://elowellmax.com/2026/05/15/aso-ebi-is-expensive/' },
      { topic: 'Aso-ebi and glam', title: 'TrustAm: makeup artist prices in Lagos (2026)', url: 'https://www.trustamai.com/blog/how-much-do-makeup-artists-charge-in-nigeria-2026' },
      { topic: 'Getting around', title: 'Lagos.Cool: Bolt, danfo and BRT costs', url: 'https://lagos.cool/transport' },
      { topic: 'Getting around', title: 'Legit: airport taxis up to ₦30,000 after e-hailing ban', url: 'https://www.legit.ng/business-economy/economy/1727349-lagos-airport-travellers-pay-n30000-trips-cost-n6000-uber-bolt/' },
      { topic: 'Getting around', title: 'Legit: Uber exits Nigeria (Sept 2026)', url: 'https://www.legit.ng/business-economy/technology/1728679-uber-leaves-nigeria-bolt-indrive-local-rivals-face-ride-hailing-battle/' },
      { topic: 'Getting around', title: 'Petrol at ₦1,325 to ₦1,420 a litre (Nov 2026)', url: 'https://abokiforex.app/show-news/1741139-petrol-prices-drop-lagos-depots-cut-rates-n1200-diesel-falls-n1688' },
      { topic: 'Food and January', title: 'Nairametrics: what Nigerians spend each month (food ₦104k, transport ₦52k)', url: 'https://nairametrics.com/2026/02/13/top-10-things-nigerians-spend-their-money-on-each-month' },
      { topic: 'Food and January', title: 'Zikoko: Lagos Sunday buffets under ₦50k', url: 'https://www.zikoko.com/ships/best-sunday-buffets-lagos-under-%e2%82%a650k/' },
      { topic: 'Food and January', title: 'Nairametrics: priciest restaurants in Nigeria (2026)', url: 'https://nairametrics.com/2026/04/18/top-10-most-expensive-restaurants-in-nigeria/2/' },
      { topic: 'Beach', title: 'Landmark Beach day pass prices', url: 'https://wakaabuja.com/landmark-beach-lagos/' },
      { topic: 'Gifts', title: 'TechCabal: iPhone 17 Pro Max from ₦2.6m in Nigeria', url: 'https://techcabal.com/2025/12/30/iphone-17-price-nigeria-specs/' },
      { topic: 'Exchange rates', title: 'Within Nigeria: dollar, pound and euro rates (19 Nov 2026)', url: 'https://www.withinnigeria.com/2026/11/19/dollar-to-naira-today-november-19-2026-official-nfem-and-cbn-rate-near-%E2%82%A61363-as-black-market-climbs-to-%E2%82%A61460/?amp=1' },
      { topic: 'Exchange rates', title: 'FXFeed: Canadian dollar to naira (Nov 2026)', url: 'https://fxfeed.io/currencies/pairs/cad-ngn' },
      { topic: 'Minimum wage', title: 'The Will: concert prices vs the ₦70,000 minimum wage', url: 'https://thewillnews.com/lagos-is-selling-out-expensive-concerts-weeks-before-consequential-presidential-election/' }
    ]
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = DATA;
  else root.SAPA_DATA = DATA;
})(typeof window !== 'undefined' ? window : this);
