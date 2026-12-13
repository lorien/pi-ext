# ADR-0018: Plan review loop

Date: 2026-12-10
Status: accepted (revised 2026-12-11: reviewer inherits the main model;
plain step names; revised 2026-12-13: every round resumes detached)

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

A third real use exposed the rollout problem. The v3 agent met a v2 caller;
its valid answer was rejected as malformed and the repair round forced the
old vocabulary. The agent file reloads per spawn, while the running session
kept the prompt template it loaded at start. Both real reviews also hit the
20-turn cap. The reviewer now follows a caller-specified format, a fresh
reviewer can be given a ledger, and a turn-limit cutoff is continued rather
than repaired.

A fourth real use happened in plan mode. `/plan-review` wrote an 85-line,
9.4 KB plan echo and stopped. The model treated the echo as a checkpoint and
plan mode as a block on the review; the retries were aborted by user
messages. The echo also carried reviewer-only questions.

The owner then asked for the reviewer to run on the same model as the main
agent. The fixed `hy4-flash` pin was removed; the reviewer now inherits the
parent session's model.

A fifth run exposed a presentation defect. The plan used `S1` through `S8`
as the only step names; the owner could not tell what `S3` meant, and the
main agent only explained after being asked. The owner called that a
problem.

A sixth real use exposed the round transport. Round 1 answers came back,
then an interrupt during round 2 ended the loop with no plan and no text.
The round ran the reviewer in the foreground, which ties it to the caller's
tool-call abort signal: the interrupt killed the reviewer mid-answer, and
the stopped run reached the model as a bare `No output.` with no status
note, indistinguishable from an empty answer. Every round now resumes the
reviewer detached and waits for it, as round 1 always did.

## Decision

Ship `/plan-review` as a prompt template that the main agent follows. No
extension code runs the loop.

- The reviewer is the package agent `plan-reviewer`. It has no model pin,
  so `/plan-review` runs it on the main session's model. `thinking: high`,
  `prompt_mode: replace`, and `max_turns: 30` remain. A direct `Agent` call
  can still pass a model, but the loop does not. It has no tool allowlist;
  its read-only rule is a prompt rule.
- The reviewer answers with `VERDICT: ACCEPTED` or `VERDICT: CHANGES
  REQUIRED`, a `DESIGN: OPEN` or `DESIGN: SETTLED` line, the resolved
  IDs, blockers only, execution notes, owner decisions, answers to the
  plan's questions, and out-of-scope follow-ups.
- If the caller's prompt specifies an answer format or field names, the
  reviewer follows that format over the default v3 format. The v3 format
  remains the default for `/plan-review`.
- A fresh reviewer may be given a prior issue ledger. It reuses those IDs,
  treats the ledger as the prior list, and populates `RESOLVED` from it. A
  fresh reviewer with no ledger starts at I1.
- The loop is read-only analysis and is allowed while plan mode is active.
  The main agent does not wait for plan mode to be turned off.
- Every step in the user-facing plan and final report has a plain imperative
  title. A code such as `S3` may follow the title but is never the only
  name; define it at first use. The reviewer reports an unexplained code as
  a `[SHOULD-FIX]` and quotes the plain title. The plan-mode prompt and
  reminder carry the same rule; ADR-0015 records the reminder clause.
- The chat echo is a compact summary: goal, in scope, out of scope, step
  count, verification, and rollback. The full plan and the reviewer
  questions go in the `Agent` prompt. The echo does not include
  reviewer-only sections. The echo and the round-1 `Agent` call are one
  turn; the echo is not a checkpoint.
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
  `run_in_background: true`, then wait for it the same way. Every round is
  detached: a foreground resume would be bound to the caller's tool-call
  abort signal, so one interrupt would kill the reviewer mid-answer.
  `subagent_type` and `description` stay in the call because the schema
  requires them, although resume ignores their values. The shared session
  lets a resumed reviewer reuse its own IDs and judge whether a rebuttal
  answered its earlier issue; a fresh reviewer gets the same continuity
  from the caller-supplied ledger.
- A wait is not an `Agent` call: it does not use the five-call budget and
  is not a review round. If a wait is interrupted, the main agent waits
  again for the same id. If the answer arrives as a completion
  notification instead, it reads it in full with `get_subagent_result`
  and judges that as the round's answer, without resuming again. An empty
  answer, or one that reads `No output.`, is a missing answer rather than
  a malformed one: read the run's status, and resume the same reviewer
  when the run was stopped.
- Every round carries the full plan, the ledger, the owner decisions,
  the questions, the design state, the changes since the last review,
  and the fixes or rebuttals.
- If the tool result header says the run hit the turn limit, the main
  agent resumes the same reviewer with "finish your answer" before judging
  the format. A continuation counts as one `Agent` call but not as a new
  review round.
- The cap is five `Agent` calls, repairs and continuations included. One
  call per turn.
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
- **Wait for plan mode to be turned off.** The review loop is read-only.
  Waiting caused the main agent to stop after the echo and never call the
  reviewer.
- **Use step codes as the primary names.** `S3` is short for the author and
  meaningless to the owner. A code may be bookkeeping, never the user-facing
  name.
- **Echo the full plan in chat.** The fourth run produced a 9.4 KB echo,
  included reviewer-only questions, and became a checkpoint. The full plan
  belongs in the `Agent` prompt.
- **Pin a fixed reviewer model.** The original `hy4-flash` pin made the
  reviewer independent by accident and diverged whenever the main model
  changed. The owner wants the reviewer on the main session's model.
- **Force every caller to the v3 format.** The rurex caller pinned v2 and
  rejected a valid v3 answer as malformed. A compatibility rule is cheaper
  than rewriting every caller before the agent can be used.
- **A fresh reviewer every round with no ledger.** A new agent re-derives
  issues from scratch, cannot reuse IDs, and cannot tell whether a
  rebuttal answered the issue it raised. A fresh reviewer with a supplied
  ledger is supported.
- **Keep later rounds in the foreground.** A blocking `Agent` call is the
  shortest path to the answer, but it shares the caller's tool-call abort
  signal, so one interrupt kills the reviewer mid-answer, and the stopped
  result arrives as a bare `No output.` while a foreground spawn carries
  an outcome note. A detached round costs one extra `get_subagent_result`
  call and keeps the answer.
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
- The caller-format override is a prompt rule. A caller that pins an old
  format keeps the weaker convergence rules of that format.
- Thirty turns cost more than twenty, but both real reviews hit twenty.
- A turn-limit continuation depends on the main agent noticing the header
  text; that is a prompt rule, not enforcement.
- A restart loses the reviewer's memory, so a rebuttal from before the
  restart is no longer judged against the issue that prompted it.
- An owner decision is only as good as its record. If it is not written
  into the plan, the reviewer can legitimately reopen it.
- Execution notes can be forgotten. The final report and the execution
  report must carry them.
- A compact echo hides plan detail from chat. The full plan remains in the
  `Agent` prompt and the final report.
- The plan-mode reminder can still dominate the template. The explicit
  "read-only and allowed" line is a prompt rule; if it is not enough, the
  plan-mode prompt needs its own line.
- The reviewer now shares the main model's blind spots. That is the cost of
  consistency; a different model was the original independence mechanism.
- Plain step titles make plans longer than codes. That is the cost of
  comprehension; codes remain optional bookkeeping.
- `thinking: high` is clamped if the main model does not support it.
