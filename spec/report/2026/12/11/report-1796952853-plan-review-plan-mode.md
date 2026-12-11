## Report on task: Plan review in plan mode

Ad-hoc follow-up (2026-12-11) to the v4 plan-review loop. In the
`/web/ng-tgdev` session, `/plan-review` ran while plan mode was active.
The main agent wrote an 85-line, 9.4 KB plan echo and stopped; the retries
were aborted by user messages. The owner asked for a fix, then reviewed
the fix plan before approving it.

### Done

- `prompts/plan-review.md`: the loop is now explicitly read-only analysis
  and allowed while plan mode is active; the main agent does not wait for
  plan mode to be turned off. Step 1 now builds the full plan internally
  and shows only a compact summary in chat. The full plan and reviewer
  questions go in the `Agent` prompt. The echo is not a checkpoint: the
  round-1 `Agent` call happens in the same turn. The chat echo no longer
  includes reviewer-only sections such as "Questions for the reviewer".
- `spec/docs/testing.md`: added the plan-mode regression test and the
  compact-echo check to the main-agent behavior list.
- ADR-0018 revised in place: plan-mode loop, compact echo, same-turn round
  1. The status line records the revision. The alternatives now include
  "wait for plan mode to be turned off" and "echo the full plan".
- `README.md` and `spec/docs/architecture.md`: note the plan-mode
  allowance and the compact echo.
- Report under `spec/report/2026/12/11/`.

### Verification

- `npm run check` green: typecheck, lint, 57 tests, markdown check.
- Plan-mode regression test: one `pi --print` process ran three messages:
  the plan discussion, `/plan`, then `/plan-review`. The first assistant
  message after `/plan-review` contained the `Agent` call and the
  `get_subagent_result` call. The chat echo was 821 characters and
  contained no "Questions for the reviewer" section. The reviewer returned
  `VERDICT: ACCEPTED` / `DESIGN: SETTLED` in round 1, and the loop did not
  stop after the echo.
- The reviewer's execution notes were carried into the final report; no
  blockers remained.
- Strict local-content check clean.
- Normal-mode `/plan-review` behavior was not changed; the existing
  compatibility, default-format, and fresh-ledger tests still apply.

### Spec/ADR amendments

- `[acted]` ADR-0018 revised with the plan-mode allowance, compact echo,
  and same-turn round 1.
- `[acted]` README, architecture, and testing synced in the same change.
- No source-report marker was resolved by this change. The v4 report's
  open items about the caller-format prompt rule, turn-limit detection,
  30 turns, the separate issue-to-pr reviewer, and the v3 limits remain
  open.

### Future-task notes

- `[open]` The plan-mode reminder can still dominate the template. If a
  real session stops after the echo again, add one line to the plan-mode
  prompt: read-only analysis and read-only subagent reviews are allowed.
  That is the optional second layer.
- `[open]` The compact echo hides plan detail from chat. The full plan
  remains in the `Agent` prompt and the final report.
- `[open]` The model can still end the turn after the echo. The same-turn
  rule is prompt text, not enforcement.
- `[open]` The v4 open items remain: caller-format override is a prompt
  rule, turn-limit detection depends on `pi-subagents` wording, 30 turns
  may still be hit, the issue-to-pr reviewer is a separate agent/model,
  and the v3 limits (no sandbox, prompt-only enforcement, restart memory,
  `prompt_mode: replace`, owner-decision inference, echo drift) remain.

### Tooling/process

- The live plan-mode test used a single `pi --print` process with three
  messages so plan mode stayed active for `/plan-review`. The session
  JSONL shows the first assistant message after the template had an
  `Agent` tool call and a `get_subagent_result` call; this is the
  regression check.
- The reviewer accepted in round 1 with no repair. The plan echo was
  compact and had no reviewer-only section.
- Scratch under `var/` was removed before the final checks. No tracked
  file was touched by the test.
