# Shoppy

A private family shopping list. Installs on iPhone and Android like an app, works offline, and
syncs between phones. Built with Vite, React, TypeScript and Firebase (free Spark plan only).

- Live site: https://shoppy-winr.web.app (after the first deploy)
- Firebase project: `shoppy-winr`
- Never upgrade to the Blaze plan, never link billing. If any screen asks, stop.

## Everyday commands

| Command             | What it does                                                                  |
| ------------------- | ----------------------------------------------------------------------------- |
| `npm run dev`       | Runs the app on your laptop                                                   |
| `npm run emulators` | Starts a fake Firebase on your laptop (needs Java). Nothing touches real data |
| `npm run verify`    | Lint, types, all tests, build, size check, `npm audit`. Run before a deploy   |
| `npm run build`     | Production build into `dist/`                                                 |
| `firebase deploy`   | Publishes rules and the site (you run this yourself, from your laptop)        |

There is no automatic deploy, so no deploy password is stored anywhere.

## Setup, step by step

You do these once. Steps 2 to 8 are done in the Firebase console
(https://console.firebase.google.com), signed in as the admin.

1. **Install the tools.** Node LTS, Git, a Java JDK 21 (for the emulators) and the Firebase CLI:
   `npm i -g firebase-tools`, then `firebase login`.
2. **Create the project.** Project ID `shoppy-winr`. Turn Google Analytics **off**. Stay on the
   **Spark** plan.
3. **Register a web app** (the `</>` icon). Copy the config values into `.env.local`
   (use `.env.example` as the template). These values are public by design, not secrets.
4. **Authentication.** Build, Authentication, Sign-in method: enable **Email/Password** only.
   Under Settings, User actions, check that **Email enumeration protection** is on (it is by
   default; leave it on).
5. **Firestore.** Build, Firestore Database, Create database: **Standard edition**, **production
   mode**, location **us-west1** (it cannot be changed later).
6. **App Check.** First create the key: Google Cloud console, Security, reCAPTCHA Enterprise,
   Create key. Platform **Website**, domains `shoppy-winr.web.app` and
   `shoppy-winr.firebaseapp.com` only, checkbox challenge **off**, AMP **off**, no WAF. Then
   Firebase console, App Check, Apps, Shoppy, **Register** with reCAPTCHA Enterprise and paste the
   key. Put the same key in `VITE_RECAPTCHA_SITE_KEY` in `.env.local`, set the token lifetime to
   **1 day**, and leave every service on **monitor** (not enforced) for about a week. The app starts
   App Check on the first touch (or at once for a signed-in visitor), so the login page stays fast.
7. **Deploy, rules first.**
   ```bash
   npm run verify
   firebase deploy --only firestore:rules,firestore:indexes
   npm run build
   firebase deploy --only hosting
   ```
8. **Restrict the API key and lower the Auth quota** (see "Security settings" below).
9. **Bootstrap the first admin** (the app cannot do this itself, on purpose). In the console,
   Firestore Database, Data:
   1. Create the document `families/family` with fields `name` (string, "Family") and
      `createdAt` (timestamp, now).
   2. Create the document `allowedEmails/<your email in lowercase>` with fields `familyId`
      ("family"), `displayName` (your name) and `role` ("admin").
   3. Open the site, tap **Create account** with that email, click the link in the verification
      email, then tap "I've verified my email". You are the admin.
10. **Add family members** in the app: Settings, Family, "Allow this email" (see the runbooks).
11. **Install it on each phone** (below).

## Installing the app on a phone

- **iPhone:** open the site in **Safari**, tap Share, then **Add to Home Screen**. Open Shoppy
  **from the home-screen icon**, not from Safari, and log in there once. The home-screen app keeps
  its own login, separate from Safari.
- **Android:** open the site in **Chrome**, tap **Install app** (or the browser menu, Install
  app). Log in once.

After that nobody should see the login screen again, unless they tap Sign out, change their
password, are removed by the admin, or clear the browser data.

## Security settings (Google Cloud console)

Both are in https://console.cloud.google.com with the project `shoppy-winr` selected.

- **API key referrers.** APIs & Services, Credentials, the **Browser key** (auto-created by
  Firebase). Application restrictions: **Websites**. Add `shoppy-winr.web.app/*`,
  `shoppy-winr.firebaseapp.com/*` and `localhost:*`. Check that the API restrictions list only
  the Firebase APIs.
- **Auth quota.** APIs & Services, Identity Toolkit API, Quotas. Lower the sign-in related
  per-minute and per-day limits to family size (a handful of people). The trade-off: if you set
  it too low, a real family member can be locked out for a while after a few wrong passwords.

## Runbooks

### Add a family member

1. Open Shoppy as admin: **Settings**, **Family**, "Email to allow".
2. Type their email, their name, pick the role (**member**, unless they should manage the family),
   tap **Allow this email**.
3. Tell them to open the site (or the installed app), tap **Create account** with that exact
   email, click the link in the verification email, then tap "I've verified my email".

A person who is not on the allowed list sees "Not on the family list" and nothing else.

### Remove a member, or someone lost a phone

1. **Settings**, **Family**, Members: tap **Remove** next to their name. This deletes their member
   record and takes their email off the allowed list, so they cannot join again. Their access
   ends on their next request.
2. Firebase console, Authentication, Users: find them and **Disable** the account (or delete it).
3. If they just got a new phone, they can be added again with the "Add a family member" runbook.

If the removed person is the only admin, do not remove them: promote another admin first in the
console (change `role` on their `members` document).

### Quota exceeded (the Spark plan ran out for the day)

Symptoms: saving fails or the list says it could not load, though the phone is online. Firestore
on Spark allows 50,000 reads and 20,000 writes a day, which resets around midnight Pacific time.
The family normally uses well under 2,000 reads and 500 writes a day.

1. Do nothing for a few hours. Phones keep the list and queue changes; they sync when the quota
   resets. Nothing is lost.
2. Check usage: Firebase console, Firestore Database, Usage. A sudden jump usually means a loop
   or an open import. Close the app on the phone that is doing it.
3. Never upgrade to Blaze to fix this. If it keeps happening, ask for help before changing
   anything.

### Turn off App Check enforcement

Do this if the family is locked out after enforcement was turned on (for example the free
10,000 reCAPTCHA assessments a month ran out, or the site key is wrong).

1. Firebase console, App Check, **APIs** tab.
2. For **Cloud Firestore** (and **Authentication**, if you enforced it), choose
   **Unenforce**. It takes effect within a few minutes.
3. Fix the cause: look at the App Check metrics (verified vs unverified requests), check that the
   site key and the allowed domains are right, and that the assessments count is under 10,000
   this month (Google Cloud console, reCAPTCHA Enterprise).
4. Enforce again only after the metrics look clean for a few days.

### Restore from an export

Export regularly: **Settings**, **Backup**, **Export list data (JSON)** (admin only). It saves
stores, items and every list entry, including checked and deleted ones. It does **not** include
the family list of people; those are managed in Settings and the console.

To restore after a mistake:

1. Admin: **Settings**, **Backup**, **Import**, choose the `shoppy-backup-....json` file.
2. Check the summary it shows (number of stores, items, entries), then tap **Import now**.

What import does: it puts back everything in the file under the same ids, so entries still point
at the right items and stores. Anything added since the backup stays; nothing is deleted. It
cannot restore who added something or when (the security rules stamp that again with the person
importing). A file that is damaged or edited into something invalid is refused before anything
is written.

If the whole database is gone: first redo bootstrap step 9 (family document and your admin entry),
sign in, then import.

## Troubleshooting

- **Create account says "Something went wrong":** Authentication is not set up. Firebase console,
  Authentication, Get started, then enable Email/Password. (Google's error is
  `CONFIGURATION_NOT_FOUND`.)
- **List says "Could not load the list" right after a deploy:** a Firestore index is still
  building, or is missing. Check Firestore, Indexes; deploy `firestore.indexes.json`. The emulator
  does not check indexes, so tests cannot catch this.
- **Windows PowerShell blocks `firebase` or `npm`:** run `firebase.cmd` and `npm.cmd` instead
  (scripts are blocked by the execution policy), or add `%APPDATA%
pm` to your PATH.

## Privacy and safety notes

- Only verified, allowed family members can read or write anything. Everything else is denied by
  the Firestore rules (`firestore.rules`), which have their own tests (`npm run test:rules`).
- No analytics, ads or trackers. The Firebase web config in the built app is public by design.
- Never put a service-account key, a CLI token or any secret in this repo. A pre-commit check
  (`.githooks`) blocks the usual ones. On a fresh clone run `git config core.hooksPath .githooks`.
