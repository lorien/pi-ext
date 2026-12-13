## Report on task: Plan review rounds run detached

Ad-hoc fix (2026-12-13) after the `/web/ctl` session
`01a27073-f962-7134-9b18-ac5c9422fef7`. Round 1 of `/plan-review` returned
`VERDICT: CHANGES REQUIRED`; round 2 resumed the reviewer in the
foreground, the parent turn was interrupted 22 s in, and the loop ended
with no plan and no chat text at all. The foreground resume is bound to
the caller's tool-call abort signal, so the interrupt killed the reviewer
mid-answer, and the stopped run reached the model as a bare `No output.`
with no status note — indistinguishable from an empty answer. Every round
now resumes the reviewer detached and waits for it, as round 1 always did.

### Done

- `prompts/plan-review.md`: rounds 2 and later call `Agent` with
  `resume: "<id>"` and `run_in_background: true`, then wait with
  `get_subagent_result({ agent_id: "<id>", wait: true })` exactly like
  round 1. The step says that `resume` carries the id and is the only way
  to continue an existing reviewer, and that `agent_id` is a
  `get_subagent_result` parameter, not an `Agent` one: the analysed session
  burned one call on that mix-up before the schema rejected it.
- `prompts/plan-review.md`: recovery rules for the three ways a round can
  fail to produce an answer. An interrupted wait is not an `Agent` call,
  does not spend the five-call budget and is not a review round; wait
  again for the same id. An answer delivered as a completion notification
  is read in full with `get_subagent_result` (the notification's result is
  truncated) and judged as the round's answer, without resuming again. An
  empty answer, or one reading `No output.`, is a missing answer rather
  than a malformed one: read the run's status, and resume the same
  reviewer when the run was stopped.
- `test/review-resources.test.ts`: one new test pins the facts that can
  revert — inside the slice from the review-rounds step to the format
  gate, `resume` is paired with `run_in_background: true` and the wait
  call is present; file-wide, the foreground form appears nowhere.
  Verified by mutation: restoring `run_in_background: false` in the rounds
  step fails both assertions.
- `spec/docs/architecture.md`: the loop's round description now states
  that every round runs detached, with the signal-binding and missing
  status-note reasons.
- `spec/docs/adr/0018-plan-review-loop.md`: revised in place, as
  `adr_tracking.md` prescribes for a revised record. The `Status:` line
  gains a dated revision note, the round-transport bullets are rewritten,
  a sixth Context paragraph narrates the failure, and the rejected
  alternative "keep later rounds in the foreground" records why not.
- `spec/docs/testing.md`: one live check for an interrupted round (Esc
  during a later round's wait; the reviewer keeps running, the answer
  arrives, the loop judges it without a new reviewer), and the section's
  summary sentence updated from "background spawn for the id" to detached
  rounds with the wait and the recovery.
- Checks: `npm run check` passes (typecheck, biome, 61 node tests and the
  markdown checker), and the local-content grep prints nothing.
- Report markers reconciled: no `[open]` or `[needs-decision]` item under
  `spec/report/` covers this interruption, so nothing was marked `[acted]`.

### Spec/ADR amendments

- `spec/docs/architecture.md`: current-truth description of the round
  transport.
- `spec/docs/adr/0018-plan-review-loop.md`: revised record (Status line,
  decision bullets, Context paragraph, rejected alternative).
- `spec/docs/testing.md`: the interrupted-round live check and the
  behavior summary.

### Tooling/process

- `[open]` Upstream defect in `@tintinweb/pi-subagents` (0.27.0, not this
  repository): a foreground `resume` stopped by the caller's abort signal
  returns the bare text `No output.` with no status note, while a
  foreground spawn returns
  `Agent completed in <d>s (<stats>)(STOPPED BY THE USER — ...)` and
  `get_subagent_result` returns a `Status: <status><note>` header. The
  status travels only in the tool result's renderer `details`, which is
  never serialized to the model, so a parent cannot tell a stopped run
  from one that produced nothing. Worth reporting to
  `tintinweb/pi-subagents`; this change avoids the failure instead of
  fixing it.
- `[open]` The new static test bans `run_in_background: false` in the
  prompt file entirely, so the prompt can never explain the rejected form.
  The rationale lives in `architecture.md` and ADR-0018; if a future edit
  wants it in the prompt, scope the assertion to the rounds section first.
- A resumed reviewer keeps the description it was spawned with ("Plan
  review round 1" in every later round's record), because resume ignores
  `description`. Harmless for the loop, confusing in `/agents`; a future
  pi-subagents version may want to accept a new description on resume.
