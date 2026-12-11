## Report on task: Reviewer inherits the main model

Ad-hoc change (2026-12-11): the owner asked `plan-reviewer` to run on the
same model as the main agent, instead of the fixed `hy4-flash` pin.

### Done

- `agents/plan-reviewer.md`: removed
  `model: opencode-go/hy4-flash`. `thinking: high`, `prompt_mode: replace`,
  and `max_turns: 30` remain. With no model pin, the reviewer inherits the
  parent session's model.
- `README.md`: the contents line and the Plan review section now say the
  reviewer runs on the main session's model.
- `spec/docs/architecture.md`: the loop section records the inheritance and
  keeps the prompt/mode/turn settings.
- `spec/docs/testing.md`: the `/agents` check now expects the main model (or
  an inherit marker), and the live list includes a model-inheritance test.
- ADR-0018 revised in place: the fixed model pin is removed, the status
  line records the revision, the fixed-pin alternative is rejected, and
  the consequences note the shared blind spots.
- New report under `spec/report/2026/12/11/`.

### Verification

- `npm run check` green: typecheck, lint, 57 tests, markdown check.
- Model-inheritance test with `pi --mode json`:
  - parent on the default `deepseek-v4.1-flash` gave reviewer `modelName`
    `deepseek v4.1 flash 1017`;
  - parent on `opencode-go/hy4-flash` gave reviewer `modelName`
    `hy4 flash`.
  That proves the reviewer follows the parent model rather than a fixed
  pin.
- The `/plan-review` template does not pass a `model` parameter, so the
  loop inherits. A direct `Agent` call can still pass one.
- Strict local-content check clean.

### Spec/ADR amendments

- `[acted]` ADR-0018 revised with the model inheritance and the fixed-pin
  rejection.
- `[acted]` README, architecture, and testing synced in the same change.
- No source-report marker was resolved by this change. The v4 open items
  about the caller-format prompt rule, turn-limit detection, 30 turns, the
  separate issue-to-pr reviewer, and the v3 limits remain open.

### Future-task notes

- `[open]` The reviewer now shares the main model's blind spots. The
  independent-model property is gone; that is the cost of consistency.
- `[open]` `thinking: high` is clamped if the main model does not support
  it.
- `[open]` A direct `Agent` call can still pass a model. If same-model must
  be enforced for every caller, the agent would need a pin again, which is
  the opposite of this change.
- `[open]` The v4 open items remain: caller-format override is a prompt
  rule, turn-limit detection depends on `pi-subagents` wording, 30 turns
  may still be hit, the issue-to-pr reviewer is a separate agent/model,
  and the v3 limits (no sandbox, prompt-only enforcement, restart memory,
  `prompt_mode: replace`, owner-decision inference, echo drift) remain.

### Tooling/process

- The model check used `pi --mode json --print` and inspected the `Agent`
  tool result's `modelName`. Two parent models produced two reviewer
  models, which is the direct inheritance check.
- The live tests used `TMPDIR` and the session directory under `var/`;
  scratch was removed before the final checks. No tracked file was touched
  by the tests.
