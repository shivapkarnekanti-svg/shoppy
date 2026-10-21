# 006 Shorter rows on the Home list (stay single column)

Status: requirements, not built.

## Goal

Fit more items on one screen without changing to two columns. The Home list stays one column on every screen size. Rows get a bit shorter and the spacing around them gets tighter.

## Background (what makes a row tall today)

From `src/styles.css`: the round check sits in a 44 px hit area (`.check-wrap`, circle 28 px), so a row is at least 44 px high before any padding or gaps. Rows that another member added in the last hour also show an avatar and an "added 5m ago" line, and a note adds a further line (`.note`).

## Measure first

Before changing anything, record the current height of a plain row, a row with "added 5m ago", a row with a note and a row whose name wraps, at 390 px, in light and dark, and the gap between rows and store sections. Put the numbers in the PR or PROGRESS.md so the result can be compared.

## Behaviour

1. **Row height.** A plain row is about 40 px high (from 44 plus padding today), with no extra vertical padding beyond what the hit area gives. The check circle stays 28 px. The check's hit area becomes 44 px wide by 40 px tall.
2. **Added-by on the same line.** For a recent add, the small avatar and "added 5m ago" move onto the same line as the name and quantity (avatar at the right, before the quantity), instead of a second line. If the name is too long to share the line, the metadata wraps below as today.
3. **Notes** stay on their own line below the name, one size smaller, with no extra margin above.
4. **Spacing.** The space between rows is cut by about a third, and a thin divider line (1 px, `--line`) replaces any empty gap used to separate rows. The space above and below each store header (`.grouphead`) is reduced by a similar amount so the sections still read as groups.
5. **Text size.** Item names stay at the current font size. Do not shrink text to gain height.
6. **Large text.** At 200% text size, rows grow with the text and nothing is clipped or overlapped (use `min-height`, not a fixed `height`).
7. **Tap targets.** Rows stay fully tappable for the item sheet, and the check target stays at least 40 px tall, with no overlap between neighbouring rows' targets. Rows are not made smaller than this floor.

## Decision (user, confirmed)

The project convention was a 44 px tap target. The user accepted lowering the vertical hit area of Home rows to 40 px to gain space (WCAG 2.2 AA asks for 24 px; Apple's guide suggests 44 px). This applies to Home rows only. Shop mode and sheets keep 44 px or larger.

## Out of scope

- Two columns (decided against for phones).
- Shop mode rows, the item sheet, and the Settings lists. Shop mode keeps its bigger rows, which suit one-handed use in a store.
- Changing fonts, colours or the check style.
- The strike-through width (requirement 004) and drag behaviour (005). Both must still work on the shorter rows.

## Acceptance

- At 390 px, the same 12-item list shows noticeably more rows on screen than before (record how many rows fit above the sticky add bar before and after).
- A plain row measures about 40 px, a row with "added 5m ago" no taller than a plain row when the name fits on one line.
- At 200% text, no row clips text or overlaps another.
- No tap lands on the wrong row when tapping the edge of a row, checked on a phone.
- axe clean in both themes. Light and dark both look right.

## Tests

- E2E (home spec, both viewports): assert the plain row height is at most 41 px and that "added" metadata sits on the same line as the name for a short name. Update any assertion that depends on the old height.
- Check at 200% text size in the browser pane once, by eye.
- Check on a real phone for tap accuracy and record the result in PROGRESS.md.

## Files likely touched

`src/styles.css` (`.row`, `.check-wrap`, `.note`, `.added`, `.grouphead`), `src/list/EntryRow.tsx` only to move the added-by element, `src/list/` CSS for the store sections, the Home e2e spec.
