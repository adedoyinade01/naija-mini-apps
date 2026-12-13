/*
 * Detty Forecast: price and event data for Detty December 2026 (Lagos).
 * Researched 1 Dec 2026. Every source is listed in SOURCES and in README.md. v3 adds clubs, beach, boats,
 * street jams, shortlets by the night, food by where you sleep, and unplanned nights.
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
      { id: 'southsocial', short: 'South Social', name: 'South Social (every Friday)', venue: 'Curate & Shiro, Landmark Village, Oniru', dates: ['2026-12-04', '2026-12-11', '2026-12-18', '2026-12-25', '2027-01-01'], tags: ['party'],
        tiers: [['Online', 10000], ['At the door', 15000], ['After 1am', 25000]] },
      { id: 'obishouse', short: 'Obi’s House', name: 'Obi’s House Festival Experience (Mondays)', venue: 'Hakuna Matata Theme Park, VI', dates: ['2026-12-07', '2026-12-14', '2026-12-21', '2026-12-28'], tags: ['party'], est: true,
        tiers: [['General', 20000], ['VIP', 60000]] },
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
      { id: 'roadblock', short: 'Roadblock', name: 'Roadblock: Vibe Lagos (Afro-electronic rave)', venue: 'Balmoral, Federal Palace, VI', dates: ['2026-12-19'], tags: ['party'], est: true,
        tiers: [['Free, register first', 0], ['VIP', 25000]] },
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
        tiers: [['Rockstar', 22500], ['Legend', 100000], ['GTA Section share', 166700]] },

      // Added 13 Dec 2026. soldOut: listed but can't be planned. est: no published price yet, so the price is our estimate.
      // nye: a New Year's Eve plan, so the separate "Crossover night" item isn't counted on top of it.
      { id: 'danceeko1', short: 'Dance Èkó Day 1', name: 'Dance Èkó Day 1: House (Afrohouse, Afrotech)', venue: 'Orange Island, Lekki', dates: ['2026-12-19'], tags: ['party'],
        tiers: [['General Access', 20000], ['Stage Access', 100000]] },
      { id: 'danceeko2', short: 'Dance Èkó Day 2', name: 'Dance Èkó Day 2: Amapiano', venue: 'Orange Island, Lekki', dates: ['2026-12-20'], tags: ['party'],
        tiers: [['General Access', 20000], ['Stage Access', 100000]] },
      { id: 'waje', short: 'Waje', name: 'Waje: The Unexpected Christmas (with MI, Mr P, Teni)', venue: 'National Theatre, Iganmu', dates: ['2026-12-20'], tags: [], est: true,
        tiers: [['Regular', 43300]] },
      { id: 'ekogroove', short: 'SPINALL', name: 'SPINALL: Èkó Groove', venue: 'J. Randle Centre, Onikan', dates: ['2026-12-20'], tags: ['party'], soldOut: true,
        tiers: [['Sold out', 0]] },
      { id: 'afrojazz', short: 'AfroJazz Fest', name: 'AfroJazz Fest: To the Roots (Lagbaja, The Cavemen, KoyeSax)', venue: 'Amore Gardens, Lekki', dates: ['2026-12-23'], tags: ['alte'], est: true,
        tiers: [['Regular', 30000], ['VIP', 75000]] },
      { id: 'ekomiami', short: 'Eko Miami Beach Party', name: 'Eko Miami Beach Party', venue: 'Ilashe beach', dates: ['2026-12-23'], tags: ['party'], est: true,
        tiers: [['Entry and boat', 35000]] },
      { id: 'diasporafest', short: 'Diaspora Fest', name: 'Diaspora Fest 3.0 ft. Shoday (pool party + night party)', venue: 'Voda Beach Club, Lekki', dates: ['2026-12-30'], tags: ['party'], est: true,
        tiers: [['General', 25000], ['VIP', 60000]] },
      { id: 'countdowncasa', short: 'The Countdown', name: 'The Countdown: New Year’s Eve party', venue: 'Casa 45, Victoria Island', dates: ['2026-12-31'], tags: ['party'], nye: true,
        note: 'Sold in pounds on Eventbrite (£23). We converted it at street rate.',
        tiers: [['Early bird (£23)', 43000]] },
      { id: 'crossover2027', short: 'Crossover into 2027', name: 'Crossover into 2027 (church crossover)', venue: 'Landmark Centre, VI', dates: ['2026-12-31'], tags: [], nye: true,
        tiers: [['General', 10000]] },
      { id: 'lagoscountdown', short: 'Greater Lagos Countdown', name: 'Greater Lagos Countdown (state New Year’s Eve)', venue: 'Tafawa Balewa Square', dates: ['2026-12-31'], tags: ['street'], est: true, nye: true,
        tiers: [['Free entry', 0]] }
    ],

    // Who you're rolling with. mult scales a whole spending category.
    // plusOne: new tickets default to two. invited: new tickets default to "someone else is paying".
    crews: {
      solo:        { label: 'Just me', tag: '', plural: 'people rolling solo', mult: {} },
      couple:      { label: 'Me and my babe', tag: 'paying for two', plural: 'people paying for two', plusOne: true, shares: 2,
                     mult: { clubs: 1.6, food: 1.8, beach: 2, crossover: 2, owambe: 1.5, boat: 2, jams: 1.5, impromptu: 1.6, latenight: 1.8 } },
      sponsored:   { label: 'My partner is sponsoring', tag: 'sponsored', plural: 'people whose December is sponsored', invited: true,
                     mult: { food: 0.4, beach: 0.3, crossover: 0.2, transport: 0.5, stay: 0.3, boat: 0.2, jams: 0.3, impromptu: 0.4, latenight: 0.4 } },
      independent: { label: 'Independent babe', tag: 'independent babe', plural: 'independent babes', mult: {} },
      settings:    { label: 'Settings babe', tag: 'settings babe', plural: 'settings babes', invited: true,
                     mult: { food: 0.3, beach: 0.3, crossover: 0.3, transport: 0.5, owambe: 0.6, boat: 0.2, jams: 0.2, impromptu: 0.3, latenight: 0.3 } },
      squad:       { label: 'The squad', tag: 'squad of four', plural: 'people splitting with the squad', squad: 4,
                     mult: { transport: 0.4, beach: 0.6, jams: 0.4, impromptu: 0.8 } }
    },

    prices: {
      ticketFees: 0.05,                        // booking fees where they aren't already in the listed price
      hotelPerNight: 230000,
      owambe: { mine: 20000, asoebi: 170000, glam: 350000 },
      transportPerOuting: { bolt: 18000, car: 14000, danfo: 3000, driver: 35000 },
      eatingOutTransport: 0.5,
      airportPickup: 30000,

      // Clubs: minimum spend on a table, plus the service and tax that always shows up on the bill.
      tableExtras: 0.10,
      // Mint: crisp notes for spraying. A ₦200 bundle is ₦200k of ₦200 notes, a ₦500 bundle ₦500k. Vendors charge 60-70% on top.
      mint: { 200: 200000, 500: 500000 },
      mintPremium: 0.65,
      // Drinks for the night: quick picks. A table can never go below its minimum spend.
      drinksPresets: [500000, 1000000, 2500000, 5000000, 10000000],
      // The parade: sparklers, your name on the LED board, the DJ stops the song. Promoters put a full night of it at ₦3m to ₦5m.
      parade: { 1: 5000000, 2: 3000000, 3: 1500000 },
      // Titles for the night, by what you personally spend (your share of the table plus mint). Any mint makes you Odogwu.
      titles: { bigBaller: 2000000, odogwu: 5000000 },
      clubTiers: { 1: 'Big money', 2: 'Premium', 3: 'Turn-up' },

      beach: {
        tarkwa: [['Basic: boat, entry and a hut', 50000], ['Small settings: food and drinks', 100000], ['Full settings: canopy, grill, bottles', 150000]],
        ilasheHouse: [[6, 800000], [10, 1500000], [99, 2700000]],   // a beach house for the day, by group size
        ilasheBoat: [[10, 200000], [99, 350000]],                    // the boat there and back
        ilashePerHead: 50000,                                        // food, drinks and the chef, per person
        ilasheCaution: 200000,                                       // refundable, on whoever books the house
        clubEntry: 60000,                                            // beach club entry plus food and drinks, per person
        clubDaybed: 400000                                           // day bed or cabana minimum spend
      },
      beachClubs: [['nautica', 'Nautica Beach Resort, Lekki'], ['kyma', 'KYMA Beach Club, Elegushi'], ['lulu', 'Lulu Beach Club'],
        ['koko', 'Koko Beach'], ['moist', 'Moist Beach Club, Oniru'], ['landmark', 'Landmark Beach, Oniru']],

      boat: { ticket: 60000, allin: 100000, privateHire: 750000, privateDrinks: 250000 },   // private: about 3 hours on a 10-seater

      jams: { entry: 5000, bottle: 40000, mixers: 10000, markup: 0.75, settings: 5000 },

      shortlet: {
        base: { 1: 100000, 2: 170000, 3: 280000, 4: 400000 },      // a normal night in Lekki Phase 1, mid-range
        area: { lekki: 1, vi: 1.3, ajah: 0.65, mainland: 0.6 },
        december: 1.15, peak: 1.45, peakFrom: '2026-12-18', peakTo: '2027-01-02',
        caution: { 1: 50000, 2: 100000, 3: 100000, 4: 150000 },
        refundAfter: 2,
        ebeano: 60000,                                               // water, drinks, snacks and toiletries for the stay
        foodPerDay: 20000                                            // Chowdeck and eating out while you're there
      },

      food: { pot: 0, pot_out: 5000, chowdeckOrder: 15000, chowdeckPerDay: { family: 1, home: 1.3, away: 1.3 },
        stockShop: 150000, stockTopUp: 60000, cookOrderPerWeek: 3, restaurants: 15000, gram: 35000 },
      januarySurvival: { family: 2500, home: 5200 },              // food + transport per day in January

      impromptu: [['Your guy said “just one drink”', 45000], ['Rooftop link-up', 35000], ['2am shawarma and Bolt home', 15000],
        ['Birthday dinner, everyone splits the bill', 40000], ['Pool party someone invited you to', 25000], ['Suya and drinks by the roadside', 10000],
        ['Lounge with the guys', 50000], ['Movie and food at the mall', 20000]],
      lateRun: 18000,                                                // Jay's Diner or Norma at 3am, per person
      lateRunLabels: ['Jay’s Diner after the night out', 'Norma suya run', '3am shawarma'],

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
      friend: { pay: 0.12, split: 0.05, forgot: -0.03, leave: 0 },
      ijgbTax: 0.10,
      audacityTax: 0.10,
      vibesTax: 0.04
    },

    // Clubs. A spot is [name, price, 'pp' (per person) or 'table' (minimum spend), 1 if that price is our estimate].
    // est: the club doesn't publish prices, so every number is our estimate from similar clubs.
    // Ranked from most to least expensive. Order is the rank: move a club up or down to re-rank it.
    // tables: [name, minimum spend, estimate flag]. est: true means every price for that club is our estimate.
    clubs: [
      { id: 'vaniti', tier: 1, name: 'Vaniti Lagos', area: 'Victoria Island', perk: 'Themed nights, live performances and a VVIP section where the big money sits.',
        tables: [['Table', 1000000], ['VIP', 2000000, 1], ['VVIP', 3500000, 1]] },
      { id: 'quilox', tier: 1, name: 'Club Quilox', area: 'Victoria Island', perk: 'VIP sections on several floors, soundproof rooms and a self-DJ option.',
        tables: [['Table', 500000], ['VIP', 1000000], ['VVIP', 3000000, 1]] },
      { id: 'proxy', tier: 1, name: 'Proxy Lagos', area: 'Victoria Island, open again after the court case', est: true, perk: 'VIP lounges and premium bottle service.',
        tables: [['Table', 700000], ['VIP', 1500000], ['VVIP', 3000000]] },
      { id: 'vein', tier: 1, name: 'Vein Lagos', area: 'Victoria Island, opened December 2025', est: true, perk: 'A theme every night: Bloodrush Wednesdays, Pressure Point Fridays, Owambe Saturdays, with dancers.',
        tables: [['Table', 700000], ['VIP', 1500000], ['VVIP', 3000000]] },
      { id: 'mako', tier: 1, name: 'Mako Lagos', area: 'Members only, you need a member', est: true, perk: 'Members-only room. You get in as a member’s guest.',
        tables: [['Guest table', 1000000], ['Member’s table', 2500000]] },
      { id: 'library', tier: 2, name: 'The Library Lagos', area: 'Victoria Island', perk: 'Dinner, a theatre-style show, then the after-party.',
        tables: [['Table', 500000], ['VIP', 1500000, 1]] },
      { id: 'zaza', tier: 2, name: 'Zaza Lagos', area: 'Victoria Island, 25 and over', perk: 'Dinner show with performers, then the party.',
        tables: [['Table', 800000, 1], ['VIP', 1500000, 1]] },
      { id: 'silverfox', tier: 2, name: 'Silver Fox Lagos', area: 'Gentlemen’s club', est: true, perk: 'Stage shows, and big-name performers on special nights.',
        tables: [['Table', 500000], ['VIP', 1200000]] },
      { id: 'loud', tier: 2, name: 'Loud Lagos', area: 'Victoria Island, opened January 2026', est: true, perk: 'One of the newest big rooms on the Island.',
        tables: [['Table', 600000], ['VIP', 1200000]] },
      { id: 'boho', tier: 2, name: 'Boho Lagos', area: 'Victoria Island', est: true, perk: 'Bohemian-chic room with an artsy, easy party vibe.',
        tables: [['Table', 600000], ['VIP', 1200000]] },
      { id: 'dna', tier: 2, name: 'Club DNA', area: 'Victoria Island', perk: 'Where Afrobeats stars hang out. Your table can end up two tables from your playlist.',
        tables: [['Table', 500000, 1], ['VIP', 1000000, 1]] },
      { id: 'xtacy', tier: 2, name: 'Xtacy Lagos', area: 'Oregun, Ikeja, free entry', perk: 'The mainland’s big table spot. Free entry, tables by the seat.',
        tables: [['Silver table, 5 seats', 750000], ['Gold table', 1500000, 1]] },
      { id: 'zorya', tier: 3, name: 'Zorya 3.0', area: 'Victoria Island, fully revamped', est: true, perk: 'Fully revamped for its third run.',
        tables: [['Table', 500000], ['VIP', 1000000]] },
      { id: 'hotbox', tier: 3, name: 'Hotbox Lagos', area: 'Victoria Island', perk: 'Party nights with a big, young crowd.',
        tables: [['Table', 500000, 1], ['VIP', 1000000, 1]] },
      { id: 'redroom', tier: 3, name: 'Red Room Empire', area: 'Open every night till 7am', est: true, perk: 'Red lights, a packed floor and no closing time worth mentioning.',
        tables: [['Table', 500000], ['VIP', 1000000]] },
      { id: 'bayrock', tier: 3, name: 'Bayrock Lifestyle', area: 'Lekki Phase 1', est: true, perk: 'Lekki’s own. No need to cross to the Island.',
        tables: [['Table', 500000], ['VIP', 1000000]] },
      { id: 'voyage', tier: 3, name: 'Voyage Lagos', area: 'Ikeja GRA', est: true, perk: 'Mainland nights without the bridge.',
        tables: [['Table', 500000], ['VIP', 1000000]] }
    ],

    calendar: {
      club: ['2026-12-18', '2026-12-19', '2026-12-26', '2026-12-24', '2026-12-12', '2026-12-11', '2026-12-25',
        '2026-12-20', '2026-12-27', '2026-12-05', '2026-12-04', '2026-12-22', '2026-12-23', '2026-12-21',
        '2026-12-28', '2026-12-29', '2026-12-30', '2027-01-01', '2027-01-02', '2026-12-13', '2026-12-17',
        '2026-12-10', '2026-12-06', '2026-12-03', '2026-12-16', '2026-12-15', '2026-12-14', '2026-12-09',
        '2026-12-08', '2026-12-07', '2026-12-02', '2026-12-01'],
      // Priority order for placing plans. December first: January dates only once December is full.
      owambe: ['2026-12-19', '2026-12-26', '2026-12-12', '2026-12-05', '2026-12-27', '2026-12-20', '2026-12-13',
        '2026-12-18', '2026-12-11', '2026-12-04', '2026-12-06', '2027-01-02'],
      beach: ['2026-12-26', '2026-12-27', '2026-12-20', '2026-12-13', '2026-12-25', '2026-12-06', '2026-12-28',
        '2026-12-21', '2026-12-22', '2026-12-29', '2027-01-01', '2027-01-03'],
      boat: ['2026-12-27', '2026-12-20', '2026-12-26', '2026-12-13', '2026-12-19', '2026-12-12', '2026-12-06',
        '2026-12-28', '2027-01-02', '2027-01-03'],
      jams: ['2026-12-26', '2026-12-24', '2026-12-25', '2026-12-19', '2026-12-12', '2026-12-27', '2026-12-05',
        '2026-12-20', '2026-12-31', '2026-12-13', '2026-12-06', '2027-01-01'],
      // Shortlet nights for "not sure of the dates yet": the big weekend, then Christmas, then crossover, in that order
      shortlet: ['2026-12-18', '2026-12-19', '2026-12-20', '2026-12-24', '2026-12-25', '2026-12-26', '2026-12-30', '2026-12-31',
        '2027-01-01', '2026-12-11', '2026-12-12', '2026-12-04', '2026-12-05', '2026-12-27', '2026-12-28', '2026-12-29',
        '2026-12-21', '2026-12-22', '2026-12-23', '2027-01-02'],
      family: '2026-12-24',
      nye: '2026-12-31',
      paydays: ['2027-01-22', '2027-01-25', '2027-01-29'],
      inflowDates: ['2026-12-18', '2026-12-24', '2026-12-31']
    },

    categories: {
      shows: 'Shows & party nights',
      clubs: 'Clubbing',
      mint: 'Mint & spraying',
      owambe: 'Owambes',
      stay: 'Where you sleep',
      transport: 'Getting around',
      food: 'Food',
      glam: 'Drip & glam',
      beach: 'Beach days',
      boat: 'Boat cruise',
      jams: 'Street jams',
      impromptu: 'Unplanned link-ups',
      latenight: 'Late-night food runs',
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
      { topic: 'Minimum wage', title: 'The Will: concert prices vs the ₦70,000 minimum wage', url: 'https://thewillnews.com/lagos-is-selling-out-expensive-concerts-weeks-before-consequential-presidential-election/' },
      { topic: 'Party nights', title: 'Obi’s House: Mondays in December at Hakuna Matata Theme Park', url: 'https://obishouseglobal.com/' },
      { topic: 'New events (13 Dec)', title: 'Dance Èkó 2026: two days, tickets from ₦20k', url: 'https://danceeko.com/tickets' },
      { topic: 'New events (13 Dec)', title: 'Lagos State December 2026 calendar (Nairametrics)', url: 'https://nairametrics.com/2026/11/28/lagos-unveils-december-2026-calendar-with-over-30-tourism-entertainment-events/' },
      { topic: 'New events (13 Dec)', title: 'Waje: The Unexpected Christmas (Pulse)', url: 'https://www.pulse.ng/story/waje-unveils-the-unexpected-christmas-concert-bringing-music-theatre-and-festive-magic-to-lagos-2026120921202197407' },
      { topic: 'New events (13 Dec)', title: 'Èkó Groove by SPINALL (sold out)', url: 'https://ekogroove.com/' },
      { topic: 'New events (13 Dec)', title: 'AfroJazz Fest 2026 (OYA)', url: 'http://www.oyamag.com.ng/' },
      { topic: 'New events (13 Dec)', title: 'Diaspora Fest 3.0 at Voda Beach Club (Eventbrite)', url: 'https://www.eventbrite.com/e/diaspora-fest-30-featuring-shoday-performing-live-tickets-2004029327666' },
      { topic: 'New events (13 Dec)', title: 'The Countdown NYE at Casa 45 (Eventbrite)', url: 'https://www.eventbrite.co.uk/e/the-countdown-new-years-eve-tickets-2004902387010' },
      { topic: 'New events (13 Dec)', title: 'Crossover into 2027 (SuperTickets)', url: 'https://app.supertickets.io/search' },
      { topic: 'Party nights', title: 'Lagos State December 2026 events calendar', url: 'https://atqnews.com/africa-lagos-unveils-december-2026-tourism-arts-culture-entertainment-calendar/' },
      { topic: 'Party nights', title: 'TheChibyVerse: South Social every Friday, ₦10k to ₦25k', url: 'https://www.thechibyverse.com/detty-december-lagos/' },
      { topic: 'Party nights', title: 'The Guardian: Roadblock returns on 19 December 2026', url: 'https://guardian.ng/?p=2880432' },
      { topic: 'Party nights', title: 'Roadblock: free tickets and ₦25,000 VIP at the last edition', url: 'https://roadblockng.com/ticket/roadblock/' },
      { topic: 'Clubs and tables', title: 'BusinessDay: a premium table at Quilox starts above ₦1 million', url: 'https://businessday.ng/opinion/article/the-n900-billion-nightlife-economy-and-the-quilox-example/' },
      { topic: 'Clubs and tables', title: 'New Lines: the Dorime parade, ₦3m to ₦5m in one night', url: 'https://newlinesmag.com/reportage/coffins-champagne-and-status-in-lagos-nightclubs/' },
      { topic: 'Clubs and tables', title: 'The Sun: VEIN Lagos opens in Victoria Island', url: 'https://thesun.ng/vein-lagos-officially-opens-redefining-ultra-premium-nightlife-in-nigeria/' },
      { topic: 'Clubs and tables', title: 'Nairametrics: court refuses to keep Proxy sealed', url: 'https://nairametrics.com/2026/01/14/ndlea-loses-bid-to-stop-proxy-night-club-unsealing-by-court/' },
      { topic: 'Clubs and tables', title: 'ThisDay: Silver Fox Lagos, gentlemen’s club', url: 'https://www.thisdaylive.com/2026/01/06/shenseea-sets-silver-fox-lagos-ablaze-in-a-night-of-unmatched-energy' },
      { topic: 'Clubs and tables', title: 'Music In Africa: Quilox VIP floors and self-DJ option', url: 'https://musicinafrica.net/directory/quilox' },
      { topic: 'Local knowledge', title: 'Club tables start from about ₦500k (Lagos locals). Club ranks and the four new clubs’ prices are our estimates' },
      { topic: 'Clubs and tables', title: 'Xtacy Lagos table packages', url: 'https://www.xtacylagos.com/events/live-with-naira-marley' },
      { topic: 'Clubs and tables', title: 'ThisDay: Loud Lagos opens in Victoria Island', url: 'https://www.thisdaylive.com/2025/12/23/loud-lagos-enters-victoria-island-nightlife-scene/' },
      { topic: 'Beach', title: 'Nigeria Property Centre: Ilashe beach houses from ₦1.8m a day', url: 'https://nigeriapropertycentre.com/for-rent/short-let/houses/lagos/ilashe/showtype' },
      { topic: 'Beach', title: 'Eko Shortlets: Ilashe beach houses by size', url: 'https://ekoshortlets.com/home/location/ilashe' },
      { topic: 'Beach', title: 'Ikeja Record: Tarkwa Bay entry and huts', url: 'https://ikejarecord.com/discover-tarkwa-bay-cheapest-beach-in-lagos/' },
      { topic: 'Beach', title: 'Nairametrics: Nautica Beach Resort, Lekki', url: 'https://nairametrics.com/2025/07/26/cruxstone-group-unveils-plans-for-unique-leisure-and-recreational-beachfront-destination-nautica-beach-resort/' },
      { topic: 'Boat cruises', title: 'Pulse: boat cruises at ₦50k to ₦100k a person', url: 'https://www.pulse.ng/story/lagos-nightlife-rooftops-boats-2025101413482866227' },
      { topic: 'Boat cruises', title: 'Travelocity: private two-hour Lagos cruise', url: 'https://www.travelocity.com/things-to-do/lagos-island-weekend-cruise-with-light-refreshment.a48110690.activity-details' },
      { topic: 'Street jams', title: 'Naija Liquor: Hennessy, Martell and Jameson prices', url: 'https://naijaliquor.com/product-tag/cognac' },
      { topic: 'Shortlets', title: 'Mushrooms: Lagos shortlet prices per night by area (2026)', url: 'https://mushrooms.ng/blog/shortlet-prices-lagos-per-night' },
      { topic: 'Shortlets', title: 'Nigeria Property Centre: a Lekki 2-bed at ₦280k, ₦400k in December', url: 'https://nigeriapropertycentre.com/for-rent/short-let/flats-apartments/lagos/lekki/lekki-phase-1/showtype/2823712-2-bedroom-apartment' },
      { topic: 'Shortlets', title: 'Jiji: Lekki Phase 1 shortlets and caution fees', url: 'https://jiji.ng/lekki-phase/temporary-and-vacation-rentals' },
      { topic: 'Food and January', title: 'Techpoint: food delivery orders average ₦10k to ₦20k', url: 'https://techpoint.africa/?p=351488' },
      { topic: 'Food and January', title: 'Chowdeck delivery and service fees (2026)', url: 'https://subger.com/en/service/chowdeck-ng' },
      { topic: 'Food and January', title: 'Daily Trust: a 50kg bag of rice averages ₦79,207 (Nov 2026)', url: 'https://dailytrust.com/?p=1974823' },
      { topic: 'Food and January', title: 'Awajis: Lagos market prices for oil, beans and protein (2026)', url: 'https://awajis.com/?p=53102' },
      { topic: 'Late-night food', title: 'Foodie in Lagos: Jay’s Diner, open till 5am', url: 'https://foodieinlagos.com/jays-diner-review' },
      { topic: 'Late-night food', title: 'Foodie in Lagos: Norma suya prices', url: 'https://foodieinlagos.com/review-norma-lekki/' },
      { topic: 'Local knowledge', title: 'Tarkwa settings (₦50k to ₦150k) and the 60–70% mint premium come from Lagos locals' }
    ]
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = DATA;
  else root.SAPA_DATA = DATA;
})(typeof window !== 'undefined' ? window : this);
