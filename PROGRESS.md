# PROGRESS

## Current milestone and step

**M4 done and approved by the user.** Next: M5 (realtime, offline, duplicate merge, shopping mode, PWA install, speed). Tools: Node 24.20, npm 11.19, Git 2.55, JDK 21, Firebase CLI 15.34. Not yet done: `firebase login` (only needed by M6).

## Last `npm run verify` result

Passed (M4): lint, typecheck, 67 unit tests (53 routing), 42 rules tests, 8 Playwright tests (2 viewports) on the emulators, build, JS 261.8 KB gz (budget 300; Items screen is a separate 1.5 KB chunk), `npm audit` 0 vulnerabilities. Screenshots: screenshots/pixel-*-store-chips-{light,dark}.png, items-{light,dark}.png.

## Next 3 steps

1. Start M5.
2. M5: realtime sync check across two contexts, offline test, duplicate merge, shopping mode, PWA install.
3. M5: the `or()` 30-day entries query, read counter, Lighthouse, axe on all screens.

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
- Delete is a button in the edit panel (swipe/long-press not done yet). Entries listener is `deletedAt == null` only; the `or()` 30-day query is M5.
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

feat: m4 routing and items screen, tag m4-done
