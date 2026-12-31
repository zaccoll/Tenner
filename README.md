# Tenner

Turn £10 into £1,000, one flip at a time. iPhone app in React Native (Expo SDK 58) and TypeScript.

## Run it

1. Install Node 22 or later, then run `npm install` in this folder.
2. Run `npx expo start` and scan the code with an iPhone that has the free Expo Go app. If Expo Go doesn't support this SDK, use the build in step 1 below.
3. Checks: `npm run typecheck` and `npm test`.

Reading a price from a screenshot and real payments do not work in Expo Go. They need a real build.

With no keys filled in, the app works on its own: flips, photos, share pictures, tips, stats, reminders and backups. The paid parts unlock for free in development only. In an App Store build with no RevenueCat key they say "Coming soon".

## Where things are

| Path | What it does |
| --- | --- |
| `src/lib/engine.ts` | Every sum and rule. No phone code. Covered by `tests/engine.test.ts` |
| `src/lib/flip.ts` | Flip or skip: label and listing reading, the verdict and the £1,000 forecast. Covered by `tests/flip.test.ts` |
| `src/lib/content.ts` | All tips, packs, sale links and picks |
| `src/lib/store.tsx` | Saves the challenge on the phone |
| `src/lib/pay.tsx` | Apple payments through RevenueCat |
| `src/lib/online.ts` | Friends, leaderboard, racing and online lists through Supabase |
| `src/app` | The screens |
| `supabase/migrations` | Tables and security rules. Covered by `tests/database.test.ts` |
| `supabase/functions` | eBay and auto-updating sales. Rules covered by `tests/connections.test.ts` |

## Get it on real phones

### 1. Build
With only a browser (an iPad is fine): put this folder in a GitHub repo, open launch.expo.dev, paste the repo's address and sign in with the Apple Developer account. It handles the certificates and sends the app to TestFlight. It may ask for a public repo. There are no secrets in this code, but the paid tips can be read while it's public.

With a computer:

    npx eas-cli@latest login
    npx eas-cli@latest build:configure
    npx eas-cli@latest build --platform ios --profile production --auto-submit

Change `bundleIdentifier` in `app.json` to one you own first, because it can't change after launch.

### 2. Keys
Put the live public keys in `src/lib/keys.ts`. For testing, `.env` (copy `.env.example`) replaces them. Never add a Supabase secret or `service_role` key, a RevenueCat secret key or an eBay secret to the code.

### 3. Payments
Make these in App Store Connect, then import them into RevenueCat:

| Package identifier | Type | Entitlement | Price |
| --- | --- | --- | --- |
| `pro_monthly` | Auto-renewing | `pro` | £4.99 |
| `pro_yearly` | Auto-renewing | `pro` | £24.99 |
| `picks_monthly` | Auto-renewing | `picks` | £2.99 |
| `pack_buy` | Non-consumable | `pack_buy` | £1.99 |
| `pack_charity` | Non-consumable | `pack_charity` | £1.99 |
| `pack_trainers` | Non-consumable | `pack_trainers` | £1.99 |
| `pack_carboot` | Non-consumable | `pack_carboot` | £1.99 |

In RevenueCat, put all seven in the current offering as custom packages, using exactly these identifiers. The app shows Apple's real prices once they load. Test with a sandbox account before launch.

### 4. Friends, leaderboard and online lists
1. Create a free Supabase project and turn on anonymous sign-ins (Authentication, then Sign In / Providers).
2. Under Project Settings, then Integrations, link the GitHub repo with `main` as the production branch and "Deploy to production" on. Supabase then runs `supabase/migrations` and puts the functions live. Every later push to `main` updates them.
3. Copy the project URL and the anon (public) key into `src/lib/keys.ts`.

Edit `deals` and `picks` in the dashboard and the app picks them up. Set `ad` to true on any link that earns money. Without the GitHub link, paste each file in `supabase/migrations` into the SQL Editor in order.

### 5. Sales that update themselves
The GitHub link in step 4 puts the server code live. Add `CRON_SECRET` (a long random password) under Edge Functions, then Secrets, in the dashboard. Or use the command line tool:

    npx supabase login
    npx supabase link --project-ref YOUR-PROJECT
    npx supabase secrets set CRON_SECRET=a-long-random-password
    npx supabase functions deploy

Then fill in the two values in `supabase/schedule.sql` and run it. Every morning it looks at each shop in the `shops` table and lists the ones showing "Up to X% off". The `status` column shows what happened:

- `sale` or `no sale`: it worked.
- `not allowed`: the shop's robots.txt asks automatic visitors to stay away, so it does.
- `blocked` or `error`: the shop turned it away, or the address is wrong. Add that shop by hand in `deals`.

Expect several big shops to say no. **Awin is the reliable way:** it's a network where shops publish their own offers, and you earn commission on sales. Join at awin.com, apply to each shop, then set `AWIN_PUBLISHER_ID` and `AWIN_TOKEN` as secrets. Those offers are marked "Ad" by themselves.

### 6. eBay
1. Join the eBay Developers Program and create a Production keyset.
2. Add a redirect (RuName). Set both the accepted and declined addresses to `https://YOUR-PROJECT.supabase.co/functions/v1/ebay-public`.
3. Add these secrets (in the dashboard under Edge Functions, then Secrets, or like this):

        npx supabase secrets set EBAY_CLIENT_ID=... EBAY_CLIENT_SECRET=... EBAY_RUNAME=... EBAY_ENDPOINT=https://YOUR-PROJECT.supabase.co/functions/v1/ebay-public EBAY_VERIFICATION_TOKEN=32-to-80-letters-and-numbers EBAY_TOKEN_KEY=$(openssl rand -base64 32)

4. In eBay's Alerts and Notifications page, enter the same endpoint and verification token for account deletion messages. eBay needs this before production keys work.
5. Set `ebayOn: true` in `src/lib/keys.ts` and make a new build. It needs a real build, not Expo Go.

To practise first, use Sandbox keys and set `EBAY_SANDBOX=true`.

**The eBay checked leaderboard** comes with this. The app only says which purchase goes with which sale. The server gets every price from eBay and writes it to `checked_flips`, which the app can't touch. The public board uses only these. Its limits:

- It covers eBay only. Cash buys, charity shops and Vinted can't be checked, so those flips count for sales but not profit.
- Someone could still sell to a friend on purpose. Look at anyone who jumps up fast before giving a prize.
- It leaves out the seller's own postage, because eBay doesn't always know it.
- Purchases use eBay's older GetOrders service, which eBay plans to switch off on 30 June 2027. Sales use the newer one.

### Bank connections
Not built. Reading someone's bank needs a company authorised by the FCA, such as TrueLayer or Plaid, and they charge for it. Never ask people to upload bank statements: they're easy to edit, and storing them is a big risk.

### Connections that aren't possible yet
- **Vinted:** its official connection is only open to Vinted Pro businesses it has approved. Use the screenshot reader.
- **Depop:** ask developers@depop.com for access. Once they approve you, copy the way the `ebay` function works.
- **Facebook Marketplace:** not looked into. Use the screenshot reader or type it in.

## Know before launch

- **Uploading a listing reads the words in the screenshot, on the phone.** It can't recognise an item from a plain photo with no words. That would need a paid AI service.
- **Flip or skip uses prices people type in, on purpose.** eBay's API terms (section 9.6) ban using its data to suggest prices without written permission. Don't automate it until eBay has said yes.
- **Paid text isn't locked down.** Packs ship inside the app and picks can be read by anyone with the public key. Fine for £2 tips. To lock picks properly, serve them from a server function that checks RevenueCat.
- **Races and the friends "Everything" board use typed-in scores,** so they can be faked. The eBay checked board can't be faked by typing. Don't give prizes for them. Cheats can be hidden by setting `hidden` to true in `profiles`.
- **Check the `reports` table often.** Apple expects apps with public names to deal with reports quickly. Three reports hide someone from the public board by themselves. Add to `bad_words` as you spot gaps. You also need a contact email in the App Store listing.
- **Flips live on one phone.** There is a backup file but no cloud sync.
- **The eBay and sales code has only met test data.** It hasn't talked to the real eBay, Awin or shops yet.
- **Tests don't cover** the camera, screenshot reading, sharing, reminders, purchases or live racing. Try each one on a real iPhone.
- **Not built:** Vinted and Depop connections, Android, and an in-app editor for sale links.
- A privacy policy link is needed for App Store review, and the App Store privacy answers must match what you switch on.
- Check that the name "Tenner" is free on the App Store and as a UK trade mark.
