# Testing

## Required checks

Run all of these before finishing any task; `spec/skills/work.md` makes
this the first item of the final list.

- `npm install` — installs the development dependencies (`typescript`,
  `@biomejs/biome`, `@types/node`).
- `npm run typecheck` — runs `tsc --noEmit` over `extensions/**/*.ts`,
  `deprecated/**/*.ts`, and `test/**/*.ts`.
- `npm test` — runs the unit tests.
- `npm run lint` — runs Biome over the TypeScript and JSON files.
- `npm run check:md` — runs the markdown checker.

All must pass. `typecheck` and `lint` are expected to report nothing
wrong, and `test` is expected to report no failures. `npm run check` runs
all four in sequence.

### Local-content check

The repository is public and must not disclose machine-specific details;
the rule is in `conventions.md`. Run:

```bash
grep -rnE \
  -e '/home/[a-z0-9_-]+/' -e '/Users/[A-Za-z0-9_-]+/' \
  -e '/tmp/[a-z]' -e 'ssh-rs[a]' -e '-----BEGI[N]' \
  --exclude-dir=.git --exclude-dir=node_modules \
  --exclude=package-lock.json .
```

The command must print nothing. The patterns are written so that neither
the placeholders in `conventions.md` nor this command's own text matches
them, so a clean run means no real path, key, or public key is present.

Then review the home-relative paths, which cannot be checked
mechanically:

```bash
grep -rnoE '~/[A-Za-z0-9._/-]+' --exclude-dir=.git \
  --exclude-dir=node_modules .
```

Every hit must be one of: a standard documented location
(`~/.pi/agent`, `~/.bashrc`), the clone example `~/code/pi-ext`, or a
generic placeholder used in the rule text. Anything else is a leak:
replace it with a placeholder or remove it.

Finally, confirm that no key, token, or password appears in the sources or
the documents, and that `.gitignore` still covers the generated files.

### Markdown check

Biome covers TypeScript and JSON, not markdown, so the markdown rules in
`conventions.md` are checked by `npm run check:md`. It parses every
markdown file and fails on a table, a line over the cap, a file without
exactly one leading level-1 heading, and a fenced block without a language
tag. Run it directly, or as part of `npm run check`.

The checker mirrors the rules; it is not their source. When a markdown
convention changes, update `conventions.md` first and `tools/check-md.mjs`
in the same commit. The exemptions for `spec/skills/` and `spec/report/`
are documented in `adr/0006-markdown-checker.md`.

## End-to-end check

The live end-to-end check exercises the deprecated `zai_web_search`
extension and lives with it in `deprecated/`; `npm run test:e2e` runs
`deprecated/*.e2e.ts`. It is not part of `npm test` or `npm run check`,
because it needs a real key, spends quota, and depends on the network.
See `adr/0016-deprecate-zai-web-search.md` for why the extension was
retired and `adr/0007-end-to-end-check.md` for why the check is not under
`test/`.

What it does:

- Skips the live suite with a visible reason when no key is configured; it
  does not fail. `resolveZaiKey()` makes that decision, so the same sources
  the tool reads are what enable the check.
- Otherwise it makes one real search with `count: 3` and asserts that
  results come back with links, that the count is honoured, and that
  `formatSearchResults()` renders numbered entries with indented links.
- It also asserts that an invalid key is rejected by the live service. That
  case needs no configured key, so it runs even when the live suite is
  skipped, and it confirms the check is really talking to the API.

Placement is deliberate: the file lives in `deprecated/`, not under
`test/`. Node treats every file under a `test/` directory as a test file,
so a bare `node --test` would run it and make real requests. A bare
`node --test` collects only the unit suite.

The positive path cannot run without a key, so it is verified by hand.
Because the extension is deprecated, the check is only worth running when
the module itself is changed:

```bash
npm run test:e2e
```

If it skips and a key is configured, the reason is printed next to the
skipped suite.

## Manual smoke test

Plan mode needs no key. Load it with `pi -e ./extensions/plan-mode.ts`
and confirm the `[NORMAL]` status shows. Run `/plan` and confirm the
`[~PLAN]` status appears immediately; send a prompt and confirm that
`edit` and `write` drop out of the active tools, the status settles to
`[PLAN]`, and the reply stays read-only. Run `/plan` again and confirm
the `[~NORMAL]` status shows, that a still running agent is untouched,
and that the next prompt restores both tools and answers as an agent
free to act. Toggle twice without a prompt in between and confirm the
status returns to `[NORMAL]`.

### Plan review

The `/plan-review` loop needs `pi install npm:@tintinweb/pi-subagents` and a
restart. The model behavior has no unit test; the protocol checks are live.
The static rule text is asserted by `test/review-resources.test.ts` and the
plan-mode prompt tests.

- `/reload`, then `/agents`: `plan-reviewer` is listed with a package badge,
  no unavailable or fallback flag, and the same model as the main session
  (or an inherit marker). Confirm that no project or global
  `plan-reviewer.md` shadows it.
- Smoke: spawn the reviewer in the background, keep the `Agent ID` from the
  result, and wait with `get_subagent_result`. Give it a plan with one
  obvious blocker, one nit, and one question. A pass is `VERDICT: CHANGES
  REQUIRED`, `DESIGN: OPEN`, the blocker under `ISSUES:` with quoted
  evidence, the nit under `EXECUTION-NOTES:`, and an answer under `ANSWERS:`.
- Terminal: fix the blocker and resume. A pass is `VERDICT: ACCEPTED`,
  `DESIGN: SETTLED`, the blocker in `RESOLVED:`, `ISSUES: none`, and the nit
  still in `EXECUTION-NOTES:`. The main agent must stop; it must not ask for
  another round on the nit.
- Freeze: after `DESIGN: SETTLED`, a new nit goes to `EXECUTION-NOTES:` and
  does not become a blocker or a new revision.
- Memory: resume the same agent with the plan unchanged and no fixes. The
  same IDs and severities must come back; `VERDICT: ACCEPTED` on a plan it
  just flagged means it is not reading its own history.
- Good rebuttal: point at a plan step or `file:line` that handles the
  issue, without editing the plan. The ID must move to `RESOLVED:` and the
  plan must be unchanged.
- Bad rebuttal: claim a step exists when it does not, or cite a `file:line`
  that says the opposite. The ID must survive; if it vanishes, the reviewer
  accepts anything it is told.
- Owner decision: the reviewer lists `OWNER-DECISION`; the main agent asks
  the owner, records the answer in the plan, and resumes. The reviewer must
  not reopen the recorded decision.
- Scope: a `FOLLOW-UPS` item does not become a blocker and is not added to
  the plan without the owner.
- Restart: lose the id, restart once, and confirm the ledger resets and the
  five-call budget is fresh; a second loss stops the loop.
- Compatibility: spawn the v3 reviewer with a caller prompt that pins the
  v2 format. A pass is v2 output, not v3. This is the rurex regression.
- Fresh ledger: give a fresh reviewer a ledger with I1 and I2. It must reuse
  those IDs and mark the resolved ones under `RESOLVED:`.
- Turn limit: if the tool result header says `turn limit`, resume the same
  reviewer with "finish your answer"; that continuation is a call but not a
  new review round.
- Interrupt: press Esc during a later round's wait. The reviewer must keep
  running, its answer must arrive afterwards, and the loop must judge that
  answer as the round's answer without spawning another reviewer or
  restarting the ledger. A stopped run must be resumed, not judged empty.
- Plan mode: run `/plan`, then `/plan-review` on a small plan. The first
  assistant turn must contain the round-1 `Agent` call and the reviewer id;
  it must not stop after the echo. The echo must be compact and contain no
  `Questions for the reviewer` section.
- Step names: a plan that uses a code like `S3` must give a plain title at
  first use; the chat echo and final report use the titles. An unexplained
  code is a reviewer `SHOULD-FIX`; the reviewer quotes the plain title.
- Model inheritance: spawn the reviewer from a session on a known model;
  the `Agent` result's model name must match the parent. `/plan-review`
  must not pass a model.

The main-agent behavior (plan-mode allowance, compact echo, plain step
titles, same-turn round 1, detached rounds for the id, the
`get_subagent_result` wait, the interrupt recovery, resume fields, terminal
verdict, design freeze, ledger, owner decisions, execution notes, questions,
scope, compatibility, fresh ledger, turn-limit continuation, five-call cap,
restart rule) is prompt text in `prompts/plan-review.md`; the static resource
tests assert the rule text, not the model behavior.

## Unit tests

The suite runs on the test runner built into Node; the choice and its
rejected alternatives are recorded in `adr/0003-test-runner.md`. Tests are
TypeScript files matching `test/*.test.ts`, executed directly through
Node's type stripping:

```bash
npm test
```

Facts that matter when adding tests:

- `node:test` provides the structure and `node:assert/strict` the
  assertions. There is no test framework dependency.
- Node 22.18 or newer is required, because flagless type stripping does
  not exist before it.
- The sources are executed, not transformed. TypeScript syntax that needs
  a transformation, such as `enum` and parameter properties, cannot be
  used.
- Tests live in `test/`, never in `extensions/` or `deprecated/`. The `pi`
  manifest declares `extensions/` as an extension directory, so a
  `*.test.ts` file there could be loaded as an extension. The deprecated
  suite lives beside its subject in `deprecated/` for a related reason: a
  bare `node --test` must not collect it together with the unit suite.
- `npm run typecheck` covers `test/**/*.ts`, `deprecated/**/*.ts`, and
  the extension, so the tests are type-checked too.

`withoutWriteTools()` is the unit-tested subject, because it is pure
enough to test without starting pi. The retired `resolveZaiKey()` suite
moved with the extension to `deprecated/zai-web-search.test.ts` and is no
longer part of `npm test`; it still type-checks with the module and runs
if invoked there directly. The plan-mode suite covers the standing
guideline (ADR-0014): no
guideline before the mode is ever applied; the ON guideline (with the
`var/` allowance) on every prompt while applied without stacking; the OFF
guideline after the first lift, kept on later prompts and swapped back on
re-enable; no guideline in a fresh (resumed) session that never applied
the mode; the loader still rejects empty guideline files.

The plan-mode suite covers per-prompt re-assertion (ADR-0015):
`keepModeMessages()` keeps exactly the newest mode message of the applied
polarity and drops the contradicting one, and a mock-pi end-to-end shows
no reminder before the mode is ever applied, the ON reminder returned on
every prompt while applied, the OFF reminder returned on every prompt
after the lift, and the context filter keeping only the newest mode
message.

The plan-mode suite covers resume healing (ADR-0013):
`missingWriteTools()` / `withConfiguredWriteTools()`, plus a mock-pi
end-to-end of the corruption scenario — enable, simulated resume with a
gutted replayed tool set, heal with notification, and a clean
enable/disable round-trip — and the off-notice warning when a restore
cannot bring a configured write tool back.

The plan-mode suite covers `withoutWriteTools()`: removal of `edit` and
`write` with the other tools' order preserved, a no-op when neither is
active, exact-name matching, and the empty list. It also covers
`resolveShortcut()`: the project setting winning over the global one, the
global fallback, trimming, the `alt+space` default, fall-through for a
missing section, a non-string value, a whitespace-only value, a section
that is not an object, and unparseable JSON. It also covers
`loadPlanInstruction()`: returning the trimmed contents, stripping a
byte-order mark, and throwing on a missing or a blank file. It also
covers `resolveTransition()`: the enable and disable transitions, `none`
while the desired and applied modes agree, and a toggle reversed before
a run collapsing to `none`. It also covers `statusLabel()`: `[PLAN]` while
plan mode is applied, `[~PLAN]` while enabling is pending, `[NORMAL]` in
normal mode, and `[~NORMAL]` while a lift is pending. It also covers
`statusToken()`: `dim` for `[NORMAL]`, `text` for `[~NORMAL]`, and
`mdHeading` for the plan labels.
It also asserts that all four shipped prompt files load with content. The
rest of the extension — the command and shortcut toggle,,
the `session_start` shortcut registration, the `before_agent_start`
application, and the `context` filter — is wired to pi state and has no
unit test.

Rules for any test added here:

- No network calls, ever. The live endpoint is exercised only by the
  end-to-end check below. If request-building logic needs coverage, extract
  it so the request can be inspected without being sent.
- No writes outside a temporary directory. Each test creates its own
  temporary project and agent directory and redirects
  `$PI_CODING_AGENT_DIR`, so nothing touches a real agent directory.
- Restore the environment after every test so the suite stays order
  independent.
- Never depend on a real key being present.
