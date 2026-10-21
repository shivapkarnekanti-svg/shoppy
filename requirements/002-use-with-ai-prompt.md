# 002 "Use with AI" prompt in Settings

Status: requirements, not built. Depends on 001 (the paste side).

## Goal

Any member can copy a ready-made instruction, paste it into Claude, Gemini or ChatGPT, and get back a list in the exact format Shoppy's add box understands (see 001). No server, no connection to the AI.

## Where

Settings, tab "Family & account", a new section "Use with AI", visible to every member (not admin-only). It needs no new reads: the store names come from the stores already loaded.

## What the section shows

1. A short intro: "Ask any AI to write your shopping list, then paste its answer into the add box on Home."
2. The prompt in a read-only block (plain text, never HTML, wraps on small screens, selectable).
3. A **Copy prompt** button, full width, at least 44 px tall, right under the prompt.
4. Three numbered steps under it: "1. Copy the prompt. 2. Paste it into your AI and tell it what you need. 3. Copy its answer and paste it into the add box."

## Copy behaviour

- Uses `navigator.clipboard.writeText`. On success the button text changes to "Copied" for 2 seconds, announced in a polite `aria-live` region, then goes back to "Copy prompt".
- If the clipboard is unavailable or refused, select the prompt text and show "Press Copy on your keyboard or menu" in the same live region. No error toast, no crash.
- Works offline (nothing is fetched).

## The prompt

Built from a template plus the family's non-archived store names in family order. If there are no stores, the store sentences are left out.

```
Turn what I tell you into a shopping list for my Shoppy app.

Reply with only the list, in one code block, one item per line, in this format:
quantity item @store

Rules:
- The quantity is optional. Write it first, for example "2 milk" or "1 kg atta".
- Use only these stores: {store names}. Write the store as @ plus its name, for example @{first store name}.
- If you are not sure which store an item belongs to, leave @store off.
- Do not add headings, numbering, bullets, explanations or any other text.
- Keep each item short, in plain words.

Now wait for me to tell you what I need.
```

- `{store names}` is joined with commas. A store name is inserted as plain text; names with spaces are written in full and the parser matches a prefix or a word (existing rule), so the prompt tells the AI to use the full name.
- The template text lives in one constant file so it can be changed without touching the screen.
- The final line makes the AI wait, so the user pastes the prompt once and then talks normally.

## Out of scope

- Different prompts per AI. One prompt works for all.
- Sending the prompt anywhere or opening the AI apps from Shoppy.
- A save-as-memory feature for any AI.

## Acceptance

- Settings, Family & account shows "Use with AI" for a normal member and for an admin.
- Tapping Copy puts exactly the displayed prompt on the clipboard and shows "Copied" for 2 seconds.
- Archived stores are not named in the prompt; a newly added store appears the next time the screen opens.
- Pasting a real AI answer produced from this prompt into the add box (001) gives a correct preview. Check this by hand once with Claude, Gemini and ChatGPT before calling it done, and record the result in PROGRESS.md.
- axe clean in both themes. Button has a visible focus ring and a text label (not icon only). The screen has no horizontal scroll at 360 px.

## Tests

- Unit: prompt builder (with stores, with no stores, archived store left out, store name with spaces or quotes stays plain text).
- Component: Copy button writes the prompt, label changes and resets (fake timers), clipboard failure shows the fallback message.
- E2E: open Settings and assert the prompt on screen names the seeded stores and the Copy button is present. Add axe for the new section in both themes.

## Files likely touched

`src/settings/SettingsScreen.tsx` (new section on the Family & account tab), new `src/settings/UseWithAi.tsx`, new `src/settings/aiPrompt.ts` (template and builder), `src/settings/settings.css`, `e2e/`.
