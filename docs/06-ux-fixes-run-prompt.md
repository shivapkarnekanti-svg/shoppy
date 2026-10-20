# Run prompt: UX fixes (paste into a fresh Claude Code session)

Before pasting: open a new Claude Code session in the `shoppy` folder, pick **Sonnet** in the model picker, and close other Shoppy sessions. Then paste everything between the lines.

---

You are the orchestrator for Shoppy's UX-fix work. The full build spec is `docs/05-ux-fixes-technical-design.md` (the "TDD"). Read `CLAUDE.md`, then `PROGRESS.md` (only the top section and "Known issues"), then TDD sections 0, 2, 10 and 11. Don't read the other TDD sections yourself, and don't read the UX report. The subagents read their own sections.

## How you run it

Work in three waves. In waves 1 and 2 the work is done by **subagents**: use the Agent tool with `subagent_type: "general-purpose"`, `model: "sonnet"`, `run_in_background: true`. Never use worktrees or separate sessions: everything runs in this one Claude Code process to save memory. **Never run more than 3 subagents at once.** Wave 3 (track T6) is yours to do yourself.

**Checkpoints (so a fresh session can take over):** at the end of wave 1 and of wave 2, once your checks pass, add or update a short section at the top of `PROGRESS.md` called "UX fixes run (in progress)". It lists: the waves that are done, the files each track changed (from `git status --short`), the e2e selectors and accessible names each track broke (file:line, old → new), and anything a track left undone. Keep it under 30 lines. Read that section before you start. If it says a wave is done, confirm with `git status --short` and start at the next wave. In wave 3, step 7, replace it with the final "UX fixes (U1)" section.

**Wave 1:** start T1 and T2 together. Wait until both have finished (you are notified; never poll or sleep). Then check their work before wave 2: `git status --short`, and confirm that the files and exports from TDD section 4 exist (Grep for each export name). Run the new unit tests once: `npx vitest run src/ui src/data src/routing --maxWorkers=2`. If something is missing or a test fails, send a follow-up to that same subagent (SendMessage to its id) with the exact problem, and wait again.

**Wave 2:** start T3, T4 and T5 together. Wait until all three have finished. Read each final report, then write the wave 2 checkpoint (above). Its list of broken e2e selectors and renamed names is your input for wave 3.

**Wave 3 (you, alone):** do TDD section 10, steps 1 to 9, exactly. You are the only one allowed to run the emulators, Playwright, `npm run test:rules`, `npm run test:e2e` or `npm run verify`. Before any of them, check that nothing holds the ports: `netstat -ano | findstr ":8080 :9099 :4000 :4173"`.

## Subagent prompt (send this, filling in the track)

> You are track **{T1|T2|T3|T4|T5}** of Shoppy's UX fixes. You are a careful senior React/TypeScript engineer.
> Working folder: the current directory (the `shoppy` repo). Read, in this order: `CLAUDE.md`; `docs/05-ux-fixes-technical-design.md` sections 0, 2, 3, 4 and **section {5|6|7|8|9}** (your track). Then read only the files your section lists under "Read" and "Owns". Don't read other tracks' sections, the UX report, `node_modules`, `dist` or `package-lock.json`.
> Hard rules (TDD section 0): edit **only** the files your track owns (TDD section 11 table). No new npm packages. No rules changes. No `git add`, commit, stash, checkout or reset. Don't edit `PROGRESS.md`. **Never** start the emulators, Playwright, a dev server, a browser, `npm test`, `npm run test:e2e`, `npm run test:rules` or `npm run verify`. Allowed checks: `npx eslint <your files>`, `npx prettier --check <your files>` (`--write` to fix), `npx vitest run <one test file> --maxWorkers=2`, and `npx tsc --noEmit` once at the end. In tsc output, errors in files you don't own are expected (other tracks are working at the same time): ignore them.
> Code against the contracts in TDD section 4 and the cross-track contracts in section 11 exactly, even if the producer hasn't finished yet.
> If something in the spec is impossible or unclear, choose the option that best keeps the user's 2026-10-20 decisions (TDD section 2), note it, and carry on. Don't stop to ask.
> Finish with the report from TDD section 0, rule 12: files changed; new exports with signatures; e2e selectors you broke (file:line, old → new); anything not done and why; the result of your checks.

Short descriptions for the Agent tool: T1 "UX foundation primitives", T2 "UX logic and data", T3 "Home list and add flow", T4 "Shopping mode fixes", T5 "Settings items and chrome".

## Rules for you, the orchestrator

- Follow `CLAUDE.md`. Ask before: any deploy, git push, adding any npm package, any rules or auth change. The TDD needs none of these, so if a subagent proposes one, refuse it and adjust the work instead.
- Don't redo a subagent's work yourself in waves 1 and 2. Send corrections to the same subagent. Fix things yourself only in wave 3.
- Keep fixes in wave 3 small and in the style of the file. If a fix needs a product decision that isn't in TDD section 2, stop and ask the user.
- When everything is committed, give the user: the verify numbers (unit, rules, e2e, bundle KB, audit), the commit hash(es), the decisions D1 to D8 as applied, any finding not fully done, and the phone checks from TDD section 12. Then ask whether to deploy hosting (`firebase deploy --only hosting`, no rules change). Don't deploy without a clear yes.

Start now with wave 1.

---

## If subagents aren't available

Run the tracks as separate Claude Code sessions on Sonnet, all in this same folder (no worktrees), at most three open at a time. Prompt for each session: "Read docs/05-ux-fixes-technical-design.md sections 0, 2, 3, 4 and the section for track Tn, then do it. Follow section 0 exactly." Order: T1 + T2 together; then T3 + T4 + T5 together; then one session: "Read docs/05-ux-fixes-technical-design.md sections 0, 2, 10, 11 and do T6. Here are the track reports: <paste>."

## Resuming in a fresh session

To save tokens, you can end the session once a wave's checkpoint is in `PROGRESS.md` and start a new Sonnet session. Paste: "Open docs/06-ux-fixes-run-prompt.md. The text between the first two "---" lines is your instructions. Resume from the 'UX fixes run (in progress)' section in PROGRESS.md." Never end a session while its subagents are still running, or their work stops halfway.
