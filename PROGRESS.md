# PROGRESS

## Current milestone and step

**M1 done, awaiting user OK. Next: M2, data model, Firestore rules and rules tests, App Check wiring, secret scan + git hook.** Tools: Node 24.20, npm 11.19, Git 2.55, JDK 21, Firebase CLI 15.34. Not yet done: `firebase login` (only needed by M6).

## Last `npm run verify` result

Passed (M1): lint, typecheck, 1 unit test, rules step (no tests yet, emulator starts), 2 Playwright smoke + axe tests (390x844, 412x915), build, JS 66.3 KB gz (budget 300), `npm audit` 0 vulnerabilities.

## Next 3 steps

1. Data model types and converters.
2. `firestore.rules` plus full rules tests (SPEC 4.2 and store tests) in `rules-tests/`, and point `test:rules` at them.
3. App Check wiring (debug provider), `scripts/secret-scan.mjs` and the `.githooks` pre-commit hook.

## Open decisions for the user

- Admin email and family display name, for the bootstrap and seed (only needed by M3 tests and M6).
- OK to set the App Check token lifetime to 1 day? The docs say the default is 1 hour, not 1 day.

## Known issues

- `overrides` in package.json forces `@grpc/grpc-js` ^1.14.6 (firebase 13 pins ~1.9, which has 5 high advisories). Node-only transport, not in the browser bundle. Revisit when firebase updates.
- TypeScript is 6.0.3, not 7.0.2: typescript-eslint 8.72 does not support 7 yet.
- `@axe-core/playwright` is MPL-2.0, approved by the user as a dev-only exception.
- Prettier also reformats the .md files, so CLAUDE.md sits at exactly 40 lines.
- npm warns about install scripts not yet covered by allowScripts (firebase util, protobufjs). Not blocking.
- ANTHROPIC_API_KEY is not set (good: Pro plan billing).

## Last commit and tag

feat: m1 skeleton, tag m1-done
