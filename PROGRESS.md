# PROGRESS

## Current milestone and step

**M6 is live; the phone checks are partly done. Not tagged yet.** The site is at https://shoppy-winr.web.app (Firebase project shoppy-winr, Spark plan). Everything Claude can check is done and recorded in SECURITY-REVIEW.md. M7 (review App Check metrics, then enforce) is about 2026-10-26.

### 2026-10-24: filter adds, empty-card pill, welcome screen, iPhone Google fix (not pushed, not deployed)

- Filtered adds: while the home list is filtered to a store, typed/pasted/AI adds go there. An item already open at another store is moved to the chosen store and its quantity added (Undo restores both), never a second row. Placeholder reads "Add to <Store>, e.g. 2 milk"; an @tag add to another store toasts "Added to <Store>" (Undo, Change); the filter stays when its store has no rows (note and Show all).
- Empty store card tap: small "Add items first" pill on the card's top edge for 2.5 s plus a screen-reader status line; `.storecards` got 14px top padding.
- Login redesign: welcome screen (bag art, "Shoppy", tagline, Continue with Google, Continue with email, "No ads. No tracking."). The email form (sign in, create, reset) is a lazy bottom sheet (`src/auth/EmailSheet.tsx`). e2e `createAccount` taps Continue with email first.
- iPhone Google: service worker denylists `/__/`, CSP `frame-src` adds 'self', installed iOS app skips the pop-up for the redirect, new message for `auth/web-storage-unsupported`.
- Results: lint, typecheck, 300 unit tests pass. E2E (pixel-390, one worker) passed: ux, home-extras, drag, paste-list, ai-helper, smoke, google, delete-account, invite-link, multi-family, swipe-touch, m6, m5 (the m5 shopping-mode and google tests failed once on load, then passed alone). JS 295.6 KB gz of 300. Full `npm run verify` (rules, both viewports, audit) NOT run.
- User steps still open: set VITE_FIREBASE_AUTH_DOMAIN=shoppy-winr.web.app in .env.local; add https://shoppy-winr.web.app/__/auth/handler to the Google OAuth client's authorized redirect URIs (Google Cloud console); deploy (rules for Delete account first); then test Google sign-in on a real iPhone in Safari and in the installed app.

Phone checklist (PHONE-TEST-CHECKLIST.md), as reported by the user on 2026-10-19:

- Android (done, passed): install, log in, use the list, restart the phone and open with no login screen. The user said "everything works" on Android.
- iPhone: NOT tested.
- Non-family account sees nothing: NOT done.
- Live export (Settings, Backup, Export list data): NOT done.
- Next-day open on each phone with no login screen: NOT done yet (needs 2026-10-20 or later).
- Two phones syncing within about 2 seconds on real phones, airplane-mode check on both: only Android was covered; not confirmed on two devices.

M6 acceptance also needs iPhone, so do not tag m6-done until the iPhone and next-day checks pass and the user approves.

Session note: this session reports model claude-sonnet-5-5 although the user asked for Opus for M6 part 2; the switch never took effect. Three commits carry a wrong "Claude Opus 5.5" trailer. Harmless, not rewritten.

## Delete account (built on branch claude/delete-account-a6f2d4, 2026-10-22)

Settings, Account: Delete account. Member: re-auth, leave in one batch, `deleteUser`. Sole admin: re-auth, set family `dissolving`, wipe entries/items/stores, then member, users, invite, family in one batch, `deleteUser`. Rules changed in the repo (firestore.rules) and NOT deployed; deploy rules before hosting or the feature fails live. Not verified: real-phone Google re-auth, `deleteUser` on the live project.

## Google sign-in (Phase A): live 2026-10-21, phone checks pending

"Continue with Google" sits above the email form on Sign in and Create account (not Reset password). Popup first, redirect fallback on `auth/popup-blocked`; the resolver is passed per call (`src/auth/google.ts`, loaded on click), `initializeAuth` is unchanged. No change to session.ts, sessionResolve.ts or firestore.rules. Tests: unit (button, error mapping) and `e2e/google.spec.ts` (Auth emulator fake Google popup, axe in both themes). JS 258.4 to 263.2 KB gz (+4.8). CSP unchanged (script-src apis.google.com, frame-src *.firebaseapp.com, COOP same-origin-allow-popups already fit); only a real run on the live site can confirm it. Google provider enabled in the console and hosting deployed by the user on 2026-10-21; popup sign-in confirmed in a desktop browser. Not yet checked: redirect fallback, installed Android app, account linking with an existing password account.

## Requirements 001-006: built, phone checks pending (2026-10-20)

Plan: requirements/BUILD-PLAN.md. T1-T7 done and committed (feat(ui): paste a list, long-press drag, shorter rows, Use with AI). Status in requirements/README.md is "Built, phone checks pending". Not pushed, not deployed.

- T7 results: lint, typecheck, 201 unit, 61 rules clean. E2E (2 viewports) green spec by spec; a full run on this slow PC hit 30 s timeouts in unrelated specs (m6, r4, r9, smoke) that all pass when re-run with --workers=1 (load flake, not code). Build: JS 299.6 KB gz of 300, so only 0.4 KB headroom: the next feature must cut something first.
- Fixes in T7: row-height CSS was also shrinking shop-mode check targets (now scoped to the .group selector); ListPreview chunk is preloaded with ItemSheet so paste works offline; e2e selectors (emoji in store names, two Copy buttons, strict toast text, Not now prompt, wait for stores before @costco).
- Row heights (e2e in Chromium, 390 and 412 px): plain row 40 px (was 56 by CSS), check target 44 x 40. The built-in browser pane measurement was not done (needs emulators plus sign-in); the e2e numbers stand in.
- Open for the user on phones: Android and iPhone long-press feel, tap accuracy on shorter rows, a real answer from Claude, Gemini and ChatGPT pasted into the add box, 200% text size. Untested: rows with note or added-by wrapping at 200%.

## UX fixes (U1): done 2026-10-20 (waves 1-3)

Spec: docs/05-ux-fixes-technical-design.md. Run prompt: docs/06-ux-fixes-run-prompt.md. Not deployed, not pushed.

- [x] T1-T5 (foundation, logic, home list, shopping mode, settings and chrome) in commit d7f2d8d.
- [x] T6 integration: e2e specs updated for the new UI (×N quantities, row-level "Where do you buy" groups, merges on repeat adds, spaced invite codes, no delete in shopping mode), new e2e/ux.spec.ts (10 tests, findings #1, 2, 5, 6, 7, 9-13, 16, 25, 26, axe in both themes). e2e axe helper freezes transitions first.
- Fixes found in T6: the faded sync pill is now visibility:hidden (axe contrast); Forget button aria-label is "Forget this item: <name>"; flaky ShoppingMode banner unit test made time-safe.
- verify green: 166 unit, 61 rules, 72 e2e (2 viewports), JS 293.8 KB gz of 300, audit 0 vulnerabilities.
- Not done: the manual browser-pane screenshots (home with a routed row, finish sheet); old .confirm-* CSS still in styles.css.
- Still untested on phones (TDD section 12): airplane-mode trip, iPhone Safari and Android in both themes, iPhone switch haptic, :active press on iPhone, voice add, banner batching with a second phone, new-user onboarding timing, VoiceOver/TalkBack and 200% text, store drag reorder, backup and restore, install and update notices.
- DEPLOYED 2026-10-20 (user said yes): hosting only to https://shoppy-winr.web.app, no rules change. Phone checks above still open.

## Last `npm run verify` result

Passed after removing the legacy migration rule (2026-10-20): lint, typecheck, 123 unit tests, 61 rules tests, 52 Playwright tests (2 viewports) on the emulators, build, JS 288.1 KB gz in total (budget 300), npm audit 0 vulnerabilities.

Earlier, on R2: lint, typecheck, 103 unit tests, rules tests, Playwright (2 viewports) on the emulators, build, JS 277.5 KB gz in total (budget 300), npm audit 0 vulnerabilities.

Live checks (2026-10-19, https://shoppy-winr.web.app): Lighthouse mobile Performance 100, Accessibility 100, Best Practices 100, LCP 1.4 s, TBT 0 ms, CLS 0 (before the App Check fix: 83 / 100 / 77). Headers all present (curl -I). Signed in, list loads, offline banner clears, "new version" notice works. First open of a day with no cached App Check token: token exchange at about 2.3 s, Firestore connected at about 2.7 s.

Older evidence (M5, emulator): sync between two contexts 132-160 ms; offline reopen 0.4-0.7 s; one check re-renders one row; typical session 15 reads and 16 writes; warm reopen 0-1 reads. Screenshots are in screenshots/ (gitignored).

## Next 3 steps (M6 part 2, use Opus)

1. Finish PHONE-TEST-CHECKLIST.md: (a) non-family account test and live export, both doable on a laptop; (b) iPhone install, login, restart, and the next-day check; (c) next-day open on Android. Report to Claude, which records each result here.
2. If all passes and the user approves: update SECURITY-REVIEW.md and this file, commit, tag m6-done. Do not git push (asks first; no remote yet).
3. M7 about 2026-10-26: App Check console, Apps / APIs tabs, look at verified vs unverified requests for Firestore and Authentication, then Enforce Firestore (and Authentication if offered). The runbook for undoing it is in the README. Also add John (README runbook "Add a family member") if not done.

## Redesign plan (R1-R9, from the designer's Shoppy_Redesign.pdf, added 2026-10-19)

The PDF has 8 dark-theme phone mockups. They are saved one per screen in `design/mockups/` (1-home, 2-add, 3-item-sheet, 4-shop, 5-finish-trip, 6-settings-stores, 7-settings-family, 8-install-ios). Never re-read the PDF; the specs below replace it. Can run alongside the M6 phone checks (those are the user's tasks).

### How to run each phase (keeps token use low)

- One phase per session. Start with `/clear`, then: "Read PROGRESS.md, do phase Rn." Read only the files listed for that phase, and view only that phase's mockup (one image).
- Model: Sonnet for everything, R5 included (user decision 2026-10-19, to save tokens).
- Check in the built-in browser pane (not Claude in Chrome): `npm run emulators` + dev build with `VITE_USE_EMULATORS=true`, never the real project. Read with `read_page`/`get_page_text`; take one screenshot per phase at 390 px, `scale: 0.5`.
- While working: `npm test` and only the e2e spec you touched (`npx playwright test e2e/<spec> --project=<one>` inside `firebase emulators:exec`). Full `npm run verify` once, before the commit.
- Keep existing accessible names ("Settings", "Sign out", "Shop", "Done shopping", "Undo", ...) so e2e selectors keep working; add an alias label rather than renaming.
- No new npm packages (JS is 276.8 of 300 KB gz). New screens and sheets stay lazy. Light theme must still work (tokens for both); mockups only show dark.
- End of each phase: verify, commit `feat(ui): Rn ...`, tick it here, write the next phase's status in 1-2 lines.

### Phases

- [x] **R1 Look and header** (done 2026-10-19; header pill, avatar menu `list/AccountMenu.tsx`, tokens; e2e uses `openSettings` helper in e2e/helpers.ts; "Syncing…" text is now "Saving…") (styles.css, App.tsx, list/ConnectionBanner.tsx). Design tokens: near-black background, card surfaces, green accent, 16 px radius cards, store colors as accent tokens (blue/orange/red...). Header: green "Shoppy" title, "Synced / Offline / Saving" pill (reuse the connection state), round avatar button with the user's initial that opens a small menu (Settings, Sign out). Mockup 1 top.
- [x] **R2 Home list** (done 2026-10-19; store cards and summary in ShoppingList.tsx, sticky `.addbar`, `summarize`/`inStoreOrder` in data/group.ts, `within` in time.ts; the mic button was left to R3, so the bar has input + green + only; per-row store badge removed: change a row's store in its edit panel, which still asks "Always buy X at Y?" until R4's item sheet; "Shop at <store>" is now the store card, not a header link; quantity shows without "×") (list/ShoppingList.tsx, list/EntryRow.tsx, data/group.ts). Summary line "6 items · 2 stores". Horizontal row of store cards: store emoji (the existing field; no icon set), name, "3 to buy · Shop" (tap opens shopping mode), empty store as a dashed card "Nothing yet". Store group headers in the store color with a count. Rows: name left, quantity right in muted text; for items another member added in the last hour, a small initial avatar + "added 5m ago". Sticky bottom add bar: rounded input (placeholder "Add item, e.g. 2 atta @indian"), mic button, round green + button. Mockup 1.
- [x] **R3 Add flow** (done 2026-10-19; `@store` parsing in routing/parse.ts (prefix of the store name or a word, first store in family order wins, unmatched `@xyz` stays in the text); suggestions and due-again ranking in data/suggest.ts (no new reads); `list/AddAssist.tsx` holds the Suggestions, "Will add as" preview and "Due again" chips; `list/useVoice.ts` mic, hidden when unsupported; the preview store chip can pick a store or "Any store"; `.storecards` is now a focusable group (axe: scrollable-region-focusable when all cards were empty); e2e/r3.spec.ts) (list/ShoppingList.tsx, list/Prompts.tsx, routing/route.ts + match.ts, new list/useVoice.ts). Suggestions under the input while typing: item name + "Costco · bought 6 days ago" (from checked entries in the 30-day window, no new reads). A "Will add as · tap to change" preview with chips Qty / Item / Store, each tappable. `@store` suffix picks the store (prefix match on store name). Enter adds and keeps focus. Mic uses the browser Web Speech API (`webkitSpeechRecognition`), hidden when not supported. "Due again" chips above the bar = items bought in the last 30 days that are not on the list now, most frequent first, max 3 (this is the old "Recently bought chips" gap). Unit tests for `@store` parsing and the due-again ranking. Mockups 1 (bottom) and 2.
- [x] **R4 Item sheet** (done 2026-10-19; a449588 + test fix 166dd1e, merged into main; verify green on the merge; the e2e race was `@costco` typed before the stores loaded, fixed by waiting for the Costco store card; new files list/ItemSheet.tsx, itemSheet.css, e2e/r4.spec.ts) (list/EntryRow.tsx, new list/ItemSheet.tsx). Tap a row opens a bottom sheet: title "Palak in Costco"; "Move to" list of stores with the item's primary store tagged "Usually bought here", plus "Any store"; "Edit name / qty"; "Delete" with the existing 5 s Undo, no confirm. Replaces the inline edit panel. Mockup 3.
- [x] **R5 Shopping mode + finish trip** (done 2026-10-19; 5daa1f2, merged into main; verify green on the merge, covering its e2e and axe checks; new shopping/FinishSheet.tsx, finishTrip.ts + test, shopping.css) (shopping/ShoppingMode.tsx, useWakeLock.ts, data/actions.ts). Back button, store name with icon, "Screen on" toggle (existing wake lock) as a pill. "1 of 4 in cart" + progress bar + "Saved offline" status. Banner when another member adds to this store while you shop ("John added Olive oil · just now", from the entries listener, no new reads). Big card rows with a round check; checked rows move to "In cart · N" with strikethrough. Sticky "Done shopping" opens a sheet: "Finish Costco trip?", "3 items in cart will be cleared", for each unbought item choose Keep for next trip / Move to other store / Remove; buttons Finish trip / Keep shopping; one batch write, existing Undo. No aisle sections (R8 skipped). Mockups 4 and 5.
- [x] **R6 Settings** (done 2026-10-19; 414781d, merged; new settings/StoresTab.tsx, settings.css, backup/lastBackup.ts + test) (settings/SettingsScreen.tsx, settings/AdminSection.tsx, items/ItemsScreen.tsx). Two tabs: Stores | Family & account. Stores: drag to reorder with pointer events (keep Move up/down as the keyboard fallback, no dnd library), tap a store to expand Name / Color / Hide store (= archive), "Add store", row "Items the app remembers · 42" opening the Items screen. Family: member rows with initial avatar and role; allowlisted emails without a member doc show "Invited · not joined yet"; "Share invite link" uses `navigator.share` with the site URL (fallback: copy), "Invite by email instead" is a `mailto:` link; Backup: "Download a backup" with "Last: <date>" (localStorage, per device), "Restore from backup" shows a preview of counts before writing; Account: Sign out. Emoji editing for stores goes here too. Mockups 6 and 7.
- [x] **R7 Install sheet** (done 2026-10-19; a081670, merged; new pwa/install.css) (pwa/InstallPrompt.tsx). Bottom sheet: app icon, "Put Shoppy on your Home Screen", "Opens full screen and works offline", numbered steps (iOS: Share, Add to Home Screen, Add; Android: native prompt button), "Not now". Mockup 8.
- [x] **R8 Aisles: skipped** (user, 2026-10-19). No schema or rules change in the redesign.
- [x] **R9 Finish**: `npm run verify`, axe on every new screen in both themes, screenshots at 390 px light/dark into screenshots/, Lighthouse once, bundle under 300 KB. Ask, then deploy hosting only (no rules change), then a quick check on the Android phone. Tag `redesign-done`. **Partly done 2026-10-19 (see R9 status below): everything Claude can check passes; deploy, phone check and tag are waiting on the user.**

Done so far: R1, R2, R3. R3 is committed as c44b078 on main (verify passed: 109 unit tests, 34 e2e on both viewports, JS 279.4 of 300 KB gz, 0 vulnerabilities). Not looked at by hand in a browser or on a phone.

**R9 status (2026-10-19): verify green on main (120 unit, 42 rules, 38 e2e on both phone sizes, build 285.2 of 300 KB gz, 0 vulnerabilities). New e2e/r9.spec.ts runs axe in light and dark on the populated home list and the open avatar menu; every other new screen (list preview, item sheet and its edit view, shopping mode, finish-trip sheet, settings member and admin, items, both install sheets, login, offline) was already covered by existing specs, so axe is clean on all of them in both themes. Screenshots at 390 and 412 px, light and dark, are in screenshots/ (home viewed by hand, no problems). Lighthouse (npx lighthouse@13.5.0 on the local build, login screen): Performance 99, Accessibility 100, Best Practices 100, SEO 82 (private app, ignored), LCP 1.8 s, TBT 0, CLS 0; saved as screenshots/lighthouse-r9-local.json. Line endings: this checkout has autocrlf=true, so merged files had CRLF and failed prettier; `npx prettier --write .` fixed it (no content change). DEPLOYED 2026-10-20 (user said yes): `firebase deploy --only hosting` to https://shoppy-winr.web.app, no rules change; live build has the real project config. Live Lighthouse (login screen): Performance 100, Accessibility 100, Best Practices 100, LCP 1.5 s, TBT 0, CLS 0 (screenshots/lighthouse-r9-live.json). Android phone check passed (user, 2026-10-20). Tagged `redesign-done`.**

**Status (2026-10-19, late): R4 to R7 are DONE and merged into main (`--no-ff`, no conflicts; main worktree is `%TEMP%\shoppy-main`; nothing pushed). Branch commits: R4 a449588 + 166dd1e, R5 5daa1f2, R6 414781d, R7 a081670. Verify on the merge is green: 120 unit, 42 rules, 36 e2e on both phone sizes, build 285.1 of 300 KB gz, 0 vulnerabilities. Two fixes came out of the merge verify: e2e/r4.spec.ts waits for the stores before typing `@costco`, and playwright.config.ts now sets `reducedMotion: 'reduce'` (326c02e) so axe does not sample a sheet or scrim mid-fade (contrast read 4.46 instead of 4.5 on the R4 and R7 sheets). In the new worktree run prettier as `npx prettier --check --end-of-line auto .` (a CRLF checkout makes plain `prettier --check` fail on every file, a worktree artifact, not code). Nobody has looked at any redesign screen by hand in a browser or on the phone yet. NEXT: R9 Finish (axe on every new screen in both themes, screenshots at 390 px light/dark, Lighthouse once, bundle under 300 KB, ask before deploy hosting only, check on the Android phone, tag `redesign-done`). Uncommitted PROGRESS.md notes sit in the shoppy, shoppy-r4 and shoppy-r5 worktrees; this file is the record.**

Next: R4 to R7 run in parallel (decided 2026-10-19; they touch different files). Three Sonnet sessions, each in its own worktree cut from main. The full briefs are in `design/PARALLEL-BRIEFS.md`. To start one: open a new Claude Code session on Sonnet in its own worktree and say "Read design/PARALLEL-BRIEFS.md, the Shared rules and the section for R4 (or R5, or R6+R7), then do it." (Cards for these may still sit in the old session; either way works, but start each only once.)

- R4 Item sheet: src/list/EntryRow.tsx, new src/list/ItemSheet.tsx, ShoppingList.tsx (replaces the inline edit panel and the "Always buy X at Y?" prompt `offerAlways`/`RowUi`). Owns src/list.
- R5 Shopping mode and finish trip: src/shopping/*, src/data/actions.ts. Do not touch src/list (a tiny change in ShoppingList.tsx only if unavoidable, and say so).
- R6 Settings, then R7 Install sheet (two commits, one session): src/settings, src/items, src/backup, src/pwa/InstallPrompt.tsx.

Rules for all three: no new npm packages; new CSS goes in a new file next to the component (itemSheet.css, shopping.css, settings.css, install.css), not in src/styles.css; do not edit PROGRESS.md (the main session records results); run `npm ci` first in a fresh worktree; commit on their own branch, no push. The emulators and Playwright use fixed ports, so run e2e or verify only inside this lock (Git Bash): `until mkdir "$TEMP/shoppy-e2e.lock" 2>/dev/null; do sleep 10; done; (npm run verify); rmdir "$TEMP/shoppy-e2e.lock"`.

After the three finish (a session note arrives, or ask each for its final message): merge the three branches into main one at a time with `git merge --no-ff refs/heads/<branch>` (ask the user first; branch names are in each session's note), fix any conflict (likely only ShoppingList.tsx, e2e specs, PROGRESS.md), run the full `npm run verify` once, tick R4 to R7 here, then do R9 (Finish). Nothing is pushed (no remote).

Tools note: `python` is not found in the shell because the Windows Store shortcuts in WindowsApps come before the real Python 3.14.7 (%LOCALAPPDATA%/Python/bin) in PATH. Fix: Settings, Apps, Advanced app settings, App execution aliases, turn off the python.exe and python3.exe entries. Shoppy does not need Python (use node for scripted edits).

The mic uses the browser's speech service (Chrome sends the audio to Google), only on tap.

### Redesign decisions (user, 2026-10-19)

1. R8 aisles: skipped. Shopping mode has no aisle sections.
2. Store icons: the existing emoji field (R6 adds emoji editing).
3. Mic: shown only where the browser supports speech recognition; hidden elsewhere.

## Decisions made

- Admin: shiva.p.karnekanti@gmail.com, display name "Shiva". Family label: "Family". Second member (role member): "John", john@example.com. More members can be added at M6.
- App Check token lifetime: set to 1 day in the console at M6.
- Rules confirmed: an admin cannot delete their own member doc or change their own role. Entries are never hard-deleted (soft delete only), so "Done shopping" soft-deletes.

- Adding items via Claude: option 1 only (Claude drives the signed-in app in a browser; the user signs in, Claude never enters passwords). A script or admin import is not planned.

## UX round 2 (doc 07), branch `ux2`, started 2026-10-22

Scope: H1, H2, M1-M4, L1-L6, F2, F6 (user decisions in the round prompt). Tracks A shop-rows, B item-sheet, C chrome-settings, D store-guess. They run one at a time: four at once ran out of memory on the 8 GB PC. Archiving a worktree session wipes its uncommitted edits, so back up first (`D:\dev\shoppy-backup\`).

- [x] L6 docs 02 and 03.
- [x] Track C merged: M2 offline notice in flow, L2 store red, L4 Leave family sheet, L5/F6 voice language, M3a welcome tip. Typecheck, `npx eslint src e2e` and 229 unit tests pass.
- [x] Track D merged: F2 store guess (guessStore + highlighted chip). 233 unit tests pass.
- [x] Track A merged: H1 Any store in shopping mode, M4 aria-describedby, M3b swipe hint. L1 half done (summaryLine() in group.ts; ShoppingList.tsx must call it, assigned to track B). 236 unit tests pass.
- [x] Track B merged: H2 Delete button, M1 Move up and down, L3 header title on Settings, M3c "Filed under" toast, L1 hookup (summaryLine). 236 unit tests pass.
- [x] Full `npm run verify` passes (2026-10-22): lint, typecheck, 240 unit (33 files), 61 rules, 138 e2e (both phone sizes), build, audit 0 vulnerabilities. JS 271.0 KB gz of the 300 KB budget. Three e2e specs needed test-only fixes (m6 and store-guess waited on the wrong element; see the commits). Lint still warns on useCallback in src/list/useVoice.ts (older, not from this round).
- [x] ux2 merged into main (c711d4f, --no-ff), pushed to origin, and hosting deployed to https://shoppy-winr.web.app on 2026-10-22 (user said yes; hosting only, no rules change). Built with the real .env.local. Phone checks below are still open.
- Still needs a real phone: VoiceOver/TalkBack for the Delete button and Move up/down, Any store at two stores, the offline notice in the header, voice languages (L5/F6).
- Note: `npm run lint` fails while worktrees sit under `.claude/worktrees` (eslint reads their tsconfigs). Use `npx eslint src e2e`, or remove the worktrees first.

## Guided tour and country store setup (2026-10-22)

Not committed, not deployed. `src/welcome/Welcome.tsx` is now a 5-step spotlight tour on the real controls (add bar, store cards, a row, avatar menu; centered card when a target is missing). First run of a new family shows `src/onboarding/StoreSetup.tsx`: country dropdown (US, Canada, India, remembered per device) and tick-boxes of chains from `onboarding/chains.ts`; `seedStarterStores(actor, chains)` writes them. The button is still named "Set up starter stores" and US defaults are Costco, Trader Joe's, Indian store, so the other e2e specs are unchanged. Checked: typecheck, eslint, 240 unit, e2e welcome/smoke/r9 on pixel-390 (axe both themes on the tour). Not yet: full verify, bundle size, a look on a phone.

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

Last commit: c44b078 feat(ui): R3 add flow (after R2 782cff0, R1 13dc2b4, docs 25907d7). Last milestone tag: m5-done. m6-done is not tagged yet. Nothing has been pushed (no remote).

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
- From 2026-10-19 the user wants the built-in browser pane (mcp__Claude_Browser__*) for browser work because it uses fewer tokens; use Claude in Chrome only for real sign-ins in the user's own Chrome. Claude never types passwords; the user typed them in the Chrome tab. Changing security settings (API key restrictions, quotas) is done by the user; Claude reads the page and guides.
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

## List order and Clear list (2026-10-20)

- Home list: entries stay oldest first, checked or not (`groupEntries` no longer puts checked rows last), so ticking an item never moves it. Shopping mode now also keeps one list in the same order (see below).
- Account menu has "Clear list" (any member, list view only). A confirm dialog (`ClearListDialog`, Cancel focused) then `clearEntries` soft-deletes every entry in batches of 500; no Undo any more (removed 2026-10-20). Nothing is hard-deleted.
- Tests: `group.test.ts`, `ClearListDialog.test.tsx`, `e2e/clear-list.spec.ts`. `npm run verify` passed. Not committed or deployed.

## Shop mode simplification (2026-10-20)

- Shop mode: no Undo toasts for check or delete; ticked items stay in place (one list, oldest first, dimmed and struck through) instead of moving to an "In cart" section. Progress bar and "Done shopping" are unchanged.
- Removed Undo from Finish trip (`writeTrip(actor, trip)`, `tripSummary` and `TripPlan.removed` gone, `moves` no longer remember `from`) and from Clear list (`clearEntries(actor, ids)`).
- Removed the "Due again" chips (`dueAgain`, `DueAgain`). The Undo toast remains only for deleting one item from the list.
- `entryConverter`: an entry this device created keeps its first-seen millisecond as `createdAt` for the session, so new rows never reshuffle when the server confirms them (fixed the flaky clear-list e2e).

## Multi-family plan (F1-F6, decided 2026-10-20)

Goal: share Shoppy with friends' families on the one Firebase project (Spark, no Functions). User decisions: no allowlist; every user either **creates a family** or **joins one** (never both, one family at a time); join by **invite code**; a removed or leaving user may pick again; the current family is **migrated**, not wiped.

Design (all enforced by Firestore rules, since there is no server code):

- `users/{uid}` = `{familyId, createdAt}`. The one-family lock. Create only for yourself, only if it does not exist, and only together (same batch, checked with `getAfter`) with either a new family (creator, admin) or a valid join. Delete by yourself (leave) or by that family's admin (removal). Never updated.
- Create family: one batch writes `families/{fid}` (`name`, `createdBy`, `inviteCode`, `createdAt`), `families/{fid}/members/{uid}` (role admin) and `users/{uid}`. `fid` is a random auto-ID.
- Join: one batch writes `members/{uid}` (role member, carries the `inviteCode` it used) and `users/{uid}`. Rule: `get(invites/{code}).familyId == familyId`.
- `invites/{code}` = `{familyId}`. The doc ID is the code (10+ chars, 32-letter alphabet, no look-alikes). `get` for any verified user, `list` denied, create/delete by that family's admin. One active code per family; "Regenerate" deletes the old doc and creates a new one, and `families/{fid}.inviteCode` lets admins display it.
- Keep: verified email required, App Check, all item/store/entry rules (they are already scoped by `families/{familyId}`), admin cannot remove or leave themselves (a family always has an admin). Drop: `allowedEmails` rules, collection and Settings UI.
- Client: `Session` gains `familyId`; resolve reads `users/{uid}` (cached for offline) then the member doc; no `users` doc shows an onboarding screen (Create a family / Join with code). `FAMILY_ID` and `VITE_FAMILY_ID` go away (users: sessionResolve.ts, data/actions.ts, data/useFamilyData.ts, backup/restore.ts, settings/AdminSection.tsx, e2e/emulator.ts).
- Migration (no service-account keys allowed): a temporary rule lets an existing `families/family` member create their own `users/{uid}` with `familyId == 'family'`; the client tries that once when no `users` doc exists. The admin then generates the first invite code in Settings. A later cleanup removes the temporary rule once everyone has signed in.
- Cost and abuse: signup is now open, so email verification and App Check enforcement (M7) matter more. Spark's 50K reads a day is shared by all families (target under 2,000 per family, so roughly 20 families). Re-check in SECURITY-REVIEW.md.

Work is split into tracks with **disjoint files** so sessions can run side by side, in waves. Memory rule (HARD, added 2026-10-20 after a PC ran out of memory): **only one session at a time may start the emulators (Java), Playwright or the full `npm run verify`.** That means `npm run test:rules` in wave 1 (F1 only), and everything heavy in F5, alone. Before any emulator or Playwright command, check nothing else holds the ports (`netstat -ano | findstr ":8080 :9099 :4000"`); if busy, wait. All other sessions use only `npm run typecheck`, `npm run lint`, and single-file Vitest (`npx vitest run <file> --maxWorkers=2`), never the whole suite. Parallel sessions work in this same folder (no worktrees: each would need its own node_modules), touch only their own files, and **commit nothing**; F5 makes the one commit. Each session: read PROGRESS.md, then only the files listed for its track.

### Wave 1 (run these 3 at the same time)

- [x] **F1 Rules and rules tests** (heavy: emulator via `npm run test:rules` only; no e2e, no dev server). Owns: firestore.rules, rules-tests/rules.test.ts, CLAUDE.md (change the "Allowlist bootstrap only" line and the Ask-before list). Covers `users`, `invites`, family create, member create/delete, leave/removal, temporary legacy claim, dropping `allowedEmails`.
  - Status: done. `npm run test:rules` 63/63 pass. allowedEmails dropped; added users, invites, family create/update(inviteCode), member create/delete rules, temporary legacy claim.
- [x] **F2 Client session and onboarding** (light: typecheck, lint, single-file Vitest). Owns: src/firebase.ts, src/session.ts, src/sessionResolve.ts, src/App.tsx, src/App.test.tsx, src/auth/_, a new src/onboarding/_ (lazy-loaded create-family and join screens), src/data/* (replace FAMILY_ID with session.familyId; add `createFamily`, `joinFamily` batch writers), src/backup/restore.ts. Contract for F3: the ready `Session` has `familyId: string`; `src/data/familyActions.ts` exports `regenerateInvite(session)`, `removeMember(session, uid)`, `leaveFamily(session)`. Remove `VITE_FAMILY_ID` from .env.example. Does NOT touch src/settings/*.
  - Done 2026-10-20: Session has familyId + new `onboarding` status (notAllowed gone); src/data/familyActions.ts + inviteCode.ts; lazy src/onboarding/OnboardingScreen.tsx; Actor gained familyId; exportAll(actor, now). typecheck/lint/App.test clean; only src/settings/AdminSection.tsx (F3) still fails typecheck.
- [x] **F4a E2E specs and docs, written only, not run** (light: typecheck, lint, prettier). Owns: e2e/* (update emulator.ts seeding and helpers.ts for the new model; add e2e/multi-family.spec.ts: create, join, wrong code, cannot do both, leave then rejoin, removal, two families isolated), README.md, SPEC.md, SECURITY-REVIEW.md, seed/seed.json. Write against the data model above; F5 runs and fixes them. Never start the emulators.
  - Status: e2e/emulator.ts, helpers.ts, smoke, m6 updated; new e2e/multi-family.spec.ts (7 tests); README, SPEC, SECURITY-REVIEW updated. Not run (typecheck, eslint, prettier clean for e2e). F5: check onboarding/settings selectors, drop VITE_FAMILY_ID from playwright.config.ts.

### Wave 2 (after wave 1 is done; alone)

- [x] **F3 Settings UI** (light, same limits as F2). Owns: src/settings/* only. Show/copy/regenerate the invite code, member list with Remove, Leave family (with confirm), delete the allowlist UI. Keep existing accessible names; no new npm packages; keep the lazy split.
  - Done 2026-10-20: AdminSection (invite code + Copy/Regenerate, members with Remove, allowlist UI gone), SettingsScreen Leave family (non-admin), new sessionOf.ts. All confirms use window.confirm; leave does window.location.reload(). typecheck clean; not run in a browser.

### Wave 3 (alone, heavy)

- [x] **F5 Verify, fix, commit.** Run `npm run verify` once. Fix whatever F1-F4a left broken (selectors, types, rules vs client mismatches), re-run only the failing spec until green, then one full verify. Update PROGRESS.md and commit as `feat: multi-family (create or join with invite code)`. No push.
  - Done 2026-10-20: verify green. Fixed e2e specs (confirm dialogs, family id lookup, store picker item, rejoin), removed VITE_FAMILY_ID from playwright.config.ts, and Leave now clears the saved Settings view before reloading so a later join opens on Home. A first e2e run also had 3 timeouts from the PC sleeping; re-ran clean. Not deployed.

### Wave 4 (needs the user's explicit go-ahead)

- [ ] **F6 Deploy.** Rules and hosting together (old clients see the "new version" notice). Existing members self-migrate on first open; the admin then makes the first invite code. Test with a second account, then M7 App Check enforcement. Later cleanup: remove the legacy claim rule.
  - 2026-10-20: hosting redeployed with the sync fix (54b2195: reconnect Firestore when the app resumes or comes back online). Hosting only; the rules from be00b54 (legacy rule removed) were then deployed by the user from cmd (firestore:rules, "Deploy complete").

### Run prompts (after `/clear`, one per session)

- Wave 1, three sessions: "Read PROGRESS.md, do F1." / "Read PROGRESS.md, do F2." / "Read PROGRESS.md, do F4a."
- Then: "Read PROGRESS.md, do F3." Then: "Read PROGRESS.md, do F5." Then F6 when you are ready.
- Each session ticks its own box and leaves a 1-2 line status here. They do not edit each other's boxes, to avoid clashes; if a status line is needed, append it under the box.

## Bundle size and spoken parsing (2026-10-20)

- `re2js` (Firestore 13 pipeline regex engine, unused by Shoppy) is aliased to `src/stubs/re2js.ts` in `vite.config.ts`: JS total 299.8 -> 255.7 KB gz of 300. If a Firebase upgrade misbehaves, remove the alias first. Not deployed yet.
- Spoken parsing (`src/routing`): `spokenToAt` tolerates store typos ("Costko", "Trader Joos"), `splitQuantity` reads number words, "a couple of", "half a kilo" and kilo/gram units, `spokenToList` splits "milk, eggs and bread from Costco" into a list for the paste preview.
- verify: 206 unit, 61 rules, 103 of 104 e2e. `m5.spec.ts` "same item added by two people, one offline, merges" is flaky (also fails on the code before these changes, about 1 in 6); the other 103 pass.

## Swipe delete, reorder, stepper (2026-10-21)

Commit a4a3fe4, DEPLOYED 2026-10-21 (user said yes): rules and hosting to shoppy-winr. Live now: long-press drag (earlier commits, they were never deployed before), swipe left or press Delete to delete with an in-place "Deleted X · Undo" strip (8 s; the item sheet has no Delete button any more), drag a row onto another row of the same store to reorder (optional entry `sortKey`, rules allow it as a number), - / + quantity stepper at the top of the item sheet, no divider line between rows, dashed borders gone, add-box hint uses the family's own first store.

- verify green: 221 unit, 61 rules, 110 e2e (2 viewports), JS 258.0 KB gz of 300, 0 vulnerabilities.
- Not tried on a real phone or iPhone: swipe feel (iOS Safari), long-press drag and reorder, stepper tap size, Undo strip. Old installed PWAs show the "new version" notice first.

## Everyday six (2026-10-22)

- Wave 1 done on branch `everyday`: #1 store filter, #21 Send a store's list, #3 new-since line (commit feat(list)); #35 AI helper core in src/ai (lazy, model constant AI_MODEL in askAi.ts, fake reply on emulators). 264 unit tests, quick e2e green. JS 276.0 KB gz before the AI chunk is wired in.
- Wave 2: Ask AI button in the add bar (lazy AiSheet, opens the paste preview). Data layer for repeating items (#26) and saved sets (#9): rules, backup, delete-account, SetsSheet. 280 unit, 76 rules tests, quick e2e green. JS 288.9 KB gz (AI chunk counted). Not wired yet: repeats on open, ShoppingMode planTrip arg, Saved sets menu, Save as set (wave 3).
- Wave 3: repeats added once per session after a server load, Saved sets in the account menu, Save as set in the preview, ShoppingMode passes the repeating item ids to planTrip (e2e/everyday.spec.ts, 3 tests, green).

### Everyday six: final (2026-10-22), merged into main locally, NOT pushed, NOT deployed

Built: #1 store filter chips, #21 Send a store's list, #3 new-since line and dots, #35 built-in AI helper (Ask AI, lazy firebase/ai chunk, model constant `AI_MODEL` in src/ai/askAi.ts, fixed fake reply on emulators), #26 repeating items (rules, lastBoughtAt stamp on trip, once-per-session add of due items), #9 saved sets (rules, SetsSheet, Save as set, backup and delete-account include sets).

Final `npm run verify`: lint, typecheck, 280 unit, 76 rules, 166 e2e (2 viewports), build, JS 291.8 KB gz of 300, audit 0 vulnerabilities. Test fixes during verify: "Any store" selector made exact in smoke; drag "empty stores" test uses a taller viewport because the filter row pushes the last store below the fold at 390x844 (real effect: on a short phone the last store may need scrolling during a drag).

Not verified: real Gemini replies (emulators use a fake), the model name `gemini-3.5-flash-lite` (chosen from the Firebase models page, check it still exists when you enable AI), repeat after a real day passing, real phones.

Your steps:
(a) Firebase console > AI Logic > Get started > Gemini Developer API (free on Spark).
(b) Google Cloud > Credentials > Browser key > API restrictions: add "Firebase AI Logic API".
(c) Deploy rules THEN hosting (the delete-account rules may also still be undeployed; this run adds the sets collection and two item fields).
(d) Real-phone checks: filter, Send to WhatsApp, new-since dots, Ask AI, a repeating item coming back, a set x2.

DEPLOYED 2026-10-23 (user said "deploy"): Firestore rules, then hosting, to https://shoppy-winr.web.app. Gemini Developer API set up in the console (app Registered, App Check Unenforced for AI Logic). Open: test Ask AI live, enforce App Check for AI Logic after verified requests appear, phone checks. Not pushed to origin.

## One add box (2026-10-23, branch one-box)

The Ask AI button and sheet are gone. The add box runs the AI only when needed: request-like text (3+ words in the item part, or for/recipe/ingredients/make) or spoken text with no exact match; lists, known items and typos stay local and instant. First use shows a "Let AI help?" dialog; Settings has an "AI help" switch; failure, offline, limits or no consent add the text as typed (toast "AI unavailable, added as typed" only after a failed attempt). The 20 a day and 5 s limits still apply, so two requests within 5 s add the second as typed.

## Store filter on the headings (2026-10-23, c5e7434)

The filter chip row and the "Showing X only" line are gone. Tap a store heading on Home to show only that store (aria-pressed toggle, "Show only this store" description); a "Show all ×" pill sits next to it. The picked card gets a ring in the store color and lifts; the other cards lose their fill and their tiles turn grey (no opacity, so axe contrast passes). The heading glides via a View Transition; reduced motion switches instantly. `npm run verify` green (286 unit, 76 rules, 172 e2e, 292 KB JS). DEPLOYED 2026-10-23 (user said "deploy and push"): hosting only (no rules changes since the last deploy), together with one add box. Pushed to origin.

## Home polish (2026-10-23)

Built on main, not pushed, not deployed. Commits: fd6df4d ticks and filtered heading (green check + grey name, no strike; 12px gap, tinted band, fade-only Show all), 5e4c52e one mic/send button (tap = listen, hold = record strip, slide left to cancel; empty-box voice adds at once with an "Added X to Store" toast with Change and Undo; UndoToast got an optional `extra` button), then the store dock (pills while dragging, works under a store filter) and the add-bar scroll + two green pulses on app open (skipped for reduced motion and the welcome tour).
Quick e2e (pixel-390, all specs): 87 passed; new drag test with axe in light and dark. JS 293.1 KB gz of 300. Full `npm run verify` (both phone sizes) NOT run yet.
Phone checks open: voice auto-add, hold-to-talk and slide-to-cancel on Android, dock drag on a real phone, pulse feel, ticked-row look.

DEPLOYED 2026-10-23 (user said "deploy now"): hosting only to https://shoppy-winr.web.app, pushed to origin. Full `npm run verify` was NOT run first (low RAM); instead lint, typecheck, 292 unit, build (293.1 KB gz) passed, plus the quick e2e (87). Still open: full verify (both phones), phone checks.

## Free drag, swipe-down sheets, bubble tour (2026-10-23)

Built on main, not committed, not deployed. Long-press drag no longer shows the store dock (StoreDock.tsx removed): drop anywhere between rows (a line shows before/after), across stores in one write (`moveEntryTo`, no rules change), Undo restores store and place. Every sheet closes by pulling it down (`useSwipeDown` in ui/Sheet.tsx: touch native listeners, mouse pointer events). The welcome tour is now a blue cartoon speech bubble with a tail at its target and progress dots. Checked: typecheck, eslint, full unit, e2e drag/welcome/item-sheet on pixel-390 (axe both themes). Not run: full verify, 412 px, real phones (drag line feel, swipe-down on iOS/Android). With a store filter on, other stores are hidden, so a drag cannot reach them (use Show all).

DEPLOYED 2026-10-23 (user said "merge deploy and push"): hosting only to https://shoppy-winr.web.app, pushed to origin (8c4ea65 on main, nothing to merge). Verify: lint, typecheck, 297 unit, 76 rules, 176 e2e (one m5 shopping-mode timeout under load, passes alone on both phones), build 294.0 KB gz. `npm audit` now reports 2 new advisories in build tooling (fast-uri, serialize-javascript; `npm audit fix` available); the user chose to deploy first and fix later.
