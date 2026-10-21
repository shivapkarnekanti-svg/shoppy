# 005 Long press to move items and reorder stores

Status: requirements, not built.

## Goal

On Home, the user can rearrange things by pressing and holding:

- **Long press an item**, then drag it to another store and drop it there.
- **Long press a store card** in the row at the top, then drag it to a new position to change the store order.

Both are shortcuts. The item sheet's "Move to" and Settings > Stores (grip drag, Move up / Move down) stay and keep working.

## One store order everywhere

The store cards at the top, read left to right, must be in the same order as the store sections in the list, read top to bottom. Both come from the single store `sortOrder` (archived stores hidden). Today the two can differ; fix that as part of this work by using one shared sorted-stores list for both (check `inStoreOrder` in `src/data/group.ts` and the store row in `src/list/ShoppingList.tsx`). Rules:

- A store with no items still has its place in the card row. In the list it has a section only while an item is being dragged (see A.3), so the sections that are visible are always a subsequence of the card order.
- The "Any store" group (entries with no store) is last in the list and has no card, as today.
- After a store reorder, both the card row and the list sections change together, in the same render.

## Shared behaviour

- **Long press** = pointer held for 400 ms without moving more than 8 px. A short tap still opens the item sheet (item) or opens shopping mode (store card), exactly as today.
- When the hold completes: a short haptic tick where `navigator.vibrate` exists, the element lifts (slight scale and shadow, not a layout change), and the page does not scroll while dragging. If the finger moves more than 8 px before 400 ms, it is a scroll and nothing starts.
- Uses pointer events with pointer capture, as Settings > Stores already does (`src/settings/StoresTab.tsx`). No drag and drop library, no new npm packages.
- Cancel: Escape, dropping outside any target, or the pointer being cancelled. The element returns to where it was and nothing is written.
- Only one drag at a time. Dragging is disabled while a sheet or dialog is open.
- **Greyed-out means not a valid target.** While any drag is active, whatever cannot accept the dragged thing is greyed out (opacity about 0.4, via a `data-dragging="item"` or `"store"` attribute on the Home container and CSS, no re-render of every row). The greyed area ignores pointer drops, and the reduced contrast is allowed by axe only because it is inactive; the live region still announces what is valid. Fade in and out over the fast duration token, instant under reduced motion.
- Edge auto-scroll: when the pointer is within 48 px of the top or bottom of the scroll area (item drag) or the left or right edge of the store row (store drag), scroll in that direction.
- Reduced motion: no lift animation or smooth auto-scroll, the drop target highlight still shows.

## A. Move an item to another store

1. After the long press the item row lifts and follows the finger.
2. **Drop targets are only the store sections in the list** (the store group header and its rows), plus the "Any store" group. **The store cards at the top are greyed out** (reduced opacity, no pointer highlight, `aria-disabled`) for the whole drag, to show an item cannot be dropped on them. A section under the finger gets a clear highlight (outline in the store colour, not colour alone: also a label such as "Move to Costco" next to the pointer). The item's own current section is not highlighted (dropping there is a no-op).
3. Stores with no items get a temporary dashed placeholder section "Drop here" in their normal place in the order, shown only while an item is being dragged, so an empty store can still be a target. The placeholders disappear when the drag ends.
4. On drop, the item moves to that store. Use the existing `moveEntry(actor, id, storeId)` (`src/data/actions.ts`), the same write the item sheet's "Move to" uses, so any "usually bought here" behaviour stays identical. Do not `await` it. Dropping on the item's current store does nothing.
5. After a move: a short toast "Moved palak to Costco" with Undo for 5 seconds (same Undo toast pattern as deleting an item). Undo calls `moveEntry` with the old store.
6. The moved row appears in its new store group at its normal place (oldest first), with no extra animation beyond the existing one.

## B. Reorder stores from the top row

1. After the long press the store card lifts. The other cards shift to show the gap as the user drags left or right (transform only, no layout reflow). **The item list below is greyed out** (reduced opacity, not interactive, `aria-disabled`) for the whole drag, to show items cannot be dropped there. Only the store cards row is a target.
2. On drop, the new order is saved with the existing `reorderStores(actor, ordered)`, which rewrites `sortOrder` for the stores that changed. Use one batch, not awaited. Archived stores keep their `sortOrder` and are not shown or moved.
3. The card row, the list sections (top to bottom), shopping mode and Settings > Stores all follow the new order immediately (see "One store order everywhere").
4. Toast "Stores reordered" with Undo for 5 seconds that restores the previous order.
5. A tap on the card still opens shopping mode. Dragging a card never starts shopping mode on release.

## Accessibility (must not depend on touch)

- Everything also works without long press: item sheet "Move to" and Settings > Stores Move up / Move down are unchanged and remain the keyboard and screen reader route.
- No new keyboard gestures in this pass.
- Announce the drag in an `aria-live="assertive"` region where practical: "Picked up palak. Over Costco." and "Moved palak to Costco." Honest limit: the drag itself is pointer only; screen reader users use the existing alternatives.
- Long press must not trigger the browser's text selection or the iOS callout menu: `-webkit-touch-callout: none`, `user-select: none` on rows and cards while pressing, and `touch-action` set so vertical scroll still works before the hold completes (use `touch-action: pan-y` on rows and `pan-x` on the store row, then block scrolling only after the hold starts).
- The context menu on desktop right-click and Android long press must not appear over a row or card.
- Target sizes stay at least 44 px. axe clean in both themes, including the lifted state and the highlighted targets (contrast of the label).

## Rules, cost and limits

- No Firestore rules change: both writes are existing allowed updates (`storeId` on an entry; `sortOrder` on stores, any member). Check the rules tests still pass.
- Writes: 1 per item move; one per changed store for a reorder (at most the number of stores, normally under 10), batched. Reads: none new. No new listeners.
- Offline works (queued writes). Two people moving the same item: last write wins, as with every other edit.
- JS size: the drag logic is small and goes in one shared hook (`useLongPressDrag`) loaded with the Home list; check the total stays under 300 KB gz.

## Out of scope

- Reordering items within a store (the list stays oldest first).
- Dragging items in shop mode or between devices.
- Multi-select drag.
- Dragging a store card onto another to merge or archive it.
- Changing the item sheet or Settings > Stores.

## Acceptance

- Long press "palak" under Costco, drag over the Indian store card, drop: palak is under the Indian store, a toast offers Undo, and Undo puts it back.
- Long press a store card, drag it to the first position, drop: Home, shopping mode and Settings > Stores all show the new order after a reload.
- With stores A, B, C in that order, the cards read A, B, C from left to right and the sections read A, B, C from top to bottom, before and after any reorder.
- While dragging an item, the store cards are greyed out and the store sections (and "Drop here" placeholders for empty stores) are the targets. While dragging a store card, the list is greyed out and only the card row accepts the drop. After either drag ends, nothing stays greyed.
- A normal tap on an item still opens the item sheet; a normal tap on a store card still opens shopping mode; vertical scrolling the list is unaffected.
- Moving the finger 20 px before the hold completes scrolls instead of starting a drag.
- Escape, or dropping outside a target, changes nothing.
- Dropping on the same store changes nothing and shows no toast.
- Works offline, and on both phone viewports in light and dark.

## Tests

- Unit: the long-press hook (timer, movement threshold, cancel), the reorder calculation (new `sortOrder` values for a moved card, archived stores untouched).
- E2E: assert card order equals section order, and that the expected parts are greyed (`data-dragging`, computed opacity) during each kind of drag and restored after.
- E2E (new spec, both viewports): pointer sequences with `mouse.down`, wait 450 ms, `mouse.move`, `mouse.up` for item move, Undo, store reorder, tap versus long press, cancel with Escape, move to an empty store card, and axe in the lifted state.
- Rules tests unchanged; run them once at the end.
- Check by hand on a real phone (Android and iPhone): hold feel, no text selection or callout, scrolling still smooth, haptic where supported. Record the result in PROGRESS.md.

## Files likely touched

New `src/list/useLongPressDrag.ts` and a small `src/list/DragLayer.tsx` (floating clone and live region), `src/list/ShoppingList.tsx` (targets and store row), `src/list/EntryRow.tsx` (press handlers), `src/styles.css` or a new `src/list/drag.css` (lift, highlight, touch-action), `src/data/actions.ts` only if `reorderStores` needs a variant that returns the previous order for Undo, `e2e/`.
