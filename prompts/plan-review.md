---
description: Review the plan we just discussed until the reviewer reports no blockers
---

Review the plan we have just discussed with the `plan-reviewer` sub-agent and
repeat until it reports no blockers. Do not ask me to save anything and do not
create plan or review files; the plan travels in the Agent prompt.

Protocol:
1. Write the plan from our conversation once in the chat as "Plan under
   review" with these sections:
   - Goal
   - In scope
   - Out of scope
   - Owner decisions: only answers I actually gave in this conversation,
     with the exact wording and date. Do not turn a plan constraint or your
     own choice into an owner decision.
   - Steps
   - Verification
   - Rollback
   - Definition of done: tests, docs sync, report and markers, commit scope
   That echo is for me; the reviewer also gets its own system prompt.
2. Round 1: call `Agent` with `subagent_type: "plan-reviewer"`,
   `description: "Plan review round 1"`, `run_in_background: true`, and a
   prompt carrying the full plan. Read the `Agent ID:` line from the result
   and keep that id. Then call
   `get_subagent_result({ agent_id: "<id>", wait: true })`. Round 1 is not
   finished until that call returns the reviewer's answer. If the wait is
   interrupted, call it again with the same id; do not start another reviewer.
3. Keep a ledger in the chat: one line per issue ID with its status, for
   example `I1 open`, `I2 resolved`, `I3 accepted-risk`, `I4 owner-decision`.
   For every open issue, either amend the plan or give a reason that is true
   and checkable: a plan step, a file:line, the goal and constraints, a
   recorded owner decision, or a fact, definition or law that holds
   independently of this project. Give the reason, not an opinion.
4. Review rounds: call `Agent` with `resume: "<id>"`,
   `subagent_type: "plan-reviewer"`, `description: "Plan review round N"`,
   and `run_in_background: false`. `subagent_type` and `description` are
   required by the tool schema and ignored on resume; `resume` is the id and
   is not ignored. The prompt carries the full current plan, the ledger, the
   owner decisions, a short "Changes since last review", and the fixes or
   checkable rebuttals for every open issue. Only `prompt`, `max_turns` and
   `run_in_background` apply on resume; do not pass `model`, `thinking` or
   the isolation parameters. One `Agent` call per turn. Do not batch rounds.
5. A valid answer starts, after the tool's completion or header lines, with
   `VERDICT: BLOCKERS` or `VERDICT: NO BLOCKERS`, then carries `RESOLVED:`
   and `ISSUES:` (or `ISSUES: none`); `OWNER-DECISIONS:` and `FOLLOW-UPS:`
   are optional. Anything else is malformed and gets the repair round. A
   round is one `Agent` call. A review round carries the plan, ledger, fixes
   and rebuttals. A repair round quotes the broken answer and asks for a
   complete answer. Both count, so five rounds means five calls.
6. Repair: if an answer is cut short or malformed, resume the same reviewer
   once with the broken answer quoted and a request for a complete answer.
   If the second answer is broken too, report the round as malformed and
   stop. If blockers remain after the fifth round, stop and say they are
   unresolved.
7. Owner decisions: if the reviewer lists `OWNER-DECISIONS`, ask me the
   question in plain language, record my exact answer in the plan's Owner
   decisions section, and resume. The reviewer must not reopen a recorded
   decision. Do not infer an owner decision from the plan or from your own
   preference.
8. Acceptance: when the verdict is `NO BLOCKERS` and open SHOULD-FIX or NIT
   items remain, ask me whether to accept them as risks or fix them. If I
   accept, record the acceptance in the plan's Owner decisions section and
   the ledger, resume once so the reviewer marks those IDs
   `[ACCEPTED-RISK]`, then stop. If I choose to fix them, amend the plan and
   ledger and resume. The acceptance round counts.
9. Scope: a `FOLLOW-UPS` item is out of scope. Do not add it to the plan
   without my approval; report it after the plan. A new nit in untouched
   text after round 1 is a follow-up, not a blocker. A new blocker anywhere
   still counts.
10. If the id is missing from this conversation, restart the review once
    from round 1 with the current plan. Say that the reviewer has lost its
    memory of earlier rounds. A restart resets the ledger and gets a fresh
    five-call budget. If the id is lost again, stop and report; do not
    restart a second time.
11. Final report: the final plan as it now stands; the resolved IDs; the
    open blockers, should-fix items, nits, accepted risks, and follow-ups;
    and what you would do about anything unresolved. After the reviewer's
    last look you may only fix wording, formatting, ordering or headings.
    Anything that adds, removes or changes a step, a command, or what counts
    as done is not cosmetic: report it in one line under the plan.

Do not modify code. This loop changes the plan only.
