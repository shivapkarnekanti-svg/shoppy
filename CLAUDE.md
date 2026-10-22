# Shoppy: family shopping list PWA

Read `PROGRESS.md` first, then `SPEC.md` only as needed. Don't read node_modules, dist, coverage or package-lock.json.

## Commands (available from M1)

- `npm run dev`: Vite dev server
- `npm run emulators`: Firebase Auth and Firestore emulators (needs Java 21+)
- `npm test`: Vitest unit tests
- `npm run test:rules`: rules tests on the emulator
- `npm run test:e2e`: Playwright against the emulators only (`test:e2e:quick`: one phone size, half the time)
- `npm run verify`: lint, typecheck, unit, rules, e2e, build, size, audit. **Must pass before a `mN-done` tag, a deploy, or a merge.**

## Stack

Vite + React + TypeScript (strict), modular Firebase SDK (Auth Email/Password, Firestore with persistentLocalCache, App Check reCAPTCHA Enterprise), vite-plugin-pwa, Vitest, Playwright + axe. No router, no UI framework, no web fonts.

## Free-tier rules (HARD)

- Spark plan only. Never link billing, start a trial, or "Upgrade to Blaze". If any step asks, STOP and tell the user.
- Never enable Functions, App Hosting, SQL Connect, Storage, Phone Auth, Identity Platform, or any paid GCP API.
- No custom domain. Only 3 Firestore listeners (entries, stores, items). Target < 2,000 reads and < 500 writes a day.

## Security rules (HARD)

- Firestore is deny by default. Access requires a verified email and a `members/{uid}` doc. One family per user: `users/{uid}` is created only in the same batch as a family create or an invite-code join, never updated.
- Any member manages stores (archive only, never delete). Admin-only: invite codes (get-only, never listable), roles, removing members, export/import.
- Deleting stores, entries or the admin member doc is allowed only after the admin sets `dissolving` on the family (Delete account, sole admin); it is never unset.
- Validate every write (`hasOnly`, lengths, color list). `addedBy` and `createdAt` are immutable.
- Never render user text as HTML. No analytics or trackers. No service-account keys, CLI tokens or secrets in the repo.
- Never `await` Firestore writes on the add/check path. Use `updateDoc` with specific fields only.
- Rules tests must pass before any deploy.

## Ask before (irreversible)

Creating the Firebase project or ID, Firestore location, any deploy, deleting data, changing invite/users rules, auth settings, enabling GCP APIs, git push, adding any npm package (show downloads, date, license, size).

## Conventions

Conventional Commits. Tag `mN-done` per milestone. Before each commit: lint, typecheck, unit tests and the touched e2e specs pass. Keep this file under 40 lines.
