## Report on task: Plan-review loop

Ad-hoc owner task from `var/plan.md` (2026-12-10): ship a `/plan-review`
command and a `plan-reviewer` subagent in the package, so a plan discussed
in the conversation is reviewed by a cheaper model until it reports no
issues or five rounds pass. The task was not in `spec/docs/plan.md`, so
there is no archived task record.

### Done

- `agents/plan-reviewer.md`: the reviewer, pinned to
  `opencode-go/hy4-flash` with `thinking: high`, `prompt_mode: replace`,
  and `max_turns: 20`. No `tools:` line, as the owner chose.
- `prompts/plan-review.md`: the `/plan-review` template. It drives the
  loop from the main agent, sends the full plan every round, and resumes
  the same reviewer by id.
- `package.json`: added `pi.prompts` and `pi.subagents.agents` next to the
  existing `extensions` and `skills` keys.
- `tools/check-md.mjs`: exempted `agents/` and `prompts/` from the level-1
  heading rule; the line cap, table ban, and fence rules still apply.
- `README.md`: contents, install prerequisite, a "Plan review" section,
  and the layout tree.
- `spec/docs/overview.md`, `architecture.md`, `conventions.md`, and
  `testing.md`: package resources, the loop design, the resource-file
  exemption, and the live smoke test.
- ADR-0018 (plan review loop) and ADR-0019 (package-shipped resources).
  ADR-0006 revised for the two new markdown exemptions.
- The markdown-checker report's open exemption item is marked `[acted]`.

The protocol corrects four defects found in the task text before coding:

1. A foreground `Agent` result does not expose the agent id to the model,
   so round 1 spawns in the background, reads `Agent ID:`, and waits with
   `get_subagent_result`.
2. `subagent_type` and `description` are required by the tool schema even
   on resume, although resume ignores their values.
3. `NO ISSUES` is checked on the answer body after the tool wrapper, not
   on the whole tool result.
4. `@<handle>` is not a main-agent recovery route. If the id is lost, the
   loop restarts once and stops after a second loss.

### Verification

- `npm run check` green: typecheck, lint, 57 tests, markdown check.
- `pi install npm:@tintinweb/pi-subagents` succeeded; `pi list` shows it.
- A fresh pi process lists `plan-reviewer` among the `Agent` types.
- A JSON-mode spawn reported `modelName: "hy4 flash"` in the tool details,
  confirming the frontmatter pin and `agentId`, and the reviewer answered
  exactly `NO ISSUES` on an empty plan.
- Memory test: after a background spawn, wait, and resume with the plan
  unchanged, the same three complaints came back under `SECOND` as under
  `FIRST`.
- False-rebuttal test: resuming with "Step 4 already covers the missing
  test" kept the test complaint and the reviewer said the rebuttal does
  not hold because the plan has no Step 4.
- End-to-end `/plan-review` in a fresh session used the corrected path:
  background spawn, `get_subagent_result`, five resumed rounds, and a
  final report of one unresolved issue instead of a sixth call. It did
  not modify files.
- The separate "good rebuttal" check was not run on its own. The
  end-to-end run dropped issues as the plan absorbed them, and the false
  rebuttal test shows the reviewer checks a citation rather than
  accepting it. The good-rebuttal case remains a manual check in
  `testing.md`.

### Spec/ADR amendments

- `[acted]` ADR-0006 revised in place: `agents/` and `prompts/` join the
  heading-rule exemptions, with the revision date on the status line.
- `[acted]` ADR-0018 and ADR-0019 added in the same change as the design.

### Future-task notes

- `[open]` The reviewer runs with the session's tools, including `edit`,
  `write`, and `bash`. The owner rejected a read-only allowlist; the
  "do not modify" rule is prompt-only. A future owner may want to
  reconsider if a reviewer ever writes.
- `[open]` The five-call cap, one call per turn, and the exact-answer rule
  are prompt rules. Nothing in the extension enforces them; a main model
  that ignores the protocol can spend more calls.
- `[open]` A restart after a lost id loses the reviewer's memory. A
  rebuttal from before the restart is judged against a fresh list, not
  against the issue that prompted it.
- `[open]` The first end-to-end run showed the main agent building the
  "Plan under review" from repository state as well as the conversation.
  In a normal session with a clear plan this is the intended behavior,
  but the echo step is model-dependent and can widen the review beyond
  the plan the user meant.
- `[acted]` Reviewer spend is outside `/cost` by default; README names
  the `/agents` setting that reports it to the session.
- `[acted]` A `pi -e <this-repo>` load exposes the prompt template but
  not the package agent, because pi-subagents reads only installed
  packages. ADR-0019 records the consequence.

### Tooling/process

- `pi install npm:@tintinweb/pi-subagents` wrote the package to the global
  settings; it is not part of the repository change. Without it, the
  prompt loads but the `Agent` tool and the package agent do not.
- The development `node_modules` symlinks for the pi peer packages
  pointed at an older pi release, so `tsc` could not resolve them.
  Refreshing them to the installed 1.9.0 release fixed typecheck; the
  repository itself was unchanged.
- The live checks used `pi --print --session-id ...` for a two-turn
  conversation and `pi --mode json` to inspect the tool result details
  (`modelName`, `agentId`) that the model does not see as text.
- The agent id is visible only in a background spawn's text. Any future
  loop that spawns blocking must recover the id another way; do not copy
  the old "the result carries the agent id" assumption.
