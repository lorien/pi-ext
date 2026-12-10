---
description: Review the plan we just discussed until the reviewer reports no issues
---

Review the plan we have just discussed with the `plan-reviewer` sub-agent and
repeat until it reports no issues. Do not ask me to save anything and do not
create plan or review files; the plan travels in the Agent prompt.

Protocol:
1. Write the plan from our conversation once in the chat as "Plan under
   review": goal, constraints, decisions, steps, verification and rollback.
   That echo is for me, not for fidelity: the reviewer also gets its own
   system prompt.
2. Round 1: call `Agent` with `subagent_type: "plan-reviewer"`,
   `description: "Plan review round 1"`, `run_in_background: true`, and a
   prompt carrying the plan plus the goal and constraints we agreed on. Read
   the `Agent ID:` line from the result and keep that id. Then call
   `get_subagent_result({ agent_id: "<id>", wait: true })`. Round 1 is not
   finished until that call returns the reviewer's answer. If the wait is
   interrupted, call it again with the same id; do not start another
   reviewer.
3. Read the issue list. For each issue, either amend the plan or explain why
   it is not a real issue, giving a reason that is true and checkable by
   anyone: a plan step, a file:line, the goal and constraints we agreed on, or
   a fact, definition or law that holds independently of this project. Give
   the reason, not an opinion, and never mark an issue closed yourself.
4. Review rounds: call `Agent` with `resume` set to the id,
   `subagent_type: "plan-reviewer"`, `description: "Plan review round N"`,
   `run_in_background: false`, and the full current plan, your fixes and
   rebuttals in plain text. `subagent_type` and `description` are required by
   the tool schema and are ignored on resume; only `prompt`, `max_turns` and
   `run_in_background` apply. Do not pass `model`, `thinking` or the isolation
   parameters. One `Agent` call per turn. Do not batch rounds.
5. Stop when the reviewer's answer body, after the tool's completion or header
   lines, is exactly `NO ISSUES`. If the token appears inside a list or a
   sentence, that answer is an issue list. A round is one `Agent` call. A
   review round carries the plan, fixes and rebuttals. A repair round only
   quotes a broken answer and asks for a complete one. Both count, so five
   rounds means five calls. Anything that is neither a numbered issue list nor
   exactly `NO ISSUES` is malformed.
6. Repair: if an answer is cut short or malformed, resume the same reviewer
   once with the broken answer quoted and a request for a complete one. If the
   second answer is broken too, report the round as malformed and stop. If the
   fifth round still has issues, stop and say they are unresolved.
7. If the id is missing from this conversation, restart the review once from
   round 1 with the current plan. Say that the reviewer has lost its memory of
   earlier rounds. A restart gets a fresh five-round budget. If the id is lost
   again, stop and report; do not restart a second time.
8. Final report: the final plan as it now stands, and the issues the reviewer
   still lists. After the reviewer's last look you may only fix wording,
   formatting, ordering or headings. Anything that adds, removes or changes a
   step, a command, or what counts as done is not cosmetic: report it in one
   line under the plan. If not clean, say which remaining issues you think are
   real and what you would do about them.

Do not modify code. This loop changes the plan only.
