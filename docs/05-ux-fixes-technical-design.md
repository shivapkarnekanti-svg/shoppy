# Shoppy UX fixes and motion: technical design

Oct 20, 2026 · for the app team (Claude Code sessions on Sonnet)

Source: [04-ux-test-report-and-motion-spec.md](./04-ux-test-report-and-motion-spec.md). Finding numbers (#1 to #28) and motion moments refer to that report. This document is the build spec. If it disagrees with the report, follow this document: section 2 lists where and why.

**How to use it.** Each track (T1 to T6) is self-contained. Read sections 0 to 4 plus your own track section. Do not read the others. Do not read the report unless your section tells you to.

---

## 0. Ground rules (every track)

From `CLAUDE.md` and `PROGRESS.md`. These are hard rules.

1. **No new npm packages.** JS is 288.1 of 300 KB gz. The whole project may add at most **4 KB gz of JS**. CSS does not count toward the budget (`scripts/check-size.mjs` only counts `.js`), so put motion in CSS.
2. **Never `await` Firestore writes on the add, check or move path.** Use `updateDoc` with only the fields you change, plus `stamp(a)` (`updatedAt: serverTimestamp()`, `updatedBy`). Entries are never hard-deleted. Soft delete sets `deletedAt`.
3. **No rules change** anywhere in this work. `firestore.rules` and `rules-tests/` are read-only. Item delete (`forgetItem`) is already allowed by the rules (`items` has `allow delete: if isMember`). New invite codes use a subset of the alphabet the rules already accept.
4. **Never render user text as HTML.** No `dangerouslySetInnerHTML`.
5. **Keep accessible names the e2e suite uses**: "Settings", "Sign out", "Shop", "Done shopping", "Undo", "Delete", "Save", "Quantity", "Back", "Back to list", "Add an item", "Add", "Account menu", "Clear list", "Finish trip", "Keep shopping". Add a name, don't rename one. Where a finding forces a rename, the track says so explicitly and T6 updates the selector.
6. **Light and dark.** Every new color is a token defined in both themes in `src/styles.css` (T1 only).
7. **Reduced motion** (`prefers-reduced-motion: reduce`): movement turns into a 100 to 150 ms fade or nothing, but every state change still shows (report, "When reduce motion is on"). Playwright already runs with `reducedMotion: 'reduce'`.
8. **Animate only `transform` and `opacity`.** The one exception is the row-height collapse, done with `grid-template-rows` (T1 CSS). No `backdrop-filter`. No animation library. No keyframes on anything that can be toggled (use transitions so a second tap reverses mid-way).
9. **Memory rule (HARD).** Only the integration session (T6) may start the Firebase emulators (Java), Playwright, `npm run test:rules`, `npm run test:e2e` or `npm run verify`. Tracks T1 to T5 use only:
   - `npx eslint <your files>` and `npx prettier --check <your files>`
   - `npx vitest run <one test file> --maxWorkers=2`
   - `npx tsc --noEmit` **once**, at the end of the track. Errors in files you don't own are expected while other tracks run: ignore them, fix only your own.
   - No `npm run dev`, no browser, no Playwright.
10. **Same folder, no worktrees, no commits.** Tracks work in the main checkout and touch only the files they own (section 11). T6 makes the commit. Never edit `PROGRESS.md` (T6 does). Never run `git add`, `git stash`, `git checkout` or `git reset`.
11. **Match the code around you**: short doc comments on exported functions, `WithId<T>`, `Actor`, the existing naming. Prettier settings are in the repo. Run prettier on your files.
12. **Final report** (last message of every track): files changed; new exports with signatures; e2e selectors you broke (file, line, old text, new text); anything left undone and why.

---

## 1. Finding to track map

| #   | Sev | Finding (short)                                                                                      | Track                                                |
| --- | --- | ---------------------------------------------------------------------------------------------------- | ---------------------------------------------------- |
| 1   | H   | Shopping-mode "×" deletes instantly                                                                  | T4                                                   |
| 2   | H   | Add box locks while asking for a store, focus lost                                                   | T3 (logic from T2)                                   |
| 4   | H   | Destructive actions green, Sign out red                                                              | T1 (tokens/classes), T4, T5                          |
| 3   | M   | Faint text-box edges                                                                                 | T1                                                   |
| 5   | M   | "Did you mean" keeps the typo on the list                                                            | T3                                                   |
| 6   | M   | Same name makes a second row                                                                         | T2 (helpers), T3                                     |
| 7   | M   | "@tj" initials not recognized                                                                        | T2 (parse), T3 (preview warning)                     |
| 8   | M   | Typo not suggested while typing                                                                      | T2 (suggest), T3 (render)                            |
| 9   | M   | Undo toast too short                                                                                 | T1 (UndoToast), T3 (wiring)                          |
| 10  | M   | Finish-trip Move dropdown unclear, no confirmation                                                   | T4, T3 (toast)                                       |
| 11  | M   | Remembered item can't be deleted; "add pasta" from voice                                             | T2 (actions, stripCommand), T5 (Forget), T3 (voice)  |
| 12  | M   | "Move to" gives no feedback                                                                          | T3                                                   |
| 13  | M   | Add bar and Done shopping float mid-screen                                                           | T1 (shell CSS), T4 (check shop layout)               |
| 14  | M   | Square checkbox on Home                                                                              | T1 (`Check`), T3, T4                                 |
| 15  | M   | Two different back controls                                                                          | T3 (Settings/Items header), T1 (`.icon-btn`)         |
| 16  | M   | Done shopping disabled with nothing ticked                                                           | T4                                                   |
| 17  | M   | Share invite / invite by email missing                                                               | T5                                                   |
| 18  | L   | Developer note in item sheet                                                                         | T5                                                   |
| 19  | L   | Text-character icons                                                                                 | T1 (`Icon`), each owner replaces glyphs in its files |
| 20  | L   | "☀ On" pill                                                                                          | T4                                                   |
| 21  | L   | Bare "2" quantity, different places                                                                  | T2 (`formatQty`), T3, T4                             |
| 22  | L   | Store prompt order ignores Settings                                                                  | T3                                                   |
| 23  | L   | Store prompt not a labelled group/dialog                                                             | T3                                                   |
| 24  | L   | Offline pill and banner repeat; banner pushes page                                                   | T1 (CSS), T5                                         |
| 25  | L   | Clear list is a centered pop-up                                                                      | T5 (dialog), T3 (parent)                             |
| 26  | L   | Invite code look-alike characters                                                                    | T2 (alphabet, format), T5 (display)                  |
| 27  | L   | Store chip taller than Qty/Item chips                                                                | T3                                                   |
| 28  | L   | Emoji field has no picker; colors wrap 7 + 1                                                         | T5                                                   |
| —   | —   | Motion tokens, press, tick, rows, sheets, toast, menu, tabs, sync, offline, view transition, haptics | T1 (primitives), T3, T4, T5 (use)                    |
| —   | —   | Stale copy: Clear list says "You can undo it for 5 seconds", but its Undo was removed on 2026-10-20  | T5                                                   |

---

## 2. Decisions (defaults chosen; the user can override before running)

Several report recommendations clash with decisions the user made on 2026-10-20 (PROGRESS.md, "Shop mode simplification"). Defaults:

| ID  | Topic                                             | Default                                                                                                                             | Why                                                                                                                                                                      |
| --- | ------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| D1  | Finish-trip Undo (#10)                            | Show the toast "Costco trip done · 2 cleared" **with no Undo**                                                                      | The user removed trip Undo on 2026-10-20. The confirmation is the part the report asks for.                                                                              |
| D2  | Ticked rows fold into "In cart (5)" (motion spec) | **Skip.** Ticked rows stay in place, dimmed and struck through.                                                                     | Same 2026-10-20 decision: "ticked items stay in place".                                                                                                                  |
| D3  | Shopping-mode "×" (#1)                            | **Remove it.** Removing an item from shopping mode goes through the finish sheet's "Remove".                                        | Report's first choice. It also needs no Undo, which matches 2026-10-20.                                                                                                  |
| D4  | Same name already on the list (#6)                | **Merge into the open row's quantity** and toast "Already on the list · now ×3" with Undo                                           | One step, can be undone. Asking would stop typing again, which is the problem #2 fixes.                                                                                  |
| D5  | "Hide store" color                                | **Neutral**, not danger                                                                                                             | Hiding archives the store and can be undone with Restore. Danger is for delete and remove (#4).                                                                          |
| D6  | Group label for items without a store             | **Keep "No store"** (the report says "Unsorted")                                                                                    | Same meaning, and the e2e suite matches "No store".                                                                                                                      |
| D7  | Row glide between store groups (motion spec)      | Rows **leave** the old group and **enter** the new group with a store-color flash, then scroll into view. **No** cross-group glide. | Firestore applies the change in an async snapshot, so a View Transition can't capture it. Home to shopping mode does use a View Transition, because that is local state. |
| D8  | iPhone hidden-switch haptic hack                  | **Not built**                                                                                                                       | The report calls it an optional experiment that may stop working.                                                                                                        |

---

## 3. Architecture overview

```
src/styles.css          T1  tokens (motion, --field-line), global motion classes, check, toast, sheet, shell
src/ui/icons.tsx        T1  <Icon name=…/> inline SVG set               (new)
src/ui/Check.tsx        T1  round animated checkbox                      (new)
src/ui/Sheet.tsx        T1  bottom-sheet primitive with exit animation   (new)
src/ui/UndoToast.tsx    T1  toast with countdown, pause, dismiss         (new)
src/ui/motion.ts        T1  withTransition, tapHaptic, reducedMotion, usePresence (new)
src/data/quantity.ts    T2  formatQty, addQuantities                     (new)
src/data/actions.ts     T2  + setQuantity, forgetItem
src/data/duplicates.ts  T2  + findOpenSame
src/data/suggest.ts     T2  typo fallback
src/data/inviteCode.ts  T2  28-char alphabet, formatInviteCode
src/routing/parse.ts    T2  initials, unmatched token
src/routing/normalize.ts T2 + stripCommand
src/list/* (most)       T3  add flow, rows, feedback, header back
src/shopping/*          T4  shopping mode, finish sheet
src/settings/*, src/items/*, list chrome files   T5
e2e/*, PROGRESS.md, docs index                   T6
```

Data flow does not change. There are still three listeners, no new reads, and the same write functions, plus two new ones (`setQuantity`, `forgetItem`). Local UI state is new: row routing prompts and the presence bookkeeping for animations.

---

## 4. Shared contracts (T1 and T2 build these; T3 to T5 code against them)

If a track needs a contract that isn't there yet (wave 2 starts after wave 1, so it should be), code against the signature below exactly.

### 4.1 CSS tokens and global classes (T1, `src/styles.css`)

Add to `:root` (shared by both themes):

```css
--dur-press: 100ms;
--dur-fast: 150ms;
--dur-base: 200ms;
--dur-sheet: 300ms;
--dur-flash: 900ms;
--ease-standard: cubic-bezier(0.2, 0, 0, 1);
--ease-enter: cubic-bezier(0.05, 0.7, 0.1, 1);
--ease-exit: cubic-bezier(0.3, 0, 0.8, 0.15);
--undo-ms: 8000ms;
```

New color token `--field-line`: light `#868b92`, dark `#707070` (#3). Use it for the border of `input:not([type='checkbox'])`, `select` and `textarea`. `--line` stays for dividers and cards.

Global classes. Wave-2 tracks use these and must not redefine them:

| Class / selector                                                   | Behavior                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| ------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `button:active:not(:disabled)`, `.pressable:active`                | `transform: scale(0.97)`, slightly darker background (`color-mix(in srgb, currentColor 8%, transparent)` layered via `background-image`), transition `var(--dur-press) var(--ease-standard)`. Reduced motion: no scale.                                                                                                                                                                                                                                                         |
| `button.danger`, `button.link.danger`                              | `color: var(--danger)`. A link stays underlined.                                                                                                                                                                                                                                                                                                                                                                                                                                |
| `button.link.neutral`, `.btn-neutral`                              | `color: var(--fg)` (for Sign out, Hide store).                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| `.icon-btn`                                                        | 44×44 round button, `background: var(--surface)`, no border, centers an `<Icon>`. Used for every back control (#15).                                                                                                                                                                                                                                                                                                                                                            |
| `.check-wrap`, `.check`, `.check-mark`                             | Round check (see 4.3). Replaces the old `.check` rules (`styles.css` around line 309). Sizes: default 28 px visual inside a 44 px hit area; `.check-wrap.lg` 32 px visual inside the row.                                                                                                                                                                                                                                                                                       |
| `.row-name` (applied to the name span)                             | Strikethrough drawn as a background line: `background: linear-gradient(currentColor, currentColor) 0 55% / 0% 2px no-repeat; box-decoration-break: clone`. When `.done .row-name`: `background-size: 100% 2px; color: var(--muted)`. Transition `background-size, color var(--dur-fast) var(--ease-standard)`. The old `text-decoration: line-through` rules on `.done .name` must go, both in `styles.css` and in any other file that T1 owns. Wave-2 owners remove their own. |
| `.row-enter`                                                       | `animation: row-in var(--dur-base) var(--ease-enter), flash var(--dur-flash) linear`. `@keyframes row-in { from { opacity: 0; transform: translateY(8px) } }`. `@keyframes flash { from { background-color: color-mix(in srgb, var(--store, var(--accent)) 16%, transparent) } }`. The row sets `--store` inline from its store color token (for example `style={{'--store': 'var(--c-blue)'}}`).                                                                               |
| `.row-flash`                                                       | Only the `flash` animation (for a row that changed, such as a quantity merge). Restart it by changing the React `key` of an inner span, or by removing and re-adding the class on the next frame.                                                                                                                                                                                                                                                                               |
| `.row-wrap` / `.row-wrap.leaving`                                  | `li.row-wrap { display: grid; grid-template-rows: 1fr; transition: grid-template-rows var(--dur-fast) var(--ease-exit) var(--dur-fast) }`. The inner `.row-inner { min-height: 0; overflow: hidden; transition: transform, opacity var(--dur-fast) var(--ease-exit) }`. With `.leaving`: rows `0fr`, inner `translateX(-24px)`, `opacity: 0`. Total 300 ms.                                                                                                                     |
| `.fade-in`                                                         | `animation: fade-in var(--dur-sheet) var(--ease-standard)`. For the empty-state message.                                                                                                                                                                                                                                                                                                                                                                                        |
| `.assist-in`                                                       | Once on mount: fade in and rise 4 px over `--dur-fast`, `--ease-enter`.                                                                                                                                                                                                                                                                                                                                                                                                         |
| `.menu` (existing)                                                 | Add `transform-origin: top right; animation: menu-in var(--dur-fast) var(--ease-enter)` (from `opacity: 0; transform: scale(0.95)`).                                                                                                                                                                                                                                                                                                                                            |
| `.ui-scrim`, `.ui-sheet`, `.ui-sheet.closing`, `.ui-scrim.closing` | See 4.4.                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| `.ui-toast` and its parts                                          | See 4.5.                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| `.notice` (offline banner)                                         | Overlay instead of push (#24): `position: fixed; top: env(safe-area-inset-top); left: 0; right: 0; z-index: 20;` centred with `max-width: 32rem; margin: 0 auto`. Slide in with `translateY(-100%)` to `0` over `--dur-base`. `.notice.back` uses the accent color for the "Back online" state.                                                                                                                                                                                 |
| `.sync` pill (existing)                                            | Add `.sync.quiet { opacity: 0; transition: opacity var(--dur-sheet) var(--ease-standard) }` and `.sync .pop { animation: pop var(--dur-fast) var(--ease-enter) }` (scale 0.6 to 1). `.sync.saving .mark { animation: pulse 1.2s ease-in-out infinite }` (opacity 1 to 0.4). Reduced motion: no pulse, no pop.                                                                                                                                                                   |
| App shell (#13)                                                    | `#root { min-height: 100dvh; display: flex; flex-direction: column }`. `.list` becomes `flex: 1; display: flex; flex-direction: column; gap: 16px` (it was a grid, so keep the same gap and padding). `.addwrap { margin-top: auto }`. Check the auth screens still look the same.                                                                                                                                                                                              |
| View transitions                                                   | `::view-transition-group(*) { animation-duration: var(--dur-sheet); animation-timing-function: var(--ease-standard) }`                                                                                                                                                                                                                                                                                                                                                          |
| Reduced-motion block                                               | One `@media (prefers-reduced-motion: reduce)` block at the end of `styles.css`, following the report: view transitions off; `.ui-sheet`, `.ui-toast`, `.row-enter` and `.notice` become a 150 ms `fade-in`; `.row-wrap.leaving` collapses with no slide; no press scale; flash stays (it is a color change). The countdown bar stays.                                                                                                                                           |

`src/main.tsx` (T1): add `document.addEventListener('touchstart', () => {}, { passive: true })` so `:active` fires on iOS Safari.

### 4.2 Icons (T1, `src/ui/icons.tsx`)

```ts
export type IconName =
  | 'back'
  | 'close'
  | 'chevron-down'
  | 'chevron-right'
  | 'check'
  | 'sun'
  | 'plus'
  | 'mic'
  | 'globe'
  | 'sync'
  | 'offline'
  | 'drag'
export function Icon(props: {
  name: IconName
  size?: number /* default 24 */
  className?: string
}): JSX.Element
```

Each icon is a 24×24 `<svg aria-hidden="true" focusable="false">` with `fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"`, aligned with `vertical-align: middle`. Paths:

| name          | `d`                                                                                                                                    |
| ------------- | -------------------------------------------------------------------------------------------------------------------------------------- |
| back          | `M15 18l-6-6 6-6`                                                                                                                      |
| close         | `M6 6l12 12M18 6L6 18`                                                                                                                 |
| chevron-down  | `M6 9l6 6 6-6`                                                                                                                         |
| chevron-right | `M9 6l6 6-6 6`                                                                                                                         |
| check         | `M5 12.5l4.5 4.5L19 7`                                                                                                                 |
| sun           | `M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8ZM12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4` |
| plus          | `M12 5v14M5 12h14`                                                                                                                     |
| mic           | `M12 15a3 3 0 0 0 3-3V6a3 3 0 0 0-6 0v6a3 3 0 0 0 3 3Zm5-3a5 5 0 0 1-10 0M12 17v4`                                                     |
| globe         | the path used today in `ItemSheet.tsx` ("Any store")                                                                                   |
| sync          | `M20 12a8 8 0 0 1-14.3 4.9M4 12a8 8 0 0 1 14.3-4.9M18 3v4h-4M6 21v-4h4`                                                                |
| offline       | `M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16Z`                                                                                                 |
| drag          | `M9 6h.01M15 6h.01M9 12h.01M15 12h.01M9 18h.01M15 18h.01` (stroke-width 3)                                                             |

Text glyphs to replace (#19): `⌄ › × ← ☀ ✓ ↻ ○` in JSX. Each owner replaces the glyphs in its own files. Store emoji are user data, so they stay.

### 4.3 Check (T1, `src/ui/Check.tsx`)

```ts
export function Check(props: {
  id: string // e.g. `chk-${entry.id}`. The e2e suite and focus code rely on this id
  label: string // accessible name, usually entry.displayText
  checked: boolean
  onChange: (checked: boolean) => void
  size?: 'md' | 'lg' // lg in shopping mode
}): JSX.Element
```

Markup: `<span className="check-wrap [lg]"><input type="checkbox" className="check" id aria-label checked onChange/><svg className="check-mark" viewBox="0 0 24 24" aria-hidden><path d="M6 12.5l4 4 8-9" pathLength="20"/></svg></span>`. The input keeps its native checkbox role. Make it `appearance: none`, round, `border: 2px solid var(--field-line)`, filled with `var(--accent)` when checked (`background-color` transition `--dur-fast`). Fill grows from the centre using an inset `box-shadow`. The mark draws itself with `stroke-dasharray: 20; stroke-dashoffset: 20 → 0`, transition `--dur-fast`, delay 50 ms, stroke `var(--on-accent)`, `pointer-events: none`. When it changes to checked, call `tapHaptic(10)`.

### 4.4 Sheet (T1, `src/ui/Sheet.tsx`)

```ts
export interface SheetApi {
  close: () => void
}
export function Sheet(props: {
  labelledBy: string // id of the title inside the sheet
  onClose: () => void // called AFTER the exit animation
  role?: 'dialog' | 'alertdialog' // default 'dialog'
  initialFocus?: string // selector inside the sheet; default the first focusable
  className?: string // extra class on the panel, e.g. 'sheet' or 'trip-sheet'
  children: (api: SheetApi) => ReactNode
}): JSX.Element
```

- Renders `div.ui-scrim` (backdrop fades to 40% black over `--dur-base`). Inside it, `div.ui-sheet[role][aria-modal=true][aria-labelledby][tabIndex=-1]` (slides up from `translateY(100%)` over `--dur-sheet` with `--ease-enter`), plus a grab handle `span.ui-grab[aria-hidden]`.
- `close()` adds `.closing` (sheet slides down over `--dur-base`, `--ease-exit`, scrim fades), then calls `onClose` on `animationend`. A 300 ms timeout is the fallback. With reduced motion it calls `onClose` at once. A second `close()` while closing does nothing.
- Escape and a tap on the scrim call `close()`. Tab is kept inside (copy the existing loop from `FinishSheet.tsx`). On mount it focuses `initialFocus` or the first focusable. On unmount it gives focus back to the element that had it before opening, if that element is still connected.
- **Pattern for actions**: do the write first, then `close()`. Never put a write in `onClose`, and never wait for the animation before writing.
- The handle is decorative. Drag-to-close is **not** built (out of scope), so the handle stays `aria-hidden`.

### 4.5 UndoToast (T1, `src/ui/UndoToast.tsx`)

```ts
export interface ToastMsg {
  id: number // new id = new toast (restarts the timer and the bar)
  text: string
  action?: { label: string; run: () => void } // label "Undo" for undo toasts
}
export function UndoToast(props: {
  toast: ToastMsg | null
  onDone: () => void // timer ran out, Dismiss tapped, or action tapped (after run())
  ms?: number // default 8000 (#9)
  className?: string // e.g. 'above-bar'
}): JSX.Element | null
```

- `div.ui-toast[role=status]`: text, optional action button, and a Dismiss icon button (`aria-label="Dismiss"`, `Icon close`). It is required for reduced motion and it helps everyone.
- A 2 px countdown bar (`::after`, `transform: scaleX(1 → 0)`, linear, `animation-duration: var(--undo-ms)`; set `--undo-ms` inline from `ms`).
- The timer and the bar **pause** while the toast is hovered or has focus inside (`:hover`, `:focus-within` → `animation-play-state: paused`; in JS keep the remaining time). They resume on leave.
- Enter: rises 16 px and fades in, `--dur-base`, `--ease-enter`. Exit: 150 ms fade, then `onDone`.

### 4.6 Motion helpers (T1, `src/ui/motion.ts`)

```ts
export const reducedMotion: () => boolean // matchMedia('(prefers-reduced-motion: reduce)').matches, false if no matchMedia
export function withTransition(update: () => void): void
// document.startViewTransition(() => flushSync(update)) when supported and motion is allowed; else update()
export function tapHaptic(pattern: number | number[] = 10): void
// navigator.vibrate?.(pattern) in try/catch; no-op when unsupported or reduced motion

export interface Presence<T> {
  item: T
  key: string
  phase: 'idle' | 'enter' | 'exit'
}
export function usePresence<T>(
  items: readonly T[],
  keyOf: (t: T) => string,
  exitMs = 300,
): Presence<T>[]
```

`usePresence` semantics (unit-test each):

1. First render: every item is `idle`. Nothing animates when a screen opens (report, "Motion to avoid": no staggered entrances).
2. A key first seen after the first render is `enter`, and stays `enter` for as long as it is in the list. The CSS animation runs once on mount, so a later Firestore snapshot doesn't replay it.
3. A key that disappears is kept at its last index with phase `exit` for `exitMs`, then dropped. It is `0` when `reducedMotion()`.
4. A key that comes back while exiting (Undo) becomes `enter` again.
5. Must pass `eslint-plugin-react-hooks` v7 (no ref reads during render, no unconditional setState in effects). Use the "store previous props in state and compare during render" pattern for the diff, and one `useEffect` timer to drop expired exits.

### 4.7 Pure logic (T2)

```ts
// src/data/quantity.ts (new)
export function formatQty(q: string): string
//  '' → '';  '2' → '×2';  '1.5' → '×1.5';  '2 lb' → '2 lb';  'a dozen' → 'a dozen'
export function addQuantities(a: string, b: string): string | null
//  Empty counts as 1. Both whole numbers → the sum as a string ('' + '' → '2', '2' + '1' → '3').
//  Otherwise combineQuantities([a, b]) from duplicates.ts ('2 lb' + '1' → '2 lb + 1').
//  null when the result is longer than LIMITS.quantity.

// src/data/duplicates.ts (add)
export function findOpenSame(entries: WithId<Entry>[], name: string): WithId<Entry> | null
//  The oldest entry that is unchecked and not deleted, with canon(displayText) === canon(name), in any store.

// src/data/actions.ts (add; follow editEntry's style: countWrites(1), void updateDoc/deleteDoc)
export function setQuantity(a: Actor, id: string, quantity: string): void // updateDoc { quantity, ...stamp(a) }
export function forgetItem(a: Actor, itemId: string): void // void deleteDoc(itemRef) — entries keep their itemId; routing falls back to the name

// src/routing/normalize.ts (add; export from routing/index.ts)
export function stripCommand(spoken: string): string
//  Drops leading command words, case-insensitive, repeatedly: "add", "buy", "get", "please",
//  "i need", "we need", "put", "to the list"/"to my list" at the end. "add pasta" → "pasta",
//  "Buy 2 pounds of rice" → "2 pounds of rice". Never returns '' when the input had other words.

// src/routing/parse.ts (change)
interface Parsed {
  text: string
  storeId: string | null
  unmatched: string | null
}
//  Token rules, first store in family order wins: (1) prefix of the full name or of a word (today),
//  (2) equals the initials of the name's words: "Trader Joe's" → "tj", "Indian store" → "is",
//  (3) prefix of the initials. An "@token" that fits no store is REMOVED from text and returned as
//  unmatched ("test pears @tj" with no match → text "test pears", unmatched "tj"). A bare "@" is
//  left alone (unmatched null).

// src/data/suggest.ts (change)
export interface Suggestion {
  item: WithId<Item>
  boughtAt: Timestamp | null
  typo?: boolean
}
//  When the prefix search finds nothing and canon(query).length >= 3, run match(canon(query), items).
//  If it returns kind 'suggestion', return [that item with typo: true]. Reuse match(); don't copy
//  the distance code.

// src/data/inviteCode.ts (change)
export const INVITE_ALPHABET = 'ACDEFGHJKLMNPQRTUVWXYZ234679'
//  The old 32-char alphabet minus B, S, 5, 8 (0/O and 1/I were already out): 28 chars, a subset of
//  the rules regex, so no rules change. Assert the length (28) in a unit test.
export const INVITE_LENGTH = 12 // 12 × log2(28) ≈ 57.7 bits
export function generateInviteCode(): string // rejection sampling: draw bytes, keep b < 252 (= 9×28), use b % 28
export function formatInviteCode(code: string): string // 'ABCDEFGHJKLM' → 'ABCD EFGH JKLM' (groups of 4)
//  normalizeInviteCode is unchanged (it already strips spaces and dashes), so old codes still work.
```

---

## 5. Track T1: foundation (wave 1)

**Owns:** `src/styles.css`, `src/main.tsx`, new `src/ui/icons.tsx`, `src/ui/Check.tsx`, `src/ui/Sheet.tsx`, `src/ui/UndoToast.tsx`, `src/ui/motion.ts`, and new tests `src/ui/motion.test.ts`, `src/ui/UndoToast.test.tsx`, `src/ui/Sheet.test.tsx`.

**Read:** this section, 0 to 4, `src/styles.css`, `src/list/ShoppingList.tsx` (only the toast code), `src/shopping/FinishSheet.tsx` (focus-trap pattern), `src/shopping/shopping.css` (round check styles to lift into the global `.check`).

Build everything in 4.1 to 4.6. Notes:

- Don't change any component outside `src/ui/` and `main.tsx`. The wave-2 tracks adopt the primitives.
- Keep old class names working until wave 2 replaces them. The old `.toast` and `.sheet` rules stay. The new rules are additive, except for `.check`, `.done .name`, the input border and the shell. Those change globally on purpose (#3, #13, #14).
- Light mode: check each new color pair for 4.5:1 text and 3:1 UI contrast. Put the measured ratios in your final report.
- Tests (jsdom, `--maxWorkers=2`): `usePresence` cases 1 to 4 from 4.6, with fake timers. `UndoToast` calls `onDone` after `ms`, doesn't call it while focused, and calls the action and then `onDone`. `Sheet` calls `onClose` after `close()` (stub `matchMedia` as reduced motion so it's immediate), Escape closes, focus comes back.
- JS budget for T1: about 2 KB gz. Keep the helpers small.

**Done when:** all files exist with the exact exports in section 4, the three test files pass, `npx tsc --noEmit` has no errors in T1 files, and eslint and prettier are clean on T1 files.

---

## 6. Track T2: logic and data (wave 1)

**Owns:** new `src/data/quantity.ts` + `quantity.test.ts`; `src/data/duplicates.ts` + test; `src/data/actions.ts`; `src/data/suggest.ts` + test; `src/data/inviteCode.ts` + new `inviteCode.test.ts`; `src/routing/parse.ts`, `src/routing/normalize.ts`, `src/routing/index.ts`, `src/routing/routing.test.ts`.

**Read:** this section, 0, 4.7, and only the files you own.

Build everything in 4.7 with unit tests for every rule and example listed there, plus:

- `parseAdd`: "@tj" picks Trader Joe's; "@trader" still works; "@in" picks Indian store (prefix); "@xyz" gives unmatched "xyz" and text without the token; "a@b" mid-word is untouched; family order breaks ties.
- `suggestItems("test appels")` returns "test apples" with `typo: true` when no prefix hit exists. A prefix hit always wins over a typo.
- `generateInviteCode` over 2,000 draws: length 12, only alphabet characters, never B, S, 5 or 8. Every character must match the rules regex `^[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]+$` (copy that regex into the test, with a comment pointing at `firestore.rules`).
- `actions.ts`: add only `setQuantity` and `forgetItem`. Don't touch the other functions. No unit test needed for the writers (they're thin). T6 covers them in e2e.

**Done when:** the four test files pass one at a time, `tsc` is clean for T2 files, and eslint and prettier are clean.

---

## 7. Track T3: home list and add flow (wave 2)

**Owns:** `src/list/ShoppingList.tsx`, `src/list/Prompts.tsx`, `src/list/AddAssist.tsx`, `src/list/EntryRow.tsx`, `src/list/useVoice.ts`, `src/data/group.ts` (only if needed), new `src/list/list.css` (imported by ShoppingList.tsx; all new home CSS goes here, not in styles.css).

**Read:** this section, 0, 2, 4, then the owned files. Do not open src/shopping, src/settings or src/items.

### 7.1 Non-blocking add (#2, #5, #22, #23)

Today `submit()` sets a blocking `prompt` (`ask` or `suggest`) and disables the input, the mic and the + button. New behavior:

1. **The input, mic and + button are never disabled.** Remove the three `disabled={prompt?.kind === 'ask' || …}` props. After every submit, focus stays in `#add-item` (keep `inputRef.current?.focus()`, synchronously in the submit handler, so the phone keyboard stays open).
2. **Unknown item** (`found.kind === 'none'` and no store chosen): call `addEntry(actor, text, null, { itemId: null, quantity })` at once (it lands in "No store"). Then record local routing state for the new entry id:
   ```ts
   type RowRoute =
     { kind: 'ask'; draft: Draft } | { kind: 'suggest'; draft: Draft; item: WithId<Item> }
   const [routing, setRouting] = useState<ReadonlyMap<string, RowRoute>>(new Map())
   ```
3. **Typo** (`found.kind === 'suggestion'`): add the entry the same way (typed text, no store), with `{ kind: 'suggest', item }`.
4. `EntryRow` gets an optional `route?: RowRoute` and stable callbacks (`onRoute(entryId, storeId | null)`, `onAcceptSuggestion(entryId)`, `onRejectSuggestion(entryId)`, `onDismissRoute(entryId)`). Build `route` objects so they keep the same identity between renders: memoize them per id from the map. That keeps `memo(EntryRow)` working (one check re-renders one row; PROGRESS M5 evidence).
5. Under a routed row, render a new `RowRouter` component from `Prompts.tsx`:
   - `ask`: `<div role="group" aria-labelledby="route-<id>">` with heading text `Where do you buy {text}?` (`id="route-<id>"`) and `StoreChips` in **Settings order** (pass `cards`, the `inStoreOrder(active)` list, not `active`: #22). Chips slide open 30 ms apart (`--dur-fast` each, with `animation-delay: calc(var(--i) * 30ms)`). Include "Any store" and a small "Not now" link that just clears the routing state. Don't autofocus a chip: focus must stay in the input. The chips are reachable by Tab.
   - `suggest`: `Did you mean {item.canonicalName}?` with chips "Yes, {canonical}" and "No, something else".
6. Handlers (no awaits):
   - Pick a store on `ask`: `moveEntry(actor, id, storeId)`. If `storeId` isn't null, also call `rememberItem(actor, null, learn(null, draft.name, storeId))` so the next add of this name files itself. Leave the entry's `itemId` null: entries without an item id already work by name (PROGRESS, "Known issues"), and no new writer is needed. Clear the routing state.
   - **Yes on `suggest` (#5)**: the list must show the corrected name. Call `editEntry(actor, id, { displayText: item.canonicalName, quantity: draft.quantity, note: '', storeId: <routed store or null> })`, where the routed store is `route(item, activeIds)` (if `kind === 'store'`). Learn the typo as an alias: `rememberItem(actor, item.id, learn(item, draft.name, storeId, { alias: true }))`, but only when there's a store, because `learn` needs one; otherwise skip the alias. If the item has no active store, switch the row's routing to `ask` instead of clearing it.
   - **No on `suggest`**: switch the row's routing to `ask`.
   - Routing state is per device and in memory only. After a reload the row just stays in "No store", and the item sheet can move it. Remove an entry's routing state when the entry disappears from `entries`.
7. Delete the `ask`/`suggest` branches of `PromptPanel` and the `Cancel restores text` path (no longer reachable). Keep the `switch` prompt ("Added X to Costco · Move to …"), since it never blocked. Make it non-modal: it must not take focus.
8. The `@store` chosen and "Any store" paths keep filing at once, as today.

### 7.2 Duplicates (#6)

Before adding (every path in `submit`), call `findOpenSame(entries, draft.name)`. If it finds an entry:

- `const next = addQuantities(existing.quantity, draft.quantity || '')`. If `next` isn't null: `setQuantity(actor, existing.id, next)`, flash that row (`.row-flash`), scroll it into view (`block: 'nearest'`), and toast `Already on the list · now ${formatQty(next) || next}` with Undo → `setQuantity(actor, existing.id, previous)`.
- If `next` is null (too long), toast "Already on the list" with no action and don't add.
- No new row in either case. Focus stays in the input.

### 7.3 Add assist (#7, #8, #27)

- `parseAdd` now returns `unmatched`. When it's set, the Preview's Store chip shows `No store “@{unmatched}”` in `--danger` text, plus a line `Not a store. It won't be added to the name.` (`role="status"`). On submit the token is already stripped by `parseAdd`, and the item routes as if no store was typed.
- Suggestions with `typo: true` render as `Did you mean <b>{name}</b>?` with the store meta. Picking it works like today's `pickSuggestion`.
- Panel motion: add `.assist-in` once when the assist area first mounts for a typing session (not on each key).
- #27: Qty, Item and Store chips share one style in `list.css` (same height 44 px, padding, radius, label size). The Store chip loses its taller layout.

### 7.4 Rows (#14, #21, motion)

- `EntryRow` uses `<Check id={`chk-${id}`} label={displayText} …/>` instead of the native checkbox. The row becomes `li.row-wrap > div.row-inner.row[.done]`, so the leave animation works. Keep `id="row-${id}"` on the body button.
- Name span: `className="name row-name"`. Quantity: `formatQty(entry.quantity)`, right-aligned (same place as today).
- Use `usePresence(g.entries, (e) => e.id)` per group. `enter` → `.row-enter` with `--store` set to the group's color token. `exit` → `.row-wrap.leaving` (render from the presence item; the exiting row has no handlers and is `inert`).
- Empty state ("Nothing on the list…"): render it only once no rows are present or exiting, with `.fade-in`.
- Remote adds (another member's new row) get the same enter animation for free.

### 7.5 Feedback (#9, #12, motion)

- Replace the hand-rolled `undo` state, timer and toast markup with `UndoToast` (`ms` 8000). Keep one `showToast(text, action?)` helper with incrementing ids. Keep the `above-bar` placement on the list view.
- Delete (from the item sheet): toast `Deleted “{text}”` with Undo, as today. The row slides out (presence). Undo → `setDeleted(…, false)` → the row comes back with an enter flash.
- **Move (#12)**: in `moveTo`, after `moveEntry` and the learning (unchanged), set `flashId = entry.id` and toast `Moved to {store name or 'Any store'}` with Undo → `moveEntry(actor, entry.id, previousStoreId)` (don't undo the learning). When the row mounts in its new group (presence `enter`), scroll it into view (`scrollIntoView({ block: 'nearest', behavior: reducedMotion() ? 'auto' : 'smooth' })`).
- **Trip done (#10, D1)**: pass `onFinished` to `ShoppingMode` (T4 adds the prop):
  ```ts
  onFinished?: (done: { storeName: string; cleared: number; moved: number; removed: number }) => void
  ```
  Toast: `{storeName} trip done · {cleared} cleared` (append ` · {moved} moved` when > 0). No action. Typecheck will flag this prop until T4 lands. That's expected, so leave it.

### 7.6 Item sheet and clear-list parents (contract with T5)

T5 converts `ItemSheet` and `ClearListDialog` to the `Sheet` primitive, so they animate out and call `onClose` themselves after an action. T3 must:

- Keep the item sheet mounted while it closes after a delete. `const lastSheetEntry = useRef<WithId<Entry>>()`, and render `sheetEntry ?? lastSheetEntry.current` while `sheetId` is set. Write the ref in an effect, or derive it with the state-compare pattern (lint).
- Don't call `closeSheet` inside `onMove`, `onSave` or `onDelete`. Call it only from `onClose`. Focus restore is unchanged.
- `clearList` no longer calls `setConfirmClear(false)`. `onClose` does.
- Props of `ItemSheet` and `ClearListDialog` stay **exactly** as they are today.

### 7.7 Header back control (#15) and view transition

- In the `view.kind !== 'list'` header, replace `button.link` "Back" with `<button type="button" className="icon-btn" aria-label="Back" onClick={goBack}><Icon name="back"/></button>`, placed **before** the `<h1>` (top left). The accessible name stays "Back".
- `go()` and `goBack()` into or out of shopping mode: wrap the `setView` in `withTransition`. Just before calling it, set `style.viewTransitionName = 'shop-store'` on the tapped store card (and clear it after). T4 puts `view-transition-name: shop-store` on the shopping header. Other view changes don't use transitions.

### 7.8 Voice (#11)

In the `useVoice` callback, run `stripCommand(heard)` before appending, so "add pasta" becomes "pasta".

### 7.9 Replace glyphs (#19)

Mic and + buttons use `<Icon name="mic"/>` and `<Icon name="plus"/>`. The `•` group bullet for "No store" can stay (it's a dot, not an icon), or use a CSS dot.

**Done when:** everything above works, with unit tests for any new pure helper you add (for example the routing-state reducer). `tsc` is clean except for the expected `onFinished` error if T4 hasn't landed yet. eslint and prettier are clean on owned files. The final report lists the broken e2e selectors. The likely ones: `smoke.spec.ts` lines 119 to 137 (prompt panel to row group), `r3.spec.ts` line 22, and any test that relied on the input being disabled.

---

## 8. Track T4: shopping mode (wave 2)

**Owns:** `src/shopping/ShoppingMode.tsx`, `ShoppingMode.test.tsx`, `FinishSheet.tsx`, `finishTrip.ts`, `finishTrip.test.ts`, `shopping.css`, `useWakeLock.ts`.

**Read:** this section, 0, 2, 4, then the owned files.

1. **Remove the "×" delete (#1, D3)**: delete the `trip-delete` button, the `remove` handler and its CSS. Update `ShoppingMode.test.tsx` (the "Delete eggs" case becomes "there is no delete button on a row").
2. **Done shopping is always enabled (#16)**. In `finish`, remove `if (plan.cleared === 0) return`. If the plan has no writes at all, just close the sheet and go back.
3. **Finish sheet (#10)**:
   - Convert it to `Sheet` (`className="trip-sheet"`). Write first, then `close()`. `onClose` closes it.
   - Remove the shared "Move to which store?" `<select>`. When an item's choice is `move` and there's more than one other store, show inline `StoreChips`-style radio chips **under that item's fieldset**: `role="radiogroup"`, `aria-label="Move {item} to"`, default the first other store, opening with a height transition (`grid-template-rows 0fr → 1fr`, `--dur-fast`) so the sheet doesn't jump. With exactly one other store, keep today's "Move to X" label and no chips.
   - `planTrip(inCart, unbought, choices, moveTargets: Record<string, string>)`: a per-item target replaces the single `moveTo`. A missing target falls back to keep. Update `finishTrip.test.ts`.
   - The Finish trip button is enabled when `inCart > 0` or some choice isn't `keep`. Otherwise its label reads "Close" (still enabled) and it only closes. Keep the accessible name "Finish trip" in the normal case.
   - On finish: `writeTrip(actor, plan)`, `tapHaptic([10, 60, 10])`, `onFinished?.({ storeName, cleared, moved, removed })`, then `onBack()`.
4. **Keep screen on (#20)**: replace the pill with `<label className="trip-screen"><input type="checkbox" switch="" role="switch" checked={screenOn} onChange={toggleScreen}/> Keep screen on</label>`. React 19 passes `switch=""` through. Add a `declare module 'react' { interface InputHTMLAttributes<T> { switch?: '' } }` augmentation in this file if TS complains. On change call `tapHaptic(10)` (iPhone gets its native haptic from the switch). The accessible name becomes "Keep screen on". **Rename**: report it for e2e and the unit test (old "Screen on").
5. **Rows (#14, #21)**: `<Check size="lg" …/>`. Name span `name row-name`. Show the quantity right-aligned with `formatQty` (same place as Home). The note stays under the name. Use `usePresence` for rows so another member's new item enters with the flash.
6. **Back control**: keep the round "Back to list" button, now `className="icon-btn"` with `<Icon name="back"/>`. Header gets `style={{ viewTransitionName: 'shop-store' }}` (contract with T3 7.7).
7. **Progress (motion)**: animate the fill with `transform: scaleX(var(--p))` and `transform-origin: left` instead of `width`, over `--dur-sheet` with `--ease-standard`. When it reaches 100%, add a one-time `.pulse` (300 ms) to the bar and grow "Done shopping" to 1.04 and back once (300 ms). Reduced motion: no pulse or grow.
8. **Joined banner (motion, brief goal 4)**: several adds by others within 2 s merge into one banner: "{name} added 3 items" (or "{name} and {name2} added 3 items"). Banner enters with `.row-enter`-style rise. Dismiss uses `<Icon name="close"/>`.
9. **TripStatus**: same as the header pill (T5) but local to this file. Show "Saving…" only after 400 ms pending; replace `✓ ↻` glyphs with `Icon check` and `sync`.
10. **Layout (#13)**: `.shop.trip` already has `min-height: 100dvh`. Make sure it's a flex column, so `.trip-done { margin-top: auto }` pins to the bottom on a short list. Check `shopping.css` for a `display` that defeats it.
11. Remove the old custom round-check CSS in `shopping.css` now that the global `Check` exists. Keep only shopping-specific sizing.

**Done when:** the `ShoppingMode.test.tsx` and `finishTrip.test.ts` updates pass, plus new tests for: no delete button; Done shopping enabled with 0 ticked; per-item move targets; the `onFinished` payload. `tsc` and eslint are clean on owned files. The report lists the renamed names ("Keep screen on"; "Delete eggs" gone) and the e2e lines that use them (`m5.spec.ts` around lines 205 to 216).

---

## 9. Track T5: settings, items and list chrome (wave 2)

**Owns:** `src/settings/*` (SettingsScreen, AdminSection, StoresTab, settings.css, sessionOf), `src/items/ItemsScreen.tsx`, `src/list/ItemSheet.tsx`, `src/list/itemSheet.css`, `src/list/ClearListDialog.tsx` + test, `src/list/AccountMenu.tsx`, `src/list/ConnectionBanner.tsx` + test, new `src/list/chrome.css` (imported by ConnectionBanner.tsx).

**Read:** this section, 0, 2, 4, then the owned files.

1. **ItemSheet**: convert it to `Sheet` (`className="sheet"`, `initialFocus` = the first move button). Each action calls its prop first (`onMove`, `onSave`, `onDelete`) and then `close()`. Remove the developer hint line (#18). Use the globe icon from `Icon`. **Props stay exactly the same** (T3 contract).
2. **ClearListDialog (#25)**: convert it to `Sheet` with `role="alertdialog"` and `initialFocus` on Cancel. Fix the copy: "This removes all N items from every store, for everyone in the family." (drop "You can undo it for 5 seconds"; that Undo no longer exists). Confirm calls `onConfirm()` then `close()`. Props stay the same. Update its unit test.
3. **AccountMenu**: the `.menu` animation comes from the global CSS. Sign out stays neutral. Clear list keeps `danger`.
4. **ConnectionBanner (#24, motion)**:
   - `SyncState`: show "Saving…" only after `pending` has been true for 400 ms. When it goes back to synced, show the check with `.pop` for 1.5 s, then add `.quiet` (pill fades out; keep it in the DOM with `role="status"` so screen readers still hear changes). When offline, the pill shows `Icon offline` + "Offline" (no fade). Replace the glyphs with `Icon`.
   - `OfflineNotice`: overlays (global `.notice`). When `offline` goes from true to false, show "Back online · synced" (`.notice.back`) for 1.5 s, then slide it out. Keep the text "Offline. Changes will sync when you are back online." and the `aside[aria-label=Connection]` landmark.
   - Update `ConnectionBanner.test.tsx` with fake timers for the 400 ms and 1.5 s behaviors.
5. **Danger and neutral colors (#4, D5)**:
   - `AdminSection` member "Remove": `className="link danger"`.
   - `ItemsScreen` "Remove" (store and alias): `className="link danger"`.
   - `.st-signout`: neutral (`color: var(--fg)`).
   - `.st-hide` (Hide store): neutral (D5).
   - Leave family stays danger (it removes you).
6. **Forget this item (#11)**: in `ItemsScreen`, each item gets a "Forget this item" button (`className="danger"`, accessible name `Forget {name}`). `window.confirm('Forget "{name}"? Shoppy will ask for its store again next time.')`, then `forgetItem(actor, item.id)` (T2). Close the item's panel and keep focus on the next item or the list heading.
7. **Invite (#17, #26)** in `AdminSection`:
   - Show the code with `formatInviteCode(code)` (groups of 4) in a monospace token style. Copy copies it **with** the spaces (join already accepts spaces).
   - "Share invite": `navigator.share({ title: 'Join our family on Shoppy', text: \`Join our family on Shoppy. Open ${location.origin}, sign up, then choose "Join with code" and enter ${formatInviteCode(code)}.\` })`. If `navigator.share`is missing or rejects with anything but`AbortError`, fall back to copying that text and show "Invite copied".
   - "Invite by email instead": `<a href={\`mailto:?subject=${encodeURIComponent('Join our family on Shoppy')}&body=${encodeURIComponent(sameText)}\`}>`. Don't put a recipient in it.
   - Keep the "Copy invite code" and "Regenerate" names.
8. **Store settings (#28)**:
   - Emoji: below the emoji text field, a row of 12 one-tap choices (`role="radiogroup"`, each a 44 px button with `aria-label` = a name): 🛒 Cart, 🏬 Store, 🥬 Vegetables, 🍎 Fruit, 🥩 Meat, 🧀 Dairy, 🍞 Bakery, 🌶️ Spices, 🍜 Noodles, 💊 Pharmacy, 🏠 Home goods, 🐾 Pets. Tapping one sets the field. The text field stays for anything else.
   - Colors: 8 swatches in one row (`grid-template-columns: repeat(8, 44px)` with the gap shrinking), falling back to 2 × 4 below 360 px. Never 7 + 1.
9. **Settings tabs and rows (motion)**: the selected-tab pill slides (a single absolutely positioned `span.st-pill` moved by `transform: translateX()` over `--dur-base`; measure the tab's `offsetLeft` and width). The panel crossfades over `--dur-fast`. Store rows open by height (`grid-template-rows 0fr → 1fr`) and the chevron (`Icon chevron-down`) turns 180°.
10. **Glyphs (#19)**: replace `⌄ › × ✓` in owned files with `Icon`.
11. **Inputs (#3)**: make sure no rule in `settings.css` or `itemSheet.css` overrides the input border back to `--line`.

**Done when:** the updated ClearListDialog and ConnectionBanner tests pass, plus new tests for `formatInviteCode` usage in a render test of the invite block (share fallback copies the text, `mailto` href is encoded). `tsc` and eslint are clean on owned files. The report lists broken e2e selectors (likely in `m6.spec.ts` and `multi-family.spec.ts`: the invite code text, and any "Remove" whose class or name changed).

---

## 10. Track T6: integration, verification, commit (wave 3, alone)

**Owns:** `e2e/*`, `PROGRESS.md`, `docs/README.md`. It may fix any file to get verify green, keeping the fix small and in that file's style.

1. Check nothing holds the emulator ports: `netstat -ano | findstr ":8080 :9099 :4000 :4173"`. If busy, wait.
2. `npx tsc --noEmit`, `npm run lint`, `npm test`. Fix cross-track mismatches (for example the `onFinished` prop, or an import of a renamed export).
3. Update the e2e selectors from the track reports. Add **`e2e/ux.spec.ts`** (both viewports):
   - #2: type an unknown item, press Enter, and the input still has focus. Type a second item right away. The first row shows a "Where do you buy …?" group; tap a store chip and the row moves there.
   - #5: type a typo of a seeded item, tap "Yes, …", and the row shows the canonical name.
   - #6: add "milk" twice; there's one row with quantity "×2"; Undo puts it back to the old quantity.
   - #7: "pears @tj" lands in Trader Joe's; "pears @xyz" shows the warning and the name has no "@xyz".
   - #9: the toast is still visible after 6 s and has a Dismiss button.
   - #12: Move to another store shows "Moved to …" with Undo.
   - #1, #16, #10: shopping mode has no "Delete …" button; "Done shopping" is enabled with 0 ticked; finishing with Move shows per-item chips and then the toast "… trip done".
   - #11: Items screen, "Forget …" (accept the confirm), and the item is gone from the list.
   - #13: on a list with one item, the add bar's bottom edge is within 8 px of the viewport bottom.
   - #25: Clear list opens as a bottom sheet (`role=alertdialog`), Cancel has focus, and the copy has no "undo".
   - #26: the admin invite code matches `/^[A-Z2-9]{4} [A-Z2-9]{4} [A-Z2-9]{4}$/` and has no B, S, 5 or 8.
   - axe (light and dark) on: home with a routed row open, the toast, shopping mode with the switch, the finish sheet with move chips, Settings stores with the emoji picker, the invite block.
4. `npm run verify` once. Re-run only the failing spec (`npx playwright test e2e/<spec> --project=pixel-390` inside `firebase emulators:exec --only auth,firestore --project demo-shoppy`) until green, then one full verify.
5. Bundle: the total must stay ≤ 300 KB gz. Record the number (it was 288.1).
6. Manual look in the built-in browser pane (not Claude in Chrome), on the emulators, with `VITE_USE_EMULATORS=true`: one screenshot at 390 px (`scale: 0.5`) of home with a routed row, plus one of the finish sheet. Use `read_page` for everything else. Optional: DevTools 4× CPU throttle while ticking 10 rows.
7. Update `PROGRESS.md`: a new section "UX fixes (U1)" with the tracks ticked, the verify numbers, the decisions D1 to D8, and what is still untested on phones (section 12). Add docs 05 and 06 to `docs/README.md`.
8. Commit (verify must be green on this exact tree): `git add -A src e2e docs PROGRESS.md` (check `git status` first: nothing outside those paths, no `.env*`, no `firestore-debug.log`), message `feat(ux): fix UX test findings and add motion` with a body listing the finding numbers. If `docs/` was untracked, a separate first commit `docs: UX test report, technical design and run prompt` is fine.
9. **Do not deploy and do not push.** Tell the user the deploy is hosting only (no rules change) and ask.

---

## 11. Waves, ownership and parallel rules

```
Wave 1 (parallel, 2 agents, light)     T1 foundation        T2 logic and data
                    │ both done
Wave 2 (parallel, 3 agents, light)     T3 home and add      T4 shopping      T5 settings, items, chrome
                    │ all done
Wave 3 (alone, heavy)                  T6 integrate, verify, commit (the orchestrator itself)
```

File ownership. A file has exactly one owner per wave. Anything not listed is read-only for everyone except T6.

| Path                                                                                                                                                         | W1  | W2                 |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------ | --- | ------------------ |
| `src/styles.css`, `src/main.tsx`, `src/ui/**`                                                                                                                | T1  | frozen (read-only) |
| `src/data/quantity.ts`, `duplicates.ts`, `actions.ts`, `suggest.ts`, `inviteCode.ts` (+ tests)                                                               | T2  | frozen             |
| `src/routing/**`                                                                                                                                             | T2  | frozen             |
| `src/list/ShoppingList.tsx`, `Prompts.tsx`, `AddAssist.tsx`, `EntryRow.tsx`, `useVoice.ts`, new `list.css`, `src/data/group.ts`                              | —   | T3                 |
| `src/shopping/**`                                                                                                                                            | —   | T4                 |
| `src/settings/**`, `src/items/**`, `src/list/ItemSheet.tsx`, `itemSheet.css`, `ClearListDialog.*`, `AccountMenu.tsx`, `ConnectionBanner.*`, new `chrome.css` | —   | T5                 |
| `e2e/**`, `PROGRESS.md`, `docs/README.md`                                                                                                                    | —   | — (T6 in wave 3)   |

Cross-track contracts in wave 2 (the only places tracks meet):

| Contract                                                                              | Producer | Consumer |
| ------------------------------------------------------------------------------------- | -------- | -------- |
| `ShoppingMode` prop `onFinished?(done)` (7.5)                                         | T4       | T3       |
| `view-transition-name: shop-store` on the shopping header (7.7)                       | T4       | T3       |
| `ItemSheet` and `ClearListDialog` close themselves via `Sheet`; props unchanged (7.6) | T5       | T3       |

Why this is memory-light: wave agents run as subagents inside **one** Claude Code process (no extra app windows, no worktrees, so no extra `node_modules`), at most 3 at a time. Each runs only eslint, prettier, single-file Vitest with 2 workers, and one `tsc` at the end. Java, Playwright and the full suite run once, in T6, alone.

---

## 12. Acceptance checklist (T6 ticks these in PROGRESS.md)

- [ ] H1 #1 no instant delete in shopping mode · [ ] H2 #2 add never blocks, focus stays · [ ] H3 #4 danger only on destructive
- [ ] #3 field edges ≥ 3:1 · [ ] #5 corrected name shown · [ ] #6 duplicates merge · [ ] #7 initials and unmatched warning · [ ] #8 typo while typing · [ ] #9 8 s toast with bar, pause, dismiss · [ ] #10 per-item move chips and trip toast · [ ] #11 forget item, voice strip · [ ] #12 move toast and flash · [ ] #13 bars pinned at bottom · [ ] #14 round check everywhere · [ ] #15 one back control · [ ] #16 Done shopping enabled · [ ] #17 share and email invite
- [ ] #18 to #28 polish items · [ ] Clear-list copy fixed
- [ ] Motion: tokens, press, tick, row enter/exit, sheet in/out, toast, menu, tabs, sync, offline, home↔shop transition, progress pulse, joined-banner batching · [ ] Reduced motion keeps every state change · [ ] Haptics on Android (tick, switch, finish)
- [ ] verify green · [ ] bundle ≤ 300 KB gz · [ ] axe clean, both themes

**Not covered by this work. Needs the user on real phones after a deploy** (report, "Not tested yet"): airplane-mode trip, iPhone Safari 390×844 and Android 412×915 in both themes, the iPhone switch haptic, `:active` press on iPhone, voice "add two pounds of rice", a second phone adding while you shop (banner batching), new-user onboarding timing, VoiceOver/TalkBack and 200% text, store drag reorder, backup and restore, install and update notices.
