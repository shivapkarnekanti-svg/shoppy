# PROGRESS

## Current milestone and step

**M5 built, verify passes, waiting for the user's OK.** Next: M6 (create `shoppy-winr`, deploy, App Check monitor, key restrictions, export/import, README runbooks, knip, SECURITY-REVIEW.md). M6 needs `firebase login` and asks before every irreversible step. Tools: Node 24.20, npm 11.19, Git 2.55, JDK 21, Firebase CLI 15.34.

## Last `npm run verify` result

Passed (M5): lint, typecheck, 91 unit tests, rules tests, 22 Playwright tests (2 viewports) on the emulators, build, JS 270.6 KB gz in total (budget 300; the login screen loads only 99 KB gz, Firestore and the list load after sign-in), `npm audit` 0 vulnerabilities.

M5 evidence:

- Sync between two contexts: add 160 ms, check 148 ms, edit 160 ms, delete 148 ms (limit 2000).
- Offline test (brief 9) passes: add, check, edit offline, close the tab, reopen offline (list back in about 0.4-0.7 s), go online, the other phone agrees.
- Duplicate merge: two people add milk, one offline, after sync one entry "× 2 + 1" on both phones.
- One check re-renders only that row (milk +2 renders, the 4 other rows +0).
- Counters (emulator, 5 adds + 1 check + 1 edit): 15 reads, 16 writes. Warm reopen: 0-1 reads.
- Lighthouse mobile, local build, login screen: Performance 99, Accessibility 100, Best Practices 100 (96 only because the debug App Check call fails on localhost), LCP 1.8 s, TBT 0-10 ms, CLS 0. Run again on the live site in M6.
- axe clean (both themes): login, list, items, shopping mode, offline banner, Android install notice, iPhone install hint.
- Screenshots: screenshots/pixel-*-{shop,offline,install-android,install-ios}-{light,dark}.png, pixel-390-merged-duplicate.png.

## Next 3 steps

1. Get the user's OK on M5, then `/clear`.
2. M6: ask before creating the Firebase project, then the Firestore location (propose us-west1), then deploy rules, then the site.
3. M6: check the composite index in `firestore.indexes.json` on the real project (the emulator does not enforce indexes), then Lighthouse on the live URL.

## Decisions made

- Admin: shiva.p.karnekanti@gmail.com, display name "Shiva". Family label: "Family". Second member (role member): "John", john@example.com. More members can be added at M6.
- App Check token lifetime: set to 1 day in the console at M6.
- Rules confirmed: an admin cannot delete their own member doc or change their own role. Entries are never hard-deleted (soft delete only), so "Done shopping" soft-deletes.

- Adding items via Claude: option 1 only (Claude drives the signed-in app in a browser; the user signs in, Claude never enters passwords). A script or admin import is not planned.

## Known issues

- Seed lists "bhendi" as an okra alias, but brief 7 says "bhendi" should only suggest okra. Tests cover both (exact with the seed, suggestion without the alias). Remove it from seed/seed.json if suggestion is wanted.
- Routing: quantity is stored apart from displayText ("a dozen eggs" shows "eggs × a dozen"). Entries added before M4 have itemId null; the badge override matches them by name.
- Add box is disabled while an "ask" or "did you mean" prompt is open (Cancel restores the text).

- JS is now 256.7 KB gz of the 300 budget (Firebase Auth + Firestore). Little headroom: M4/M5 must lazy-load Settings and avoid new deps.
- Family id comes from `VITE_FAMILY_ID` (default `family`). The allowlist is unreadable to new users, so the app tries role `member` then `admin` when creating the member doc and lets the rules decide.
- Delete is a button in the edit panel (swipe/long-press not done yet).
- e2e now runs via `firebase emulators:exec --only auth,firestore`; the app is built with `VITE_USE_EMULATORS=true` for it (App Check skipped).

- `overrides` in package.json forces `@grpc/grpc-js` ^1.14.6 (firebase 13 pins ~1.9, which has 5 high advisories). Node-only transport, not in the browser bundle. Revisit when firebase updates.
- TypeScript is 6.0.3, not 7.0.2: typescript-eslint 8.72 does not support 7 yet.
- `@axe-core/playwright` is MPL-2.0, approved by the user as a dev-only exception.
- Prettier also reformats the .md files, so CLAUDE.md sits at exactly 40 lines.
- npm warns about install scripts not yet covered by allowScripts (firebase util, protobufjs). Not blocking.
- Rules tests run via `vitest.rules.config.ts` (the main Vitest config only covers `src` and `scripts`).
- Rules cannot loop over lists, so alias length is checked per slot (20 slots). Each write also costs one extra read for the membership check.
- Rules stamp `createdAt`, `updatedAt` (= `request.time`), `addedBy` and `updatedBy` on every store/item/entry write, so the app must send `serverTimestamp()` and `updatedBy` on every update.
- The git pre-commit hook needs `git config core.hooksPath .githooks` on a fresh clone (already set here).
- ANTHROPIC_API_KEY is not set (good: Pro plan billing).

## Last commit and tag

feat: m5 realtime, offline, shopping mode, PWA and speed, tag m5-done

## M5 notes

- Entries listener is now the `or()` query: `deletedAt == null` AND (`checked == false` OR `checkedAt >= now - 30 days`). Needs the composite index in `firestore.indexes.json` (deletedAt, checkedAt). The emulator does not check indexes, so verify it in M6.
- `checkedAt` is written with the device clock (`Timestamp.now()`), not `serverTimestamp()`. Tested: with a server timestamp the checked row disappears while offline, because a pending server time does not match the `>=` filter.
- Duplicate merge only merges open entries for the same store and same name (case and plural insensitive) that were added by **different people**, so one person adding milk twice is left alone. It also merges two people adding the same thing while both are online. Oldest entry stays, quantities join as "2 + 1" (empty counts as 1), the rest are soft-deleted in a transaction. Skipped when the combined quantity would exceed 20 characters.
- Sign-in screens no longer load Firestore: `firebase.ts` (app, Auth) and `database.ts` (Firestore). `session.ts` loads `sessionResolve.ts` only for a verified user, and the list is a lazy chunk.
- Returning members: the member doc is read from the cache first, so the cached list shows at once, also offline. The server check runs behind it and only replaces the screen with "not allowed" (never with an error when offline).
- Dev counters (`src/dev/counters.ts`) run in `npm run dev` and the e2e build (`VITE_DEV_COUNTERS=true`); they compile away in the real build. Reads are an estimate (documents received from the server).
- Shopping mode: the "Shop" button in each store header on the list. Back button works (history entries). Only that store's items; "Any store" items are not in it.
- Not in M5 (nobody assigned them): the All | store filter row and "Recently bought" chips on the main list, swipe or long-press delete, the Settings screen (M6, with export/import and the allowlist).
- `npm run icons` regenerates the PNG icons from `public/icon.svg`.
- The "new version" notice (UpdateNotice) is built but has no automated test; try it by deploying twice in M6.
- Lighthouse was run with `npx lighthouse@13.5.0` (Apache-2.0), not installed in the project.
