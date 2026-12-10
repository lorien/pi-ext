# ADR-0018: Plan review loop

Date: 2026-12-10
Status: accepted (revised 2026-12-10: terminal verdict, design freeze,
execution notes)

## Context

Plans are agreed in conversation, often with the same model that wrote
them. A second reader catches missing steps, wrong assumptions, and gaps
between what the goal asks for and what the plan does. The owner wanted
that second reader in the same session, on a different model, without
writing plan or review files and without leaving the chat.

The first version of this loop stopped only on an exact `NO ISSUES`. A
manual run exposed the failure: seven plan revisions, issue counts of 11,
8, 6, 3, 1, 1, and one minor, and a final review that said "no blockers,
one minor". The owner stopped the loop.

A second version stopped on `NO BLOCKERS`, with an acceptance round for
open should-fix and nit items. A second manual run exposed the next
failure: nine plan versions, issue counts of 7, 4, 4, 4, 3, 2, 2, 3, and
0, a plan that grew from 118 to 301 lines, and about six hours of work.
The reviewer eventually said the loop was "mostly artificial": two of its
own findings had been wrong, and each rewrite created a fresh minor
caveat. It proposed a terminal format: verdict first, only blockers
justify changes, wording nits become execution notes, and an accepted
review says no further rounds.

## Decision

Ship `/plan-review` as a prompt template that the main agent follows. No
extension code runs the loop.

- The reviewer is the package agent `plan-reviewer`, pinned to
  `opencode-go/hy4-flash` with high thinking, `prompt_mode: replace`, and
  `max_turns: 20`. It has no tool allowlist; its read-only rule is a
  prompt rule.
- The reviewer answers with `VERDICT: ACCEPTED` or `VERDICT: CHANGES
  REQUIRED`, a `DESIGN: OPEN` or `DESIGN: SETTLED` line, the resolved
  IDs, blockers only, execution notes, owner decisions, answers to the
  plan's questions, and out-of-scope follow-ups.
- `VERDICT: ACCEPTED` means no blockers remain, the design is settled,
  and the loop stops. Should-fix items and nits never justify another
  revision; they are `EXECUTION-NOTES` to carry into the run.
- `DESIGN: SETTLED` means the design is settled; from then on only a
  blocker can change the plan. The main agent asks for a freeze after
  round 2, and the reviewer decides.
- Every blocker must quote the code or plan text that supports it and
  state what the reviewer checked to disprove it. Without that quote it
  becomes an execution note.
- The plan may carry "Questions for the reviewer"; the reviewer answers
  them under `ANSWERS:` and does not treat them as findings.
- A rebuttal does not require a plan edit: the main agent sends the
  reason in the resume prompt, and the reviewer moves the ID to
  `RESOLVED:` only if the reason is checkable and holds. Only an accepted
  fix changes the plan.
- Round 1 spawns in the background, because a foreground `Agent` result
  does not expose the agent id in the model-visible text, while a
  background result prints `Agent ID:`. The main agent then calls
  `get_subagent_result` with `wait: true` and treats the round as
  unfinished until the answer returns.
- Later rounds resume the same reviewer by id with
  `run_in_background: false`. `subagent_type` and `description` stay in
  the call because the schema requires them, although resume ignores
  their values. The shared session is what lets the reviewer reuse issue
  IDs and judge whether a rebuttal answered its own earlier issue.
- Every round carries the full plan, the ledger, the owner decisions,
  the questions, the design state, the changes since the last review,
  and the fixes or rebuttals.
- The cap is five `Agent` calls, repair rounds included. One call per
  turn.
- If the id is lost, the main agent restarts the review once from round 1
  and says that the reviewer's memory is gone. The restart resets the
  ledger and gets a fresh five-call budget. A second loss stops the loop.
  No handle is guessed.
- No plan or review files are written by the agent. pi-subagents still
  writes its own session records and `.output` transcripts.

## Alternatives rejected

- **Keep exact `NO ISSUES`.** The first manual run never reached it; the
  last rounds were minor details.
- **Keep `NO BLOCKERS` with an acceptance round.** The second manual run
  plateaued at two or three non-blockers and kept producing revisions.
  The acceptance round itself creates another round.
- **A fresh reviewer every round.** A new agent re-derives issues from
  scratch, cannot reuse IDs, and cannot tell whether a rebuttal answered
  the issue it raised.
- **A judge subagent for disputes.** The split in the first manual run
  was missing owner context, not tone. A judge would not have that
  context either. A recorded owner decision does.
- **Sending only a diff each round.** The reviewer would review a patch
  against a plan it no longer has, and drift is invisible. The full plan
  is sent every time.
- **A file handoff.** A plan file would make the loop scriptable, but the
  owner asked that no plan or review files be created. The second manual
  run also showed plan and review paths colliding.
- **An extension command that owns the loop.** It could count rounds and
  hold the id reliably, but it would still call the model to amend the
  plan and grade the answer. It turns a prompt-shaped workflow into code
  with its own state.
- **A `SubagentWorkflow` script.** The plan is amended in conversation,
  by the main agent, between rounds. A script cannot read that amended
  state without a file or a callback.

## Consequences

- The loop is only as reliable as the prompt and the main model. The
  verdict check, design freeze, ledger, round cap, and read-only reviewer
  rule are not enforced by code.
- The reviewer can write files and run commands. Its instruction not to
  is a prompt rule, not a sandbox.
- The reviewer's spend is outside `/cost` unless usage reporting is
  enabled in `/agents` settings.
- A restart loses the reviewer's memory, so a rebuttal from before the
  restart is no longer judged against the issue that prompted it.
- An owner decision is only as good as its record. If it is not written
  into the plan, the reviewer can legitimately reopen it.
- Execution notes can be forgotten. The final report and the execution
  report must carry them.
