# Architecture

The repository ships one extension: plan mode, defined in
`extensions/plan-mode.ts`. It also ships a prompt template and a subagent
definition consumed by pi and `@tintinweb/pi-subagents`. This document
describes their intended design.

The `zai_web_search` extension was retired and moved to `deprecated/`;
see `adr/0016-deprecate-zai-web-search.md`. The design decisions it
carried (`adr/0001`, `adr/0002`, `adr/0007`, `adr/0008`) remain on record,
and the module itself still documents its own design in its header
comment.

## Shape of an extension

- An extension is a single ES module whose default export is a factory:
  `export default function (pi: ExtensionAPI) { ... }`.
- The factory registers everything the extension provides. For plan mode
  that is one command, one status line, and two event hooks.
- pi loads the file directly from `extensions/`, as declared by the `pi`
  manifest in `package.json`. There is no build step and no bundling.

## Module boundaries

`extensions/plan-mode.ts` is split into pure helpers and a thin wiring
layer. Keeping the helpers exported and free of pi state is what makes
the extension testable; see `testing.md`. `resolveZaiKey()` in the
retired `deprecated/zai-web-search.ts` was the original model for this
split.

## Package resources

Besides the extension, the package ships two resources declared under the
same `pi` key:

- `prompts/plan-review.md` is a prompt template exposed as `/plan-review`.
- `agents/plan-reviewer.md` is a subagent definition addressed as
  `plan-reviewer`.

pi reads `extensions`, `skills`, `prompts`, and `themes`. A package that
has a `pi` key gets no convention-directory fallback, so both paths are
listed explicitly. `pi.subagents` is unknown to pi and read only by
`@tintinweb/pi-subagents`. The agent exists only when pi-subagents is
installed, and package agents rank below every agent file in the project
or agent directory. The package does not depend on pi-subagents: its other
resources load without it.

The two files are resources, not documents: their frontmatter is parsed by
their consumer. `agents/` and `prompts/` are therefore exempt from the
markdown title rule (ADR-0006), while the line cap still applies.

## Plan review loop

`/plan-review` expands to a protocol the main agent follows. The loop is
prompt-driven; no extension code runs it (ADR-0018).

- The reviewer is `agents/plan-reviewer.md`. It has no model pin, so
  `/plan-review` runs it on the main session's model; the loop does not pass
  a model. `thinking: high`, `prompt_mode: replace`, and `max_turns: 30`
  remain. `prompt_mode: replace` keeps project conventions out of its
  system prompt. There is no `tools:` line, so the reviewer gets the
  session's tools; its read-only rule is a prompt rule, not a sandbox.
- The reviewer answers with `VERDICT: ACCEPTED` or `VERDICT: CHANGES
  REQUIRED`, `DESIGN: OPEN` or `DESIGN: SETTLED`, the resolved issue IDs,
  blockers only, execution notes, owner decisions, answers to the plan's
  questions, and out-of-scope follow-ups. A finding keeps its ID across
  rounds; the main agent keeps the ledger.
- If the caller specifies an answer format or field names, the reviewer
  follows the caller over the default v3 format. A fresh reviewer with a
  supplied ledger reuses its IDs and populates `RESOLVED` from the ledger.
- The loop is read-only analysis and runs while plan mode is active. The
  chat echo is a compact summary; the full plan and reviewer questions go
  in the `Agent` prompt. The echo and round 1 are one turn, so the echo is
  not a checkpoint.
- Every step in the user-facing plan and final report has a plain imperative
  title. A code such as `S3` may follow the title but is never the only name.
  The reviewer reports an unexplained code as a `SHOULD-FIX`.
- Round 1 spawns the reviewer in the background. That is deliberate: a
  foreground `Agent` result does not expose the agent id to the model,
  while a background result prints it. The main agent then calls
  `get_subagent_result` with `wait: true` to block for the answer.
- Later rounds resume the same reviewer by id with
  `run_in_background: true` and then wait with `get_subagent_result`, so
  every round runs detached. A foreground resume is bound to the caller's
  tool-call abort signal: one interrupt kills the reviewer mid-answer, and
  the stopped run reaches the model as a bare `No output.` with no status
  note, which ended a real loop silently. `subagent_type` and `description`
  are required by the tool schema even though resume ignores their values;
  `resume` is the id. Only `prompt`, `max_turns` and `run_in_background`
  apply. The same reviewer remembers its earlier IDs, which is what lets it
  judge a rebuttal.
- Every round sends the full plan, the ledger, the owner decisions, the
  questions, the design state, the changes since the last round, and the
  fixes or rebuttals. A rebuttal counts only when its reason is checkable
  and holds against the plan or local files. A rebuttal does not require a
  plan edit.
- The loop stops on `VERDICT: ACCEPTED`. Should-fix items and nits never
  justify another revision; they are `EXECUTION-NOTES`. Once the reviewer
  sets `DESIGN: SETTLED`, only a blocker can change the plan.
- If the tool result header says the run hit the turn limit, the main agent
  resumes the same reviewer with "finish your answer" before judging the
  format. A continuation counts as one `Agent` call but not as a new review
  round. The five-call cap includes repairs and continuations.
- A blocker must quote the code or plan text that supports it and state
  what the reviewer checked to disprove it. Without that quote it becomes
  an execution note, not a blocker.
- Authors may add questions to the plan; the reviewer answers them under
  `ANSWERS:` and does not treat them as findings.
- Out-of-scope suggestions go to follow-ups and do not block.
- If the id is lost, the main agent restarts the review once from round 1
  and says that the reviewer's memory is gone; the restart resets the
  ledger and the five-call budget. A second loss stops the loop.
- No plan or review files. pi-subagents still writes its own session
  records and `.output` transcripts by default.

The loop is a rule set for the model, not enforcement: the round cap, one
call per turn, and the read-only reviewer rule are prompt rules.

## Plan mode

`extensions/plan-mode.ts` provides a togglable read-only mode.

- One command, `/plan`, toggles it, and a keyboard shortcut registered at
  `session_start`.
- The shortcut comes from `planMode.shortcut` in settings, resolved by the
  pure `resolveShortcut(cwd)` helper (project settings over global over
  the `alt+space` default). See `adr/0010-plan-mode-shortcut-setting.md`.
- The mode is staged: the toggle records the *desired* mode and updates
  the footer, and `before_agent_start` moves it into the *applied* mode.
  A run always executes under the mode it started with, so a mid-run
  toggle changes nothing for the running agent, and a toggle reversed
  before the next prompt collapses to no transition. See
  `adr/0012-plan-mode-staged-transitions.md`, which extends the
  message-injection decision of `adr/0009-plan-mode-instruction-injection.md`.
- Applying a transition swaps the tool set — recording the active tools
  and removing `edit` and `write` to enable, restoring the recorded list
  to disable — and injects a hidden message: the full read-only
  instruction (`customType: "plan-mode-context"`) on enable, and an
  off-notice (`customType: "plan-mode-off"`) on disable. The on-instruction
  states the read-only restriction and scopes the reply to the request: a
  proposal or plan follows only when the user asked for a change or a
  plan. The off-notice tells the model the mode is lifted and that an
  instruction to act should be executed. The system prompt is not
  modified.
- A compact reminder is attached to *every* prompt so the mode is visible
  on the current turn and a reminder-free turn is not read as the opposite
  mode: the read-only reminder (`customType: "plan-mode-context"`) while
  applied, and — once the mode has been used — the off reminder
  (`customType: "plan-mode-off"`) while it is off. See
  `adr/0015-plan-mode-per-prompt-reminder.md`.
- The message texts are read at load from `plan-mode-prompt.txt`,
  `plan-mode-off-prompt.txt`, `plan-mode-reminder.txt`, and
  `plan-mode-off-reminder.txt` beside the module; a missing or blank file
  fails the extension load instead of injecting nothing. See
  `adr/0011-plan-mode-prompt-file.md`. The prompt and the per-prompt
  reminder also require plain step names: no `S1`/`S2` as the user-facing
  name; a code may follow a title and must be defined at first use.
- `context` keeps exactly one mode message per request — the newest of the
  type the applied mode calls for: the newest read-only message while the
  mode is applied (dropping off-notices and older reminders), the newest
  off-notice while it is off (dropping every read-only message). A
  contradicting message never outlives its mode.
- The footer always names the desired mode and marks it pending with `~`
  until the next prompt applies it: `[PLAN]` while plan mode is applied,
  `[~PLAN]` while enabling is pending, `[NORMAL]` in normal mode, and
  `[~NORMAL]` while a lift is pending. The plan labels are colored
  `mdHeading`, `[NORMAL]` uses `dim` to match the footer's own text, and
  `[~NORMAL]` uses `text`.
- State is in memory only; restart and resume both start in normal mode.
- The pure helpers are the unit-tested seams: `withoutWriteTools(active)`
  returns the active tool names minus `edit` and `write`;
  `resolveTransition(desired, applied)` decides the next transition;
  `statusLabel(desired, applied)` renders the footer label;
  `statusToken(label)` picks the label's theme color;
  `loadPlanInstruction(path)` reads and trims a prompt file;
  `keepModeMessages(messages, applied)` keeps exactly the newest mode
  message of the applied polarity; and `resolveShortcut(cwd)` reads the
  settings.

## Plan-mode resume healing (ADR-0013)

`setActiveTools` deltas persist in the session transcript; plan mode's
flags do not. A resume can therefore replay a "write tools removed" delta
while the extension starts in normal mode, which previously stranded
`edit`/`write` forever. The extension now heals: on `session_start` (when
not applied), before subtracting on `enable`, and on `disable`, any
*configured* write tool missing from the active set is restored. There is
no restore checkpoint: `enable` subtracts the write tools from whatever is
active, and every restore is a union that adds the write tools back and
leaves the rest of the set alone, so a tool that appears mid-mode (an MCP
server connecting after `/reload`) survives the lift (ADR-0017). The
off-notice warns when a tool could not be brought back. A session
deliberately configured without `edit`/`write` is never touched.

## Plan-mode standing guideline (ADR-0014)

The mode's state — not just its transitions — rides the system prompt: on
every `before_agent_start` the extension keeps exactly one guideline in
`systemPromptOptions.promptGuidelines`. Applied → the read-only guideline
with the `var/` scratch exception; after the first lift → the "you may
edit files again" guideline; never applied → nothing. Guidelines are
recognized by their `Plan mode` prefix and re-synced per request, so they
never stack and edited texts are replaced. The hidden messages remain the
transition signals, re-asserted per prompt while applied (ADR-0015); the
guideline is the per-request state signal in the system prompt.

