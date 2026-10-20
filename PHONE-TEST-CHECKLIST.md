# Phone test checklist (M6)

Site: https://shoppy-winr.web.app

Tick each box on a real iPhone and a real Android phone. Write down anything that surprises you
(a screenshot helps) and tell Claude.

## 0. Before you start (laptop, 2 minutes)

- [ ] Settings, Family, "Email to allow": add John (`john@example.com`), name
      John, role **member**. She will use this for her own phone later.

## 1. Install

iPhone (Safari only, not Chrome):

- [ ] Open the site in **Safari**.
- [ ] Tap Share, then **Add to Home Screen**, then Add. A Shoppy icon appears.
- [ ] Open Shoppy **from the home-screen icon**, not from Safari.

Android (Chrome):

- [ ] Open the site in Chrome.
- [ ] Tap **Install app** (in the app, or in the Chrome menu). A Shoppy icon appears.
- [ ] Open Shoppy from the icon.

## 2. Log in once

- [ ] Sign in (you) or Create account (a new person, after being allowed in step 0). New
      accounts get a verification email: tap the link, return to the app, tap "I've verified my
      email".
- [ ] You see the list within a few seconds. The "Offline" banner is **not** showing.

## 3. Use it

- [ ] Add an item (for example "bananas"). It appears at once under the right store.
- [ ] Check it off. It stays where it is; tap it again to uncheck.
- [ ] Tap **Shop** on a store: big rows, the screen stays on, ticked items stay in place (struck through).

## 4. Two phones at once

- [ ] With both phones open, add an item on phone A. It shows on phone B within about 2 seconds.

## 5. Offline

- [ ] Turn on airplane mode. The "Offline" banner appears. Add and check an item: the screen updates.
- [ ] Close the app completely, open it again (still in airplane mode): the list is still there.
- [ ] Turn airplane mode off. The banner goes away and the other phone shows your changes.

## 6. The important one: stays logged in

- [ ] Close the app completely (swipe it away).
- [ ] **Restart the phone.**
- [ ] Open Shoppy from the icon. The list appears with **no login screen**.
- [ ] **Next day:** open Shoppy again. Still **no login screen**.

Only these should ever show the login screen again: tapping Sign out, a changed or reset
password, the admin removing you, clearing the browser data, or deleting and re-adding the app.

## 7. Someone who is not family

- [ ] On a laptop or a private browser window, create an account with an email that is **not** on
      the allowed list (any spare email you can verify). After verifying, you see only "Not on the
      family list". No items, no stores.

## 8. Backup (admin, laptop)

- [ ] Settings, Backup, **Export list data (JSON)**: a file downloads.
- [ ] Optional: Import that same file. It says "Import done." and nothing is lost.

## Report

Tell Claude which boxes passed, and for any failure: which phone, which step, what you saw.
