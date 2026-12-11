## Report on task: Plan review protocol v3

Ad-hoc follow-up (2026-12-10) to the v2 plan-review loop. The owner asked
for ideas from the `tg-research` sessions, approved terminal verdicts,
design freeze, author questions, and the evidence rule, and excluded file
handoff and the plan-mode `var/` wording from this change. The work was
not in `spec/docs/plan.md`, so there is no archived task record.

### Done

- `agents/plan-reviewer.md`: the reviewer now returns `VERDICT: ACCEPTED`
  or `VERDICT: CHANGES REQUIRED`, a `DESIGN: OPEN` or `DESIGN: SETTLED`
  line, resolved IDs, blockers only, execution notes, owner decisions,
  answers, and out-of-scope follow-ups. A blocker must quote the code or
  plan text and state what was checked to disprove it; otherwise it moves
  to execution notes.
- `prompts/plan-review.md`: the plan echo gains optional questions for the
  reviewer. The loop stops on `ACCEPTED`, does not run an acceptance
  round, carries execution notes into implementation, asks for a design
  freeze after round 2, and keeps a rebuttal in the prompt without editing
  the plan.
- `README.md`: the Plan review section describes the terminal verdict,
  design freeze, execution notes, and questions.
- `spec/docs/architecture.md`: the loop section records the terminal
  verdict, blocker evidence rule, execution notes, design freeze, and
  answers.
- `spec/docs/testing.md`: the live check covers the terminal verdict,
  execution notes, questions, freeze, rebuttals, owner decisions, scope,
  and restart.
- ADR-0018 revised in place: terminal verdict, design freeze, execution
  notes, author questions, and the evidence rule. The acceptance round
  and accepted-risk marker are removed.
- The v2 report's open item about severity calibration is marked
  `[acted]`: v3 demotes every non-blocker to an execution note.

### Verification

- `npm run check` green: typecheck, lint, 57 tests, markdown check.
- Direct reviewer test: round 1 returned `VERDICT: CHANGES REQUIRED`,
  `DESIGN: OPEN`, `I1 [BLOCKER]` with quoted evidence and a `Checked:`
  line, two execution notes, and an `ANSWERS:` entry. Round 2 returned
  `VERDICT: ACCEPTED`, `DESIGN: SETTLED`, `RESOLVED: I1`,
  `ISSUES: none`, and kept the execution notes and answer.
- End-to-end `/plan-review`: the reviewer accepted in round 1 with
  `DESIGN: SETTLED`, the main agent stopped without an acceptance
  question, and carried three execution notes into its final report.
- The end-to-end run exposed a pre-existing problem in the documented
  local-content check: `spec/docs/testing.md` uses `grep -rn` without
  `-E`, so `+` is literal and the command self-matches its own text in
  gitignored `var/` logs. The strict `grep -rnE` variant prints nothing
  in this tree after scratch cleanup. The docs bug is left as a
  follow-up.
- The strict local-content check and the home-relative sweep are clean;
  the remaining home-relative hits are documented standard locations and
  pre-existing examples.

### Spec/ADR amendments

- `[acted]` ADR-0018 revised in place with the terminal verdict, design
  freeze, execution notes, questions, and evidence rule.
- `[acted]` README, architecture, and testing synced in the same change.
- `[acted]` The v2 report's severity-calibration item is marked resolved.
- `[acted]` `spec/docs/testing.md` now uses `grep -rnE` for the
  local-content check (2026-12-11); it catches real absolute paths and no
  longer self-matches its own text in `var/`.

### Future-task notes

- `[open]` Execution notes are recorded in the final chat report, but
  they can still be lost when implementation starts. The report file and
  the implementation report must carry them.
- `[open]` `ACCEPTED` and `DESIGN: SETTLED` are reviewer judgments. The
  quote-the-evidence rule guards blockers, but the reviewer can still
  accept too early.
- `[open]` The reviewer still runs with the session's tools, including
  `edit`, `write`, and `bash`. The owner rejected a read-only allowlist;
  the "do not modify" rule is prompt-only.
- `[open]` The verdict, design freeze, ledger, round cap, and stop rule
  are prompt rules. Nothing in the extension enforces them.
- `[open]` A restart still loses the reviewer's memory. v3 resets the
  ledger and gives a fresh five-call budget, but earlier IDs cannot be
  recovered.
- `[open]` `prompt_mode: replace` hides project AGENTS.md. The plan's
  Definition of done must carry the process requirements, or the
  reviewer body needs a short checklist.
- `[open]` The main agent can still turn a plan constraint into an owner
  decision. The prompt forbids it, but the behavior is model-dependent.
- `[open]` The v1 and v2 reports' notes about the plan echo widening
  beyond the user's plan still apply. Scope sections constrain it; they
  do not enforce it.

### Tooling/process

- The v3 ideas came from the `tg-research` reviewer, which proposed the
  terminal format: verdict first, only blockers justify changes, wording
  nits become execution notes, and an accepted review says no further
  rounds. The v3 prompts were tested live after implementation.
- The live tests used a nested `pi --print --no-session` process with
  `TMPDIR` and the session directory under `var/`, then a direct `Agent`
  call. Scratch was removed before the final checks; no tracked file was
  touched by the review runs.
- The end-to-end test found the documented `grep` bug and confirmed the
  new terminal stop: the main agent accepted in round 1 and did not ask
  for an acceptance round.
- `pi-subagents` remains a separate installed package. This package still
  does not depend on it.
