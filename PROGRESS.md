# PROGRESS

## Current milestone and step

**M6 is live; the phone checks are partly done. Not tagged yet.** The site is at https://shoppy-winr.web.app (Firebase project shoppy-winr, Spark plan). Everything Claude can check is done and recorded in SECURITY-REVIEW.md. M7 (review App Check metrics, then enforce) is about 2026-10-26.

Phone checklist (PHONE-TEST-CHECKLIST.md), as reported by the user on 2026-10-19:

- Android (done, passed): install, log in, use the list, restart the phone and open with no login screen. The user said "everything works" on Android.
- iPhone: NOT tested.
- Non-family account sees nothing: NOT done.
- Live export (Settings, Backup, Export list data): NOT done.
- Next-day open on each phone with no login screen: NOT done yet (needs 2026-10-20 or later).
- Two phones syncing within about 2 seconds on real phones, airplane-mode check on both: only Android was covered; not confirmed on two devices.

M6 acceptance also needs iPhone, so do not tag m6-done until the iPhone and next-day checks pass and the user approves.

Session note: this session reports model claude-sonnet-5-5 although the user asked for Opus for M6 part 2; the switch never took effect. Three commits carry a wrong "Claude Opus 5.5" trailer. Harmless, not rewritten.

## Last `npm run verify` result

Passed on the last code change (commit 9739c4a): lint, typecheck, 102 unit tests, 42 rules tests, 32 Playwright tests (2 viewports) on the emulators, build, JS 276.8 KB gz in total (budget 300), npm audit 0 vulnerabilities. Docs-only commits since then.

Live checks (2026-10-19, https://shoppy-winr.web.app): Lighthouse mobile Performance 100, Accessibility 100, Best Practices 100, LCP 1.4 s, TBT 0 ms, CLS 0 (before the App Check fix: 83 / 100 / 77). Headers all present (curl -I). Signed in, list loads, offline banner clears, "new version" notice works. First open of a day with no cached App Check token: token exchange at about 2.3 s, Firestore connected at about 2.7 s.

Older evidence (M5, emulator): sync between two contexts 132-160 ms; offline reopen 0.4-0.7 s; one check re-renders one row; typical session 15 reads and 16 writes; warm reopen 0-1 reads. Screenshots are in screenshots/ (gitignored).

## Next 3 steps (M6 part 2, use Opus)

1. Finish PHONE-TEST-CHECKLIST.md: (a) non-family account test and live export, both doable on a laptop; (b) iPhone install, login, restart, and the next-day check; (c) next-day open on Android. Report to Claude, which records each result here.
2. If all passes and the user approves: update SECURITY-REVIEW.md and this file, commit, tag m6-done. Do not git push (asks first; no remote yet).
3. M7 about 2026-10-26: App Check console, Apps / APIs tabs, look at verified vs unverified requests for Firestore and Authentication, then Enforce Firestore (and Authentication if offered). The runbook for undoing it is in the README. Also add John (README runbook "Add a family member") if not done.

## Decisions made

- Admin: shiva.p.karnekanti@gmail.com, display name "Shiva". Family label: "Family". Second member (role member): "John", john@example.com. More members can be added at M6.
- App Check token lifetime: set to 1 day in the console at M6.
- Rules confirmed: an admin cannot delete their own member doc or change their own role. Entries are never hard-deleted (soft delete only), so "Done shopping" soft-deletes.

- Adding items via Claude: option 1 only (Claude drives the signed-in app in a browser; the user signs in, Claude never enters passwords). A script or admin import is not planned.

## Known issues

- Offline banner: relies on includeMetadataChanges; if it ever shows while online again, look at src/data/useFamilyData.ts and src/list/ConnectionBanner.tsx (4 s grace).
- reCAPTCHA Enterprise free tier is 10,000 assessments a month; at a 1-day token the family uses a few hundred. Check before enforcing in M7.
- Two Shoppy tabs in one browser share one server connection (multi-tab cache), so network timings measured in a second tab look empty. Test timing with a single tab.
- The emulator does not enforce indexes and answers too fast to show cache-then-server ordering: always check the live site after a deploy.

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

Docs commits after bad57b3 (phone test checklist). Last milestone tag: m5-done. m6-done is not tagged yet. Nothing has been pushed (no remote).

## M6 part 2 notes (live deploy)

Cloud state, created with the user's OK each time:

- Firebase project shoppy-winr (display name "shoppy", number 987483700688), created by the user in the console (the CLI failed: Google Cloud terms not yet accepted). Analytics OFF (the web app config has no measurementId), Spark plan ("No-cost" shown in the console). No billing, no free-trial click, no Storage, no Functions.
- Firestore (default): Standard edition, native mode, us-west1. Rules and indexes deployed with firebase deploy --only firestore:rules,firestore:indexes. Two composite indexes on entries: (deletedAt, checkedAt) and (deletedAt, checked, checkedAt). The second was missing at first: the live app said "query requires an index" and the emulator cannot catch that.
- Web app "Shoppy" registered (app id 1:987483700688:web:f83cc663a3e167f0924dd5). Public config is in .env.local (gitignored, checked), template in .env.example.
- Authentication: Email/Password is the only provider; email enumeration protection on; sign-up enabled (the allowlist and rules gate the data). Sign-up first failed with CONFIGURATION_NOT_FOUND until Authentication was set up in the console.
- Bootstrap done by the user in the console: families/family and allowedEmails/shiva.p.karnekanti@gmail.com (admin). Admin account created and verified. Test items were added, and the starter stores exist.
- App Check: reCAPTCHA Enterprise key 6LfAPvctAAAAAN90Zzwd26sPEler6-Z1AGtHwJ_j (public; website type, domains shoppy-winr.web.app and shoppy-winr.firebaseapp.com, no checkbox, no AMP, no WAF). Registered for the web app ("Fraud Defense" in the console). Token lifetime 1 day (read in the console). Monitor mode: Firestore "Unenforced", Authentication "Monitoring" (100% verified, 0% unverified at the time).
- Google Cloud: Browser key restricted to Websites https://shoppy-winr.web.app/* and https://shoppy-winr.firebaseapp.com/* (no localhost on purpose); the API restriction is Firebase's default 25 APIs. Checked with curl: other referers and no referer get 403, ours pass. Identity Toolkit quotas lowered to 600 per minute and 120 per minute per user (user chose "looser"; defaults were 180,000 and 30,000). There is an auto-created firebase-adminsdk service account; no keys were created.
- Hosting deployed three times (initial, App Check load fix, Offline-banner fix). Headers verified live on /, sw.js, hashed assets, manifest. Hosting adds its own HSTS with preload.

Code changes made during part 2:

- startAppCheck() (src/firebase.ts, src/appCheck.ts): the reCAPTCHA script loads on the first touch, or at once when Firebase Auth has a saved session (hasSavedSession). Reason: loading it on every page view cost 1.8 s CPU and a third-party cookie (Lighthouse live 83 and 77).
- firebase.json: added "/" to the no-cache rules (it was cached for an hour).
- useFamilyData.ts: listeners use includeMetadataChanges: true, skipping the state copy when no document changed. Reason: on the live site the "Offline" banner stayed on although online. The emulator test (e2e/m6.spec.ts "reopening online with a saved list...") passes without the fix, so it does not prove it; the live site did.
- package.json scripts and playwright.config.ts pin the emulators and the e2e build to demo-shoppy with demo values, because .firebaserc now points at shoppy-winr and .env.local holds real values. Tests can never touch real data.
- .firebaserc default project is now shoppy-winr.

Windows and tooling notes:

- The Firebase CLI was not installed on the user's real machine (Claude's shell saw a different file view). Installed globally in the user's terminal: npm.cmd install -g firebase-tools@15.34.0 (MIT). PowerShell blocks .ps1 scripts, so use firebase.cmd and npm.cmd, for example: & "C:\Users\shiva\AppData\Roaming\npm\firebase.cmd" deploy --only hosting --project shoppy-winr. Login is stored by the CLI on the laptop; CLI usage reporting was declined.
- The user prefers Claude in Chrome (mcp__claude-in-chrome__*) over the built-in browser pane for browser work. Claude never types passwords; the user typed them in the Chrome tab. Changing security settings (API key restrictions, quotas) is done by the user; Claude reads the page and guides.
- Two tabs of Shoppy in one browser share one Firestore connection (multi-tab cache), so network timing in the second tab looks empty. Test timing with one tab.

Reviews and docs written: SECURITY-REVIEW.md (all of SPEC section 4; only "Partly done" items left: addedByName not bound to the writer, export/import admin-only is UI-only), README.md (setup steps, runbooks, troubleshooting), PHONE-TEST-CHECKLIST.md.

Not built (never assigned a milestone, still in the spec): the "All | store" filter row and "Recently bought" chips on the main list; swipe or long-press delete; emoji editing for stores. Worth deciding before calling the app finished.

## M6 part 1 notes

- Settings is a lazy chunk (`src/settings/`); the admin parts are a second lazy chunk (`AdminSection`), only loaded for admins. JS total 276.5 KB gz (budget 300).
- Header now has "Settings" and "Sign out". "Items & stores" moved into Settings. The Back button inside Settings/Items uses history.
- Admin-only is enforced in the UI and for the allowlist/members by the rules; the rules cannot tell an import from normal writes, so export/import being admin-only is UI-only (any member could write the same docs through normal rules anyway). Put this in SECURITY-REVIEW.md as "partly done" with that reason.
- Export (`src/backup/`): stores, items, all entries (including checked and deleted) as JSON, ISO times. Import validates every field against the rule limits, then updates existing docs and re-creates missing ones with the same ids; never deletes; `addedBy`/`createdAt` are re-stamped by the rules with the importer. Allowlist and members are not in the file.
- Removing a member in Settings also deletes their allowlist entry (otherwise the app would recreate their member doc on next load). Auth user still has to be disabled in the console (README runbook).
- Stores: add, rename, recolor, reorder (Move up/down), Remove (= archive) and Restore. Emoji is not editable (new stores get an empty emoji). The "All | store" filter row and "Recently bought" chips are still not built.
- `knip` run once with npx: removed unused exports/types and the `timeUntil` e2e helper. Left alone: `vitest.rules.config.ts` (used by `test:rules`) and the global `firebase` binary (false positives).
- New tests: `src/backup/backup.test.ts`, `e2e/m6.spec.ts` (member store management, export then restore of a soft-deleted and a hard-deleted entry, bad file refused, allowlist, member removal). axe clean on Settings in both themes.
- Last `npm run verify`: passed (lint, types, 100 unit tests, rules tests, 30 e2e tests across two viewports, build, size, audit 0 vulnerabilities).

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
- The "new version" notice (UpdateNotice) has no automated test; it was tried live in M6 (old build showed the notice, tapping Refresh loaded the new build).
- Lighthouse was run with `npx lighthouse@13.5.0` (Apache-2.0), not installed in the project.
