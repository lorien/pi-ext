## Report on task: Rename the command to /review-plan

Ad-hoc rename (2026-12-11): the owner asked to rename only the command
`/plan-review` to `/review-plan`. The subagent type stays `plan-reviewer`,
and the feature name stays “Plan review”.

### Done

- Renamed `prompts/plan-review.md` to `prompts/review-plan.md`. The package
  manifest already declares `./prompts/*.md`, so no manifest change was
  needed.
- Updated the command references in `README.md`,
  `spec/docs/overview.md`, `spec/docs/architecture.md`,
  `spec/docs/adr/0018-plan-review-loop.md`,
  `spec/docs/adr/0019-package-shipped-review-resources.md`, and
  `spec/docs/testing.md`.
- Left `agents/plan-reviewer.md` and `subagent_type: "plan-reviewer"`
  unchanged. The agent is a role; the command is an action.
- Left the ADR title “Plan review loop” and the README section “Plan review”
  unchanged. They describe the feature, not the command.
- No alias for the old command. `/plan-review` no longer exists.

### Verification

- `npm run check` green: typecheck, lint, 57 tests, markdown check.
- A fresh `pi --print` session with a small plan and `/review-plan` expanded
  the template and ran the reviewer. The reviewer returned
  `CHANGES REQUIRED`, the main agent kept the ledger, and it stopped for an
  owner decision. That proves the command is registered under the new name.
- `prompts/plan-review.md` is gone and `prompts/review-plan.md` exists.
- No current document references the old command. Historical reports still
  use `/plan-review`; that is intentional archive text.
- The agent references remain `plan-reviewer`, as intended.
- Strict local-content check clean.

### Spec/ADR amendments

- `[acted]` README, overview, architecture, ADR-0018, ADR-0019, and testing
  updated for the new command name.
- No source-report marker was resolved by this change. The v4 and v5 open
  items remain open.

### Future-task notes

- `[open]` `/plan-review` no longer exists. If backward compatibility is
  needed, add a second prompt file or a deprecation note; do not duplicate
  the full protocol.
- `[open]` Historical reports and old session text still say
  `/plan-review`. That is archive content, not current documentation.
- `[open]` The command name and the agent name differ on purpose:
  `/review-plan` is the action, `plan-reviewer` is the role. If that split
  is confusing, the next rename should cover both, not one.

### Tooling/process

- The live command check used a fresh `pi --print` process with the plan
  message followed by `/review-plan`. The template expanded and the loop
  started, which is the registration check.
- The test stopped at an owner-decision item rather than running all
  rounds; that is expected. No plan or review files were created.
- Scratch under `var/` was removed before the final checks. No tracked file
  was touched by the test.
