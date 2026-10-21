# Build plan for requirements 001-006

Split into tracks that own **different files**, so they can run side by side without clashing, in three waves. Follow the memory rules below; a PC already ran out of memory once from several Java or Playwright runs at the same time.

## Memory and safety rules (HARD, every track)

- **Only the wave 3 session starts the emulators (Java), Playwright, `npm run test:rules` or the full `npm run verify`.** Before wave 3 starts, check nothing holds the ports: `netstat -ano | findstr ":8080 :9099 :4000"`.
- Tracks in waves 1 and 2 use only: `npm run typecheck`, `npm run lint`, and single-file Vitest (`npx vitest run <file> --maxWorkers=2`). Never `npm test` for the whole suite, never a dev server, never a browser.
- Work in this one folder (no worktrees: each would need its own node_modules). Touch only the files your track owns. **Commit nothing.** Do not edit PROGRESS.md, this plan, or the requirements. Report in your final message instead.
- Typecheck or lint errors in files you do not own come from other tracks mid-edit: ignore them, and only make sure your own files are clean.
- No new npm packages. No Firestore rules change. No new listeners. No deploy, no push.
- Read first: CLAUDE.md, the requirement file(s) for the track, and only the source files you own or need to read. Do not read node_modules, dist, coverage or package-lock.json. Do not re-read PROGRESS.md in full; it is long. Search it for what you need.
- Write the e2e specs for your track, but do not run them. Wave 3 runs and fixes them.
- Use the Sonnet model for every track.

## Wave 1 (run these 5 at the same time; all light)

### T1: 002 "Use with AI" prompt

Requirement: `requirements/002-use-with-ai-prompt.md`.
Owns: `src/settings/SettingsScreen.tsx`, new `src/settings/UseWithAi.tsx`, new `src/settings/aiPrompt.ts` (+ unit test), `src/settings/settings.css`, new `e2e/use-with-ai.spec.ts`.

### T2: 003 shop mode, no layout jump

Requirement: `requirements/003-shop-mode-no-layout-jump.md`.
Owns: `src/shopping/ShoppingMode.tsx`, `src/shopping/shopping.css`, the shopping e2e spec(s) and any unit test that mentions "Everything is in the cart" (find them with Grep first, edit only those).

### T3: 001 paste a list, building blocks only

Requirement: `requirements/001-paste-list-in-add-box.md`.
Owns: new `src/routing/parseList.ts` (+ unit tests, all the parsing rules and the 30-item limit), new lazy `src/list/ListPreview.tsx` + `src/list/listPreview.css` (the preview sheet as a standalone component with props: parsed rows, stores, onAdd, onCancel; reuse `src/ui/Sheet.tsx`), `src/data/actions.ts` (add `addEntries(actor, rows)`: one `writeBatch`, not awaited, same fields and timestamps as a single add), new `e2e/paste-list.spec.ts` (written against the final behaviour).
Does NOT touch `src/list/ShoppingList.tsx`: T6 wires it in. Export a small, documented interface for T6.

### T4: 004 strike-through width and 006 shorter rows

Requirements: `requirements/004-home-strike-through-word-only.md`, `requirements/006-shorter-home-rows.md` (read both; they touch the same CSS, so one track).
Owns: `src/styles.css`, `src/list/EntryRow.tsx` (move the added-by element inline, make the name element only as wide as its text; do not add press or drag handlers, T6 does), the Home e2e spec(s) that assert row size or the old layout (find with Grep, edit only those), new `e2e/rows.spec.ts` for the width and height checks.
Start with the "Measure first" step of 006: since you cannot run a browser here, record the CSS-derived heights in your final report and leave the live measurement to wave 3.

### T5: 005 long press, building blocks only

Requirement: `requirements/005-long-press-move-and-reorder.md`.
Owns: new `src/list/useLongPressDrag.ts` (+ unit tests: timer, 8 px threshold, cancel, auto-scroll maths, new `sortOrder` values for a moved card with archived stores untouched), new `src/list/DragLayer.tsx` (floating clone and live region), new `src/list/drag.css` (lift, greyed-out states via `data-dragging`, highlight, touch-action, no-callout), `src/data/group.ts` (one shared sorted-stores list so the card order and the section order always match; update `group.test.ts`).
Does NOT touch `ShoppingList.tsx`, `EntryRow.tsx` or `actions.ts`. Export the hook and layer with a documented interface for T6.

## Wave 2 (one session, after wave 1 is done; light)

### T6: wire it all into the Home list

Owns: `src/list/ShoppingList.tsx`, `src/list/EntryRow.tsx` (press handlers only), `src/data/actions.ts` (only a variant of `reorderStores` that returns the previous order, if the Undo needs it), new `e2e/drag.spec.ts`.
Do: (1) paste and Enter handling in the add box using T3's parser and preview (single item path unchanged); (2) long-press item move and store-card reorder using T5's hook and layer, the greyed-out states, the "Drop here" placeholders, the Undo toasts, and the card order equal to the section order; (3) `data-dragging` attribute on the Home container. Keep every existing accessible name. Run typecheck, lint and the unit tests of the files touched by T3, T5 and T6.

## Wave 3 (one session, alone; heavy)

### T7: verify, fix, record, commit

1. Check the ports are free (`netstat -ano | findstr ":8080 :9099 :4000"`). If busy, wait.
2. Run `npm run verify` once. Fix what the tracks left broken (selectors, types, e2e specs that were written but never run, rows tests needing real numbers). Re-run only the failing spec while fixing, then one full verify at the end.
3. Check the JS total is under 300 KB gz (it was 293.8 before). If it is over, stop and report; do not remove features.
4. Do the "Measure first" step of 006 with the built-in browser pane (390 px, light and dark, `scale: 0.5`, one screenshot per screen) and record the before and after numbers in PROGRESS.md.
5. Update PROGRESS.md (short) and the status column in `requirements/README.md` to "Built, phone checks pending".
6. Commit with Conventional Commits and the required trailer; one commit is fine if the changes are intertwined. No push, no deploy (ask first).
7. List for the user the checks only a person can do: Android and iPhone long-press feel, tap accuracy on shorter rows, a real answer from Claude, Gemini and ChatGPT pasted into the add box, 200% text size.
