# Security review (SPEC section 4, M6 pre-deploy)

Written before anything was deployed. Status words: **Done** (evidence exists), **Partly done**
(works, with a gap named below), **Not done** (needs the Firebase project or a console step; it is
listed under "To finish after deploy" and gets re-checked on the live site).

Evidence names: rules tests are in `rules-tests/rules.test.ts` (`npm run test:rules`), unit tests
in `src/**/*.test.*`, end-to-end tests in `e2e/`. Last `npm run verify`: all green, `npm audit` 0
vulnerabilities.

## 4.1 Firestore security rules

| Item                                                                                                                         | Status       | Evidence                                                                                                                                                                                                                                                                                                |
| ---------------------------------------------------------------------------------------------------------------------------- | ------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Deny by default                                                                                                              | Done         | `firestore.rules` ends with `match /{document=**} { allow read, write: if false }`. Test: "denies anything outside the known paths".                                                                                                                                                                    |
| Production mode, never test mode                                                                                             | Done         | Database `(default)`, Standard edition, us-west1 (`firebase firestore:databases:get`). Our rules were deployed over the default, and unauthenticated access fails (no listener works until sign-in).                                                                                                    |
| Helpers `isSignedIn`, `isVerified`, `isMember`, `isAdmin`                                                                    | Done         | `firestore.rules` top of file.                                                                                                                                                                                                                                                                          |
| `members`: family-readable, create only together with `users/{uid}` (family create or valid join), only admin changes `role` | Needs re-run | Rules tests for the multi-family model (F1); fill in test names after the F5 run.                                                                                                                                                                                                                       |
| `users` (one-family lock) and `invites` (get only, admin create/delete); `allowedEmails` removed                             | Needs re-run | Rules tests (F1); fill in test names after the F5 run.                                                                                                                                                                                                                                                  |
| `entries`, `items`, `stores`: members only; `addedBy`/`createdAt` set on create, immutable on update                         | Done         | Tests: "stops a member faking addedBy", "stops a client-supplied createdAt", "keeps addedBy and createdAt immutable" (stores and entries), "rejects extra fields and a faked addedBy" (items).                                                                                                          |
| Validation: text 1-80, quantity 20, note 200, store name 30, colors, 20 aliases of 40, unknown fields rejected               | Done         | Tests: "rejects text that is too long or empty, and extra fields", "rejects a colour outside the list, a long name, and extra fields", "rejects more than 20 aliases, or an alias over 40 characters".                                                                                                  |
| Stores: who manages them                                                                                                     | Done         | Overridden by your decision: any member can add, rename, recolor, reorder, archive and restore; nobody can hard-delete. Tests: "lets a member create a store", "lets a member archive and restore a store", "stops anyone hard-deleting a store, even an admin", "stops a non-member creating a store". |
| No cross-family queries, no collection-group access                                                                          | Done         | Catch-all deny rule. Test: "keeps family B out of family A and the other way round".                                                                                                                                                                                                                    |
| Rules kept in the repo, deployed only with your OK                                                                           | Done         | `firestore.rules` in git. `firebase deploy` is on the ask list in `.claude/settings.json`.                                                                                                                                                                                                              |

Gaps found while reviewing the rules:

1. **`addedByName` is not tied to the writer** (Partly done). Any member can write another
   person's name in `addedByName` on an entry. `addedBy` (the uid) is enforced, the display name is
   only text. Low risk in a private family list. A fix would be to compare it with the member
   document's `displayName` in the rules, at the cost of one more read per write. Not planned.
2. **Any member can hard-delete an item** (by design). Needed for "merge". Entries and stores can
   never be hard-deleted, and a merged item's entries are re-pointed in the same batch.
3. **Every write costs one extra read** for the membership check (`exists`/`get`). Counted in the
   Spark budget; M5 measured 15 reads and 16 writes for a typical session.
4. **Members can read each other's email addresses** (the `members` documents). Intended; it is
   a family of a few people.

## 4.2 Rules tests

| Required proof                                                                          | Status       | Evidence (test in `rules-tests/rules.test.ts`)                        |
| --------------------------------------------------------------------------------------- | ------------ | --------------------------------------------------------------------- |
| Not signed in: no read or write                                                         | Done         | "rejects a user who is not signed in"                                 |
| Signed in but unverified: no read                                                       | Done         | "rejects a signed-in but unverified user, even a member"              |
| Verified non-member: no read                                                            | Done         | "rejects a verified user who is not a member"                         |
| Family A cannot touch family B                                                          | Done         | "keeps family B out of family A and the other way round"              |
| A member cannot make themselves admin                                                   | Done         | "stops a member making themselves admin"                              |
| A member cannot fake `addedBy`                                                          | Done         | "stops a member faking addedBy"                                       |
| Too-large writes and extra fields rejected                                              | Done         | the validation tests listed under 4.1                                 |
| Invite codes cannot be listed; only a verified user who knows a code can get it         | Needs re-run | Rules tests (F1).                                                     |
| Join works only with a valid code and a verified email; a user cannot hold two families | Needs re-run | Rules tests (F1).                                                     |
| Tests run before any deploy                                                             | Done         | `npm run verify` runs `test:rules`; `CLAUDE.md` makes it a hard rule. |

## 4.3 App Check

| Item                                           | Status      | Evidence                                                                                                                                                                             |
| ---------------------------------------------- | ----------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| reCAPTCHA Enterprise provider wired in the app | Done        | `src/appCheck.ts`, `src/appCheck.test.ts`.                                                                                                                                           |
| Debug provider on localhost                    | Done        | `src/appCheck.ts` (sets the debug token flag for localhost, 127.0.0.1, [::1]); same test file.                                                                                       |
| Monitor mode first, enforce after about a week | Partly done | Monitor mode is on: console, App Check, APIs shows Authentication "Monitoring" (100% verified, 0% unverified) and Cloud Firestore "Unenforced". Enforcement is M7, about 2026-10-26. |
| Token lifetime 1 day                           | Done        | Read in the console (App Check, Apps, Shoppy, Fraud Defense): token time-to-live 1 day; site key matches `.env.local`.                                                               |
| Runbook for turning enforcement off            | Done        | README, "Turn off App Check enforcement".                                                                                                                                            |

## 4.4 API key and auth limits

| Item                                                                 | Status | Evidence                                                                                                                                                                                        |
| -------------------------------------------------------------------- | ------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Web config is public; `.env.example` committed, `.env.local` ignored | Done   | `.env.example` in git; `.gitignore` has `.env.local`.                                                                                                                                           |
| Key restricted to our referrers                                      | Done   | Websites restriction: `https://shoppy-winr.web.app/*`, `https://shoppy-winr.firebaseapp.com/*`. Checked with curl (see "What the live checks found").                                           |
| Firebase API restrictions confirmed                                  | Done   | The key is limited to 25 Firebase APIs (Google Cloud console, Credentials, Browser key). Could be trimmed to the ones we use; not required.                                                     |
| Auth (Identity Toolkit) quota lowered                                | Done   | Identity Toolkit API quotas: "Queries per minute" 600 (was 180,000) and "Queries per minute per user" 120 (was 30,000), chosen with you ("looser" option). Live sign-in still works afterwards. |

## 4.5 Secrets

| Item                                                               | Status | Evidence                                                                                                                                                                                                                  |
| ------------------------------------------------------------------ | ------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| No service-account keys, CLI tokens or secrets in repo or frontend | Done   | `node scripts/secret-scan.mjs --all` passes on every tracked file; no key files were ever created.                                                                                                                        |
| `.gitignore` entries                                               | Done   | `.gitignore`: service-account, adminsdk, credentials JSON, `.env.local`, logs.                                                                                                                                            |
| Pre-commit check blocks them                                       | Done   | `.githooks/pre-commit` runs `scripts/secret-scan.mjs`; tests in `scripts/secret-scan.test.mjs`. It ran on the last commit ("Secret scan passed."). Needs `git config core.hooksPath .githooks` on a fresh clone (README). |
| No CI auto-deploy                                                  | Done   | No CI config in the repo; you deploy from your laptop. `firebase deploy` is on the ask list.                                                                                                                              |

## 4.6 Hosting security headers

| Item                                                                                                                                                                           | Status | Evidence                                                                                                                                                                                                                                                                                                        |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| CSP: self plus needed Firebase/Google/reCAPTCHA domains, no inline scripts, `frame-ancestors 'none'`                                                                           | Done   | Configured in `firebase.json`. The built `dist/index.html` has no inline script. Verified live with `curl -I https://shoppy-winr.web.app/`: all headers below are present on `/`, `/sw.js`, the hashed JS and the manifest. The live app loads, signs up and reads Firestore with no CSP errors in the console. |
| `Strict-Transport-Security`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy` (camera, microphone, geolocation off) | Done   | Present live (Hosting sets its own HSTS with preload, which replaces ours).                                                                                                                                                                                                                                     |

Possible tightening (not blocking): `script-src` allows `https://apis.google.com`, which is only
needed for Firebase Auth popup/redirect sign-in. We use email and password only, so it may be
removable. Test on the live site before removing it.

## 4.7 App code

| Item                                               | Status | Evidence                                                                                         |
| -------------------------------------------------- | ------ | ------------------------------------------------------------------------------------------------ |
| User text never rendered as HTML                   | Done   | `grep` for `dangerouslySetInnerHTML` and `innerHTML` in `src` finds nothing; React escapes text. |
| No analytics, ads or trackers                      | Done   | No analytics package in `package.json`, no `gtag` or analytics import in `src` or `index.html`.  |
| Firebase project created with Google Analytics OFF | Done   | The registered web app config has no `measurementId` (checked with `firebase apps:sdkconfig`).   |

## 4.8 Dependencies

| Item                                    | Status | Evidence                                                                                                     |
| --------------------------------------- | ------ | ------------------------------------------------------------------------------------------------------------ |
| Lockfile committed                      | Done   | `package-lock.json` is tracked.                                                                              |
| `npm audit`: no high or critical issues | Done   | `npm run verify` ends with "found 0 vulnerabilities". The `@grpc/grpc-js` override in `package.json` is why. |
| Unused code and dependencies removed    | Done   | `knip` run once in M6; unused exports and one helper removed; no unused dependencies.                        |

## 4.9 Backups

| Item                                           | Status      | Evidence                                                                                                                                                                                                       |
| ---------------------------------------------- | ----------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| "Export list data (JSON)" and "Import" buttons | Partly done | Built in Settings, Backup. Tests: `src/backup/backup.test.ts`, `e2e/m6.spec.ts` ("admin exports, then restores a deleted entry and a missing one from the file", "admin refuses a file that is not a backup"). |

Why partly: **"admin only" is enforced in the screen, not in the rules.** The rules cannot tell an
import from normal writes, so a non-admin member who wrote their own code could write the same
documents, but only within what the rules already allow every member to write (entries, items,
stores). They cannot touch invites, members or roles. The import also cannot restore `addedBy` or
`createdAt`; the rules stamp those again. Members, invites and the `users` records are not in the file; the
README says so.

## 4.10 Auth settings and sign-in (from SPEC sections 3 and 11)

| Item                                  | Status | Evidence                                                                                                                                                                                     |
| ------------------------------------- | ------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Email/Password only                   | Done   | Sign-in method page lists only Email/Password as a provider; sign-up works on the live site.                                                                                                 |
| Email enumeration protection stays on | Done   | Authentication, Settings, User actions: the box is ticked (read in the console).                                                                                                             |
| Verified email required               | Done   | Rules (`isVerified`) and the e2e test "a verified user with no family sees only onboarding".                                                                                                 |
| Removing a member really ends access  | Done   | `e2e/multi-family.spec.ts` "an admin removes a member, who may then choose a family again". The Auth account must still be disabled in the console if they must not return (README runbook). |
| Stays signed in across restarts       | Done   | `e2e/smoke.spec.ts` browser-restart check. Real-phone check is part of the M6 acceptance list.                                                                                               |

## Multi-family (open signup, added 2026-10-20)

Signup is open: any verified email can create a family or join one with a code. Notes:

- **One family each, enforced by rules.** `users/{uid}` is created once, in the same batch as a family create or a valid join, and never updated. Leave (self) or removal (that family's admin) deletes it, and the user can pick again.
- **Invite codes** are the only way in. 10+ characters from a 32-letter alphabet without look-alikes; `get` needs the exact code, `list` is denied. Regenerating stops the old code. A leaked code lets a stranger join until it is regenerated, so the admin should regenerate after a mistake and remove anyone unexpected.
- **Migration** (existing family): a temporary rule lets a `families/family` member create their own `users/{uid}`. **To do after everyone has opened the app once: remove the rule and redeploy rules.**
- **Abuse and cost.** Anyone can now create an account and a family, so write volume is no longer limited to a known list. Email verification is required, and **App Check enforcement (M7) matters more**; turn it on after the monitor week. Spark's 50K reads a day is shared by all families (under 2,000 each, about 20 families); a runaway client could use up the day for everyone.
- **Isolation.** Every item, store and entry rule is already scoped by `families/{familyId}`. E2E: `e2e/multi-family.spec.ts` "two families are isolated from each other".

## What the live checks found (2026-10-19)

- Headers verified live (4.6). Lighthouse on https://shoppy-winr.web.app after the App Check fix: Performance 100, Accessibility 100, Best Practices 100 (before the fix: 83, 100, 77, because the reCAPTCHA script loaded on every page view).
- The emulator does not enforce indexes. The live app needed a second composite index on `entries` (`deletedAt`, `checked`, `checkedAt`); it is now in `firestore.indexes.json`.
- `/` was cached for an hour; now `no-cache`.
- Live API key check (4.4): with the Websites restriction on, `curl` with Referer `https://evil.example/` or no Referer gets 403 "blocked"; Referer `https://shoppy-winr.web.app/` or `https://shoppy-winr.firebaseapp.com/` gets through (400 `MISSING_ID_TOKEN`, as expected for an empty body). The live app still signs in and loads after the restriction.
- Localhost was left off the referrer list on purpose (Google does not accept a port wildcard, and the laptop build uses the emulators with a demo key).
- The "new version available" notice, untested until now, worked live: the old build showed the notice, tapping Refresh loaded the new one.

## To finish (re-check and update this file)

1. Database created in production mode, Standard edition, us-west1.
2. Email/Password only; enumeration protection on; Google Analytics off.
3. App Check in monitor mode, token lifetime 1 day.
4. API key referrers set; Identity Toolkit quota lowered.
5. Headers verified on the live site with `curl -I https://shoppy-winr.web.app`, and the live app
   loads with no CSP errors in the browser console.
6. Composite index on `entries` (`deletedAt`, `checkedAt`) built on the real project.
7. A verified account with no family sees nothing in production but the onboarding screen; two families on the live site cannot see each other.
8. Lighthouse on the live URL.
