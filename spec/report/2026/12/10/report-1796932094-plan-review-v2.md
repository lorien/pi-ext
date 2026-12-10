## Report on task: Plan review protocol v2

Ad-hoc follow-up (2026-12-10) to the `/plan-review` loop. The owner asked
for a review of the v2 proposal with the `plan-reviewer` subagent, then
told me to implement it. The work was not in `spec/docs/plan.md`, so there
is no archived task record.

### Done

- `agents/plan-reviewer.md`: the reviewer now returns a verdict
  (`BLOCKERS` or `NO BLOCKERS`), resolved IDs, open issues with stable IDs
  and a severity (`BLOCKER`, `SHOULD-FIX`, `NIT`), owner decisions, and
  out-of-scope follow-ups. An accepted issue keeps its ID and gains
  `[ACCEPTED-RISK]`.
- `prompts/plan-review.md`: the plan echo now has goal, in scope, out of
  scope, owner decisions, steps, verification, rollback, and definition of
  done. The protocol keeps a ledger, sends the full plan plus changes and
  fixes each round, stops on `NO BLOCKERS`, asks for owner decisions,
  runs an acceptance step for open should-fix and nit items, keeps
  out-of-scope work in follow-ups, and resets the ledger and budget on a
  restart. The frontmatter description now says "no blockers".
- `README.md`: the Plan review section describes the verdict, severity,
  ledger, owner decisions, accepted risks, follow-ups, and the fresh
  budget on restart.
- `spec/docs/architecture.md`: the Plan review loop section records the
  new reviewer contract, the ledger, the stop rule, the acceptance step,
  scope, delta review, and the restart budget.
- `spec/docs/testing.md`: the live check now covers the verdict shape,
  stable IDs, memory, good and bad rebuttals, owner decisions, accepted
  risks, scope, and restart.
- ADR-0018 revised in place: blocker verdict, stable IDs, owner decisions,
  scope, acceptance, and the manual-run evidence. Its `Status:` line notes
  the revision.

### Verification

- `npm run check` green: typecheck, lint, 57 tests, markdown check.
- Direct reviewer smoke: a plan with a wrong-result bug and a weak
  verification returned `VERDICT: NO BLOCKERS` and `ISSUES:` with four
  findings and severities. An earlier run of the same plan also produced
  an `OWNER-DECISIONS:` entry, which the final severity wording did not
  repeat.
- Stable-ID test: a background spawn and wait produced `VERDICT:
  BLOCKERS` with I1 to I4; the resume with fixes produced `VERDICT: NO
  BLOCKERS`, `RESOLVED: I1, I2, I3, I4`, `ISSUES: none`.
- End-to-end `/plan-review`: two rounds, a `NO BLOCKERS` verdict, all IDs
  resolved, and a final report with the plan, outcome, follow-ups, and no
  unresolved items. The test did not modify repository files.
- The end-to-end run exposed one protocol gap: the main agent recorded a
  plan constraint ("no new automated tests") as an owner decision. The
  prompt now says to record only answers the owner actually gave.
- Local-content check clean; the home-relative hits are the documented
  standard locations and pre-existing examples.

### Spec/ADR amendments

- `[acted]` ADR-0018 revised in place with the blocker verdict, stable
  IDs, owner decisions, scope, acceptance, and restart budget. The status
  line records the revision.
- `[acted]` README, architecture, and testing synced in the same change.

### Future-task notes

- `[open]` The reviewer still runs with the session's tools, including
  `edit`, `write`, and `bash`. The owner rejected a read-only allowlist;
  the "do not modify" rule is prompt-only.
- `[open]` The verdict, ledger, stop rule, acceptance step, and round cap
  are prompt rules. Nothing in the extension enforces them.
- `[open]` A restart still loses the reviewer's memory. v2 resets the
  ledger and gives a fresh five-call budget, but the IDs from before the
  restart cannot be recovered.
- `[acted]` Severity is a judgment. In the smoke test the reviewer called a
  wrong-result dry-run summary `SHOULD-FIX`, not `BLOCKER`. The prompt
  defines the levels, but the model still calibrates them. v3 demotes every
  non-blocker to an execution note; only a blocker changes the verdict.
- `[open]` `prompt_mode: replace` hides project AGENTS.md. The plan's
  Definition of done must carry the repo process requirements, or the
  reviewer body needs a short checklist; v2 adds the section but the main
  agent has to fill it correctly.
- `[open]` The end-to-end run showed that the main agent can turn a plan
  constraint into an owner decision. The prompt now forbids it, but the
  behavior remains model-dependent.
- `[open]` The v1 report's note about the plan echo widening beyond the
  user's plan still applies. The new In scope and Out of scope sections
  constrain it, but they do not enforce it.

### Tooling/process

- The v2 plan was reviewed by the `plan-reviewer` subagent before
  implementation. Five fresh review rounds returned 3, 6, 2, 5, and 2
  findings. The counts did not fall monotonically, because each round was
  a fresh reviewer; that is the same pattern the v2 protocol addresses
  with stable IDs and a resumed reviewer.
- The live checks used `pi --print --no-session` with `TMPDIR` and the
  session directory under `var/`, then a direct `Agent` call. The scratch
  directory was removed before the final checks; no repository file was
  touched by the review runs.
- The direct reviewer test confirmed the v2 output shape and the stable-ID
  resume path. The end-to-end test confirmed the main-agent loop stops on
  `NO BLOCKERS` rather than chasing zero issues.
- `pi-subagents` remains a separate installed package. The package itself
  still does not depend on it.
