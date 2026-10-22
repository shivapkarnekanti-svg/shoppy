# Shoppy feature shortlist

Oct 22, 2026 · Shiva Prasad

| Field             | Value                                                                                                                                                                             |
| ----------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Status            | Owner's picks, not yet scheduled                                                                                                                                                  |
| What this is      | The features the owner liked from the competitor research, with what each needs before it can be built                                                                            |
| Source            | [Competitor paid features, top 10](./08-competitor-paid-features-top10.md) (#1 to #10), plus batches #11 to #50 reviewed in chat on 2026-10-22, using the same method and sources |
| Related documents | [Product overview](./01-product-overview.md), [UX critique](./07-ux-critique-usability-accessibility.md)                                                                          |

## The picks

Seventeen features, numbered as they were in the research so they can be traced back. Sorted from least to most effort.

Effort is for one developer using Claude Code: XS under 2 hours, S up to 2 days, M 3 to 7 days, L 1 to 3 weeks.

| #   | Feature                                        | Effort | Firebase plan                                       | Rules change                                       | Depends on or clashes with                                                                                         |
| --- | ---------------------------------------------- | ------ | --------------------------------------------------- | -------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------ |
| 21  | Send a store's list on WhatsApp                | XS     | Free                                                | No                                                 | Nothing                                                                                                            |
| 1   | Filter the home list to one store              | S      | Free                                                | No                                                 | Replaces the oversized store cards (doc 07, M5)                                                                    |
| 3   | "New since you last looked"                    | S      | Free                                                | No                                                 | Nothing                                                                                                            |
| 23  | "Urgent" tag                                   | S      | Free                                                | Yes                                                | Works best with #19                                                                                                |
| 24  | Print or save as a PDF                         | S      | Free                                                | No                                                 | Nothing                                                                                                            |
| 32  | Kitchen screen mode                            | S      | Free                                                | No                                                 | A shared tablet needs its own signed-in account                                                                    |
| 42  | "Hey Siri, add milk to Shoppy"                 | S      | Free                                                | No                                                 | Each person installs an iPhone Shortcut once. Android equivalent not confirmed                                     |
| 15  | Trip history                                   | S–M    | Free                                                | Likely not (a new index, deployed with permission) | Gives #7 its data                                                                                                  |
| 25  | "Who's shopping now"                           | S–M    | Free (the alert part needs the paid plan)           | Yes                                                | The alert needs #19                                                                                                |
| 34  | Comments on an item                            | S–M    | Free for text; paid plan for voice notes            | Yes                                                | New comments show in #3 and, once built, #19 alerts                                                                |
| 26  | Repeating items                                | S–M    | Free                                                | Yes                                                | Overlaps #7: build one first                                                                                       |
| 7   | Restock suggestions                            | M      | Free                                                | Yes                                                | Overlaps #26. Brings back the idea behind the "Due again" chips removed on 2026-10-20                              |
| 9   | Saved sets with scaling                        | M      | Free                                                | Yes                                                | Nothing                                                                                                            |
| 18  | Aisle order inside a store                     | M      | Free                                                | Yes                                                | Reverses the 2026-10-19 decision to skip aisles (R8)                                                               |
| 35  | Built-in AI helper (no copy and paste)         | M      | Free (Gemini's free tier through Firebase AI Logic) | No                                                 | Needs your OK for a new npm package and for turning on the Gemini API. Free-tier limits are shared by all families |
| 29  | Running total and budget                       | M      | Free                                                | Yes                                                | Doc 01 says "No prices, budgets, coupons or store maps" for now: update it                                         |
| 19  | Notifications when the family changes the list | M–L    | **Paid (Blaze)**                                    | Yes                                                | CLAUDE.md says Spark only: that rule has to change first                                                           |

CLAUDE.md asks for permission before any deploy, rules change, new npm package or plan change. Every pick needs a deploy, nine also need a rules change, #35 needs a new package and the Gemini API turned on, and #19 needs the paid plan.

## Suggested build order

| Phase | Features                                | Why this order                                                                                                                                                             | Rough effort       |
| ----- | --------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------ |
| A     | #21, #24, #1, #3, #32, #42              | No rules change, no plan change. Quick wins the beta can try.                                                                                                              | About 1.5 weeks    |
| B     | #23, #25, #15, #34, #35, then #26 or #7 | Small rules changes. #15 first gives #7 its data. #35 replaces the copy-and-paste "Use with AI" trip. Pick one of #26 and #7, see how it's used, then decide on the other. | About 3 weeks      |
| C     | #9, #18, #29                            | Bigger builds, and two of them reverse earlier decisions, so update docs 01 and PROGRESS.md as you go.                                                                     | 2 to 3 weeks       |
| D     | #19, plus the alert in #25              | Needs the paid plan and a CLAUDE.md change. Set a spend cap on Cloud Functions before turning it on.                                                                       | About 1 to 2 weeks |

## Each pick in detail

### 21. Send a store's list on WhatsApp

- **What it does:** a "Send" button on a store card makes a plain text list ("Costco (6): milk, 2 lbs rice, …") and opens the phone's share sheet, where WhatsApp or Messages can be picked.
- **Who it helps:** relatives or helpers who don't use Shoppy, a friend who's at Costco anyway, family WhatsApp groups.
- **Why it fits:** Shoppy already uses the share sheet for invites. No server, no cost.
- **Watch out for:** the sent copy doesn't update when the list changes.
- **Who charges for it:** Any.do Premium, "Whatsapp reminders", "$4.99 per month billed annually" or "$7.99 per month". Their version sends reminders through WhatsApp itself, which would need a server; this is the simple version.

### 1. Filter the home list to one store

- **What it does:** tap a store chip on the home list to see only that store's items. Anything added while the filter is on goes to that store. "Show all" clears it.
- **Who it helps:** someone who always does the same store run; anyone asking "what do we need from Costco?" without opening shopping mode.
- **Why it fits:** Shoppy is built around stores, and this goes one step further. Docs 01 and 03 already list it as not built. No new data.
- **Watch out for:** someone forgetting the filter is on. Show "Showing Costco only · Show all" above the list.
- **Who charges for it:** AnyList Complete: "AnyList Complete is required in order to use stores and filters." "$9.99 / year for an individual", "$14.99 / year for a household".

### 3. "New since you last looked"

- **What it does:** on opening, one line says "4 new since last night: Priya added curd, coriander, eggs". New rows keep a dot until seen. Each phone remembers when it last opened the app.
- **Who it helps:** families where one person plans and another shops.
- **Why it fits:** uses data already loaded (who added what, and when), so no extra reads or writes. Today's "added 5m ago" label disappears after an hour.
- **Watch out for:** it shows additions only, not deletions. A new phone sees everything as new.
- **Who charges for it:** Cozi Gold, "$39": its Shopping Mode highlights new items, and "Calendar Change Notifications" tells the family about changes.

### 23. "Urgent" tag

- **What it does:** mark an item "Need today" in its sheet, or type "!" when adding. It goes to the top of its store, the store card shows "2 urgent", and it stands out in shopping mode.
- **Who it helps:** "we're out of milk for the kids' breakfast"; whoever passes a store today.
- **Why it fits:** one small field. It helps decide which store to stop at, and pairs with #19.
- **Watch out for:** everything becoming urgent over time. Use a word or icon as well as color, for accessibility.
- **Who charges for it:** Any.do Premium, "Color tags".

### 24. Print or save as a PDF

- **What it does:** "Print list" gives a clean page grouped by store, with large text and checkboxes, or a PDF to send.
- **Who it helps:** grandparents who prefer paper, a dead phone battery, house help.
- **Why it fits:** styling only, no data cost. Works for people without a phone.
- **Watch out for:** paper doesn't sync. The paid angle is weak: most apps print free.
- **Who charges for it:** KitchenPal Premium, "Export Your Pantry List", "$14.99" for 12 months.

### 15. Trip history

- **What it does:** a "Past trips" screen ("Costco, Oct 20, 12 items, done by John") that also answers "when did we last buy ghee?"
- **Who it helps:** the planner checking how often things are bought; settling "did anyone buy X?"
- **Why it fits:** Shoppy never fully deletes items (deleting only hides them), so the history is already stored. It loads once when the screen opens, so no fourth live connection. It gives #7 the data it needs.
- **Watch out for:** each look costs reads (200 past items means 200 reads). Some families may not want "who bought what" on view.
- **Who charges for it:** Todoist Pro, "Full reporting history"; the free plan has "1 week activity history".

### 25. "Who's shopping now"

- **What it does:** opening shopping mode puts "John is at Costco · 12 min" on that store's card for everyone; it clears when she leaves. With #19, the family can also get "John just started at Costco. Need anything?"
- **Who it helps:** the person at home who wants to add something in time; stops two people buying the same thing.
- **Why it fits:** uses the store records Shoppy already watches, at about 2 saves per trip.
- **Watch out for:** it shows where someone is, so let people turn it off. The label must expire on its own if the app is closed mid-trip.
- **Who charges for it:** FamilyWall Premium, "Locate family members and receive notifications for arrivals and departures", "44.99 USD / Year".

### 26. Repeating items

- **What it does:** "Repeat every week / 2 weeks / month" on an item. After it's bought, Shoppy puts it back on the list when it's due.
- **Who it helps:** staples like milk, eggs and atta; households with a steady routine.
- **Why it fits:** the family sets the rhythm, so it's predictable. No server: checked when someone opens the app.
- **Watch out for:** it overlaps #7. Items only come back when someone opens the app.
- **Who charges for it:** Any.do Premium, "Recurring tasks".

### 7. Restock suggestions learned from trips

- **What it does:** Shoppy notices how often each staple is bought and nudges when one is overdue: "Milk, usually every 5 days, last bought 7 days ago. Add?"
- **Who it helps:** households with a steady rhythm; the planner who forgets staples.
- **Why it fits:** learning from use is Shoppy's core idea, with no pantry typing.
- **Watch out for:** nothing to suggest until items have been bought a few times. Can feel naggy. Overlaps #26. It's the smarter form of the "Due again" chips removed on 2026-10-20.
- **Who charges for it:** Samsung Food+, "$6.99 per month or $59.99 per year", "Automated pantry food list"; Grolly Pro, "Automatic fridge and pantry tracking".

### 9. Saved sets with scaling ("Sambar ×2")

- **What it does:** save "Sambar", "Pav bhaji" or "Weekly basics" as a set of items with quantities. One tap adds them all, each to its usual store. "×2" doubles the quantities for guests.
- **Who it helps:** families who cook the same dishes, hosting, festival prep.
- **Why it fits:** one dish's ingredients are spread across three stores, and Shoppy sorts them automatically.
- **Watch out for:** drifting into a recipe app. Keep it a bundle of items. Sets load when opened, not through a fourth live connection.
- **Who charges for it:** AnyList Complete, "Recipe scaling"; Plan to Eat, "$49/ year"; Paprika (paid app).

### 18. Aisle order inside a store

- **What it does:** inside Costco, items are sorted by section (produce, dairy, frozen), learned from the order the shopper ticks them.
- **Who it helps:** the shopper in big stores, so they don't walk back.
- **Why it fits:** shopping mode is Shoppy's core, and learning from use is its approach.
- **Watch out for:** learning from tick order is noisy, and every store's layout differs. This reverses the 2026-10-19 decision to skip aisles (R8).
- **Who charges for it:** Paprika (paid app): "sort them by aisle"; Plan to Eat: "organized by store and aisle".

### 29. Running total and budget

- **What it does:** an optional price per item, a running total in shopping mode, and a monthly budget per store.
- **Who it helps:** budget-conscious families; comparing what each store costs each month.
- **Why it fits:** Costco runs add up fast, and Shoppy already groups by store.
- **Watch out for:** typing prices in the aisle slows shopping, and prices go out of date. Doc 01 says no prices for now, so update it.
- **Who charges for it:** AnyList Complete: "AnyList Complete is required to add prices to items", with per-store prices and a running total; FamilyWall Premium, "Track your Family expenses"; Grocery List: Budget App, "Yearly $79.99".

### 19. Notifications when the family changes the list

- **What it does:** a phone alert like "John added 3 items for Costco" or "John started shopping at Costco". Each person picks which alerts they get.
- **Who it helps:** the shopper already at the store; the person at home.
- **Why it fits:** the most direct fix for the problem in doc 01: one person adds something the other doesn't see in time.
- **Watch out for:**
  - Needs the paid plan, because the free plan has no server code ("Not applicable" on the Firebase pricing page).
  - On iPhone it works only in the Home Screen app, from iOS 16.4.
  - Too many alerts get annoying.
  - Cost should be close to $0: Cloud Messaging is "No-cost", Cloud Functions has "2M/month" free runs, and Cloud Functions can have a spend cap.
- **Who charges for it:** Cozi Gold, "Calendar Change Notifications", "$39".

### 32. Kitchen screen mode

- **What it does:** open Shoppy on an old tablet or phone stuck on the fridge. It shows a big, always-on list grouped by store, with an add button and mic, and no swipe-delete so nothing gets removed by accident.
- **Who it helps:** families who plan in the kitchen, elders, kids shouting "we're out of ketchup".
- **Why it fits:** Shoppy is a web app, so any old tablet works, and the keep-screen-on code already exists.
- **Watch out for:** each extra device receives every change, which uses a few more reads. The tablet needs its own signed-in account. A very old tablet's browser may be too old.
- **Who charges for it:** Skylight Plus, "$79/year", sold with its wall display ("Meal Planning", "Magic Import with Sidekick"). Which features are Plus-only isn't shown in the page text [Likely].

### 34. Comments on an item

- **What it does:** a short thread on an item: "Which brand?" "The blue tin." The row shows a comment count, and new comments show up in #3 and in #19 alerts.
- **Who it helps:** the shopper staring at six kinds of atta; families who now call mid-trip.
- **Why it fits:** keeps the question attached to the item, and costs less than photos.
- **Watch out for:** needs a new collection and a rules change, and comments must load on demand to stay within 3 live connections. Voice notes would need file storage, so the paid plan. It could turn into a chat app.
- **Who charges for it:** FamilyWall Premium, "audio and video messaging", "44.99 USD / Year".

### 35. Built-in AI helper (no copy and paste)

- **What it does:** type or say "sambar for 6" or "party for 20" inside Shoppy. The AI's answer goes straight into the paste preview, already sorted into stores.
- **Who it helps:** everyone who finds the "Use with AI" copy-paste round trip clumsy.
- **Why it fits:** Firebase AI Logic works on the free plan through Gemini's free tier ("This means your Firebase project is on the no-cost Spark pricing plan"). No server code needed.
- **Watch out for:**
  - Firebase's page gives no numbers for the free tier's limits, and every family shares them.
  - It adds a Firebase AI library to the app, size unknown, against the 300 KB budget.
  - The new package and turning on the Gemini API both need your OK under CLAUDE.md.
  - List text goes to Google's AI.
- **Who charges for it:** Grolly Pro, "Unlimited AI chats and healthy recommendations", "Pro Yearly $24.99"; Ohai, a paid app ("$9.99 per month" on its site, "$14.99" on its App Store listing).

### 42. "Hey Siri, add milk to Shoppy"

- **What it does:** an iPhone Shortcut, made once and shared as a link, asks "What do you need?" and opens Shoppy with that item ready to add.
- **Who it helps:** cooks with busy hands; elders who'd rather talk than type.
- **Why it fits:** it brings voice adding to the iPhone Home Screen app, where Shoppy's own mic doesn't work. Shoppy only has to read the item from the link it's opened with, so no data or rules change.
- **Watch out for:** each person installs the shortcut once. That Shortcuts can ask a question and open a link is from memory, not checked [Likely]. An Android equivalent isn't confirmed [Guessing].
- **Who charges for it:** the paid angle is weak. Amazon charges "$19.99 per month" for Alexa+ without Prime ("Alexa+ is free for Prime members"), but its announcement doesn't mention shopping lists.

## Sources

Checked on 2026-10-22:

- AnyList: [App Store listing](https://apps.apple.com/us/app/anylist-grocery-shopping-list/id522167641), [stores and filters](https://help.anylist.com/articles/anylist-feature-overview-stores-and-filters/), [item prices](https://help.anylist.com/articles/anylist-feature-overview-item-prices/)
- [Any.do pricing](https://www.any.do/pricing)
- [Cozi Gold](https://www.cozi.com/cozi-gold/)
- [FamilyWall on the App Store](https://apps.apple.com/app/id496889629)
- [KitchenPal on the App Store](https://apps.apple.com/us/app/-/id1084982489)
- [Todoist pricing](https://www.todoist.com/pricing)
- [Samsung Food+](https://samsungfood.com/food-plus/)
- [Grolly on the App Store](https://apps.apple.com/us/app/grolly-ai-grocery-list/id6752348537)
- [Grocery List: Budget App](https://apps.apple.com/app/id6741698303)
- [Paprika on the App Store](https://apps.apple.com/us/app/paprika-recipe-manager-3/id1303222628)
- [Firebase pricing](https://firebase.google.com/pricing)
- [WebKit: Web Push for Home Screen web apps](https://webkit.org/blog/13878/web-push-for-web-apps-on-ios-and-ipados/)
- [Skylight Plus](https://myskylight.com/products/calendar-skylight-plus)
- [Firebase AI Logic pricing](https://firebase.google.com/docs/ai-logic/pricing)
- [Alexa+ free with Prime (Amazon)](https://www.aboutamazon.com/news/devices/alexa-plus-available-free-prime-members-us)
- Ohai: [how it works](https://www.ohai.ai/how-it-works/), [App Store listing](https://apps.apple.com/app/id6477802468)

Plan to Eat's price comes from the research agent's notes in doc 08 and wasn't re-opened.
