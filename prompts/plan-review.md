---
description: Review the plan we just discussed until the reviewer accepts it
---

Review the plan we have just discussed with the `plan-reviewer` sub-agent and
repeat until it accepts the plan or you stop on the round cap. Do not ask me
to save anything and do not create plan or review files; the plan travels in
the Agent prompt.

This loop is read-only analysis and is allowed while plan mode is active.
Do not stop after the plan echo and do not wait for plan mode to be turned
off.

Protocol:
1. Build the full plan internally from our conversation: goal, in scope,
   out of scope, owner decisions, steps, verification, rollback, definition
   of done, and optional questions for the reviewer. Owner decisions are
   only answers I actually gave, with the exact wording and date; do not turn
   a plan constraint or your own choice into an owner decision.
   This shape applies only to the plan sent to the reviewer; after the
   loop ends, plan normally and drop the review sections (step 12).
   Every step has a plain imperative title in the full plan and in the final
   report. A code such as `S3` may appear only after the title, never as the
   only name; define it at first use if you use one.
   In the chat, write only a compact "Plan under review" summary: goal, in
   scope, out of scope, the plain step titles, verification, and rollback.
   Do not repeat the full plan in chat and do not include reviewer-only
   sections such as "Questions for the reviewer".
   The echo is not a checkpoint: in the same turn, immediately make the
   round-1 `Agent` call from step 2, with the full plan and its questions in
   the prompt.
2. Round 1: call `Agent` with `subagent_type: "plan-reviewer"`,
   `description: "Plan review round 1"`, `run_in_background: true`, and a
   prompt carrying the full plan and its questions. Read the `Agent ID:` line
   from the result and keep that id. Then call
   `get_subagent_result({ agent_id: "<id>", wait: true })`. Round 1 is not
   finished until that call returns the reviewer's answer. If the wait is
   interrupted, call it again with the same id; do not start another reviewer.
3. Keep a ledger in the chat: one line per issue ID with its status and a
   one-line claim, for example `I1 open — <claim>`, `I2 resolved — <claim>`,
   `I3 owner-decision — <question>`. For every open
   issue, either amend the plan or give a reason that is true and checkable:
   a plan step, a file:line, the goal and constraints, a recorded owner
   decision, or a fact, definition or law that holds independently of this
   project. A rebuttal does not require a plan edit: send the reason in the
   prompt and keep the plan unchanged. Only an accepted fix changes the plan.
4. Review rounds: call `Agent` with `resume: "<id>"`,
   `subagent_type: "plan-reviewer"`, `description: "Plan review round N"`,
   and `run_in_background: true`. `subagent_type` and `description` are
   required by the tool schema and ignored on resume; `resume` carries the id
   and is the only way to continue an existing reviewer. `agent_id` is a
   `get_subagent_result` parameter, not an `Agent` one, and a call that
   passes it instead of `resume` is rejected. The prompt carries the full
   current plan, the ledger, the owner decisions, the reviewer questions, the
   current design state, a short "Changes since last review", and the fixes
   or checkable rebuttals for every open issue. Only `prompt`, `max_turns`
   and `run_in_background` apply on resume; do not pass `model`, `thinking`
   or the isolation parameters. Then read the `Agent ID:` line from the
   result, as in step 2, and call
   `get_subagent_result({ agent_id: "<id>", wait: true })`. The round is not
   finished until that call returns the reviewer's answer. A round runs
   detached so that an interrupted wait cannot kill the reviewer: call the
   wait again with the same id, and do not start another reviewer.
   That wait is not an `Agent` call, does not use the five-call budget, and
   is not a review round. If the answer arrives as a completion notification
   instead, read it in full with `get_subagent_result` for that id, judge it
   as the round's answer, and do not resume again for that round.
   One `Agent` call per turn. Do not batch rounds.
5. A valid answer starts, after the tool's completion or header lines, with
   `VERDICT: CHANGES REQUIRED` or `VERDICT: ACCEPTED`, then `DESIGN: OPEN` or
   `DESIGN: SETTLED`, then `RESOLVED:` and `ISSUES:` (or `ISSUES: none`);
   `EXECUTION-NOTES:`, `OWNER-DECISIONS:`, `ANSWERS:`, and `FOLLOW-UPS:` are
   optional. If the tool result header contains `turn limit`, the answer is
   cut off, not malformed: resume the same reviewer with "finish your
   answer" before judging the format. A continuation counts as one `Agent`
   call but not as a new review round. Otherwise anything that does not match
   the shape is malformed and gets the repair round. An answer that is empty,
   or that reads `No output.`, is not malformed but missing: read the run's
   status with `get_subagent_result` for the same id, and if the run was
   stopped, resume that same reviewer and ask for the answer. A round that
   produced no answer does not count as a review round. A round is one
   `Agent` call. A review round carries the plan, ledger, fixes and rebuttals.
   A repair round quotes the broken answer and asks for a complete answer. All
   calls count, so the cap is five calls in total.
6. Repair: if an answer is malformed and the tool header does not say
   `turn limit`, resume the same reviewer once with the broken answer quoted
   and a request for a complete answer. If the second answer is broken too,
   report the round as malformed and stop. If blockers remain after the fifth
   round, stop and say they are unresolved.
7. Owner decisions: if the reviewer lists `OWNER-DECISIONS`, ask me the
   question in plain language, record my exact answer in the plan's Owner
   decisions section, and resume. If I accept a blocker as a risk, record
   that too; the reviewer moves it to execution notes. The reviewer must not
   reopen a recorded decision. Do not infer an owner decision from the plan
   or from your own preference.
8. Stop on `VERDICT: ACCEPTED`. Do not ask me whether to accept should-fix
   or nit items; they are execution notes. Carry the execution notes into the
   final report and into implementation. If the verdict is `CHANGES
   REQUIRED`, fix the blockers or give a checkable reason and resume.
9. Design freeze: after round 2, ask the reviewer to set `DESIGN: SETTLED`
   if the design is settled. Once it is settled, only a blocker can change
   the plan. Every should-fix, nit, or wording issue goes to execution notes;
   do not rewrite the plan for it.
10. Scope: a `FOLLOW-UPS` item is out of scope. Do not add it to the plan
    without my approval; report it after the plan. Answers are not findings.
    If an answer reveals a blocker, the reviewer lists it as an issue.
11. If the id is missing from this conversation, restart the review once
    from round 1 with the current plan. Say that the reviewer has lost its
    memory of earlier rounds. A restart resets the ledger and gets a fresh
    five-call budget. If the id is lost again, stop and report; do not
    restart a second time.
12. Final report: the final plan as it now stands; use the plain step titles,
    not codes. Include the resolved IDs, the open blockers, execution notes,
    answers, and follow-ups, and what you would do about anything unresolved.
    After the reviewer's last look you may only fix wording, formatting,
    ordering or headings. Anything that adds, removes or changes a step, a
    command, or what counts as done is not cosmetic: report it in one line
    under the plan.
    Whenever the loop ends, including an early stop on the round cap or a
    malformed round, close the chat with one line, `Review loop closed.`,
    then plan normally: do not carry the reviewer-only sections
    (verification, rollback, definition of done) into later plans.

Do not modify code. This loop changes the plan only.
