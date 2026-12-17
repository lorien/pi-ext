## Report on task: Plan-mode execution instructions ask for a plan

Ad-hoc wording fix (2026-12-17). In plan mode, an explicit execution
instruction ("do some thing") made the agent reply with a one-line note
that plan mode is on and then wait. The owner expects plan mode to answer
an execution instruction with the plan for the requested change.

### Done

- `extensions/plan-mode-guideline-on.txt`: an instruction to execute is
  answered by presenting the plan for the requested change and waiting for
  approval, noting that plan mode is on.
- `extensions/plan-mode-reminder.txt`: the per-prompt reminder carries the
  same wording.
- `extensions/plan-mode-prompt.txt`: the one-time read-only instruction
  states the same rule in its `Important` section.
- `spec/docs/adr/0014-plan-mode-standing-guideline.md`: revised the
  guideline decision and status line from the one-line refusal to the
  plan-and-wait response.

### Verification

- `npm run check` green: typecheck, lint, 61 tests, markdown check.
- Strict local-content check clean.
- No test changes were needed; no test asserted the old one-line clause.

### Spec/ADR amendments

- `[acted]` ADR-0014 revised with the plan-and-wait response for execution
  instructions.
- No source-report marker was resolved by this change.

### Future-task notes

- `[open]` The prompt wording is not asserted by a unit test; a future edit
  could restore the one-line refusal without failing a check.

### Tooling/process

- The three prompt files are plain text and not covered by `check:md`.
