# ADR-0018: Plan review loop

Date: 2026-12-10
Status: accepted

## Context

Plans are agreed in conversation, often with the same model that wrote
them. A second reader catches missing steps, wrong assumptions, and gaps
between what the goal asks for and what the plan does. The owner wanted
that second reader in the same session, on a different model, without
writing plan or review files and without leaving the chat.

The available pieces are `@tintinweb/pi-subagents` and its `Agent` tool.
Each subagent is a separate pi session with its own model, system prompt,
tools, and turn cap. A subagent cannot drive the main model, so a loop
must be run by the main agent. The alternative was code: an extension
command or a `SubagentWorkflow` script that owns the loop.

## Decision

Ship `/plan-review` as a prompt template that the main agent follows. No
extension code runs the loop.

- The reviewer is the package agent `plan-reviewer`, pinned to
  `opencode-go/hy4-flash` with high thinking, `prompt_mode: replace`, and
  `max_turns: 20`. It has no tool allowlist; its read-only rule is a
  prompt rule.
- Round 1 spawns in the background, because a foreground `Agent` result
  does not expose the agent id in the model-visible text, while a
  background result prints `Agent ID:`. The main agent then calls
  `get_subagent_result` with `wait: true` and treats the round as
  unfinished until the answer returns.
- Later rounds resume the same reviewer by id with
  `run_in_background: false`. `subagent_type` and `description` stay in
  the call because the schema requires them, although resume ignores
  their values. The shared session is what lets the reviewer judge
  whether a rebuttal answered its own earlier issue.
- Every round carries the full plan, the fixes, and the rebuttals. No
  diffs.
- The loop stops when the answer body is exactly `NO ISSUES`. The check
  applies after the tool's completion or header lines, because
  pi-subagents wraps every answer. If `NO ISSUES` appears inside a longer
  answer, the answer is an issue list. A malformed answer gets one repair
  round, and the repair counts against the cap.
- The cap is five `Agent` calls, repair rounds included. One call per
  turn.
- If the id is lost, the main agent restarts the review once from round 1
  and says that the reviewer's memory is gone. A second loss stops the
  loop. No handle is guessed.
- No plan or review files are written by the agent. pi-subagents still
  writes its own session records and `.output` transcripts.

## Alternatives rejected

- **An extension command that owns the loop.** It could count rounds and
  hold the id reliably, but it would have to call the model to amend the
  plan and grade the answer anyway, so the main agent remains in the
  loop. It also turns a prompt-shaped workflow into code with its own
  state, for a task the owner explicitly described as main-agent-driven.
- **A `SubagentWorkflow` script.** The script can spawn and resume agents,
  but the plan is amended in conversation, by the main agent, between
  rounds. A script cannot read that amended state without a file or a
  callback, and the owner wanted no plan files.
- **A fresh reviewer every round.** A new agent re-derives issues from
  scratch and cannot tell whether a rebuttal answered the issue it
  raised, so the loop cannot converge.
- **Sending only a diff each round.** The reviewer would review a patch
  against a plan it no longer has, and drift is invisible. The full plan
  is sent every time.
- **A file handoff.** A plan file would make the loop scriptable, but the
  owner asked that no plan or review files be created.

## Consequences

- The loop is only as reliable as the prompt and the main model. The
  round cap, one call per turn, and the read-only reviewer rule are not
  enforced by code.
- The reviewer can write files and run commands. Its instruction not to
  is a prompt rule, not a sandbox.
- The reviewer's spend is outside `/cost` unless usage reporting is
  enabled in `/agents` settings.
- A restart loses the reviewer's memory, so a rebuttal from before the
  restart is no longer judged against the issue that prompted it.
