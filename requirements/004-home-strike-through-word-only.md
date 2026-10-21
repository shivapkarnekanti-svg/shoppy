# 004 Home list: strike-through only under the word

Status: requirements, not built.

## Problem

On Home, a ticked item shows a strike-through line that runs across the whole row, far past the word. In shop mode the line covers only the word. The app should look the same in both places.

## Likely cause (verify first)

Both screens use the same `row-name` class (`src/list/EntryRow.tsx:70`, `src/shopping/ShoppingMode.tsx:348`). The strike is a background line (`background-size: 100% 2px` in `src/styles.css`, `.done .row-name`), so it is as wide as the element, not the text. On Home the `.name` span is probably stretched (flex grow or block) to fill the row, so the line fills it too. In shop mode the element is only as wide as its text.

## Behaviour

1. On Home, the strike-through line is exactly as wide as the item name text, starting at the first letter and ending at the last. It does not cover the quantity, the avatar or the empty space.
2. It looks the same as in shop mode: same thickness (2 px), same vertical position (55% of the text height), same colour (current text colour, which is muted when ticked), same ease-in animation.
3. A name that wraps onto two lines gets a line under each line of text (the existing `box-decoration-break: clone` handles this; keep it).
4. Ticking and unticking still animates the line growing and shrinking, and respects reduced motion as it does now.
5. The tap target for the row does not shrink. Only the visual element that carries the line gets narrower, for example by making the name `width: fit-content` or by moving the layout stretch to a wrapper. The quantity stays right-aligned.

## Out of scope

- Changing line colour, thickness or animation in either place.
- Any other row layout change on Home.

## Acceptance

- At 360 px and 412 px, in light and dark: a ticked short name ("milk") on Home has a line as wide as "milk" only. A long name that wraps has lines under both lines of text.
- Shop mode rows look unchanged.
- Compare the width of the line (the element's bounding box) with the text width in the e2e test: they match within 1 px.
- axe clean in both themes (contrast of the muted ticked text is unchanged).

## Tests

- E2E (home spec, both viewports): add items "milk" and a long name, tick them, assert the `.row-name` width is about the text width and less than the row width. Also assert the quantity is still at the right edge.
- Update any existing visual or style assertion that depends on the old width.
- Check both screens by eye once in the browser pane at 390 px (light and dark).

## Files likely touched

`src/styles.css` (`.row-name`, possibly the Home row rule that stretches `.name`), `src/list/EntryRow.tsx` only if a wrapper is needed, the Home e2e spec.
