## Report on task: Plain step names

Ad-hoc fix (2026-12-11) after the `/web/ng-tgdev` session. The plan used
`S1` through `S8` as the only step names; the owner could not tell what
`S3` meant, and the main agent only explained after being asked. The
owner called the opaque labels a problem.

### Done

- `prompts/review-plan.md`: the full plan and the final report give every
  step a plain imperative title. The compact chat echo lists the step
  titles, not just a count. A code such as `S3` may appear only after the
  title and must be defined at first use; it is never the only name.
- `extensions/plan-mode-prompt.txt` and
  `extensions/plan-mode-reminder.txt`: added the plain step-name rule.
  The reminder carries it as presentation content, not as a mode-state
  signal.
- `agents/plan-reviewer.md`: added a mandatory presentation check before
  the content review. A step identified only by a code gets
  `[SHOULD-FIX] Step names use codes; give every step a plain imperative
  title.` The reviewer quotes the plain title in findings and uses the
  code only when the missing title is the finding.
- `README.md` and `spec/docs/architecture.md`: record the plain-title rule
  and the reviewer flag.
- `spec/docs/testing.md`: added the step-name check and updated the static
  resource-test note.
- ADR-0018 revised: plain step names as part of the review loop, the
  reviewer presentation check, and the rejected "codes as primary names"
  alternative.
- ADR-0015 revised: the per-prompt reminder now carries the presentation
  clause; the status line records the revision.
- Tests:
  - `test/plan-mode.test.ts` asserts the shipped on-instruction and
    reminder carry the plain step-name rule.
  - `test/review-resources.test.ts` asserts the review template requires
    plain titles and the reviewer runs the presentation check.

### Verification

- `npm run check` green: typecheck, lint, 60 tests, markdown check.
- Live reviewer regression: a plan whose steps were only `S1`, `S2`, and
  `S3` returned:
  `[SHOULD-FIX] Step names use codes; give every step a plain imperative
  title.`
  The same reviewer also found the plan's content blockers, so the
  presentation check is not skipped when blockers exist.
- The static tests confirm the rule text is present in the shipped prompt,
  reminder, template, and reviewer agent.
- Strict local-content check clean.

### Spec/ADR amendments

- `[acted]` ADR-0018 revised with the plain-title rule and reviewer
  presentation check.
- `[acted]` ADR-0015 revised with the reminder's presentation clause.
- `[acted]` README, architecture, and testing synced.
- No source-report marker was resolved by this change. The v4 and v5 open
  items remain open.

### Future-task notes

- `[open]` The reviewer presentation check is a prompt rule. The live test
  passes with the current model, but a weaker model could still skip it.
- `[open]` The codes policy is now "allowed only after a plain title and
  defined at first use", not "internal only". Keep that wording consistent
  in future prompt edits.
- `[open]` The plan-mode `.txt` files are not covered by `check:md`; the
  unit test asserts the rule text so an edit cannot silently drop it.
- `[open]` The v4 and v5 open items remain: caller-format override is a
  prompt rule, turn-limit detection depends on `pi-subagents` wording, 30
  turns may still be hit, the issue-to-pr reviewer is a separate
  agent/model, and the v3 limits (no sandbox, prompt-only enforcement,
  restart memory, `prompt_mode: replace`, owner-decision inference, echo
  drift) remain.

### Tooling/process

- The live reviewer test called `Agent` directly with a plan that used
  `S1`/`S2`/`S3` only. The reviewer inherited the main model, returned the
  ordinary content verdict, and still added the presentation
  `[SHOULD-FIX]`.
- No repository file was touched by the review test. The only scratch file
  under `var/` was removed before the final check.
- The static tests read the resource files directly; no network or pi state
  is involved.
