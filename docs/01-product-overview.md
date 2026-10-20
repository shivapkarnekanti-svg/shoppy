# Shoppy product overview

| Field             | Value                                                                                                    |
| ----------------- | -------------------------------------------------------------------------------------------------------- |
| Title             | Shoppy product overview                                                                                  |
| Version           | 0.1 (draft)                                                                                              |
| Date              | 2026-10-20                                                                                               |
| Owner             | Alex Morgan                                                                                              |
| Status            | Draft for review                                                                                         |
| Audience          | Anyone, including non-technical readers                                                                  |
| Related documents | [UI/UX design brief](./02-ux-design-brief.md), [Beta test plan and tester guide](./03-beta-test-plan.md) |

## Change log

| Version | Date       | Author      | Change      |
| ------- | ---------- | ----------- | ----------- |
| 0.1     | 2026-10-20 | Alex Morgan | First draft |

## 1. One-sentence summary

Shoppy is a shared shopping list for your phone that sorts every item by the store you buy it at.

## 2. The problem

Most families shop at the same three or four stores. Milk comes from one store, bread from another, and okra from the Indian grocery. A single list mixes all of these together. In the store, you scroll past items you cannot buy there. You forget the one thing that store has. When two people share a list, each adds things the other never sees in time.

## 3. Who it is for

These personas are assumptions based on what the app supports today.

- **The planner.** Adds items during the week at home, often by typing or speaking quickly. Wants each item to land under the right store without thinking.
- **The shopper.** Stands in a store aisle with one hand free. Wants to see only what this store has to offer and tick items off.
- **The second family member.** Adds items from their own phone and expects the other person to see them within seconds.

## 4. How it works

1. Create an account with your email and confirm the email.
2. Create a family, or join one with an invite code from its admin.
3. Add items. Shoppy files each one under its store, or asks you once.
4. At a store, open that store's shopping mode and tick items off.
5. Tap "Done shopping" to clear what you bought.

## 5. Key features

- **One list per family.** Everyone in the family sees the same list on their own phone. Changes show up within a few seconds.
- **Sorted by store.** The home screen shows a card for each store with how many items are left to buy there.
- **Learns where you buy things.** Once you pick a store for an item, Shoppy remembers it for the whole family.
- **Quick adding.** Type "2 lbs rice" and Shoppy keeps the quantity apart from the name. Suggestions appear as you type. Add "@costco" at the end to pick the store yourself. Where the browser supports it, you can speak an item.
- **Shopping mode.** Shows one store's items in large rows. It can keep the screen on. It tells you when someone at home adds something for this store.
- **Finish a trip.** "Done shopping" clears the items you ticked. For each item you did not find, you choose to keep it, move it to another store, or remove it.
- **Works offline.** The list opens without a connection. Changes you make offline are sent when you are back online.
- **Your own stores.** Add, rename, color, reorder or hide stores.
- **Backup.** The family admin can download a copy of the list and restore it.
- **Light and dark look.** Follows your phone's setting.

## 6. Store routing explained

Routing is how Shoppy decides which store an item goes to. It does not use a fixed product database. It learns from your family.

- A new family starts with no stores. One tap on "Set up starter stores" adds Costco, Trader Joe's and an Indian store, plus a few starter items:
  - milk and eggs go to Costco
  - bread and cheese go to Trader Joe's
  - okra goes to the Indian store, and so do its other names: ladysfinger, lady finger, ladies finger, bhindi and bhendi
  - yogurt (also "dahi") has no store yet, so Shoppy asks
- When you add an item Shoppy has never seen, it asks which store. Your answer is remembered for everyone in your family.
- Shoppy ignores small differences. "Eggs" matches "egg", and "organic milk" matches "milk".
- If you make a typo, such as "eggz", Shoppy asks "Did you mean eggs?". It never files a guess without your tap.
- You can always change the store for one item on the list, or change what Shoppy remembers in Settings.

## 7. Sharing with your family

Each person belongs to one family at a time. The person who creates the family is its admin. The admin shares an invite code, and others type it in to join. The admin can make a new code, which stops the old one from working. Members can leave a family, and the admin can remove members. Any member can manage stores.

## 8. Where it works

Shoppy is a website, not an app-store app. Open it in Safari on iPhone or Chrome on Android. It also works in desktop browsers.

Tip: add Shoppy to your Home Screen. On iPhone, tap Share, then Add to Home Screen. On Android, tap the install button Shoppy shows. It then opens full screen like an app, and on iPhone it keeps you signed in more reliably.

## 9. What Shoppy is not, or not doing yet

- Not a native app, and not in the App Store or Google Play.
- No prices, budgets, coupons or store maps.
- No aisle sorting inside a store (decided against for now).
- No sharing between different families. Each family's list is private to its members.
- Not built yet: a filter to show one store on the home list, swipe to delete, deleting your account from inside the app, and a privacy policy page.

## 10. Privacy and cost

Shoppy is free to use. It stores your email, your name, your family's list and stores, and who added or ticked each item. It has no ads, analytics or trackers. Your data is stored with Google Firebase, the service Shoppy runs on. Only members of your family can see your family's list. Read the [privacy notice for testers](./03-beta-test-plan.md#13-privacy-notice-for-testers) for details.

## 11. Current status and what's next

Shoppy is live and in beta. It has passed checks on Android. iPhone checks are still to come. Next steps: stronger protection against fake sign-ups, and the beta described in the [beta test plan](./03-beta-test-plan.md). Launch dates and longer-term plans: [TO CONFIRM: roadmap and dates].

## 12. Glossary

| Term          | Meaning                                                                             |
| ------------- | ----------------------------------------------------------------------------------- |
| Family        | A group of people who share one list. Each person is in one family at a time.       |
| Member        | A person in a family.                                                               |
| Admin         | The member who created the family. Manages invite codes, members and backups.       |
| Invite code   | A 12-character code the admin shares so others can join the family.                 |
| List          | Everything your family needs to buy, across all stores.                             |
| Item          | A thing you buy, such as "milk". Shoppy remembers which store each item belongs to. |
| Store         | A shop your family uses, such as Costco.                                            |
| Routing       | How Shoppy decides which store an item goes to.                                     |
| Shopping mode | The screen for one store while you shop there.                                      |
| Trip          | One visit to a store, ended with "Done shopping".                                   |

## 13. Contact

support@shoppy.example.com
