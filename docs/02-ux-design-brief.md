# Shoppy UI/UX design brief

| Field             | Value                                                                                                   |
| ----------------- | ------------------------------------------------------------------------------------------------------- |
| Title             | Shoppy UI/UX design brief and feedback request                                                          |
| Version           | 0.2 (draft)                                                                                             |
| Date              | 2026-10-21                                                                                              |
| Owner             | Alex Morgan                                                                                             |
| Status            | Draft for review                                                                                        |
| Audience          | Professional UI/UX designer reviewing the built app                                                     |
| Related documents | [Product overview](./01-product-overview.md), [Beta test plan and tester guide](./03-beta-test-plan.md) |

## Change log

| Version | Date       | Author      | Change                                                                                                                                                                                                                                                                                                      |
| ------- | ---------- | ----------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 0.1     | 2026-10-20 | Alex Morgan | First draft                                                                                                                                                                                                                                                                                                 |
| 0.2     | 2026-10-21 | Alex Morgan | Brought up to date with the app as built on 2026-10-21: Google sign-in, welcome sheet, Settings hub with sub-pages, invite link and QR code, paste preview, Use with AI, tap to tick, swipe to delete with Undo strip, drag to reorder, quantity stepper, theme choice. Pain points and questions refreshed |

## 1. Purpose of this brief and the feedback I want

Nielsen Norman Group describes a design critique as "analyzing a design, and giving feedback on whether it meets its objectives". So here are the objectives. Please judge the built app against them.

1. A member can add an item in under 5 seconds, one-handed. [TO CONFIRM: target]
2. In a store, a shopper sees what to buy at that store at a glance, and can tick an item with one tap.
3. A new user understands within the first minute that items are sorted by store, and how to correct a wrong store.
4. Two family members can tell what the other changed, without extra screens.
5. The app meets WCAG 2.2 Level AA in light and dark themes.

This is the second review. A first review (the Shoppy_Redesign.pdf mockups) has already been built and deployed, and a UX test round (docs/04) led to a set of fixes and new gestures (tap to tick, swipe to delete, drag to reorder, paste a list) that are also live. Please review the app as it is now, on a real phone, and tell me what still falls short. The gestures have been tested in a desktop browser and by automated tests only; they have not yet been tried on an iPhone.

## 2. Product background

Shoppy is a shared shopping list for families who shop at a few regular stores. Each item is filed under its store. The app learns which store an item belongs to from the family's own choices. Read the [product overview](./01-product-overview.md) for the full picture and the glossary. This brief uses the same terms: family, member, admin, invite code, list, item, store, routing, shopping mode and trip.

Shoppy is a web app (an installable PWA) built by one developer. It runs on Google Firebase's free plan. It is open for anyone to sign up, but every person must create or join a family before they see a list.

## 3. Users and contexts of use

| Context                                        | What matters                                                                             |
| ---------------------------------------------- | ---------------------------------------------------------------------------------------- |
| Store aisle, one hand holding a basket or cart | Large tap targets, thumb reach, high contrast in bright light, screen kept on            |
| Poor signal inside a big store                 | The list opens offline; changes sync later; clear but quiet sync status                  |
| Quick add at home, often mid-task              | Fast typing, voice where supported, suggestions, no forced choices                       |
| Shared family use, two phones                  | Seeing who added what, and changes arriving while you shop                               |
| First visit from an invite                     | Open the link or scan the QR code, sign up (email or Google), join, without getting lost |

## 4. Design goals and success measures

Targets below are proposals. [TO CONFIRM: owner to approve each target]

| Goal                | Proposed measure                                                                                     |
| ------------------- | ---------------------------------------------------------------------------------------------------- |
| Fast add            | Known item added in under 5 seconds from opening the app                                             |
| Glanceable shopping | In shopping mode, the next item to buy is visible without scrolling on a 390 x 844 screen            |
| Clear routing       | 4 of 5 test users can move an item to another store without help                                     |
| Understandable sync | Users can say whether their change has been saved                                                    |
| Usability           | System Usability Scale (SUS) average above 68 in the beta ([beta test plan](./03-beta-test-plan.md)) |
| Accessibility       | No WCAG 2.2 AA failures found by the designer or by automated checks                                 |

## 5. Screen inventory

States: E = empty, L = loading, X = error, O = offline.

| #   | Screen                           | Purpose                            | Key actions                                                                                                                                                              | States present                   | File path                                               | Screenshot file name                       |
| --- | -------------------------------- | ---------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | -------------------------------- | ------------------------------------------------------- | ------------------------------------------ |
| 1   | Sign in                          | Return to your account             | Continue with Google, Sign in, Create account, Forgot password                                                                                                           | X                                | src/auth/AuthScreens.tsx                                | 01-sign-in.png                             |
| 2   | Create account                   | New account                        | Continue with Google, or name, email, password                                                                                                                           | X                                | src/auth/AuthScreens.tsx                                | 02-create-account.png                      |
| 3   | Reset password                   | Request a reset email              | Send link                                                                                                                                                                | X                                | src/auth/AuthScreens.tsx                                | 03-reset-password.png                      |
| 4   | Check your email                 | Verification gate                  | I've verified my email, Send the email again, Sign out                                                                                                                   | X                                | src/auth/AuthScreens.tsx                                | 04-check-email.png                         |
| 5   | Set up your family               | Onboarding choice                  | Create a family, Join with code                                                                                                                                          | -                                | src/onboarding/OnboardingScreen.tsx                     | 05-onboarding-choose.png                   |
| 6   | Create a family / Join with code | Onboarding form                    | Family name or invite code (filled in when you came from an invite link), Back                                                                                           | X                                | src/onboarding/OnboardingScreen.tsx                     | 06-onboarding-join.png                     |
| 7   | Home list                        | Whole list by store                | Add, open store card, tap row to tick, swipe to delete, hold and drag, dots button, avatar menu                                                                          | E (no stores, no items), L, X, O | src/list/ShoppingList.tsx                               | 07-home-list.png, 07-home-empty.png        |
| 8   | Add assist                       | Help while typing or speaking      | Suggestions, "Will add as" chips, mic                                                                                                                                    | -                                | src/list/AddAssist.tsx                                  | 08-add-assist.png                          |
| 9   | Store prompts                    | Ask which store, or "Did you mean" | Pick store, Any store, Cancel                                                                                                                                            | -                                | src/list/Prompts.tsx                                    | 09-ask-store.png, 09-did-you-mean.png      |
| 10  | Account menu                     | Menu behind the avatar             | Settings, Clear list, Sign out                                                                                                                                           | -                                | src/list/AccountMenu.tsx                                | 10-account-menu.png                        |
| 11  | Item sheet                       | Details of one item                | Quantity - and +, Move to store, Edit name and note (pencil)                                                                                                             | -                                | src/list/ItemSheet.tsx                                  | 11-item-sheet.png                          |
| 12  | Clear list dialog                | Confirm clearing everything        | Cancel, Clear                                                                                                                                                            | -                                | src/list/ClearListDialog.tsx                            | 12-clear-list.png                          |
| 13  | Shopping mode                    | One store while shopping           | Tick, Screen on, Done shopping, Back                                                                                                                                     | E, O                             | src/shopping/ShoppingMode.tsx                           | 13-shopping-mode.png                       |
| 14  | Finish trip sheet                | End a trip                         | Keep / Move / Remove per item, Finish trip, Keep shopping                                                                                                                | -                                | src/shopping/FinishSheet.tsx                            | 14-finish-trip.png                         |
| 15  | Settings hub                     | Grouped menu of settings           | Open People, Invite someone, Stores, Items the app remembers, Use with AI, Backup and restore; Theme (Light/Dark/System); Show the welcome again; Sign out; Leave family | -                                | src/settings/SettingsScreen.tsx                         | 15-settings-hub.png                        |
| 15a | Settings: Stores                 | Manage stores                      | Drag to reorder, tap a store to edit name, emoji, color, Hide or Restore, Add store                                                                                      | -                                | src/settings/StoresPage.tsx                             | 15-settings-stores.png                     |
| 16  | Settings: People                 | Who is in the family               | See members and roles, Remove member (admin); a note when someone has just joined                                                                                        | -                                | src/settings/PeoplePage.tsx                             | 16-settings-people.png                     |
| 16a | Settings: Invite someone         | Bring a person in (admin)          | Share invite, show QR code, Copy code, Regenerate                                                                                                                        | -                                | src/settings/InviteBlock.tsx, src/settings/InviteQr.tsx | 16-settings-invite.png                     |
| 16b | Settings: Use with AI            | Ready-made AI instruction          | Read the prompt (built from your stores), Copy prompt                                                                                                                    | -                                | src/settings/UseWithAi.tsx                              | 16-settings-ai.png                         |
| 16c | Settings: Backup and restore     | Download or restore a copy (admin) | Download a backup, Restore from backup (with preview)                                                                                                                    | -                                | src/settings/AdminPages.tsx                             | 16-settings-backup.png                     |
| 17  | Items the app remembers          | Fix routing memory                 | Change stores, add other names, merge                                                                                                                                    | E                                | src/items/ItemsScreen.tsx                               | 17-items.png                               |
| 18  | Install sheet                    | Add to Home Screen                 | iPhone steps, Android Install button, Not now                                                                                                                            | -                                | src/pwa/InstallPrompt.tsx                               | 18-install-ios.png, 18-install-android.png |
| 19  | Update notice                    | New version available              | Refresh                                                                                                                                                                  | -                                | src/pwa/UpdateNotice.tsx                                | 19-update-notice.png                       |
| 20  | Offline notice and sync pill     | Connection status                  | None                                                                                                                                                                     | O                                | src/list/ConnectionBanner.tsx                           | 20-offline.png                             |
| 21  | Can't connect                    | Error on first load                | Try again, Sign out                                                                                                                                                      | X                                | src/auth/AuthScreens.tsx                                | 21-cant-connect.png                        |
| 22  | Welcome sheet                    | Four tips, shown once              | Got it (reopen from Settings)                                                                                                                                            | -                                | src/welcome/Welcome.tsx                                 | 22-welcome.png                             |
| 23  | Paste preview                    | Check a pasted list before adding  | Change a line's store, Remove a line, Add all, Cancel                                                                                                                    | -                                | src/list/ListPreview.tsx                                | 23-paste-preview.png                       |
| 24  | Deleted strip                    | Undo a delete in place             | Undo (about 8 seconds)                                                                                                                                                   | -                                | src/list/EntryRow.tsx                                   | 24-deleted-strip.png                       |

There is no router. Screens switch on the account state (src/App.tsx) and on browser history entries.

## 6. User flows

### First-time sign-up to first list

```mermaid
flowchart TD
  A[Sign in screen] --> B[Create account: name, email, password, or Continue with Google]
  B --> C[Check your email screen; skipped for Google]
  C -->|Open link in email| D[Tap: I've verified my email]
  B -->|Google| E
  D --> E[Set up your family]
  E -->|Create a family| F[Enter family name]
  E -->|Join with code| G[Enter invite code]
  F --> H[Home list: no stores yet]
  G --> I[Home list with the family's items]
  H -->|Set up starter stores| J[Home list with Costco, Trader Joe's, Indian store]
```

### Add an item and route it to a store

```mermaid
flowchart TD
  A[Home list: type in the add bar] --> B{Item known to the family?}
  B -->|Exact name or other name| C[Filed under its store]
  B -->|Close typo| D[Did you mean ...?]
  D -->|Yes| C
  D -->|No| E[Ask: which store?]
  B -->|Unknown| E
  E -->|Pick a store| F[Filed there and remembered for the family]
  E -->|Any store| G[Filed under Any store]
  A -->|Ends with @store| C
```

### Shopping at a store and ticking items off

```mermaid
flowchart TD
  A[Home list] -->|Tap a store card| B[Shopping mode for that store]
  B --> C[Tap an item to tick it]
  C --> B
  B -->|Done shopping| D[Finish trip sheet]
  D -->|For each unbought item| E[Keep, move to another store, or remove]
  E --> F[Finish trip]
  F --> A
  D -->|Keep shopping| B
```

### Inviting and joining a family

```mermaid
flowchart TD
  A[Admin: avatar menu] --> B[Settings: Invite someone]
  B --> C[Share invite, show QR code, or copy code]
  C --> D[New person opens the link or scans the QR code, signs up, verifies email]
  D --> E[Join screen with the code already filled in]
  E --> F{Code valid?}
  F -->|Yes| G[Home list of that family; admin sees a joined note in Settings]
  F -->|No| H[Error: That invite code is not valid]
  H --> E
```

### Sign out and sign in again

```mermaid
flowchart TD
  A[Home list] --> B[Avatar menu]
  B --> C[Sign out]
  C --> D[Sign in screen]
  D -->|Email and password, or Continue with Google| E[Loading]
  E --> F[Home list, from the device cache first]
```

## 7. Current-state description

### Visual style (from src/styles.css)

- Fonts: the system font stack (system-ui, -apple-system, Segoe UI, Roboto). No web fonts.
- Corners: 16 px radius on cards and sheets.
- Light, dark or "System" (follows the phone), chosen in Settings and saved on the device. Both themes use these tokens:

| Token           | Light   | Dark    |
| --------------- | ------- | ------- |
| Background      | #ffffff | #111111 |
| Surface (cards) | #f4f5f6 | #1f1f1f |
| Text            | #1a1a1a | #f2f2f2 |
| Muted text      | #5c5c5c | #a8a8a8 |
| Lines           | #c9ccd0 | #3a3a3a |
| Accent (green)  | #1b7f4b | #4ade80 |
| Danger          | #b3261e | #ff8a80 |

- Store colors (8): blue, green, red, orange, purple, teal, pink, gray. Each has a light and dark value. Store icons are emoji chosen per store.
- Tap targets: most controls are 44 to 56 px tall. The header sync pill is 32 px tall but is a status label, not a button.

### Per screen

- **Sign-in screens.** A small "Shoppy" brand line, a heading, a "Continue with Google" button above the email form (on Sign in and Create account, not on Reset password), labelled fields, one green primary button, and text links to switch mode. Errors appear under the button.
- **Onboarding.** One short sentence, two buttons: "Create a family" (primary) and "Join with code" (secondary). Each opens a one-field form with Back. Someone who arrived through an invite link goes straight to the join form with the code filled in and the line "You have been invited. Check the code, then join."
- **Home list.** Header: green "Shoppy" title, a "Synced / Saving… / Offline" pill, and a round avatar button with your initial (a small dot appears when someone has just joined the family). Below: a summary such as "6 items · 2 stores", then a row of store cards ("3 to buy · Shop", or a dashed "Nothing yet" card; a store you just finished moves to the back). Then the list, grouped by store, with each group heading in the store color and a count. Rows are short and flat, with a check circle and the name on the left and the quantity on the right in muted text. Touching a row ticks it (it is struck through but stays in place). A dots button on the right opens the item sheet. Swiping a row left shows a red bin area; letting go deletes the row and leaves a "Deleted X · Undo" strip for about 8 seconds. Pressing and holding a row lifts it so it can be dragged to another position in the same store or onto another store group. Rows react to a press with a small ripple and spring. Items another member added in the last hour show their initial and "added 5m ago". A sticky add bar sits at the bottom: rounded input (the hint uses your own first store, for example "Add item, e.g. 2 atta @indian"), a mic button where supported, and a round green plus button. Pasting several lines opens the paste preview.
- **Empty states.** No stores: "No stores yet. Start with Costco, Trader Joe's and the Indian store." and a "Set up starter stores" button. No items: "Nothing on the list. Add your first item below."
- **Add assist.** While typing: matching items with their store and when they were last bought. A "Will add as · tap to change" preview with Qty, Item and Store chips. Voice: the mic understands phrases such as "add honey at Trader Joe", store names with small typos, number words, and several items in one sentence; if the mic cannot be used it explains why. The mic is hidden in the iPhone Home Screen app.
- **Paste preview.** A sheet titled like "Add 5 items?" listing each pasted line with a store menu and a remove button; a line that is already on the list has a checkbox to add it anyway. Text is shown as text only.
- **Item sheet.** Bottom sheet titled like "Palak in Costco", opened from the dots button. At the top a quantity stepper (- and +). A "Move to" list of stores, with the usual store tagged "Usually bought here", plus "Any store". A pencil opens "Edit name / note". There is no Delete button any more: delete by swiping the row.
- **Shopping mode.** Back button, store name and emoji kept together, a "Screen on" pill. "1 of 4 in cart" with a progress bar and an offline status. Large flat rows with a round check and no underline. Ticked rows stay in place, dimmed and struck through. A banner appears when another member adds to this store. A sticky "Done shopping" button.
- **Finish trip sheet.** "Finish Costco trip?", a count of items to clear, a choice per unbought item, then "Finish trip" or "Keep shopping".
- **Settings.** A hub of grouped rows, each opening a sub-page with a back button (the phone's back gesture also works). Family: People (with a count), and "Invite someone" for the admin. Lists: Stores (with a count), and "Items the app remembers" (with a count). App: Theme (a Light / Dark / System switch), "Use with AI", and "Show the welcome again". Data (admin only): "Backup & restore". Account: Sign out, and Leave family for members. A dot on a row marks something new, such as a member who just joined.
  - **People.** Every member sees the list of members with role; the admin can remove a member. A line announces "X joined".
  - **Invite someone (admin).** The invite code in groups of four, with Share invite, Show QR code, Copy and Regenerate, and a note that anyone with the code or link can join.
  - **Stores.** Drag to reorder (the order sets the store cards on Home), tap a store to edit its name, emoji (quick choices), color and Hide store or Restore, and "Add store".
  - **Use with AI.** A short intro, the prompt in a read-only block that names your active stores, a full-width "Copy prompt" button, and three numbered steps.
  - **Backup & restore.** "Download a backup" with the last date; "Restore from backup" with a preview of counts before anything is written.
- **Install sheet.** App icon, "Put Shoppy on your Home Screen", "Opens full screen and works offline", numbered iPhone steps or an Android Install button, and "Not now".
- **Welcome sheet.** Shown once after the first sign-in on a device: "Welcome to Shoppy" with four tips (tick things off, add items fast, shop one store, everyone stays in sync) and a "Got it" button.

Placeholders for the screenshots listed in section 13:

![Home list](./screenshots/07-home-list.png)
![Home list, no stores yet](./screenshots/07-home-empty.png)
![Add assist](./screenshots/08-add-assist.png)
![Item sheet](./screenshots/11-item-sheet.png)
![Shopping mode](./screenshots/13-shopping-mode.png)
![Finish trip](./screenshots/14-finish-trip.png)
![Settings hub](./screenshots/15-settings-hub.png)
![Settings, stores](./screenshots/15-settings-stores.png)
![Settings, invite](./screenshots/16-settings-invite.png)
![Paste preview](./screenshots/23-paste-preview.png)
![Install sheet on iPhone](./screenshots/18-install-ios.png)

## 8. Constraints

- **Platform.** Mobile web in Safari on iOS and Chrome on Android. No native app and no app-store distribution. It can be added to the Home Screen.
- **Free tier.** Firebase Spark plan. Avoid designs that need extra database reads per screen, such as live counts or presence on every row, history views that load old trips, or anything with image uploads (there is no file storage).
- **Accessibility target: WCAG 2.2 Level AA.**
  - SC 2.5.8 Target Size (Minimum): "The size of the target for pointer inputs is at least 24 by 24 CSS pixels, except when:" the target has enough spacing, an equivalent exists, it is inline in text, its size is set by the browser, or the size is essential.
  - Platform guidance: Apple's HIG says a button needs a hit region of at least 44 x 44 pt. Material Design suggests touch targets of at least 48 x 48 dp with 8 dp of space between them.
  - Recommendation: 44 to 48 px for primary actions, especially in shopping mode.
  - Also check: text contrast (SC 1.4.3, 4.5:1 for normal text), labels for every input, a visible focus indicator, and text resized to 200% without lost content.
- **Tech stack.** React and TypeScript with plain CSS and design tokens (src/styles.css plus one CSS file per feature). No UI framework, no component library, no web fonts, no icon set (icons are small inline SVGs; store icons are emoji). The JavaScript bundle is near its 300 KB budget, so new libraries (for example animation or drag-and-drop) are not an option.
- **Content.** User text is never shown as HTML. Item names are at most 80 characters, store names at most 30, family names at most 40.

## 9. Known UX pain points

| #   | Pain point                                                                                                                                                     | Source                                          |
| --- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------- |
| 1   | Unknown items always ask for a store once, which interrupts quick adding.                                                                                      | Observed in code (src/routing/route.ts)         |
| 2   | The add box is disabled while a "which store" or "did you mean" prompt is open.                                                                                | Observed in code (PROGRESS.md known issues)     |
| 3   | New families start with no stores; the starter stores are US- and Indian-grocery specific.                                                                     | Observed in code (seed/seed.json)               |
| 4   | Clear list and Finish trip have no Undo (only a single delete does).                                                                                           | Observed in code (src/list/ClearListDialog.tsx) |
| 5   | Leave, remove member and regenerate code use the browser's plain confirm dialog.                                                                               | Observed in code (src/settings)                 |
| 6   | No way to see one store's items on the home list except shopping mode.                                                                                         | Observed in code (not built)                    |
| 7   | Swipe, hold-and-drag and tap-to-tick are not discoverable except through the welcome tips; they work on touch only as built and are untested on a real iPhone. | Observed in code (src/list/EntryRow.tsx)        |
| 8   | On iPhone, the Home Screen app asks you to sign in again once after installing.                                                                                | Observed in code (install sheet note)           |
| 9   | The voice button appears only in some browsers, so the add bar looks different between phones.                                                                 | Observed in code (src/list/useVoice.ts)         |
| 10  | A row can be touched to tick, swiped, pressed and dragged, and has a dots button: the gestures may collide on small screens.                                   | Observed in code (EntryRow, useLongPressDrag)   |
| 11  | Google sign-in redirect fallback and account linking with an existing email account are untested.                                                              | PROGRESS.md                                     |
| 12  | Owner's own notes on pain points.                                                                                                                              | [TO CONFIRM: your notes]                        |

## 10. Questions for the designer

1. How should a row show which store an item was routed to, now that the per-row store badge is gone?
2. How should someone correct a wrong store with the fewest taps? Is the item sheet the right place?
3. Is grouping by store the best layout for the home list, or should the store cards act as a filter?
4. How should the "which store?" question look so it does not block the next item being typed?
5. What should the empty state teach a brand-new family about routing?
6. Should starter stores be offered at all, or should a family name its own stores first?
7. How should activity from other members be shown ("added 5m ago", banners) without clutter?
8. Is the "Synced / Saving / Offline" pill clear to non-technical users? What would you change?
9. Should "Add to Home Screen" be promoted more, and where? On iPhone it affects staying signed in.
10. Are the shopping mode rows and check targets easy to hit while walking, with one thumb?
11. Is "Done shopping" followed by the finish trip sheet clear, or does it feel like too many choices?
12. How should invite and join work for a non-technical relative? There is now an invite link and a QR code as well as a 12-character code: is that enough, and is the join screen clear?
13. Do the store colors work in both themes for people with color vision deficiency? Should another cue be added?
14. Is the Settings hub grouping (Family, Lists, App, Data, Account) where people would look for "Items the app remembers" and "Use with AI"?
15. What should replace the browser confirm dialogs for leaving a family or removing a member?
16. Are swipe to delete, press-and-hold to drag, and tap to tick easy to find and hard to trigger by accident? Is the Undo strip clear?
17. Does the paste preview make it obvious what will be added and what needs a decision?
18. Is "Continue with Google" placed and worded well next to the email form?
19. Is the "Use with AI" page clear enough that a non-technical person can use it?

## 11. How to give feedback

Please use this table. Severity follows NN/g's 3-point scale: High, Medium or Low.

| #   | Screen | Issue | Severity (High/Medium/Low) | Recommendation | Mockup/link |
| --- | ------ | ----- | -------------------------- | -------------- | ----------- |
| 1   |        |       |                            |                |             |

- Preferred format: annotated screenshots or a Figma link. [TO CONFIRM: which one]
- Deadline: [TO CONFIRM: date]
- Channel: design@shoppy.example.com

## 12. Deliverables

Expected:

- A prioritized findings list in the table above
- Annotated screenshots of the screens in section 5
- Optional: redesigned key screens (home list, add flow, shopping mode)

Out of scope unless agreed: brand identity, logo, marketing site, native app designs.

## 13. Screenshots to capture

Capture each screen in section 5 on:

- iPhone, Safari, 390 x 844 viewport, light and dark
- Android, Chrome, 412 x 915 viewport, light and dark

Save them in [docs/screenshots](./screenshots/README.md) using the file names in section 5, with a suffix for device and theme, for example `07-home-list-ios-dark.png`. Use a test family with made-up names and emails. Do not use screenshots that show real email addresses: two of the older images in `screenshots-for-designer/` (05 and 06) contain them.
