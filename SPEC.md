# Shoppy: specification and milestone plan

A private, shared family shopping list. It's an installable PWA for iPhone (Safari) and Android (Chrome), works offline, and syncs in real time. It runs on the Firebase **Spark (no-cost)** plan forever.

Source of truth: `family-list-prompt_2.md` (the build brief). Where this spec and the brief disagree, the "Decisions" section below wins.

---

## 1. Decisions (locked)

| Topic               | Decision                                                                                                                                                 |
| ------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------- |
| App name            | **Shoppy** (manifest `name` and `short_name`, page title, home-screen name)                                                                              |
| Project folder      | `C:\Users\shiva\OneDrive\Desktop\claude build\shoppy`                                                                                                    |
| Firebase project ID | `shoppy-winr`, site `https://shoppy-winr.web.app`. Check availability, then ask before creating it in M6                                                 |
| Stores              | Exactly 3 at start: Costco, Trader Joe's, Indian store                                                                                                   |
| Who manages stores  | **Any verified family member** can add, rename, recolor, reorder, archive and restore stores                                                             |
| Store "remove"      | Always `archived: true`, never a hard delete. Hidden from filters, chips and shopping mode. Restored with one tap. Links from entries and items are kept |
| Admin-only          | Invite code, removing members, member roles, export/import                                                                                               |
| Plan                | Spark only. No billing, no Blaze, no custom domain                                                                                                       |
| ECC plugin          | Disabled and ignored                                                                                                                                     |

### Facts checked against current docs (2026-10-19)

- **Spark limits** (firebase.google.com/pricing): Firestore 50K reads, 20K writes and 20K deletes per day, 1 GiB stored, 10 GiB egress per month. Hosting 10 GB storage, 360 MB per day transfer. These match the brief.
- **reCAPTCHA Enterprise** (firebase.google.com/docs/app-check): no cost for **10,000 assessments a month**. On Spark only some score levels are available (0.1, 0.3, 0.7, 0.9).
- **App Check token lifetime: the docs say the default is 1 hour, not 1 day as the brief says.** Plan: in M6, **set it to 1 day explicitly** in the App Check console. Fewer token refreshes means fewer assessments. Our usage estimate: 5 people × 3 devices × 1 token per day ≈ 450 a month, far under 10,000.
- **Claude Code permission syntax** (code.claude.com/docs/en/permissions): `PowerShell(cmd *)` and `Bash(cmd *)` rules, `Read(path)` deny rules, and `.claudeignore` has no effect. Applied in `.claude/settings.json`.

---

## 2. Stack (boring, well documented)

| Part          | Choice                                                                                                      | Why                                                                              |
| ------------- | ----------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------- |
| Build         | Vite + React 18/19 + TypeScript (`strict`)                                                                  | Most-documented SPA setup; fast dev server                                       |
| Data/auth     | Firebase JS SDK v12-ish, **modular** imports only                                                           | Small bundle, tree-shaken                                                        |
| PWA           | `vite-plugin-pwa` (Workbox)                                                                                 | Precaching plus the "new version available" prompt                               |
| Navigation    | **No router library.** A tiny view state + `history.pushState` for the back button                          | Only ~5 screens. One fewer dependency                                            |
| Fuzzy match   | **Own ~30-line Damerau-Levenshtein**                                                                        | No library needed for a few hundred items                                        |
| Dates         | `Intl.RelativeTimeFormat` ("2h ago")                                                                        | Built into the browser                                                           |
| Styling       | Plain CSS with custom properties (light and dark tokens), system font stack, inline SVG icons               | No CSS framework, no web fonts                                                   |
| Unit tests    | Vitest + React Testing Library + jsdom                                                                      | Same config as Vite                                                              |
| Rules tests   | `@firebase/rules-unit-testing` on the Firestore emulator                                                    | Required by brief 4.2                                                            |
| E2E           | Playwright + `@axe-core/playwright`, phone viewports, emulators only                                        | Required by brief 13 and 14.5                                                    |
| Lint/format   | ESLint (typescript-eslint, react-hooks plugin) + Prettier                                                   | Catches hook mistakes from 14.3                                                  |
| Bundle report | `rollup-plugin-visualizer` (dev only)                                                                       | Brief 14.6                                                                       |
| Secret scan   | Own Node script in `scripts/secret-scan.mjs`, run by a **git** pre-commit hook (`core.hooksPath=.githooks`) | No husky or gitleaks binary needed. (This is a git hook, not a Claude Code hook) |

Before installing each package in M1, I'll show you weekly downloads, last release date, license (MIT, Apache-2.0 or BSD only) and gzipped size, taken from npm, as brief 14.7 requires.

---

## 3. Data model (Firestore)

```
users/{uid}                           familyId, createdAt   (the one-family lock; never updated)
invites/{code}                        familyId              (doc id is the code)
families/{familyId}                   name, createdBy, inviteCode, createdAt
families/{familyId}/members/{uid}     email, displayName, role ("admin"|"member"), createdAt,
                                      inviteCode (members who joined; the code they used)
families/{familyId}/stores/{storeId}  name, color, emoji, sortOrder, archived,
                                      addedBy, createdAt, updatedAt, updatedBy
families/{familyId}/items/{itemId}    canonicalName, aliases[] (normalized), storeIds[],
                                      primaryStoreId|null, timesChosen{storeId: n}, lastChosenAt,
                                      addedBy, createdAt, updatedAt, updatedBy
families/{familyId}/entries/{entryId} itemId, displayText, storeId|null, quantity, note,
                                      addedBy, addedByName, createdAt, updatedAt, updatedBy,
                                      checked, checkedBy, checkedAt, deletedAt|null
```

- **IDs are generated on the device** (`doc(collection(...))`), so an offline retry never duplicates.
- **Times:** `serverTimestamp()`. The UI treats a pending `null` as "just now".
- **Store colors:** a fixed list of 8 tokens (`blue, green, red, orange, purple, teal, pink, gray`), each with light and dark values that pass 4.5:1 contrast. Rules check membership in this list.
- **Seed data** lives in `seed/seed.json`, not in app code. On first sign-in, when a family has no stores, members see a **"Set up starter stores"** button that writes the seed. The emulator tests load the same file.
  - Costco: milk, eggs. Trader Joe's: bread, cheese.
  - Indian store: okra (aliases ladysfinger, lady finger, lady's finger, ladies finger, bhindi, bhendi).
  - yogurt (alias dahi) with **no store**, so the app asks the first time.

### Listeners (only 3, detached on sign-out)

1. **entries:** `deletedAt == null` AND (`checked == false` OR `checkedAt >= now − 30 days`). This uses Firestore's `or()` query and one composite index (`firestore.indexes.json`). Measured in M5: works offline, as long as `checkedAt` is written with the device clock (a pending `serverTimestamp()` does not match the `>=` filter).
2. **stores:** whole collection (a handful of documents).
3. **items:** whole collection (a few hundred at most). It's cached, and matching happens on the device.

**History view** ("Recently bought" beyond 30 days) uses a one-time `getDocs`, not a listener.

### Read and write budget (normal family day)

- Spark's 50K reads a day is shared by all families on the project. At under 2,000 reads each that is about 20 families.

- Opening the app with a warm cache reads only changed documents.
- A cold start reads every live document: about 50 entries + 3 stores + 300 items ≈ 350 reads.
- Target: **< 2,000 reads and < 500 writes a day.** A dev-only counter (`src/dev/usageCounter.ts`) logs reads and writes per session.

---

## 4. Security design

The rules on Google's servers are the authorization layer. (SAP comparison: authorization objects checked on the server, not in the Fiori UI.)

**Helpers:**

- `isSignedIn()`
- `isVerified()`: `request.auth.token.email_verified == true`
- `isMember(f)`: `exists(/families/f/members/uid)` and verified
- `isAdmin(f)`

**Rules:**

- **Deny by default.** No collection-group rules.
- **Open signup, one family each.** There is no allowlist. Any user with a verified email may create a family or join one with an invite code, never both and never two.
- **`users/{uid}`:** the one-family lock. Create only for yourself, only if it does not exist yet, and only in the same batch (checked with `getAfter`) as either a new family (you become admin) or a valid join. Never updated. Deleted by the user (leave) or by that family's admin (removal). Read by the owner.
- **`invites/{code}`:** the doc id is the code (10+ characters from a 32-letter alphabet without look-alikes, so it cannot be guessed or listed). `get` for any verified user, `list` denied. Create and delete by that family's admin. One active code per family; "Regenerate" deletes the old one and creates a new one.
- **Migration:** a temporary rule lets an existing `families/family` member create their own `users/{uid}` with `familyId == 'family'`. It is removed in a later cleanup once everyone has opened the app once.
- **`members/{uid}`:**
  - Read by the same family.
  - Create only if `uid == auth.uid`, the user is verified, and it is written together with `users/{uid}` and either the new family (role `admin`) or a join (role `member`, with an `inviteCode` where `get(invites/code).familyId` is this family).
  - Update: a user can change their own `displayName` only. Only an admin can change `role`. Nobody changes their own role.
  - Delete: yourself (leave) or an admin (removal). An admin cannot remove or leave themselves, so a family always has an admin.
- **`stores`, `items`, `entries`:** read and write by members of that family.
  - On create: `addedBy == auth.uid` and `createdAt == request.time`.
  - On update: `addedBy`, `createdAt` and `familyId` can't change.
  - `hasOnly([...])` on every write.
  - Size limits: `displayText` 1–80, `quantity` ≤ 20, `note` ≤ 200, store name 1–30, color from the fixed list, ≤ 20 aliases of ≤ 40 characters each.
  - **No deletes on stores** (archive only). Entries use soft delete. A hard delete of items is allowed for members only as part of "merge".
- **Export/import:** admin only. The UI is gated, and the rules back it up, because import writes go through the same rules.

**Rules tests** cover everything in brief 4.2, plus:

- a member can create a store
- a member can archive a store
- a non-member can't create a store
- nobody can hard-delete a store

**Auth:**

- Email/Password only, with an explicit `browserLocalPersistence`.
- No timeouts and no "remember me" checkbox.
- `navigator.storage.persist()` after login (I'll check WebKit and Chrome support in M3).
- Correct `autocomplete` attributes. A generic "If that email is registered…" reset message.
- An unverified user sees only the "Check your email" screen.

**Also covered:**

- App Check (reCAPTCHA Enterprise, debug provider on localhost): monitor in M6, enforce in M7.
- Security headers and a strict CSP in `firebase.json`.
- API-key referrer restrictions and a lower Auth quota (M6, with your OK).
- `.gitignore` plus the secret scan. No service-account keys, no CI deploy.

---

## 5. Smart routing (brief section 7)

The pipeline is `normalize(text) → { name, quantity }`, then `match(name, items) → exact | fuzzy-suggestion | none`, then `route(item) → storeId | ask`. These are pure functions in `src/routing/` and are written **test first**.

- **Normalize:** lowercase, trim and collapse spaces. Pull leading quantities ("2 x", "3", "1 gallon", "a dozen") out into the quantity field. Singularize with rules plus an exception list (hummus, swiss, asparagus, …).
- **Match:**
  1. exact alias or name
  2. otherwise strip descriptor words (whole, 2%, organic, large, …) and retry
  3. otherwise fuzzy (edit distance ≤ 2, or ≤ 1 for short words) → "Did you mean okra?" Never merged silently.
- **Route:**
  - one store → file it instantly
  - several → primary store, with switch chips
  - none → a big chip row, "Where do you buy this?" plus "Any store". One tap files it and remembers the store.
- **Per-entry override:** tap the store badge to move the entry, then "Always buy X at Y?" [Yes] [Just this time].

The test table from brief 7 becomes `src/routing/routing.test.ts` word for word.

---

## 6. Screens

- **Login / Create account / Forgot password / Check your email**
- **Main list:**
  - the add box
  - autocomplete
  - store filter row (All + active stores)
  - groups with color, name and count
  - rows with checkbox, name, quantity and note, store badge, "added by Name · 2h"
  - tap to edit, swipe or long-press to delete with Undo
  - "Recently bought" chips
- **Shopping mode (per store):**
  - full screen, unchecked items only
  - rows ≥ 56 px, checkbox ≥ 44×44
  - collapsed "In cart" section
  - 5-second Undo
  - Wake Lock
  - "Done shopping"
- **Settings (lazy-loaded):**
  - stores (any member)
  - "Items & stores" (lazy-loaded)
  - invite code (show, copy, regenerate), member list with Remove, export/import (admin only)
  - Leave family (members)
  - sign out
- **Global:**
  - offline banner and sync indicator
  - "New version available" toast
  - Android install button and the iOS "Add to Home Screen" hint
  - dark mode follows the system
  - WCAG 2.2 AA

---

## 7. Milestones

Each milestone ends with `npm run verify` passing, evidence for you, the 14.3 self-review, a commit and a `mN-done` tag, an updated PROGRESS.md, and **your OK**. Use `/clear` between milestones.

| #      | Scope                                                                                                                                                                                                                                                            | Evidence for you                                                                                                                                                                   |
| ------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **M0** | Env check, install tools, SPEC/PROGRESS/CLAUDE.md, `git init`, `.claude/settings.json`                                                                                                                                                                           | Approve this plan. Nothing exists in the cloud                                                                                                                                     |
| **M1** | Vite + React + TS, PWA plugin, ESLint/Prettier, Vitest, Playwright, emulator config, headers and caching in `firebase.json`, `npm run verify` script                                                                                                             | Build passes. Screenshots at 390×844 and 412×915. Bundle report                                                                                                                    |
| **M2** | Data model types and converters, `firestore.rules` + full rules tests, App Check wiring (debug), secret scan + git hook                                                                                                                                          | All 4.2 tests (and the store tests) pass. Secret scan passes. `npm audit` clean                                                                                                    |
| **M3** | Auth flows, verify gate, add/edit/delete/check, store grouping, "added by", Undo                                                                                                                                                                                 | Playwright: a user with no family sees only onboarding. A family member adds 5, checks 2, undoes 1. Still signed in after a browser restart. axe clean. Light and dark screenshots |
| **M4** | All of section 5 (routing) and the "Items & stores" screen                                                                                                                                                                                                       | All routing tests pass. Screenshot of the store-picker chips                                                                                                                       |
| **M5** | Realtime, offline, duplicate merge, shopping mode, PWA install, speed                                                                                                                                                                                            | Sync between two contexts in ≤ 2 s. Offline test passes. Lighthouse locally. JS ≤ 300 KB gz. Read counter. axe on all screens, both themes. One check re-renders one row           |
| **M6** | Ask, then create `shoppy-winr`. Ask about the location (propose `us-west1`). Deploy rules, then the site. App Check monitor (TTL 1 day). Key restrictions and Auth quota. Live header check. Export/import. README runbooks. knip clean-up. `SECURITY-REVIEW.md` | Live URL works on real phones (checklist). A non-family account sees nothing. Lighthouse on live                                                                                   |
| **M7** | About a week later: review App Check metrics, then enforce                                                                                                                                                                                                       | The family still works. Requests without a token are rejected                                                                                                                      |

### Irreversible steps (I will stop and ask each time)

- create the Firebase project
- the project ID
- the Firestore location
- any deploy
- deleting data
- auth settings
- enabling any Google Cloud API
- `git push`
