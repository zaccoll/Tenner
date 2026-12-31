// Every word people read as advice is here, so it can be changed without touching the screens.
export type StepTip = { title: string; tips: string[] };
export const STEP_TIPS: StepTip[] = [
  {
    "title": "Learn on low-risk stuff",
    "tips": [
      "Look for branded jackets, jeans and football shirts in charity shops and at car boots.",
      "Try to spend £5 or less on each item, so one flop doesn’t end the challenge."
    ]
  },
  {
    "title": "Stick to what just worked",
    "tips": [
      "Buy the same kind of thing again. You already know what it sells for.",
      "Clean it and photograph it in daylight before you list it."
    ]
  },
  {
    "title": "Try a job lot",
    "tips": [
      "Buy a bundle and sell it piece by piece. Count up what each piece should sell for first.",
      "Trainers are worth a look now. Check the soles and the insides."
    ]
  },
  {
    "title": "Spread your money",
    "tips": [
      "Split the pot across three or four items, not one big one.",
      "Games consoles can work. Always see them switched on before you pay."
    ]
  },
  {
    "title": "Go bigger, but local",
    "tips": [
      "Small furniture and power tools can make more per sale, and buyers can collect.",
      "Test everything, and take photos of any marks."
    ]
  },
  {
    "title": "Buy to a list",
    "tips": [
      "Pick the two kinds of item that sell quickest for you and search for those only.",
      "Make offers. Asking politely costs nothing."
    ]
  },
  {
    "title": "Protect the pot",
    "tips": [
      "Keep some cash back every time, about a quarter of the pot.",
      "For anything pricey, get proof of purchase and check it isn’t fake."
    ]
  },
  {
    "title": "You did it",
    "tips": [
      "You’ve hit £1,000. Take your winnings, or start again and beat your time."
    ]
  }
];

export type Pack = { key: string; name: string; price: string; tips: string[] };
export const FREE_TIPS = 2;
export const PACKS: Pack[] = [
  {
    "key": "pack_buy",
    "name": "What to buy pack",
    "price": "£1.99",
    "tips": [
      "Seen a designer brand going cheap for that brand? Check it’s real, check what it sells for, then buy it.",
      "Go for men’s and women’s clothes over kids’. They get the most hype on sites like Vinted.",
      "Streetwear and baggy fits, like baggy joggers, are in style right now. Used pairs of Garms Affiliated joggers sold for £55 and £50 for me.",
      "Buy clothes that hold their value, wear them, then sell them. My joggers cost £60 to £70 a pair. I got loads of wear out of them and still sold them for £55 and £50.",
      "Don’t only sell clothes. Anything that’s trending can go for good money.",
      "Watch for things that sell out fast every time, like limited trainers and collabs. Buy them at the normal price from the official shop.",
      "Buying to hold for a long time? Pick things people already collect, and only use money you can leave alone. No price is certain to go up.",
      "If you can’t tell whether it’s real, leave it. Selling fakes is illegal and can get your account banned."
    ]
  },
  {
    "key": "pack_charity",
    "name": "Charity shop pack",
    "price": "£1.99",
    "tips": [
      "Read the label before you judge the style. Check the men’s rail and the coats first.",
      "Ask when they put new stock out, then go that day.",
      "Feel for wool, linen, silk and leather. Good fabric can sell even without a big brand.",
      "Look past the clothes. Complete board games, film cameras and cookbooks are easy to miss.",
      "Try shops in well-off areas for better brands, but expect higher prices.",
      "Check armpits, cuffs, collars and zips in good light before you pay."
    ]
  },
  {
    "key": "pack_trainers",
    "name": "Trainers pack",
    "price": "£1.99",
    "tips": [
      "Search the code on the size label. It should match the exact model and colour.",
      "Press the sole. Old unworn pairs can crumble the first time they’re worn.",
      "Clean them with a soft brush and put in fresh laces before you take photos.",
      "Show both sides, the toes, the heels, the soles and the size label.",
      "Take a close photo of every mark. It saves arguments and returns.",
      "If the stitching, box or label looks off, walk away. Never sell a pair you think is fake."
    ]
  },
  {
    "key": "pack_carboot",
    "name": "Car boot pack",
    "price": "£1.99",
    "tips": [
      "Go early for the best choice, or in the last hour for the best deals.",
      "Bring coins and small notes so you can pay the exact price you offer.",
      "Ask “what would you take for all three?” Bundles usually get you a better price.",
      "Open every game and DVD box. The right disc is often missing.",
      "Carry batteries, so you can test toys, cameras and radios on the spot.",
      "Check sold prices on your phone before you hand over the money."
    ]
  }
];

export const STORY = { title: 'A real flip from Zac', price: '£80 to £95', body: 'Full Ralph Lauren tracksuit. That’s £15 more than it cost, before any postage or fees. Selling it as a full set makes it easy for one buyer to say yes.' };

export type Deal = { id: string; name: string; note: string; url: string; ad: boolean; checked_at?: string | null; ends_at?: string | null };
export type Pick = { id: string; name: string; note: string; pay: number; sell: number };
// Shown until the online list is switched on (see README, step 4).
export const DEALS: Deal[] = [
  { id: 's1', name: 'Selfridges', note: 'Winter sale', url: 'https://www.selfridges.com/GB/en/', ad: false },
  { id: 's2', name: 'MR PORTER', note: 'Men’s designer sale', url: 'https://www.mrporter.com/mens/sale', ad: false },
  { id: 's3', name: 'END.', note: 'Streetwear and trainers', url: 'https://www.endclothing.com/gb', ad: false },
  { id: 's4', name: 'Harvey Nichols', note: 'Designer sale', url: 'https://www.harveynichols.com/sale', ad: false },
];
export const PICKS: Pick[] = [
  { id: 'p1', name: 'Baggy joggers', note: 'Baggy fits are in style right now. My used Garms Affiliated joggers sold for £55 and £50. New pairs cost me £60 to £70, so buy second-hand or in a sale if you want a profit.', pay: 25, sell: 50 },
  { id: 'p2', name: 'Streetwear', note: 'Streetwear is in style right now. Look for known brands and check the label is real before you pay.', pay: 0, sell: 0 },
];
