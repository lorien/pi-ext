## Report on task: Plan review compatibility and real-use fixes

Ad-hoc follow-up (2026-12-10) to the v3 plan-review loop. The owner asked
for improvements from the recent real reviewer runs and had the plan
reviewed by `plan-reviewer` v3 before approving it. The work was not in
`spec/docs/plan.md`, so there is no archived task record.

### Done

- `agents/plan-reviewer.md`: raised `max_turns` from 20 to 30. Added a
  caller-format override: an explicit answer format or field names in the
  caller prompt win over the default v3 format, and the severity, evidence,
  and resolution content moves into the caller's fields. Added a
  supplied-ledger rule: a fresh reviewer reuses the caller's IDs, treats the
  ledger as the prior list, and populates `RESOLVED` from it; the
  round-1 `RESOLVED: none` rule applies only without a ledger.
- `prompts/plan-review.md`: the ledger now carries a one-line claim and a
  status per ID. A tool result header containing `turn limit` is handled as
  a continuation, not as a malformed answer: resume the same reviewer with
  "finish your answer" before judging the format. A continuation counts as
  one `Agent` call but not as a new review round, and the five-call cap
  covers every call. Repair is only for a malformed answer without the
  turn-limit header.
- `README.md`, `spec/docs/architecture.md`, and `spec/docs/testing.md`:
  synced to the caller-format compatibility, 30 turns, supplied ledger,
  and turn-limit continuation.
- ADR-0018 revised in place: caller formats, 30 turns, supplied ledger,
  turn-limit continuation. The status line records the latest revision.
  The fresh-reviewer alternative and the shared-session sentence are
  qualified for the supplied-ledger case.
- New report under `spec/report/2026/12/10/`.

### Verification

- The v4 plan was reviewed by `plan-reviewer` v3 in three rounds. Round 1
  returned `CHANGES REQUIRED` with two blockers: a proposed `TRUNCATED`
  marker the harness does not emit, and a missing main-agent target plus
  contradictory call counting. Round 2 returned `CHANGES REQUIRED` with
  one blocker: a fresh reviewer with a ledger conflicted with the round-1
  `RESOLVED: none` rule. Round 3 returned `VERDICT: ACCEPTED`,
  `DESIGN: SETTLED`, with three execution notes; all three are folded into
  this change.
- `npm run check` green: typecheck, lint, 57 tests, markdown check.
- Compatibility test: the v3 reviewer was spawned with a caller prompt
  that pinned the v2 format. It returned `VERDICT: NO BLOCKERS`,
  `RESOLVED:`, and `ISSUES:` with no `DESIGN` or `EXECUTION-NOTES`. This
  reproduces the rurex failure and now passes.
- Default test: the same agent with no caller format returned
  `VERDICT: ACCEPTED`, `DESIGN: SETTLED`, `ISSUES: none`, and
  `EXECUTION-NOTES`.
- Fresh-ledger test: a fresh reviewer with ledger I1 and I2 returned
  `RESOLVED: I1, I2`, `ISSUES: none`, and kept new observations as
  execution notes.
- Turn-limit test: the agent has 30 turns and the prompt names both
  `pi-subagents` status-note families by the stable phrase `turn limit`.
  A live cutoff was not forced; that remains a manual check.
- Strict local-content check clean. The documented command was updated to
  `grep -rnE` in this follow-up; the strict check prints nothing.

### Spec/ADR amendments

- `[acted]` ADR-0018 revised in place with the caller-format override,
  30 turns, supplied ledger, and turn-limit continuation.
- `[acted]` README, architecture, and testing synced in the same change.
- `[acted]` The v3 and v4 local-content grep items are marked `[acted]` by
  this follow-up: `spec/docs/testing.md` now uses `grep -rnE`.
- The other v3 open items about prompt-only enforcement, reviewer
  judgment, execution notes, model scoping, restart memory,
  owner-decision inference, and echo drift remain open.

### Future-task notes

- `[open]` The caller-format override is a prompt rule. A caller that pins
  an old format keeps that format's weaker convergence rules; the reviewer
  still carries severity and evidence in the caller's fields.
- `[open]` Turn-limit detection depends on the `pi-subagents` header text.
  If that wording changes, the `turn limit` phrase rule needs updating.
- `[open]` Thirty turns may still be hit by a large repository. Revisit
  with a measured case, not a guess.
- `[open]` The rurex issue-to-pr reviewer is a separate agent and model
  (`subq/subq-savant-latest`) with a `READY|CHANGES` vocabulary. This
  change makes the `plan-reviewer` compatible with such a caller, but it
  does not update that skill or its model choice.
- `[acted]` The documented local-content grep in `spec/docs/testing.md`
  now uses `grep -rnE` (2026-12-11), so it catches real absolute paths and
  no longer self-matches its own text in `var/`.
- `[open]` The v3 limits remain: no tool sandbox, prompt-only enforcement,
  restart memory loss, `prompt_mode: replace` hiding AGENTS.md, possible
  owner-decision inference, and plan-echo drift.

### Tooling/process

- The v4 plan was reviewed with the v3 protocol, not the v2 caller format.
  Because each review ran as a separate nested `pi` process, the reviewer
  was fresh each round and the IDs restarted. The terminal verdict still
  converged in three rounds, which is the intended use of
  `ACCEPTED` + execution notes.
- The compatibility test is the direct regression for the rurex failure:
  the agent now follows a caller-pinned v2 format instead of forcing the
  v3 vocabulary.
- The default and fresh-ledger tests confirm that the v3 format and the
  supplied IDs still work when the caller does not pin a format.
- The live tests used `TMPDIR` and the session directory under `var/`;
  scratch was removed before the final checks. No tracked file was touched
  by the review runs.
