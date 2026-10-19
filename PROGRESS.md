# PROGRESS

## Current milestone and step

**M2 done, awaiting user OK. Next: M3, auth flows, verify gate, add/edit/delete/check, store grouping, "added by", Undo.** Tools: Node 24.20, npm 11.19, Git 2.55, JDK 21, Firebase CLI 15.34. Not yet done: `firebase login` (only needed by M6).

## Last `npm run verify` result

Passed (M2): lint, typecheck, 8 unit tests (App, App Check, secret scan), 42 rules tests on the emulator, 2 Playwright smoke + axe tests, build, JS 66.3 KB gz (budget 300), `npm audit` 0 vulnerabilities. Secret scan over all tracked files passes.

## Next 3 steps

1. Firebase init module (`src/firebase.ts`, env config, Auth with explicit `browserLocalPersistence`, Firestore `persistentLocalCache`, call `setUpAppCheck`) and the emulator hookup for e2e.
2. Auth screens: login, create account, forgot password, "Check your email" gate; member bootstrap write.
3. Main list: add, edit, check, soft-delete with Undo, grouping by store, "added by".

## Open decisions for the user

- Admin email and family display name, for the bootstrap and seed (needed by M3 tests and M6).
- OK to set the App Check token lifetime to 1 day? The docs say the default is 1 hour, not 1 day.
- Rules choices to confirm: an admin cannot delete their own member doc or change their own role (so a family always keeps an admin). Entries are never hard-deleted (soft delete only), so "Done shopping" must soft-delete.

## Known issues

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

feat: m2 data model, rules, App Check wiring, secret scan, tag m2-done
