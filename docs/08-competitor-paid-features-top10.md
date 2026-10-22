# Competitor paid features: the top 10 for Shoppy

Oct 22, 2026 · Shiva Prasad

| Field             | Value                                                                                                                                                              |
| ----------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Status            | Draft for review                                                                                                                                                   |
| Audience          | The owner, when choosing what to build after the beta                                                                                                              |
| Question          | Which features do other shopping-list apps charge for, and which 10 would make Shoppy adapt better to different families, stores, habits, abilities and languages? |
| Related documents | [Product overview](./01-product-overview.md), [UX critique](./07-ux-critique-usability-accessibility.md)                                                           |

## Summary

The market charges for less than you'd expect. OurGroceries charges only to remove ads, and Bring! Premium looks the same. AnyList is the one big app with a real feature paywall, and what it puts behind that paywall is the thing Shoppy is built on: "AnyList Complete is required in order to use stores and filters." Apple Reminders now learns grocery categories for free, so "the app remembers where things go" is no longer special on its own. What still sets Shoppy apart is routing by store, with synonyms, shared across the family, at no cost.

All 10 features below can run on the Spark plan, but 6 of them come with a caveat, and 5 need a Firestore rules change (CLAUDE.md says to ask before that). #10 also needs a new npm package, which needs your OK too. Two of them clash with decisions you already made:

- **Restock suggestions (#7).** You removed the "Due again" chips on 2026-10-20. This is a smarter version of the same idea. Only bring it back if beta testers ask for it.
- **Item photos (#8).** The design brief says to avoid image uploads because there's no file storage. Photos would have to be stored inside Firestore, which works but uses the shared free quota.

The list is sorted from least to most effort. Effort is for one developer using Claude Code: S is up to 2 days, M is 3 to 7 days, L is 1 to 3 weeks.

## Top 10, least to most effort

| #   | Feature                                    | Who charges for it (price)                                                  | Effort | Spark fit                                                      | Rules change | Value       |
| --- | ------------------------------------------ | --------------------------------------------------------------------------- | ------ | -------------------------------------------------------------- | ------------ | ----------- |
| 1   | Filter Home to one store                   | AnyList Complete ($9.99/yr individual, $14.99/yr household)                 | S      | Fits, client-only                                              | No           | High        |
| 2   | Snap a list: photo to your AI app and back | Grolly Pro ($24.99/yr, $2.99/mo)                                            | S      | Fits, client-only                                              | No           | High        |
| 3   | "New since you last looked"                | Cozi Gold ($39), in its "Shopping Mode" and "Calendar Change Notifications" | S      | Fits, client-only                                              | No           | Medium-high |
| 4   | Bigger text and a high-contrast theme      | AnyList Complete (themes); Todoist Pro ("Themes")                           | S      | Fits, client-only                                              | No           | Medium      |
| 5   | Voice in the family's languages            | Todoist Pro ($7/mo or $60/yr, "unlimited sessions" of Ramble)               | S to M | Fits, with a caveat: no voice in the iPhone Home Screen app    | No           | Medium-high |
| 6   | "At Costco? Start shopping" by location    | AnyList Complete (location reminders); Todoist Pro ("Location Reminders")   | M      | Fits, with a caveat: only while the app is open                | Yes          | Medium      |
| 7   | Restock suggestions learned from trips     | Samsung Food+ ($59.99/yr); Grolly Pro                                       | M      | Fits, with a caveat: a few extra writes per trip               | Yes          | High        |
| 8   | Item photos ("buy this exact one")         | AnyList Complete                                                            | M      | Fits, with a caveat: photos in Firestore, not Storage          | Yes          | High        |
| 9   | Saved sets with scaling ("Sambar ×2")      | AnyList Complete (recipe scaling); Plan to Eat ($49/yr); Paprika (paid app) | M      | Fits, with a caveat: new collection, loaded on demand          | Yes          | High        |
| 10  | Barcode scan that learns names             | Grolly Pro ("Unlimited scans")                                              | L      | Fits, with a caveat: new npm package, free Open Food Facts API | Yes          | Medium-low  |

## What Shoppy already gives away

Some features other apps charge for are already in Shoppy. They are worth saying out loud in the product overview and the beta invite.

| Feature in Shoppy                              | Who charges for it                                                                                                   | Evidence                                                                                                                 |
| ---------------------------------------------- | -------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------ |
| Items sorted by store                          | AnyList Complete: "AnyList Complete is required in order to use stores and filters." Plan to Eat (whole app is paid) | [AnyList help][al-stores] [Certain · direct]                                                                             |
| Shopping mode for one store                    | Cozi Gold lists "Shopping Mode"                                                                                      | [Cozi Gold][cozi] [Certain · direct]                                                                                     |
| Adding the same item again merges the quantity | Paprika (paid app): "1 egg + 2 eggs = 3 eggs"                                                                        | [Paprika][paprika] [Certain · direct]; Shoppy: src/data/duplicates.ts                                                    |
| Unlimited shared members                       | Grolly Pro: "Real-time collaborative lists with unlimited members"                                                   | [Grolly on the App Store][grolly] [Certain · direct]; that Shoppy has no member cap: [Likely · not checked in the rules] |

The researcher's original first pick was "merge duplicates and add up quantities". Shoppy already does that for the same name (decision D4 in doc 05, `findOpenSame` in src/data/duplicates.ts). The one gap is synonyms: "dahi" added while "curd" is on the list still makes a second row, because the match uses the cleaned-up name, not the item's other names. That's an XS fix, not a top-10 feature. [Certain · direct, from the code]

## The 10 in detail

### 1. Filter Home to one store

**What the family gets.** Tap a store chip on Home and the list shows only that store's items. Anything added while the filter is on goes to that store. One more tap clears it. This is also the "store filter" that docs 01 and 03 list as not built yet, and the fix doc 07 suggests for the store cards (M5).

**Who charges for it.** AnyList Complete, "$9.99 / year for an individual" and "$14.99 / year for a household". AnyList's help says each store gets a filter that shows only its items, and that new items added under a filter go to that store. [Certain · direct, [AnyList help][al-stores], [AnyList Complete][al-premium]]

**Why it adapts.** One person plans for three stores; another only ever goes to the Indian store. Each can look at their own slice without opening shopping mode.

**Effort: S.** The data is already grouped by store. The work is a chip row, filter state, and pre-setting the add bar's store.

**Spark fit.** Client-only. No new reads or writes.

**Risk.** Someone forgets the filter is on and thinks items are missing. Show "Showing Costco only · Show all" above the list.

### 2. Snap a list: photo to your AI app and back

**What the family gets.** A camera button next to "Use with AI". Photograph a handwritten list, the fridge whiteboard or a WhatsApp screenshot, and Shoppy opens the phone's share sheet with the photo and the prompt. Pick Claude, ChatGPT or Gemini, then paste the answer into the existing paste preview.

**Who charges for it.** Grolly Pro, "Pro Yearly $24.99" and "Pro Monthly $2.99", lists "Unlimited scans for menus, recipes, and barcodes". [Certain · direct, [App Store][grolly]] Coop's WeNeed gives photo-to-list away free. [Certain · direct, per the researcher]

**Why it adapts.** Parents visiting from India write lists on paper, sometimes in Telugu or Hindi. People who don't like typing on a phone can still add a whole list.

**Effort: S.** A file input with `capture`, then `navigator.share({ files, text })` where `navigator.canShare` allows it. The fallback copies the prompt and keeps the photo. Doc 07 (F7) suggests an even smaller first step: just say on the Use with AI page that photos work.

**Spark fit.** Client-only. The photo never touches Firebase. `navigator.canShare` works in Safari on iOS 14+ and Chrome for Android. [Certain · direct, per the researcher's caniuse check]

**Risk.** Some AI apps may drop the text when a photo is shared with it, so copy the prompt to the clipboard as well. Handwriting accuracy, especially in Telugu script, is unknown. [Guessing · none found]

### 3. "New since you last looked"

**What the family gets.** When you open the app, a short line says "4 new since last night: Priya added curd, coriander, eggs". New rows keep a dot until you've seen them.

**Who charges for it.** Cozi Gold, "$39". Its "Shopping Mode" is described as moving checked items down and highlighting new ones, and "Calendar Change Notifications" tells the family when plans change. [Certain · direct, [Cozi Gold][cozi]]

**Why it adapts.** It serves the family where one person plans and another shops. Today Shoppy marks other people's items with "added 5m ago" for one hour only, so anything added during the day is unmarked by evening.

**Effort: S.** Compare each entry's `createdAt` and `addedBy` with a "last opened" time kept on the device.

**Spark fit.** Client-only. It uses the entries listener that already runs. "Last opened" stays in the device's storage, because `users/{uid}` is never updated (CLAUDE.md).

**Risk.** It only shows additions, not deletions. A new phone sees everything as new on its first open.

### 4. Bigger text and a high-contrast theme

**What the family gets.** A text size choice (Normal, Large, Extra large) and a high-contrast theme next to Light, Dark and System. Optionally, a set of store colors that works for color-blind users.

**Who charges for it.** AnyList: "AnyList Complete is required in order to use Premium or Custom themes." Todoist Pro lists "Themes". [Certain · direct, per the researcher] Neither sells text size or contrast. They sell decorative themes; turning that into an accessibility setting is our suggestion. [Guessing · none found]

**Why it adapts.** Grandparents reading the list, bright store lighting, tired eyes at the end of a long day.

**Effort: S.** A root font-size scale and a third token set in styles.css, with axe checks for each theme in the existing Playwright suite.

**Spark fit.** Client-only, a setting on the device.

**Risk.** Large text can break the store cards and swipe areas. Test both phone sizes at the largest size.

### 5. Voice in the family's languages

**What the family gets.** A "Voice language" choice on the device: English (US), English (India), Hindi, Telugu. Plus longer dictation, so you can say a whole list before it stops listening.

**Who charges for it.** Todoist Pro, "$7 USD per month" or "$60 per year". Free users of Ramble, its voice capture, "get 10 sessions per month"; Pro gets "unlimited sessions". Ramble supports Hindi but not Telugu or Tamil. [Certain · direct, [Todoist help][todoist-ramble]]

**Why it adapts.** Elders who are more at ease in Hindi or Telugu can add items by voice. An Indian-English recognizer may also catch "toor dal" and "bhindi" better than US English; that's not confirmed. [Guessing · none found]

**Effort: S to M.** The hard part is already built: Shoppy splits "milk, eggs and bread from Costco" into a list (`spokenToList`). What's left is the language choice, passing it to the recognizer (today it always uses the phone's language, src/list/useVoice.ts L65), longer sessions, and matching items that come back in Devanagari or Telugu script through synonyms.

**Spark fit.** Client-only. The audio goes to the browser's speech service (Google for Chrome), as it does today. Speech recognition does not work in iPhone Home Screen web apps: WebKit says "SpeechRecognition API is not available in SafariViewController and web apps added to Home Screen for now." [Certain · direct, per the researcher, WebKit bug 225298]

**Risk.** Results in native script need synonyms to match. iPhone Home Screen users are still left out.

### 6. "At Costco? Start shopping" by location

**What the family gets.** Save each store's location once ("I'm here now" in Settings > Stores). When the app opens within about 150 m of a saved store, it offers "At Costco? Start shopping".

**Who charges for it.** AnyList: "AnyList Complete is required in order to use location-based reminders." Todoist Pro lists "Location Reminders". Google Keep gives location reminders away free. [Certain · direct, per the researcher]

**Why it adapts.** It saves a step in the parking lot and works for whichever of the family's stores you're actually at.

**Effort: M.** Store coordinates are new fields (rules change and rules tests), plus a one-time location check when the app opens, and a banner.

**Spark fit.** Client-only, but only while the app is open. The web has no background geofencing; Chromium stopped work on it in 2016. [Certain · direct, per the researcher]

**Risk.** Permission prompts on iPhone, poor GPS inside big stores, and it can feel watched if it isn't opt-in on each device. Only the store's location is saved, never a person's.

### 7. Restock suggestions learned from trips

**What the family gets.** Shoppy notices how often each staple is bought and nudges when one is overdue: "Milk, usually every 5 days, last bought 7 days ago. Add?"

**Who charges for it.** Samsung Food+, "$6.99 per month or $59.99 per year", lists "Automated pantry food list" under its Plus section: "Keep your ingredient list updated with smart suggestions based on your cooking and shopping." Grolly Pro lists "Automatic fridge and pantry tracking". [Certain · direct, [Samsung Food+][samsung], [App Store][grolly]]

**Why it adapts.** It learns each household's rhythm (a monthly Costco run, a weekly Indian-store run) with no pantry typing, which is Shoppy's learn-from-use idea taken one step further.

**Clash with an earlier decision.** You removed the simpler "Due again" chips on 2026-10-20 (PROGRESS.md). I'd hold this until beta feedback asks for it.

**Effort: M.** Finished trips soft-delete their entries, and the entries listener drops deleted ones, so today's data can't see past trips. Each item would need its last few purchase dates, written once per bought item at "Done shopping", plus the interval math and a low-key suggestion row.

**Spark fit.** Fits. About one extra write per bought item per trip, well within the under-500-writes-a-day target. [Guessing · the researcher's arithmetic]

**Risk.** A cold start (nothing to suggest until an item has been bought a few times) and nagging. Keep it quiet and easy to dismiss.

### 8. Item photos ("buy this exact one")

**What the family gets.** A small photo on an item, such as the exact atta brand or the blue ghee tin, so whoever goes buys the right one.

**Who charges for it.** AnyList: "AnyList Complete is required in order to add photos to list items." OurGroceries does it free. [Certain · direct, [AnyList help][al-photo]]

**Why it adapts.** The Indian store has a shelf of dals and several atta brands, and Costco puts Kirkland next to the name brand. Photos let anyone in the family do any store run.

**Clash with the brief.** Doc 02 asks to avoid image uploads because there's no file storage. Cloud Storage for Firebase now needs the Blaze plan, and CLAUDE.md bans it anyway. [Certain · direct, per the researcher, Firebase Storage FAQ]

**Effort: M.** Shrink the photo on the phone to about 400 px (roughly 20 to 60 KB), keep it in a separate `photos/{itemId}` document fetched only when tapped (never inside the item document, or every phone downloads every photo on every change), add rules with a size cap, and include photos in backup and restore.

**Spark fit.** Fits, with limits: 1 MiB per document, 1 GiB stored and 10 GiB a month of outbound data on the free plan, shared by every family. [Certain · direct, per the researcher, Firestore quotas page] Whether the rules can check the size of an image field is not confirmed. [Likely · indirect]

**Risk.** Quota use grows with every family. Watch the Usage tab if this ships.

### 9. Saved sets with scaling ("Sambar ×2")

**What the family gets.** Save "Sambar", "Pav bhaji" or "Weekly basics" as a set of items with quantities. One tap adds the whole set, each item routed to its usual store. "×2" doubles the quantities for guests.

**Who charges for it.** AnyList: "Scaling recipes requires AnyList Complete." Plan to Eat, "$5.95/ month" or "$49/ year" (the whole app is paid). Paprika is a paid app. [Certain · direct, per the researcher; AnyList's page lists recipe scaling under Complete, [AnyList Complete][al-premium]]

**Why it adapts.** Home cooking repeats the same dishes, and their ingredients are spread across three stores. Sets adapt to household size, guests and festival menus.

**Effort: M.** A new `sets` collection with rules and tests, a create and edit screen, and add-all through the existing add path. Scaling reuses the quantity parser.

**Spark fit.** Fits. Load sets once when the sheet opens, not with a fourth listener. A 12-item set is 12 writes.

**Risk.** Drifting into a recipe app. Keep it a bundle of items: no steps, no importing from websites.

### 10. Barcode scan that learns names

**What the family gets.** Scan an empty packet. Shoppy looks up the name on Open Food Facts, or asks once and remembers the barcode for the whole family.

**Who charges for it.** Grolly Pro: "Unlimited scans for menus, recipes, and barcodes". [Certain · direct, [App Store][grolly]] Most other apps (OurGroceries, Out of Milk, AnyList) scan for free, so this is a weak paid feature. [Certain · direct, per the researcher]

**Why it adapts.** Kids and elders can add the exact product without spelling it.

**Effort: L.** Native `BarcodeDetector` works on Chrome for Android; Safari has it "Disabled by default", so iPhone needs a decoder library of about 1 MiB loaded on demand. [Certain · direct, per the researcher] That means a new npm package (ask first), a camera screen, the lookup, a new item field and rules.

**Spark fit.** Fits. Open Food Facts is free, with a limit of "15 req/min/IP" for product reads. Whether it allows calls straight from a browser is not confirmed. [Guessing · none found]

**Risk.** Coverage: Trader Joe's and many Indian brands may be missing, so most of the value would come from the names the family teaches it.

## Considered but rejected

| Paid feature                                            | Who charges                                          | Why not                                                                                                                       |
| ------------------------------------------------------- | ---------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------- |
| Prices, running total, spending stats, receipt scanning | AnyList Complete; Grocery List: Budget App           | Conflicts with the no-prices decision (doc 01, section 9).                                                                    |
| Notifications when someone adds an item, reminders      | Cozi Gold; Todoist Pro                               | Sending a push needs a trusted server, so Cloud Functions and the Blaze plan. #3 covers part of the need.                     |
| Location reminders while the app is closed              | AnyList Complete; Todoist Pro                        | Needs background geofencing, which the web doesn't have. #6 is the foreground version.                                        |
| Import recipes from websites                            | AnyList Complete                                     | Fetching other sites needs a server (browsers block it). "Use with AI" already gets there through the family's own AI app.    |
| Meal-planning calendar, AI meal plans, nutrition        | AnyList Complete; Samsung Food+; Ollie Plus; Mealime | Pulls away from a store-first list. Mealime shut down on Oct 21, 2026, which suggests a hard market. [Guessing · our reading] |
| Send the list to Instacart                              | Ollie; Plan to Eat                                   | Instacart's developer platform says "We are currently not accepting new applications", and an API key would need a server.    |
| App icon badge with the count                           | AnyList Complete                                     | No support in Chrome for Android, and on iPhone it needs notification permission. Without a server the count goes stale.      |
| Aisle order within a store                              | Paprika; Plan to Eat                                 | You decided against aisles (R8, 2026-10-19). Revisit only if the beta asks.                                                   |
| Multiple lists and folders, passcode lock, watch app    | AnyList Complete                                     | Breaks the one-list model and the 3-listener budget; the phone lock is enough; a web app can't run on a watch.                |

## Apps surveyed

Prices and feature names are quoted as seen on 2026-10-22. Full detail, including every price variant, is in the researcher's notes.

| App                                           | Paid tier        | Price (quoted)                                                    | What's paid                                                                                         | Confidence                                 |
| --------------------------------------------- | ---------------- | ----------------------------------------------------------------- | --------------------------------------------------------------------------------------------------- | ------------------------------------------ |
| AnyList                                       | AnyList Complete | "$9.99 / year for an individual", "$14.99 / year for a household" | Stores and filters, item photos, recipe scaling, themes, location reminders, prices, meal calendar  | Certain · direct                           |
| OurGroceries                                  | Upgrade          | "US$1 per month", "US$6 per year", "US$20 for a lifetime"         | Ad removal only: "Upgrading is not required in order to use OurGroceries, including all features"   | Certain · direct                           |
| Bring!                                        | Bring! Premium   | App Store: $8.99 a year, $1.99 a month                            | No official feature list found; 2020 press says ad removal                                          | Price certain; features likely (secondary) |
| Listonic                                      | Premium          | App Store: several, from $0.99 a month to $19.99 lifetime         | No official list; Listonic says "mainly ad removal and deeper personalization"                      | Price certain; features likely             |
| Cozi                                          | Cozi Gold        | "$39"                                                             | Month view, no ads, calendar search, more reminders, change notifications, birthdays, Shopping Mode | Certain · direct                           |
| Paprika                                       | Paid app         | Windows "$29.99"; other platforms not confirmed                   | The whole app, including combined ingredients and aisle sorting                                     | Certain · direct                           |
| Samsung Food                                  | Samsung Food+    | "$6.99 per month or $59.99 per year"                              | Meal plans, AI personalization, nutrition goals, automated pantry list                              | Certain · direct                           |
| Plan to Eat                                   | Subscription     | "$5.95/ month", "$49/ year"                                       | The whole app; its list is "organized by store and aisle"                                           | Certain · direct                           |
| Todoist                                       | Pro              | "$7 USD per month" or "$60 per year"                              | Unlimited Ramble voice capture, location reminders, themes, backups                                 | Certain · direct                           |
| Grolly                                        | Grolly Pro       | "Pro Yearly $24.99", "Pro Monthly $2.99"                          | Unlimited AI chats and scans, unlimited members, pantry tracking                                    | Certain · direct                           |
| Mealime                                       | Pro              | "$2.99 USD/month"                                                 | Shut down on Oct 21, 2026; Pro made free                                                            | Certain · direct                           |
| Instacart                                     | Instacart+       | "$9.99 per month or $99 per year" (2022 post)                     | Delivery perks; current price not confirmed                                                         | Likely · indirect                          |
| Apple Reminders, Google Keep, Microsoft To Do | Free             | Free                                                              | Baselines. Reminders learns grocery categories; Keep has location reminders                         | Certain · direct                           |

Store apps (Costco, Patel Brothers, Quicklly, Trader Joe's) offered no paid list feature worth copying. [Certain · direct for Costco Canada and Patel Brothers; Likely for the rest]

## How this was researched

A research agent surveyed the paid tiers of 20 apps on official pricing pages, help articles and App Store and Google Play listings, then proposed a top 10. I checked it against Shoppy's code and decisions, which the agent couldn't see, and changed it:

- **Dropped** "merge duplicates and add up quantities", because Shoppy already does it (see above).
- **Added** "Filter Home to one store", a paid AnyList Complete feature that Shoppy lists as not built yet.
- **Rescoped** voice: list splitting already exists, so the work is the language choice and longer sessions.
- **Flagged** the two clashes with earlier decisions (#7 and #8).

I re-checked these quotes myself on 2026-10-22: AnyList prices, stores and filters, and item photos; Todoist Ramble; Cozi Gold; Grolly Pro; Samsung Food+. All matched. Claims marked "per the researcher" come from its notes and I didn't re-open them.

Effort and value ratings are judgment calls, not sourced facts.

## Sources and where we looked

Primary, opened on 2026-10-22:

- [AnyList Complete][al-premium]; AnyList help on [stores and filters][al-stores] and [item photos][al-photo]
- [Cozi Gold][cozi]
- [Paprika][paprika]
- [Samsung Food+][samsung]
- [Todoist help: Ramble][todoist-ramble]
- [Grolly on the App Store][grolly]
- Researcher's other primary sources: ourgroceries.com/user-guide, plantoeat.com/pricing, todoist.com/pricing, support.apple.com HT213830, docs.instacart.com, firebase.google.com (Storage FAQ, Firestore quotas, Cloud Messaging server), caniuse.com (share_target, canShare, BarcodeDetector, setAppBadge, speech recognition), WebKit bug 225298, the W3C geolocation list (2016), openfoodfacts.github.io API docs, App Store listings for Bring!, Listonic, Out of Milk, Cozi, Paprika, Mealime, Google Keep, Microsoft To Do, QwkList, WeNeed, Ollie and Grocery List: Budget App

Tried and failed:

- getbring.com/en/premium: failed for the researcher, then opened in Chrome: **404 Not Found**
- listonic.com/premium: failed for the researcher, then opened in Chrome: **404 Not Found**
- plantoeat.com/features (error), instacart.com/instacart-plus (blocked), the Todoist App Store page (error), AnyList's "compare to the free plan" page (not found)
- MDN compatibility data, raw GitHub files and a live Open Food Facts check were blocked by this session's network

Not done: the multi-engine browser search (Google US and India, Startpage, Bing, Brave) for every app. Exact-name searches found the official pages for all apps except Bring! and Listonic premium features and Out of Milk premium features, which no official page lists.

Secondary sources (used only where marked): iphone-ticker.de and mobiflip.de (2020, Bring!), inside-digital.de (29.06.2026, Listonic), techcrunch.com (Jan 21, 2026, Todoist Ramble), grocerydive.com (2022, Quicklly).

[al-premium]: https://www.anylist.com/premium
[al-stores]: https://help.anylist.com/articles/anylist-feature-overview-stores-and-filters/
[al-photo]: https://help.anylist.com/articles/add-item-photo
[cozi]: https://www.cozi.com/cozi-gold/
[paprika]: https://www.paprikaapp.com/
[samsung]: https://samsungfood.com/food-plus/
[todoist-ramble]: https://www.todoist.com/help/articles/dictate-to-add-tasks-with-ramble-P1Raq7vVF
[grolly]: https://apps.apple.com/us/app/grolly-ai-grocery-list/id6752348537
