# Requirements

Collected requirements, to be built together in one development pass. One file per requirement. Nothing here is built until the status says so.

| ID  | Title                                         | Status                      |
| --- | --------------------------------------------- | --------------------------- |
| 001 | Paste a list into the add box                 | Built, phone checks pending |
| 002 | "Use with AI" prompt in Settings              | Built, phone checks pending |
| 003 | Shop mode: no layout jump at the last tick    | Built, phone checks pending |
| 004 | Home list: strike-through only under the word | Built, phone checks pending |
| 005 | Long press to move items and reorder stores   | Built, phone checks pending |
| 006 | Shorter rows on the Home list (single column) | Built, phone checks pending |

## Shared rules for every requirement

- Follow CLAUDE.md: free tier only, no new npm packages, no rules change unless a requirement says so, never `await` writes on the add path.
- No new Firestore listeners. Use the stores and entries already loaded.
- Never render user text as HTML.
- Keep existing accessible names. New screens stay lazy where they are not on the home path.
- Both themes, axe clean, JS total stays under 300 KB gz.
- Each requirement lists its own tests. Run `npm run verify` once at the end of the pass.

## Background

Why these two: friends may use Claude, Gemini or ChatGPT. None of them can call Shoppy directly, because Shoppy has no server (Spark plan, no Functions). So the AI writes a list in a known format, and the user pastes it into Shoppy. 001 is the receiving side; 002 is the instruction that makes the AI write that format.
