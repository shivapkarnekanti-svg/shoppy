# Shoppy beta test plan and tester guide

| Field             | Value                                                                                       |
| ----------------- | ------------------------------------------------------------------------------------------- |
| Title             | Shoppy beta test plan and tester guide                                                      |
| Version           | 0.1 (draft)                                                                                 |
| Date              | 2026-10-20                                                                                  |
| Owner             | Alex Morgan                                                                                 |
| Status            | Draft for review                                                                            |
| Audience          | Volunteer beta testers (Part A) and the owner (Part B)                                      |
| Related documents | [Product overview](./01-product-overview.md), [UI/UX design brief](./02-ux-design-brief.md) |

## Change log

| Version | Date       | Author      | Change      |
| ------- | ---------- | ----------- | ----------- |
| 0.1     | 2026-10-20 | Alex Morgan | First draft |

This plan follows the structure of ISO/IEC/IEEE 29119-3, the test documentation standard that replaced IEEE 829. Terms (family, member, admin, invite code, list, item, store, routing, shopping mode, trip) are defined in the [product overview glossary](./01-product-overview.md#12-glossary).

---

# Part A: Tester guide

## What Shoppy is

Shoppy is a shared shopping list for your phone. It sorts each item under the store you buy it at, and it learns your choices. Everyone in your family sees the same list and changes arrive within seconds.

## What we need from you

- Use Shoppy for real shopping during the beta.
- Try the tasks your test lead sends you, and tell us what breaks or confuses you.
- Fill in a short survey at the end.
- Time: about 20 to 30 minutes per session, over 2 weeks. [TO CONFIRM: sessions and length]

## How to get access

1. On your phone, open [TO CONFIRM: app URL, likely https://shoppy-winr.web.app].
2. Tap **Create account**.
3. Enter your name, your email and a password of at least 8 characters. Tap **Create account**.
4. Open the email from Shoppy and tap the link. Check your spam folder if you do not see it.
5. Go back to Shoppy and tap **I've verified my email**.
6. Tap **Create a family** and give it a name, or tap **Join with code** and type the code your family's admin sent you.

Use a real email address you can open. You need it to confirm your account and to reset your password.

## Recommended on iPhone

Open Shoppy in Safari, tap **Share**, then **Add to Home Screen**, then **Add**. Open Shoppy from the new icon and sign in once there. This keeps you signed in more reliably, because iPhone can clear website data that you have not used for 7 days.

On Android, tap the **Install** button Shoppy shows.

## How to report a bug and send feedback

- Report bugs with the [bug report template](#9-bug-report-template). Send it to beta@shoppy.example.com.
- At the end, fill in the [feedback survey](#10-feedback-survey). [TO CONFIRM: survey link]

## Your data

Read the [privacy notice](#13-privacy-notice-for-testers). In short: we store your email, name and your family's list, with Google Firebase. We do not sell it or use trackers.

How you will be thanked: [TO CONFIRM]

Contact: support@shoppy.example.com

---

# Part B: Test plan

## 1. Introduction and objectives

Shoppy is live on Firebase's free Spark plan and open to sign-ups. Automated checks pass: 123 unit tests, 61 security-rules tests and 52 browser tests on the emulators (last run 2026-10-20). Android has passed a manual check; iPhone has not been tested.

Objectives:

1. Find functional bugs on real phones, especially iPhone.
2. Measure usability with the System Usability Scale (SUS).
3. Confirm that no family can see or change another family's data.
4. Check that people stay signed in across days, on iPhone and Android.
5. Observe free-tier usage (reads, writes, sign-ups, emails) under real use.

## 2. Scope

In scope:

- Account: sign-up, email verification, sign-in, password reset, sign-out
- Families: create, join with code, regenerate code, leave, remove member
- List: add (typing, quantity, `@store`, suggestions, voice), edit, move, delete with Undo, Clear list
- Routing: starter stores, known items, other names, typos, unknown items, changing the store
- Shopping mode: tick, Screen on, other-member banner, Done shopping, finish trip
- Settings: stores (add, rename, color, emoji, reorder, hide), Items the app remembers, backup and restore (admin)
- Offline use and sync between two phones
- Install to Home Screen, staying signed in, update notice
- Accessibility quick checks

Out of scope:

- Desktop layout polish
- Load testing beyond the beta group
- Features not built: account deletion inside the app, store filter on the home list, swipe to delete, aisles
- Legal review of the privacy notice

## 3. Test items and environment

Test item: the production site [TO CONFIRM: app URL], current build at the start of the beta.

| Device                     | Browser                        | Required |
| -------------------------- | ------------------------------ | -------- |
| iPhone, current iOS        | Safari tab and Home Screen app | Yes      |
| iPhone, previous major iOS | Safari tab and Home Screen app | Yes      |
| Android, current           | Chrome tab and installed app   | Yes      |
| Desktop                    | Chrome, Edge or Safari         | Optional |

Network conditions: home Wi-Fi, cellular, weak signal inside a store, airplane mode.

Test accounts: each tester uses their own real email. The owner keeps two extra accounts in two separate test families for the isolation tests. Example: owner-family-a@example.com and owner-family-b@example.com (made-up addresses)

## 4. Roles

| Role         | Who                             | Does                                                                                                            |
| ------------ | ------------------------------- | --------------------------------------------------------------------------------------------------------------- |
| Owner        | Alex Morgan                     | Prepares the beta, runs owner-only scenarios (TS-30 to TS-33), watches usage, triages bugs, decides go or no-go |
| Testers      | Volunteers [TO CONFIRM: number] | Run TS-01 to TS-29 on their own phones, report bugs, fill in the survey                                         |
| Tester pairs | Two testers in the same family  | Run the sharing and sync scenarios                                                                              |

## 5. Entry, exit and suspension criteria

Entry (all must be true before inviting testers):

- Rules tests pass (`npm run test:rules`) and the deployed rules match `firestore.rules`.
- App Check decision made: enforce before the beta, or after. [TO CONFIRM]
- The privacy notice is published where testers can read it.
- Firebase Usage tab checked; limits re-checked on the official pages (section 11).
- Owner test accounts and two test families ready.
- iPhone smoke test passed by the owner.

Exit:

- No open Critical or High bugs.
- Every scenario run at least once on iPhone and once on Android.
- SUS collected from at least [TO CONFIRM: N] testers.
- Test completion report written (section 15).

Suspend the beta at once if:

- Any data-isolation test fails, or a tester sees another family's data.
- A Firebase free-tier limit is reached.
- Testers cannot sign in or lose data.

## 6. Schedule

| Phase                                   | Dates        |
| --------------------------------------- | ------------ |
| Owner preparation and iPhone smoke test | [TO CONFIRM] |
| Beta week 1                             | [TO CONFIRM] |
| Beta week 2                             | [TO CONFIRM] |
| Survey and completion report            | [TO CONFIRM] |

## 7. Test scenarios

Fill in Pass/Fail and Notes as you go. "Starter stores" means the family tapped **Set up starter stores** on the empty list.

| ID    | Title                                | Preconditions               | Steps                                                                                                             | Expected result                                                                                                                                                                           | Device/browser         | Pass/Fail | Notes |
| ----- | ------------------------------------ | --------------------------- | ----------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------- | --------- | ----- |
| TS-01 | Sign up                              | No account                  | Create account with name, email, password                                                                         | "Check your email" screen; email arrives                                                                                                                                                  | All                    |           |       |
| TS-02 | Weak password                        | No account                  | Create account with a 5-character password                                                                        | Message: use at least 8 characters                                                                                                                                                        | Any                    |           |       |
| TS-03 | Verify email                         | TS-01 done                  | Tap the link in the email, then "I've verified my email"                                                          | "Set up your family" screen                                                                                                                                                               | All                    |           |       |
| TS-04 | Resend verification                  | TS-01 done                  | Tap "Send the email again"                                                                                        | Second email arrives                                                                                                                                                                      | Any                    |           |       |
| TS-05 | Sign in and wrong password           | Account exists              | Sign in with a wrong password, then the right one                                                                 | "Wrong email or password.", then the list                                                                                                                                                 | All                    |           |       |
| TS-06 | Password reset                       | Account exists              | Forgot password, enter email, follow the link                                                                     | Same message for any email; reset works                                                                                                                                                   | Any                    |           |       |
| TS-07 | Sign out                             | Signed in                   | Avatar menu, Sign out                                                                                             | Sign-in screen; no list visible                                                                                                                                                           | All                    |           |       |
| TS-08 | Create a family                      | Verified, no family         | Create a family, enter a name                                                                                     | Empty list with "Set up starter stores"                                                                                                                                                   | All                    |           |       |
| TS-09 | Starter stores                       | TS-08 done                  | Tap "Set up starter stores"                                                                                       | Costco, Trader Joe's, Indian store cards                                                                                                                                                  | Any                    |           |       |
| TS-10 | Add, edit, tick, delete              | Starter stores              | Add "milk"; tap it, edit qty to 2; tick it in shopping mode; delete it and tap Undo                               | Each change shows at once; Undo brings it back                                                                                                                                            | All                    |           |       |
| TS-11 | Empty list                           | No items                    | Open the home list                                                                                                | "Nothing on the list. Add your first item below."                                                                                                                                         | Any                    |           |       |
| TS-12 | Long name, emoji, duplicates         | Starter stores              | Add an 80-character name; add "milk 🥛"; add "milk" twice                                                         | Long name is cut at 80 and fits on screen; emoji shows; record what the duplicate does                                                                                                    | All                    |           |       |
| TS-13 | Routing: known items                 | Starter stores              | Add milk, eggs, bread, cheese, okra                                                                               | milk and eggs under Costco; bread and cheese under Trader Joe's; okra under Indian store                                                                                                  | All                    |           |       |
| TS-14 | Routing: other names                 | Starter stores              | Add ladysfinger, bhindi, "lady's finger"                                                                          | All filed under Indian store                                                                                                                                                              | Any                    |           |       |
| TS-15 | Routing: case, plural, extra words   | Starter stores              | Add "MILK", "Eggs", "organic milk", "2% milk", "a dozen eggs"                                                     | Filed like milk and eggs; quantity shown apart from the name                                                                                                                              | Any                    |           |       |
| TS-16 | Routing: typo                        | Starter stores              | Add "eggz", then "chese"                                                                                          | "Did you mean eggs?" and "Did you mean cheese?"; nothing filed until you tap                                                                                                              | Any                    |           |       |
| TS-17 | Routing: unknown and no-store item   | Starter stores              | Add "atta"; pick Indian store. Add "atta" again. Add "yogurt" and "dahi"                                          | First "atta" asks; second goes to Indian store; yogurt and dahi ask                                                                                                                       | All                    |           |       |
| TS-18 | Routing: override                    | Starter stores              | Add "2 atta @costco"; move an item via its sheet; change an item's stores in Items the app remembers              | Item lands where chosen; the change sticks next time                                                                                                                                      | Any                    |           |       |
| TS-19 | Voice add                            | Phone with mic              | Tap the mic, say "bread"                                                                                          | Bread added; if no mic button, record the browser                                                                                                                                         | All                    |           |       |
| TS-20 | Join with code                       | Admin shares code           | Second tester signs up and joins with the code                                                                    | Sees the same list                                                                                                                                                                        | Pair                   |           |       |
| TS-21 | Wrong code                           | Verified, no family         | Join with "ABCDEFGHJKLM"                                                                                          | "That invite code is not valid"                                                                                                                                                           | Any                    |           |       |
| TS-22 | Two phones at once                   | Pair in one family          | Both add and tick items at the same time                                                                          | Each phone shows the other's change within a few seconds; nothing lost or doubled                                                                                                         | Pair, iPhone + Android |           |       |
| TS-23 | Regenerate code                      | Admin                       | Regenerate; a new person tries the old code                                                                       | Old code rejected; new code works                                                                                                                                                         | Pair                   |           |       |
| TS-24 | Leave and removal                    | Pair                        | Member leaves; rejoins; admin removes them                                                                        | After leaving or removal, the list is gone and onboarding shows                                                                                                                           | Pair                   |           |       |
| TS-25 | Shopping trip                        | Items in Costco             | Open Costco card, Screen on, tick 2 items, Done shopping, choose keep/move/remove, Finish trip                    | Ticked items cleared; others handled as chosen                                                                                                                                            | All                    |           |       |
| TS-26 | Stay signed in: close and reopen     | Signed in                   | Close the tab or app; reopen                                                                                      | List shows with no sign-in screen                                                                                                                                                         | All                    |           |       |
| TS-27 | Stay signed in: restart and days     | Signed in                   | Restart the phone; reopen after 1 day; on iPhone, reopen after 8+ days in a Safari tab and in the Home Screen app | Record whether sign-in was kept in each case                                                                                                                                              | All, iPhone both modes |           |       |
| TS-28 | Private mode                         | None                        | Sign in in a private tab, close it, reopen                                                                        | Expected: signed out                                                                                                                                                                      | Any                    |           |       |
| TS-29 | Offline add and reconnect            | Signed in, list loaded once | Airplane mode; add 3 items, tick 1; reopen the app; turn the network back on                                      | List opens offline; "Offline" shown; after reconnect, all changes sync; no duplicates or losses                                                                                           | All                    |           |       |
| TS-30 | Isolation in the UI (owner)          | Two test families A and B   | Sign in as B; look for any of A's items, stores or members                                                        | Nothing of A visible                                                                                                                                                                      | Owner                  |           |       |
| TS-31 | Signed out and removed users (owner) | Test accounts               | After sign-out, and after removal from a family, reopen the app                                                   | No family data visible                                                                                                                                                                    | Owner                  |           |       |
| TS-32 | Rules tests (owner)                  | Emulator, Java 21+          | Run `npm run test:rules`                                                                                          | All pass, including: unauthenticated read denied; member of B reading A's entries denied; B writing to A denied; unverified email denied; invites cannot be listed; A's members can write | Owner                  |           |       |
| TS-33 | Usage check (owner)                  | Beta running                | Open Firebase console Usage daily                                                                                 | Reads, writes and sign-ups well under the limits in section 11                                                                                                                            | Owner                  |           |       |
| TS-34 | Accessibility quick check            | None                        | Zoom to 200%; use VoiceOver (iPhone) or TalkBack (Android) to reach the add box and the add button; tick an item  | Nothing cut off; every control is announced with a name; targets are easy to hit                                                                                                          | iPhone + Android       |           |       |
| TS-35 | Backup and restore (admin)           | Admin with items            | Settings, Download a backup; delete an item; Restore from backup                                                  | Preview shows counts; the item comes back                                                                                                                                                 | Any                    |           |       |

The rules tests in TS-32 live in `rules-tests/rules.test.ts`. The browser tests for two isolated families are in `e2e/multi-family.spec.ts`.

## 8. Severity and priority

| Severity | Meaning                                                       |
| -------- | ------------------------------------------------------------- |
| Critical | Data loss, data visible to another account, or cannot sign in |
| High     | Core task blocked, no workaround                              |
| Medium   | Problem with a workaround                                     |
| Low      | Cosmetic or wording                                           |

Priority is set by the owner: P1 fix before the beta continues, P2 fix during the beta, P3 later.

## 9. Bug report template

```text
Title:
Steps to reproduce:
  1.
  2.
  3.
Expected result:
Actual result:
Device and OS version:
Browser and version:
Home Screen app or browser tab:
Network (Wi-Fi / cellular / offline):
Time it happened (with time zone):
Screenshot or screen recording:
Severity (your view: Critical / High / Medium / Low):
```

## 10. Feedback survey

### a. System Usability Scale

Rate each statement from 1 (strongly disagree) to 5 (strongly agree).

1. I think that I would like to use this system frequently.
2. I found the system unnecessarily complex.
3. I thought the system was easy to use.
4. I think that I would need the support of a technical person to be able to use this system.
5. I found the various functions in this system were well integrated.
6. I thought there was too much inconsistency in this system.
7. I would imagine that most people would learn to use this system very quickly.
8. I found the system very cumbersome to use.
9. I felt very confident using the system.
10. I needed to learn a lot of things before I could get going with this system.

Scoring (owner): for odd items, score minus 1. For even items, 5 minus score. Add the ten results and multiply by 2.5, for a score from 0 to 100. MeasuringU found that "The average SUS score from all 500 studies is a 68". A score above 80.3 is an A (top 10%), and below 51 is an F.

### b. Shoppy questions

1. How often did Shoppy put an item under the right store? (Almost always / Usually / Sometimes / Rarely)
2. When it was wrong, how easy was it to fix? (1 to 5)
3. How fast does adding an item feel? (1 to 5)
4. Would you keep using Shoppy after the beta? Why or why not?
5. What is missing that you expected?
6. If you could change one thing, what would it be?

### c. Optional

How likely are you to recommend Shoppy to a friend? (0 to 10)

## 11. Risk register

Re-check every limit below on firebase.google.com/pricing and the Firestore quotas page before the beta starts. They change. Values are as quoted from the official docs in 2026-10.

| Product                          | Free limit (Spark)                                           |
| -------------------------------- | ------------------------------------------------------------ |
| Firestore reads                  | "Document reads 50,000 per day"                              |
| Firestore writes                 | "Document writes 20,000 per day"                             |
| Firestore deletes                | "Document deletes 20,000 per day"                            |
| Firestore storage                | "Stored data 1 GiB"                                          |
| Firestore outbound transfer      | "Outbound data transfer 10 GiB per month"                    |
| Firestore reset                  | Free amounts reset "at midnight Pacific time"                |
| Hosting transfer                 | "360 MB/day"                                                 |
| Auth sign-ups                    | "New account creation 100 accounts/hour for each IP address" |
| Auth reset emails                | "Password reset emails 150 emails/day"                       |
| Auth verification emails         | "Address verification emails 1000 emails/day"                |
| reCAPTCHA Enterprise (App Check) | 10,000 assessments a month (from the project notes)          |

Shoppy's own numbers: a typical session is about 15 reads and 16 writes (measured on the emulator). Each write also costs one read for the membership check. The 50,000 daily reads are shared by every family on the project.

| #   | Risk                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | Likelihood | Impact        | Mitigation                                                                                                                                                                                                                                                        |
| --- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------- | ------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| R1  | Free-tier quota used up. Firebase says: "If you exceed the no-cost quota limit in a calendar month for any product, your project's usage of that specific product will be shut off for the remainder of that month." In plain words: testers would see the list stop syncing, or "Can't connect", until the limit resets. The Firestore page says daily amounts reset at midnight Pacific time, which conflicts with "remainder of that month". [TO CONFIRM: which applies; plan for the worst case] | Low        | High          | Watch the Usage tab daily (TS-33). Cap the number of testers. Keep only the 3 live listeners (entries, stores, items). Do NOT link a billing account: "linking a Cloud Billing account to your project will auto-upgrade your project to the Blaze pricing plan". |
| R2  | Group sign-up from one Wi-Fi network (for example a demo session) hits the per-IP account limit or the Identity Toolkit quotas set on the project (600 a minute, 120 a minute per user).                                                                                                                                                                                                                                                                                                             | Low        | Medium        | Ask testers to sign up on their own network or cellular, ahead of any group session.                                                                                                                                                                              |
| R3  | iPhone clears sign-in. WebKit deletes script-writable storage "after 7 days of no user interaction with the website"; Home Screen web apps are exempt. Testers who use a Safari tab may be signed out.                                                                                                                                                                                                                                                                                               | Medium     | Medium        | Ask iPhone testers to add Shoppy to the Home Screen. Measure with TS-27.                                                                                                                                                                                          |
| R4  | Security-rules gaps: `addedByName` is not tied to the writer (a member could show another name); backup and restore are admin-only in the screen only; App Check is in monitor mode, not enforced.                                                                                                                                                                                                                                                                                                   | Low        | Low to Medium | Accept for the beta, or enforce App Check first [TO CONFIRM]. A data-isolation failure suspends the beta.                                                                                                                                                         |
| R5  | Open sign-up attracts spam or fake accounts, using reads and emails.                                                                                                                                                                                                                                                                                                                                                                                                                                 | Medium     | Medium        | Email verification is required for all data. Enforce App Check. Watch new users in the Auth console; disable abusive accounts.                                                                                                                                    |
| R6  | A tester asks to delete their account; there is no button for it.                                                                                                                                                                                                                                                                                                                                                                                                                                    | Medium     | Low           | Owner deletes the account in the Firebase console and their family data by hand. [TO CONFIRM: process]                                                                                                                                                            |
| R7  | Voice input sends audio to Google through the browser's speech service.                                                                                                                                                                                                                                                                                                                                                                                                                              | Low        | Low           | Say so in the privacy notice. The mic runs only when tapped.                                                                                                                                                                                                      |

## 12. Known issues

- iPhone has not been tested yet; next-day stay-signed-in checks are not done.
- The add box is disabled while a "which store" or "did you mean" prompt is open.
- "bhendi" is an exact other name for okra in the starter items; it may be meant only as a suggestion.
- Clear list has no Undo.
- Two Shoppy tabs in one browser share one connection; test timing in a single tab.
- Not built: account deletion, store filter on the home list, swipe to delete, privacy policy page.

## 13. Privacy notice for testers

**What we collect.** Your email address, your name, your password (held by Google Firebase sign-in, never visible to us), your family's name, and what your family puts in Shoppy: items, quantities, notes, stores, and who added or ticked each item and when. On your phone, Shoppy keeps a copy of the list so it works offline, and the date of your last backup.

**Why.** To sign you in, to show your family the same list, and to keep it in sync.

**Where.** With Google Firebase, in the United States [TO CONFIRM: Firestore location us-west1]. To stop fake sign-ups, Shoppy uses Google reCAPTCHA. If you use the mic button, your browser sends the audio to its speech service (Chrome uses Google).

**Who can see it.** You, the members of your family, and the owner when helping with support.

**What we do not do.** No ads, no analytics, no trackers, and we do not sell or share your data.

**How long, and deleting it.** [TO CONFIRM: retention period]. To delete your account and data, email support@shoppy.example.com.

**Contact.** support@shoppy.example.com

> **Note to the owner (not legal advice).** California's CalOPPA requires a commercial website that collects personally identifiable information from California residents to conspicuously post a privacy policy. The FTC expects you to keep any privacy promise you make, so keep this notice true. The CCPA almost certainly does not apply at this size (its thresholds include annual gross revenue over $26,625,000), but get [TO CONFIRM: legal review] before a public launch.

## 14. Contact and support

- Support contact: support@shoppy.example.com
- How testers will be thanked: [TO CONFIRM]

## 15. Test completion report template

| Field                                                            | Value |
| ---------------------------------------------------------------- | ----- |
| Beta dates                                                       |       |
| Number of testers                                                |       |
| Devices and browsers covered                                     |       |
| Scenarios passed / failed / not run                              |       |
| Bugs by severity (Critical / High / Medium / Low)                |       |
| Open bugs at end                                                 |       |
| SUS average (and number of responses)                            |       |
| Free-tier peak usage (reads, writes per day)                     |       |
| Stay-signed-in results (iPhone tab, iPhone Home Screen, Android) |       |
| Go / no-go recommendation                                        |       |
