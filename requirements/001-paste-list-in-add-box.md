# 001 Paste a list into the add box

Status: requirements, not built.

## Goal

The existing add box on Home accepts either one item or a whole list. There is no separate screen or box for lists. A list can come from an AI answer, a note or a message.

## Behaviour

1. **One item (unchanged).** Text with no separator is added exactly as today (quantity, `@store`, suggestions, "Will add as" preview, Enter adds and keeps focus).
2. **Several items.** The box treats the text as a list when it has a line break, or a comma or semicolon between items. Then:
   - Pasting text with line breaks is caught on paste (a single-line input would drop the breaks) and the full text is kept.
   - Typing `milk, eggs, 2 atta @indian` and pressing Enter also counts as a list.
   - Enter does not add straight away. It opens a preview.
3. **Preview** (small bottom sheet, same style as the item sheet, lazy loaded):
   - Title "Add 5 items?" and a row per parsed item: quantity, name, store chip.
   - Each row can be removed (x) and its store changed with the same store picker as the "Will add as" chip.
   - Buttons: "Add 5 items" (primary) and "Cancel". Cancel returns to the box with the original text.
   - Rows that match something already open on the list for the same store are marked "Already on the list" and are unticked by default. The user can tick them to add anyway (existing duplicate merge rules still apply).
   - Duplicates inside the pasted text are collapsed into one row.
4. **After Add.** The box clears, the sheet closes, a short toast says "Added 5 items". Focus returns to the box.

## Parsing rules (one pure function, `parseList(text, stores)`)

- Split on line breaks, then on `,` and `;`. Do not split a comma between digits ("1,5 kg").
- Trim each piece. Drop empty pieces.
- Strip leading list markers: `-`, `*`, bullet characters, `1.` or `1)`, `[ ]`, `[x]`, `☐`, `✓`.
- Strip surrounding Markdown: code fences, `**bold**`, backticks.
- A piece that ends with `:` and has no other text is a **store header** (see next point). Everything else is an item. No attempt is made to filter chatty sentences; the preview lets the user remove them.
- **Store header lines.** A line like `Costco:` or `@costco` on its own sets the store for the lines under it, until the next header. A per-item `@store` wins over the header. Store matching uses the existing `@store` matcher (prefix of the store name or a word, first store in family order wins). An unknown header or `@xyz` leaves the item with no store, as today.
- Each item then goes through the existing single-item parser (quantity, `@store`, routing to the item's usual store).
- Limit: 30 items per paste. Over the limit: the preview shows the first 30 and a line "N more not added. Paste them again after." No silent drop.
- Per item, the same length limits as the Firestore rules (display text, quantity). An item over a limit is shown in the preview with an error and cannot be added; the others still can.

## Writes

- One `writeBatch` for all ticked rows (max 30, under the 500 limit). Same fields, `serverTimestamp()` and `updatedBy` as a single add.
- Do not `await` the commit on the add path (offline must work). Show the toast immediately.
- Existing post-add duplicate merge keeps working per entry.
- Reads: none new. Writes: one per item (about 30 at most per paste).

## Out of scope

- Photos, files, voice-to-list.
- Editing item text inside the preview (remove and re-type instead).
- Any AI call from inside Shoppy.

## Acceptance

- Typing one item behaves exactly as before (existing e2e pass unchanged).
- Pasting this adds three items to the right stores after the preview:

  ```
  Costco:
  2 milk
  palak
  Indian store:
  1 kg atta
  ```

- Pasting `- [ ] milk` and `1) eggs` strips the markers.
- `1,5 kg rice` stays one item.
- 31 items shows the "1 more not added" line.
- Works offline (batch queued, list updates at once).
- axe clean for the preview sheet in both themes. The sheet traps focus, Escape cancels, and the primary button label states the count.

## Tests

- Unit: `parseList` (markers, Markdown, headers, comma rules, limit, duplicates, unknown store, length errors).
- Component: preview rows (remove, change store, already-on-list default).
- E2E (new spec): paste via clipboard event with line breaks, typed commas, header lines, cancel keeps text, offline add.

## Files likely touched

`src/routing/parse.ts` (or a new `parseList.ts` next to it), `src/list/ShoppingList.tsx` (paste and Enter handling), new lazy `src/list/ListPreview.tsx` and its CSS file, `src/data/actions.ts` (batch add), `e2e/`.
