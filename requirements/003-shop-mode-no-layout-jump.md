# 003 Shop mode: no layout jump when everything is ticked

Status: requirements, not built.

## Problem

In shop mode, ticking the last item makes the message "Everything is in the cart." appear above the list (`src/shopping/ShoppingMode.tsx`, the `toBuy.length === 0` paragraph). It is a new block in the flow, so every row moves down one line at the moment the user's thumb is still on the list.

The message is also redundant. The same moment already pulses the progress bar, changes the progress text to "N of N in cart" and enlarges the "Done shopping" button.

## Behaviour

1. Remove the `<p className="empty">Everything is in the cart.</p>` block above the list. Nothing is inserted above or between rows when the last item is ticked.
2. The progress line at the top (`{inCart.length} of {total} in cart`) shows "Everything is in the cart" when `inCart.length === total` and `total > 0`, and the normal text otherwise.
3. The progress line keeps a fixed height (reserve one line) so a longer message or wrapping does not move the list. Check at 360 px width and at 200% text size.
4. Keep the bar pulse and the larger "Done shopping" button as they are.
5. Unticking an item restores the normal text. No other row moves.
6. Leave "Nothing to buy at {store} right now." as it is. It only shows for a store with no items, so there is no list to shift.

## Accessibility

- The progress text is announced politely when it changes (`aria-live="polite"` on the progress paragraph, if it is not already). Screen reader users still hear that everything is in the cart.
- The progressbar role and its `aria-valuenow` are unchanged.
- axe clean in both themes. Respect reduced motion (the pulse already does).

## Out of scope

- Any other shop mode layout or copy change.
- Changing the Finish sheet.

## Acceptance

- Tick every item in a store: the position of every row is the same before and after the last tick (compare bounding boxes in the e2e test).
- The progress line reads "Everything is in the cart" at that point and "3 of 4 in cart" after unticking one.
- No `.empty` paragraph with the old text exists in the DOM.

## Tests

- Update any unit or e2e test that looks for the old paragraph text.
- E2E (shopping spec): record the top of the first and last row, tick all items, assert the tops are unchanged and the progress text changed. Run on both viewports.
- Run only the shopping specs while working; the full `npm run verify` once at the end of the pass.

## Files likely touched

`src/shopping/ShoppingMode.tsx`, `src/shopping/shopping.css` (reserved line height), the shopping e2e spec and any unit test that mentions the old text.
