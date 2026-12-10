# ADR-0018: Plan review loop

Date: 2026-12-10
Status: accepted (revised 2026-12-10: blocker verdict, stable IDs, owner decisions)

## Context

Plans are agreed in conversation, often with the same model that wrote
them. A second reader catches missing steps, wrong assumptions, and gaps
between what the goal asks for and what the plan does. The owner wanted
that second reader in the same session, on a different model, without
writing plan or review files and without leaving the chat.

The first version of this loop stopped only on an exact `NO ISSUES`. A
manual file-based run of the same idea exposed the failure: seven plan
revisions, issue counts of 11, 8, 6, 3, 1, 1, and one minor, and a final
review that said "no blockers, one minor". The owner stopped the loop.
Owner approval given in the reviewer's session was invisible to the main
session, so two rounds re-raised it. The reviewer also refused a write
task that its plan-mode prompt forbade.

## Decision

Ship `/plan-review` as a prompt template that the main agent follows. No
extension code runs the loop.

- The reviewer is the package agent `plan-reviewer`, pinned to
  `opencode-go/hy4-flash` with high thinking, `prompt_mode: replace`, and
  `max_turns: 20`. It has no tool allowlist; its read-only rule is a
  prompt rule.
- The reviewer answers with a verdict, `VERDICT: BLOCKERS` or
  `VERDICT: NO BLOCKERS`; the resolved IDs; open issues with stable IDs
  and a severity of `BLOCKER`, `SHOULD-FIX`, or `NIT`; owner decisions;
  and out-of-scope follow-ups. An accepted issue keeps its ID and gains
  `[ACCEPTED-RISK]`; it is not removed.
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
- Every round carries the full plan, the ledger, the owner decisions, the
  changes since the last review, and the fixes or rebuttals. A rebuttal
  counts only when its reason is checkable and holds against the plan or
  local files.
- The loop stops on `VERDICT: NO BLOCKERS`, not on zero issues. Owner
  decisions are asked and recorded first. Open should-fix items and nits
  are then fixed or accepted as risks; the acceptance round counts.
- Out-of-scope suggestions are follow-ups and never block. After round 1,
  a new nit in untouched text is a follow-up; a new blocker anywhere
  still counts.
- The cap is five `Agent` calls, repair and acceptance rounds included.
  One call per turn.
- If the id is lost, the main agent restarts the review once from round 1
  and says that the reviewer's memory is gone. The restart resets the
  ledger and gets a fresh five-call budget. A second loss stops the loop.
  No handle is guessed.
- No plan or review files are written by the agent. pi-subagents still
  writes its own session records and `.output` transcripts.

## Alternatives rejected

- **Keep exact `NO ISSUES`.** The manual run never reached it; the last
  rounds were minor details. A zero-issue stop either never fires or
  spends rounds on wording.
- **A fresh reviewer every round.** A new agent re-derives issues from
  scratch, cannot reuse IDs, and cannot tell whether a rebuttal answered
  the issue it raised.
- **A judge subagent for disputes.** The split in the manual run was
  missing owner context, not tone. A judge would not have that context
  either. A recorded owner decision does.
- **Sending only a diff each round.** The reviewer would review a patch
  against a plan it no longer has, and drift is invisible. The full plan
  is sent every time.
- **A file handoff.** A plan file would make the loop scriptable, but the
  owner asked that no plan or review files be created.
- **An extension command that owns the loop.** It could count rounds and
  hold the id reliably, but it would still call the model to amend the
  plan and grade the answer. It turns a prompt-shaped workflow into code
  with its own state.
- **A `SubagentWorkflow` script.** The plan is amended in conversation,
  by the main agent, between rounds. A script cannot read that amended
  state without a file or a callback.

## Consequences

- The loop is only as reliable as the prompt and the main model. The
  verdict check, ledger, round cap, and read-only reviewer rule are not
  enforced by code.
- The reviewer can write files and run commands. Its instruction not to
  is a prompt rule, not a sandbox.
- The reviewer's spend is outside `/cost` unless usage reporting is
  enabled in `/agents` settings.
- A restart loses the reviewer's memory, so a rebuttal from before the
  restart is no longer judged against the issue that prompted it.
- An owner decision is only as good as its record. If it is not written
  into the plan, the reviewer can legitimately reopen it.
