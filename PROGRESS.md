# PROGRESS

## Current milestone and step

**M3 done and approved by the user. Next: M4, routing (src/routing, test first) and the Items & stores screen, plus the third (items) listener.** Tools: Node 24.20, npm 11.19, Git 2.55, JDK 21, Firebase CLI 15.34. Not yet done: `firebase login` (only needed by M6).

## Last `npm run verify` result

Passed (M3): lint, typecheck, 14 unit tests, 42 rules tests, 6 Playwright tests on the Auth+Firestore emulators (non-allowlisted user sees nothing; allowlisted user adds 5, checks 2, deletes and undoes 1, edits; still signed in after a simulated browser restart; axe clean in light and dark on login and list), build, JS 256.7 KB gz (budget 300), `npm audit` 0 vulnerabilities.

## Next 3 steps

1. Routing pure functions in `src/routing/` (normalize, match, route), test first, using the brief section 7 table.
2. Wire routing into the add box (store-picker chips, per-entry override) and add the items listener.
3. "Items & stores" screen (lazy-loaded), screenshot of the chips.

## Decisions made

- Admin: shiva.p.karnekanti@gmail.com, display name "Shiva". Family label: "Family". Second member (role member): "John", john@example.com. More members can be added at M6.
- App Check token lifetime: set to 1 day in the console at M6.
- Rules confirmed: an admin cannot delete their own member doc or change their own role. Entries are never hard-deleted (soft delete only), so "Done shopping" soft-deletes.

- Adding items via Claude: option 1 only (Claude drives the signed-in app in a browser; the user signs in, Claude never enters passwords). A script or admin import is not planned.

## Known issues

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

feat: m3 auth flows, verify gate, shopping list, tag m3-done
