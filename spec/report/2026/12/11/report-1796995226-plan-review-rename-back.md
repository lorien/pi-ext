## Report on task: Rename the command back to /plan-review

Ad-hoc revert (2026-12-11): the owner asked to rename the command back from
`/review-plan` to `/plan-review`. The subagent type stays `plan-reviewer`,
and the feature name stays “Plan review”.

### Done

- Renamed `prompts/review-plan.md` back to `prompts/plan-review.md`. The
  package manifest already declares `./prompts/*.md`, so no manifest change
  was needed.
- Updated the command references in `README.md`,
  `spec/docs/overview.md`, `spec/docs/architecture.md`,
  `spec/docs/adr/0018-plan-review-loop.md`,
  `spec/docs/adr/0019-package-shipped-review-resources.md`, and
  `spec/docs/testing.md`.
- Updated the static resource test path in
  `test/review-resources.test.ts`.
- Left `agents/plan-reviewer.md`, `subagent_type: "plan-reviewer"`, the ADR
  titles, and the historical reports unchanged.
- No alias for `/review-plan`; it no longer exists.

### Verification

- `npm run check` green: typecheck, lint, 60 tests, markdown check.
- A fresh `pi --print` session with a small plan and `/plan-review` expanded
  the template and ran the reviewer loop, so the command is registered under
  the restored name.
- No current document references `/review-plan`. The earlier rename report
  still does; that is historical archive text.
- `prompts/plan-review.md` exists and `prompts/review-plan.md` is gone.
- Strict local-content check clean.

### Spec/ADR amendments

- `[acted]` README, overview, architecture, ADR-0018, ADR-0019, and testing
  updated for the restored command name.
- No source-report marker was resolved by this change. The existing open
  items remain open.

### Future-task notes

- `[open]` `/review-plan` no longer exists. If backward compatibility is
  needed, add a second prompt file or a deprecation note; do not duplicate
  the full protocol.
- `[open]` Historical reports still use the older command names. That is
  archive content, not current documentation.
- `[open]` The command name and the agent name differ on purpose:
  `/plan-review` is the feature, `plan-reviewer` is the role.

### Tooling/process

- The live command check used a fresh `pi --print` process with the plan
  message followed by `/plan-review`. The template expanded and the loop
  ran, which is the registration check.
- The test stopped after the reviewer accepted; no plan or review files
  were created.
- Scratch under `var/` was removed before the final check. No tracked file
  was touched by the test.
