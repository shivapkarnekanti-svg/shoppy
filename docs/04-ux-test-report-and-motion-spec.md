# Shoppy UX test report and motion spec

Oct 20, 2026 · Shiva Prasad

## Summary

Shoppy's tap targets and contrast are mostly in good shape. The two problems that matter most are in its core flows. In shopping mode, the "×" on each row deletes an item instantly, with no undo. When you add an item the app doesn't know yet, the add box locks while it asks which store, and afterwards the cursor is gone, so on a phone the keyboard closes.

I tested the live app on 20 Oct 2026 in desktop Chrome on Windows, signed in to a real family account in dark mode. I added, edited, moved, ticked and deleted test items and finished one trip. I checked light mode by swapping in its color values. Phone screens, iPhone Safari and real offline use are still untested (see the last sections).

Severity follows the NN/g three-point scale your brief asks for: High, Medium, Low.

| Brief goal                                  | Result         | What decides it                                                                                                   |
| ------------------------------------------- | -------------- | ----------------------------------------------------------------------------------------------------------------- |
| 1. Add an item in under 5 s, one-handed     | Partial        | Known items are fast and keep the cursor in the add box. Unknown items lock the add box, then the cursor is lost. |
| 2. See what to buy and tick with one tap    | Pass, one risk | The whole row is the tick target and every target is at least 44 px. The "×" delete is the risk.                  |
| 3. New user understands routing in a minute | Not tested     | Needs a brand-new account                                                                                         |
| 4. See what other members changed           | Not tested     | Needs a second phone adding items                                                                                 |
| 5. WCAG 2.2 AA in both themes               | Likely pass    | No clear failure in what I measured. Text-box edges are faint (finding 3). Not a full audit.                      |

## High severity

Fix these three before the beta. Each one risks lost data or breaks a goal in the brief.

| #   | Screen         | Issue                                                                                                                                                                                               | Recommendation                                                                                                                              |
| --- | -------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | Shopping mode  | The green underlined "×" on each row deletes the item at once, with no confirm and no undo. It sits on the right edge, where a right thumb rests while walking.                                     | Remove it. The finish-trip sheet already offers Remove for items you didn't find. If it stays, add the same undo toast the item sheet uses. |
| 2   | Home, add flow | While "Where do you buy …?" or "Did you mean …?" is open, the add box is disabled. After you answer, focus goes to the page body, so the next item needs another tap and the phone keyboard closes. | Add the item right away under "Unsorted" with inline store chips on its row. Keep focus in the add box so typing the next item never stops. |
| 4   | Whole app      | Destructive actions are green: the shopping-mode "×", "Remove" member, and "Remove" on a remembered store or name. Sign out, which loses nothing, is red.                                           | Use the danger color only for actions that delete or remove. Make Sign out neutral.                                                         |

## Medium severity

These slow people down or quietly put bad data on the list.

| #   | Screen                             | Issue                                                                                                                                                                                                                                                                                                                                                 | Recommendation                                                                                                                                                                                |
| --- | ---------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 3   | Add box, "Find an item", edit form | Text-box edges are faint: #c9ccd0 on white (1.61:1) and #3a3a3a on #111 (1.66:1). The box fill barely differs from the page (1.09:1 and 1.15:1). W3C only requires a 3:1 edge when nothing else shows the box is there, and these boxes have labels or placeholder text, so this likely passes AA. They are still hard to spot in bright store light. | Border #868b92 in light (3.43:1 on white, 3.14:1 on cards) and #707070 in dark (3.81:1 and 3.33:1). W3C also recommends visible edges on all controls for people with cognitive disabilities. |
| 5   | Did you mean                       | I typed "test appels" and tapped "Yes, test apple". The list still showed "test appels". The app only saved the typo as another name for the item.                                                                                                                                                                                                    | Put the corrected name on the list. Keep learning the typo as another name.                                                                                                                   |
| 6   | Add flow                           | Adding a name that's already on the list makes a second row. "test apples" appeared twice, with no warning.                                                                                                                                                                                                                                           | Add to the existing row's quantity, or ask "Already on the list. Add 2 more?"                                                                                                                 |
| 7   | Add flow                           | "@tj" isn't recognized, so it became part of the item name ("test pears @tj"). "@trader" works.                                                                                                                                                                                                                                                       | Match store initials and the start of any word in the name. If nothing matches, say so before adding.                                                                                         |
| 8   | Add assist                         | Typing "test appels" didn't suggest "test apples". The typo is only caught after Enter.                                                                                                                                                                                                                                                               | Use the same near-match check in the suggestions while typing.                                                                                                                                |
| 9   | Undo toast                         | It lasts 5 s. On my first try it was gone before I could tap Undo.                                                                                                                                                                                                                                                                                    | 8–10 s, or until the next action. Show a shrinking bar so people can see the time left (see Motion).                                                                                          |
| 10  | Finish trip                        | Choosing "Move" shows one shared "Move to which store?" dropdown below every item, so it's unclear which item it's for. The sheet jumps in height as it appears and disappears. Finishing shows no confirmation and has no undo.                                                                                                                      | Show store chips inline under each item set to Move. After finishing, show "Costco trip done · 2 cleared · Undo".                                                                             |
| 11  | Items the app remembers            | A remembered item can't be deleted. The live list already holds "add pasta", likely from saying "add pasta" to the mic.                                                                                                                                                                                                                               | Add "Forget this item". Strip leading words like "add" and "buy" from spoken input.                                                                                                           |
| 12  | Item sheet                         | "Move to" closes the sheet with no feedback, and the item jumps out of view.                                                                                                                                                                                                                                                                          | Animate the row to its new store and show "Moved to Indian store · Undo".                                                                                                                     |
| 13  | Home, shopping mode                | On a short list the add bar and "Done shopping" float mid-screen with empty space below them. The page is shorter than the screen, so `position: sticky` never pins them.                                                                                                                                                                             | Give the app shell `min-height: 100dvh` so both sit at the bottom, in thumb reach.                                                                                                            |
| 14  | Home vs shopping mode              | Home uses the browser's square checkbox, stretched to 44 px, which looks like a grey block in dark mode. Shopping mode uses a custom round check.                                                                                                                                                                                                     | Use the round check everywhere.                                                                                                                                                               |
| 15  | Navigation                         | Shopping mode has a round "←" at top left. Settings has an underlined green "Back" link at top right.                                                                                                                                                                                                                                                 | One back control, top left, same style.                                                                                                                                                       |
| 16  | Shopping mode                      | "Done shopping" stays disabled until one item is ticked, so a trip where nothing was found can't be finished.                                                                                                                                                                                                                                         | Keep it enabled. The sheet already handles unbought items.                                                                                                                                    |
| 17  | Settings                           | "Share invite link" and "Invite by email instead", described in the design brief, aren't in the app, even though Chrome supports sharing here.                                                                                                                                                                                                        | Build them, or take them out of the brief.                                                                                                                                                    |

## Low severity

Polish items. Each one is small, but together they make the app look unfinished.

| #   | Screen              | Issue                                                                                                                             | Recommendation                                                                                                  |
| --- | ------------------- | --------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------- |
| 18  | Item sheet          | A developer note shows under the buttons: "Delete shows Undo for 5 seconds. No confirm dialog."                                   | Delete the line.                                                                                                |
| 19  | Whole app           | Icons are text characters (⌄ › × ← ☀ ✓), so they look different on each phone. The ⌄ chevron sits lower than the text next to it. | Use the app's inline SVG icons everywhere.                                                                      |
| 20  | Shopping mode       | The pill reads "☀ On". "Screen on" exists only as a screen-reader label.                                                          | Show "Keep screen on" with a switch.                                                                            |
| 21  | Home, shopping mode | Quantity shows as a bare "2". It sits on the right on Home but under the name in shopping mode.                                   | Show "×2" or the unit, in the same place on both screens.                                                       |
| 22  | Store prompt        | "Where do you buy …?" lists Indian store first, not in the order set in Settings.                                                 | Use the Settings order.                                                                                         |
| 23  | Store prompt        | The prompt isn't marked as a dialog for screen readers, though focus does move to the first choice.                               | Give it a dialog role, labelled by its question.                                                                |
| 24  | Offline             | The header pill and a banner repeat the same message. The banner pushes the page down about 47 px.                                | Keep the banner and make the pill quiet, or the other way round. Overlay the banner instead of pushing content. |
| 25  | Clear list          | It opens a centered pop-up while every other choice uses a bottom sheet.                                                          | Use a bottom sheet.                                                                                             |
| 26  | Invite code         | The code mixes look-alike characters such as S and 5.                                                                             | Leave out 0/O, 1/I, 5/S and 8/B, and show it in groups of four.                                                 |
| 27  | Add assist          | The Store chip ("Ask me") is taller and laid out differently from the Qty and Item chips.                                         | One chip style for all three.                                                                                   |
| 28  | Store settings      | The emoji field is plain text with no picker. The 8 color dots wrap as 7 + 1.                                                     | Offer about 12 common store emoji. Fit the colors in one row of 8, or two rows of 4.                            |

## Keep these

These work well and any redesign should keep them.

- Tapping anywhere on a shopping-mode row ticks it. Every control I measured is at least 44 × 44 px.
- A 3 px green focus ring shows on every control. Escape closes sheets and puts focus back on the row you came from.
- The undo toast is announced to screen readers.
- Clear list asks first and offers 5 s to undo.
- At the end of a trip, "Keep" is the default for unbought items.
- The "Will add as" preview updates live as you type: "@trader" turns the Store chip into Trader Joe's in its color.
- Cancel on the store prompt puts your typed text back in the box.
- All 8 store colors and all text pass contrast in both themes. The lowest is orange on a light card at 4.60:1.
- The color dots have screen-reader names and show which one is selected.
- The offline banner's wording is plain: "Changes will sync when you are back online."
- Both existing animations turn off when the phone's reduce-motion setting is on.

## Motion today, and rules for new motion

Today only sheets move. They slide up 24 px and fade in over 200 ms (250 ms for the install sheet), with ease-out. Everything else happens in a single frame: ticking, adding, moving, deleting, closing a sheet, switching screens. That stillness, more than the colors, is why the app feels dated. I measured this from the live stylesheets.

The goal is not more motion. It's motion that answers the question the shopper has at that moment: did it work, where did it go, what changed. These rules apply to every animation below:

1. **Answer a question or cut it.** If an animation doesn't tell the user something, it goes.
2. **Fast.** Frequent actions (press, tick, add) finish in 100–200 ms. Nothing a shopper triggers often runs past 300 ms.
3. **Never block input.** People can type the next item or tick the next row while an animation runs. Anything that can be toggled uses CSS transitions, which reverse mid-way, not keyframes that queue up.
4. **Arrive slower than you leave.** Things coming in slow down at the end. Things going out speed up and take about two-thirds of the time.
5. **Move only `transform` and `opacity`.** The one exception is the height collapse when a row leaves the list.
6. **React at the finger first.** The touched control changes on the very next frame. Animate the local change straight away; never wait for Firestore to confirm.
7. **Zero bundle cost.** Use CSS transitions and keyframes, the Web Animations API and the View Transitions API. No animation library, given the 300 KB budget.
8. **Reduced motion is its own mode.** Movement becomes a short fade, but every state change still shows.

## Motion tokens

Use five durations and three curves, and nothing else. The curves and the first four durations are Material 3's own values, as published in Google's Flutter API ([easing](https://api.flutter.dev/flutter/material/Easing-class.html), [durations](https://api.flutter.dev/flutter/material/Durations-class.html)). Using a short fixed set is what makes motion feel consistent from screen to screen.

| Token             | Value                           | Material 3 name        | Use it for                                             |
| ----------------- | ------------------------------- | ---------------------- | ------------------------------------------------------ |
| `--dur-press`     | 100 ms                          | short2                 | Press state on any control, in and out                 |
| `--dur-fast`      | 150 ms                          | short3                 | Tick, chip select, menu open, small things leaving     |
| `--dur-base`      | 200 ms                          | short4                 | Rows arriving or leaving, toast in, sheet out          |
| `--dur-sheet`     | 300 ms                          | medium2                | Sheet in, screen change, a row moving to another store |
| `--dur-flash`     | 900 ms                          | (not a Material token) | Fading the highlight on a new or changed row           |
| `--ease-standard` | cubic-bezier(0.2, 0, 0, 1)      | standard               | Things moving within the screen                        |
| `--ease-enter`    | cubic-bezier(0.05, 0.7, 0.1, 1) | emphasizedDecelerate   | Things arriving: sheets, toasts, new rows              |
| `--ease-exit`     | cubic-bezier(0.3, 0, 0.8, 0.15) | emphasizedAccelerate   | Things leaving: closing sheets, deleted rows           |

These replace today's plain `ease-out`. The enter curve starts fast and settles gently, so a sheet feels as if it was thrown into place rather than sliding on rails.

```css
:root {
  --dur-press: 100ms;
  --dur-fast: 150ms;
  --dur-base: 200ms;
  --dur-sheet: 300ms;
  --dur-flash: 900ms;
  --ease-standard: cubic-bezier(0.2, 0, 0, 1);
  --ease-enter: cubic-bezier(0.05, 0.7, 0.1, 1);
  --ease-exit: cubic-bezier(0.3, 0, 0.8, 0.15);
}
```

## Motion, moment by moment

Ticking and adding come first: people do them dozens of times per trip, so that's where good motion pays off most. Durations and curves use the tokens above.

### Everyday actions

| Moment                                    | What moves                                                                                                                                                                                                                                            | Timing                                                                | What it tells the shopper                                                         |
| ----------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------- | --------------------------------------------------------------------------------- |
| Any press (button, row, store card, chip) | Background darkens slightly and the control scales to 0.97. It springs back on release.                                                                                                                                                               | 100 ms in, 150 ms out, standard                                       | "Your tap registered," even before the network answers                            |
| Tick an item                              | The circle fills from its center, the check mark draws itself, the strikethrough sweeps left to right, and the row tint fades in. Untick reverses the same transition.                                                                                | 150 ms fill, check and line overlapping, about 250 ms total, standard | "It's in the cart"                                                                |
| Ticked row, shopping mode                 | After 700 ms (time to undo a mis-tap in place), the row folds away and reappears in a collapsed "In cart (5)" group at the bottom. The group's count bumps.                                                                                           | 200 ms fold, exit curve; count bump 150 ms                            | The next item to buy stays near the top, so no scrolling is needed (brief goal 2) |
| Progress bar                              | The fill grows to its new length. At 100% it pulses once, and "Done shopping" grows to 1.04 and back once.                                                                                                                                            | 300 ms, standard; pulse 300 ms                                        | "You're done here," a small reward that invites finishing                         |
| Add a known item                          | The new row opens from zero height and rises 8 px into place. Its background flashes the store color at about 16% opacity, then fades. If that store's group is off screen, its card count bumps instead and a toast says "Added to Costco · Change". | 200 ms, enter curve; flash fades over 900 ms                          | Where the item landed, without scrolling                                          |
| Add an unknown item                       | The row lands in "Unsorted" and its store chips slide open underneath, 30 ms apart. When a store is picked, the row glides into that store's group.                                                                                                   | Chips 150 ms; glide 300 ms, standard                                  | Shows routing happening, so it's understood in the first minute (brief goal 3)    |
| Add-assist panel                          | Fades in and rises 4 px once when typing starts. Its content then updates instantly on each key, without animating.                                                                                                                                   | 150 ms, enter curve                                                   | Help appears without distracting from typing                                      |
| Move to another store                     | The sheet closes, then the row glides from its old group to the new one. The page scrolls it into view and it flashes the new store's color.                                                                                                          | Sheet 200 ms out; glide 300 ms, standard                              | Where it went                                                                     |
| Delete                                    | The row slides 24 px left and fades, then its height closes up. Undo plays it in reverse and flashes the row.                                                                                                                                         | 150 ms slide, then 150 ms close, exit curve                           | It's gone, and Undo brings it back to the same spot                               |
| Undo toast                                | Rises 16 px and fades in. A 2 px bar along its bottom shrinks steadily for the whole undo window.                                                                                                                                                     | 200 ms in, enter curve; bar is linear over 8–10 s; 150 ms out         | How much time is left to undo                                                     |

### Screens and system feedback

| Moment                       | What moves                                                                                                                                                                                                               | Timing                                  | What it tells the shopper                               |
| ---------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | --------------------------------------- | ------------------------------------------------------- |
| Bottom sheet open            | The whole sheet slides up from below the screen while the backdrop fades to 40% black.                                                                                                                                   | 300 ms, enter curve; backdrop 200 ms    | A focused task on top of the list                       |
| Bottom sheet close           | The sheet slides down and the backdrop fades. Today it vanishes in one frame. The handle suggests the sheet can be dragged down: make it follow the finger and close past 30% or on a quick flick, or remove the handle. | 200 ms, exit curve                      | Back to where you were                                  |
| Account menu                 | Grows from 0.95 and fades in from the avatar's corner.                                                                                                                                                                   | 150 ms in, enter curve; 100 ms fade out | Clearly attached to the avatar                          |
| Home to shopping mode        | The store card grows into the shopping-mode header and the list slides in beneath it. Back reverses it.                                                                                                                  | 300 ms, standard (View Transition)      | Same store, closer view                                 |
| Settings tabs and store rows | The selected-tab pill slides to the new tab and the panel crossfades. Store rows open by height and the chevron turns 180°.                                                                                              | 200 ms pill, 150 ms fade, standard      | Which tab you're on; what opened                        |
| Sync status                  | "Saving…" shows only if a save takes more than 400 ms, with a slow opacity pulse. "Synced" pops its check once, then the pill fades away.                                                                                | Pulse 1.2 s loop; pop 150 ms            | Quiet when all is well, visible when it isn't           |
| Going offline and back       | The offline banner slides down over the content instead of pushing it. Back online, it turns to "Back online · synced" for 1.5 s, then slides up.                                                                        | 200 ms in and out                       | Connection state without the page jumping               |
| Someone else adds an item    | A banner drops in and the new row arrives with the add animation. Several adds within 2 s become one banner, such as "Sam added 3 items".                                                                                | 200 ms, enter curve                     | What changed, without a flood of banners (brief goal 4) |
| Finish trip                  | The sheet closes, ticked rows fold away one after another, then the toast "Costco trip done · 4 cleared · Undo" rises.                                                                                                   | Rows 40 ms apart, 300 ms max in total   | Closure, and a way back                                 |
| Empty list                   | The empty-state message fades in only after the last row has finished leaving.                                                                                                                                           | 300 ms                                  | Nothing jumps; the list ends calmly                     |

## Haptics

A tiny buzz on tick makes the list feel physical in a noisy store. Treat it as a bonus on top of the visual change, never a replacement, because many phones won't play it.

- **Android (Chrome):** call `navigator.vibrate()` inside the tap handler. MDN marks it [limited availability](https://developer.mozilla.org/en-US/docs/Web/API/Navigator/vibrate), not Baseline. It needs a user interaction first, and phones on silent or Do Not Disturb may skip it.
- **iPhone (Safari):** the Vibration API isn't there. Since iOS Safari 18.0, though, toggling an `<input type="checkbox" switch>` plays a system haptic ([WebKit bug 285120](https://bugs.webkit.org/show_bug.cgi?id=285120)). Make "Keep screen on" a real switch and the haptic comes for free.
- Some libraries click a hidden switch to fake a haptic on any tap. Apple already restricted this once, in January 2025, so it only fires after a user tap. Treat it as an optional experiment that may stop working.

| Moment                          | Android                 | iPhone                            |
| ------------------------------- | ----------------------- | --------------------------------- |
| Tick an item                    | `vibrate(10)`           | Optional hidden-switch experiment |
| Keep screen on                  | `vibrate(10)`           | Native, from a real switch        |
| Finish trip                     | `vibrate([10, 60, 10])` | None                              |
| Save failed                     | `vibrate([30, 40, 30])` | None                              |
| Typing, scrolling, delete, undo | None                    | None                              |

Keep each buzz to 10–30 ms so it reads as a tap, not an alert. That range is a design judgement, not a published standard.

## Reduced motion, speed and interruptions

Every animation above needs a reduced-motion version and has to stay smooth on the slowest phone in the family.

### When reduce motion is on

Movement goes; information stays.

- Slides, glides, scaling and View Transitions become a 100–150 ms crossfade, or no animation at all.
- State changes still show. The check still fills (without scaling), the strikethrough still appears, and the new-row highlight still fades as a color change.
- The undo bar stays, since it shows time left and moves slowly in one direction. The toast must also have a close button.
- "Saving…" becomes plain text with no pulse.

```css
@media (prefers-reduced-motion: reduce) {
  ::view-transition-group(*),
  ::view-transition-old(*),
  ::view-transition-new(*) {
    animation: none !important;
  }
  .sheet,
  .toast,
  .row-enter {
    animation-name: fade-in !important;
    animation-duration: 150ms !important;
  }
  .pressable:active {
    transform: none;
  }
}
```

### Speed

- Animate only `transform` and `opacity`. For the row height collapse, animate `grid-template-rows` from `1fr` to `0fr` on a wrapper.
- No `backdrop-filter` blur on the list or on sheets. It is costly on older Android phones and makes text contrast unpredictable.
- Add `will-change` only while an animation runs, then remove it.
- When Firestore sends a fresh snapshot, rows that were already on screen must not replay their enter animation. Key rows by item id and animate only ids that are new since the last render.
- Test with Chrome DevTools CPU throttling at 4× and on the oldest phone the family uses. Ticking must not drop frames.

### Interruptions

- Anything toggled (tick, press, tab pill, store row) uses CSS transitions, so a fast second tap reverses smoothly from mid-way.
- Write to Firestore first and animate alongside it. Never wait for an animation to end before accepting the next tap or keystroke.
- If a new animation starts on an element, cancel the one already running on it. Never queue them.

## How to build it without adding to the bundle

Everything above can be done in plain CSS plus one small helper, so the JavaScript bundle stays inside its 300 KB budget. For moving rows and screens, the View Transitions API works within a page in Chrome and Edge 111+, Firefox 144+ and Safari 18+ ([Chrome docs](https://developer.chrome.com/docs/web-platform/view-transitions)). Older browsers get the change instantly, with no error.

**Press state.** Check on a real iPhone that `:active` fires. If it doesn't, an empty `touchstart` listener on `body` is the usual fix.

```css
.pressable {
  transition:
    transform var(--dur-press) var(--ease-standard),
    background-color var(--dur-press) var(--ease-standard);
}
.pressable:active {
  transform: scale(0.97);
}
```

**Tick.** `text-decoration` can't grow from left to right, so draw the strikethrough as a background line instead.

```css
.check {
  transition: background-color var(--dur-fast) var(--ease-standard);
}
.check-mark path {
  stroke-dasharray: 20;
  stroke-dashoffset: 20;
  transition: stroke-dashoffset var(--dur-fast) var(--ease-standard) 50ms;
}
.done .check-mark path {
  stroke-dashoffset: 0;
}
.name {
  background: linear-gradient(currentColor, currentColor) 0 55% / 0% 2px no-repeat;
  -webkit-box-decoration-break: clone;
  box-decoration-break: clone;
  transition:
    background-size var(--dur-fast) var(--ease-standard),
    color var(--dur-fast) var(--ease-standard);
}
.done .name {
  background-size: 100% 2px;
  color: var(--muted);
}
```

**New row and highlight.** The app already uses `color-mix()`, so the store-color flash needs nothing new.

```css
@keyframes row-in {
  from {
    opacity: 0;
    transform: translateY(8px);
  }
}
@keyframes flash {
  from {
    background-color: color-mix(in srgb, var(--store) 16%, transparent);
  }
}
.row-enter {
  animation:
    row-in var(--dur-base) var(--ease-enter),
    flash var(--dur-flash) linear;
}
```

**Row leaving.** It slides first, then the space closes up.

```css
.row-wrap {
  display: grid;
  grid-template-rows: 1fr;
  transition: grid-template-rows var(--dur-fast) var(--ease-exit) var(--dur-fast);
}
.row-wrap > .row {
  min-height: 0;
  overflow: hidden;
  transition:
    transform var(--dur-fast) var(--ease-exit),
    opacity var(--dur-fast) var(--ease-exit);
}
.row-wrap.leaving {
  grid-template-rows: 0fr;
}
.row-wrap.leaving > .row {
  transform: translateX(-24px);
  opacity: 0;
}
```

**Sheets.** Keep the sheet mounted until its closing animation ends, then remove it.

```css
@keyframes sheet-in {
  from {
    transform: translateY(100%);
  }
}
@keyframes sheet-out {
  to {
    transform: translateY(100%);
  }
}
.sheet {
  animation: sheet-in var(--dur-sheet) var(--ease-enter);
}
.sheet.closing {
  animation: sheet-out var(--dur-base) var(--ease-exit) forwards;
}
```

**Undo countdown.** Pause it while the toast has focus, so keyboard and screen-reader users don't lose the chance to undo.

```css
.toast::after {
  content: '';
  position: absolute;
  inset: auto 0 0 0;
  height: 2px;
  background: var(--accent);
  transform-origin: left;
  animation: countdown var(--undo-ms, 8000ms) linear forwards;
}
.toast:focus-within::after {
  animation-play-state: paused;
}
@keyframes countdown {
  to {
    transform: scaleX(0);
  }
}
```

**Moving rows and screens (React).** One helper wraps any state change that should glide. Give the store card and the shopping header the same `view-transition-name` only for the store being opened, because a name must be unique on the page.

```js
import { flushSync } from 'react-dom'

export function withTransition(update) {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches
  if (!document.startViewTransition || reduce) {
    update()
    return
  }
  document.startViewTransition(() => flushSync(update))
}

export function tapHaptic(pattern = 10) {
  if ('vibrate' in navigator) navigator.vibrate(pattern)
}
```

```css
::view-transition-group(*) {
  animation-duration: var(--dur-sheet);
  animation-timing-function: var(--ease-standard);
}
```

## Motion to avoid

These make an app look modern in a demo and feel slow by the second week of shopping.

- **Glass blur** behind sheets or over the list. It costs frames on older phones and makes text contrast unpredictable.
- **Bounce and overshoot on frequent actions.** A tick that wobbles is charming once and tiring by the twentieth item.
- **Anything over 400 ms** on an action repeated during a trip.
- **Staggered entrances every time Home opens.** Rows cascading in delay reading the list. Animate only rows that are new.
- **Idle loops,** such as shimmering placeholders or pulsing buttons. The one exception is a slow save.
- **Confetti or full-screen celebrations** on finishing a trip. It happens every week, so keep the reward small (the progress pulse).
- **Parallax, 3D tilt and page flips.** They add movement without telling the shopper anything.
- **Animating `top`, `left`, `width` or `height`.** These cause stutter. Use `transform`, with the one row-collapse exception above.
- **Motion as the only signal.** An error shake still needs text that says what went wrong.

## Not tested yet

These still need a pass on real phones before the beta. The phone sizes come from the brief's section 13.

| Area                                  | Why it wasn't tested                                                        | How to test it                                                              |
| ------------------------------------- | --------------------------------------------------------------------------- | --------------------------------------------------------------------------- |
| Real offline                          | I only faked the browser's offline signal, so the database stayed connected | Airplane mode in a store: add, tick, finish a trip, then reconnect          |
| Phone layout, touch and drag          | Desktop Chrome only                                                         | iPhone Safari at 390 × 844 and Android Chrome at 412 × 915, light and dark  |
| Voice input                           | Desktop only                                                                | Speak "add two pounds of rice" and check the name and quantity              |
| Someone else adding items             | Needs a second phone                                                        | One person in shopping mode while another adds to that store                |
| Sign-up, email check, onboarding      | Needs a brand-new account                                                   | Five new testers; time how long until they fix a wrong store (brief goal 3) |
| Screen readers and 200% text          | Not run                                                                     | VoiceOver and TalkBack through the add, tick and finish flows; text at 200% |
| Store reorder by drag                 | Not run                                                                     | Drag, then Move up and Move down with the keyboard                          |
| Backup download and restore           | Not run                                                                     | Admin of a test family                                                      |
| Install and update notices on a phone | Desktop only                                                                | Fresh install on each phone; publish an update while the app is open        |

## Sources

All findings come from testing the live app at shoppy-winr.web.app on 20 Oct 2026. Contrast ratios were computed from the app's own CSS colors with the WCAG relative-luminance formula.

- [W3C: Understanding SC 1.4.11 Non-text Contrast](https://www.w3.org/WAI/WCAG22/Understanding/non-text-contrast)
- [Flutter API: Material 3 easing curves](https://api.flutter.dev/flutter/material/Easing-class.html) ([standard](https://api.flutter.dev/flutter/material/Easing/standard-constant.html), [emphasizedDecelerate](https://api.flutter.dev/flutter/material/Easing/emphasizedDecelerate-constant.html), [emphasizedAccelerate](https://api.flutter.dev/flutter/material/Easing/emphasizedAccelerate-constant.html))
- [Flutter API: Material 3 durations](https://api.flutter.dev/flutter/material/Durations-class.html)
- [Chrome for Developers: View Transition API](https://developer.chrome.com/docs/web-platform/view-transitions)
- [MDN: Navigator.vibrate()](https://developer.mozilla.org/en-US/docs/Web/API/Navigator/vibrate)
- [WebKit bug 285120: haptics for checkbox switch](https://bugs.webkit.org/show_bug.cgi?id=285120)
