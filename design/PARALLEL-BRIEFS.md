# Briefs for the parallel sessions R4, R5 and R6+R7

Start each as its own Claude Code session, model Sonnet, in its own git worktree cut from `main` (tip 1131320 or later). The prompt for each is: "Read design/PARALLEL-BRIEFS.md, the Shared rules and the section for <R4 | R5 | R6+R7>, then do it." Do not start two writers in the same worktree.

## Shared rules (all three)

- Read `CLAUDE.md` and `PROGRESS.md` (the phase line and "How to run each phase") first. View only the mockups named in your section, one at a time. Never re-read the PDF.
- No new npm packages (JS is 279.4 of 300 KB gz). New screens and sheets stay lazy, keyboard usable, and pass axe in light and dark. Keep existing accessible names ("Settings", "Sign out", "Shop", "Done shopping", "Undo", "Delete", "Save", "Quantity") so e2e selectors keep working; update an e2e selector only where the UI really changed.
- New CSS goes in a NEW file next to the component, imported by it, NOT in `src/styles.css` (avoids merge conflicts between the parallel sessions).
- Do not edit `PROGRESS.md`; the main session records results.
- Run `npm ci` once first (a fresh worktree has no node_modules). `npm test` while working, then only the e2e specs you touched.
- The Firebase emulators and Playwright use fixed ports, so several sessions cannot run e2e at once. Wrap every e2e or verify run in this lock (Git Bash): `until mkdir "$TEMP/shoppy-e2e.lock" 2>/dev/null; do sleep 10; done; (npm run verify); rmdir "$TEMP/shoppy-e2e.lock"`
- Run the full `npm run verify` before each commit. Commit on your own branch, end the message with `Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>`. Do not push.
- Final message: files changed, verify result, anything that will conflict with the other sessions when merged.

## R4 Item sheet (owns src/list)

Mockup: `design/mockups/3-item-sheet.jpg`. Files: `src/list/EntryRow.tsx`, new `src/list/ItemSheet.tsx` (+ `itemSheet.css`), `src/list/ShoppingList.tsx`. Do not touch src/shopping, src/settings, src/items, src/pwa.

Tapping a list row opens a lazy bottom sheet. Title "<item> in <store>". "Move to" list of active stores, the item's primary store tagged "Usually bought here", plus "Any store". "Edit name / qty". "Delete" with the existing 5 s Undo toast, no confirm. It REPLACES the inline edit panel and the "Always buy X at Y?" prompt (`offerAlways` / `RowUi` in ShoppingList.tsx): moving an entry to a store still teaches the item that store (use `learn()` from src/routing) without asking. Focus moves into the sheet, Escape closes it, focus returns to the row. Update the e2e selectors in smoke, m5 and m6 where the inline panel is gone. Commit: `feat(ui): R4 item sheet`.

## R5 Shopping mode + finish trip (owns src/shopping, src/data/actions.ts)

Mockups: `design/mockups/4-shop.jpg` and `5-finish-trip.jpg`. Files: `src/shopping/ShoppingMode.tsx`, `useWakeLock.ts` (new only if the wake lock is not separate yet), `src/data/actions.ts`, new `src/shopping/shopping.css`. Do not touch src/list (a tiny change in ShoppingList.tsx only if unavoidable, and say so).

Back button, store name with icon, "Screen on" toggle pill (existing wake lock). "1 of 4 in cart" + progress bar + "Saved offline" status. Banner when another member adds to this store while you shop ("John added Olive oil · just now", from the entries listener already loaded, no new reads). Big card rows with a round check; checked rows move to "In cart · N" with strikethrough. Sticky "Done shopping" opens a sheet "Finish <store> trip?", "N items in cart will be cleared", and for each unbought item Keep for next trip / Move to other store / Remove; buttons "Finish trip" / "Keep shopping"; ONE batch write (`writeBatch`) and the existing Undo toast. Entries are never hard-deleted (soft delete only). Writes send `serverTimestamp()` and `updatedBy`; never await writes on the check path. No aisle sections. Add unit tests for new pure logic (for example the finish-trip plan). Plan said Opus; the user chose Sonnet, so take extra care with the batch write and Undo. Commit: `feat(ui): R5 shopping mode and finish trip`.

## R6 Settings, then R7 Install sheet (owns src/settings, src/items, src/backup, src/pwa)

Mockups: `6-settings-stores.jpg`, `7-settings-family.jpg`, `8-install-ios.jpg` in `design/mockups/`. Two commits, R6 first. Do not touch src/list or src/shopping. CSS in new `src/settings/settings.css` and `src/pwa/install.css`.

R6 (`src/settings/SettingsScreen.tsx`, `AdminSection.tsx`, `src/items/ItemsScreen.tsx`, `src/backup/` for the "Last: <date>" note): two tabs, Stores | Family & account. Stores: drag to reorder with pointer events (keep Move up/down as the keyboard fallback, no dnd library); tap a store to expand Name / Color / Emoji / Hide store (= archive, with Restore); "Add store"; row "Items the app remembers · N" opens the Items screen. Family: member rows with initial avatar and role; allowlisted emails without a member doc show "Invited · not joined yet"; "Share invite link" uses `navigator.share` with the site URL (fallback: copy); "Invite by email instead" is a `mailto:` link; Backup: "Download a backup" with "Last: <date>" (localStorage, per device) and "Restore from backup" with a preview of counts before writing; Account: Sign out. Emoji editing for stores goes here. Admin-only parts stay in the lazy AdminSection chunk. Commit: `feat(ui): R6 settings`.

R7 (`src/pwa/InstallPrompt.tsx`): bottom sheet with app icon, "Put Shoppy on your Home Screen", "Opens full screen and works offline", numbered steps (iOS: Share, Add to Home Screen, Add; Android: the native install prompt button), "Not now" (remember the dismissal as now). Keep the installable e2e test in m5.spec.ts passing. Commit: `feat(ui): R7 install sheet`.
