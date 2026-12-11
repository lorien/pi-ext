# pi-ext

A [pi](https://pi.dev) package hosting custom extensions and skills.

## Contents

- Extension `plan-mode` — a `/plan` toggle for a read-only exploring and
  analysis mode.
- Prompt `/review-plan` — a review loop with the `plan-reviewer` subagent.
- Subagent `plan-reviewer` — reviews a plan on the main session's model.
- Skills — none yet. Skills live in [`skills/`](./skills).

The `zai_web_search` extension (live web search via the z.ai REST API) is
deprecated: it moved to [`deprecated/`](./deprecated) and is no longer loaded
by the package.

## Layout

```text
pi-ext/
├── package.json          # pi manifest (extensions, skills, prompts, agents)
├── tsconfig.json
├── agents/
│   └── plan-reviewer.md  # subagent for /review-plan
├── prompts/
│   └── review-plan.md    # the /review-plan prompt template
├── extensions/
│   ├── plan-mode-guideline-off.txt
│   ├── plan-mode-guideline-on.txt
│   ├── plan-mode-off-prompt.txt
│   ├── plan-mode-off-reminder.txt
│   ├── plan-mode-prompt.txt
│   ├── plan-mode-reminder.txt
│   └── plan-mode.ts
├── deprecated/           # disabled extensions kept for reference
└── skills/               # each skill is a directory with a SKILL.md
```

## Install

### From a local clone (development)

```bash
git clone <this-repo> ~/code/pi-ext
pi install ~/code/pi-ext
```

Or load it without installing, for the current run only:

```bash
pi -e ~/code/pi-ext
```

### From Git

```bash
pi install git:github.com/<you>/pi-ext
```

After installing, run `/reload` (or restart pi) so the extensions load.

The `/review-plan` loop additionally needs
[`@tintinweb/pi-subagents`](https://github.com/tintinweb/pi-subagents), which
supplies the `Agent` tool and loads the package's subagent:

```bash
pi install npm:@tintinweb/pi-subagents
```

It requires pi 1.1.0 or newer. Install it once, then restart pi. Without it,
the other extensions and skills still load and `/review-plan` has no `Agent`
tool to call.

## Plan mode

`/plan` toggles plan mode, a read-only mode for exploring a codebase and
agreeing on a plan before anything is changed.

- Toggling records the change and updates the footer right away, but the
  tool set and the injected message change only when your next prompt
  starts a run. A run always works under the mode it started with, so
  toggling mid-run never pulls tools or instructions out from under the
  running agent, and toggling twice without a prompt in between changes
  nothing at all.
- While plan mode is on, a standing guideline rides the system prompt on
  every request: read-only through every tool (bash included), with one
  write exception — the project's `var/` scratch directory. After the
  first lift the guideline flips to "you may edit files again"; sessions
  that never used plan mode carry no plan-mode prompt at all
  ([ADR-0014](./spec/docs/adr/0014-plan-mode-standing-guideline.md)).
- While plan mode is on, the `edit` and `write` tools are disabled and a
  hidden instruction tells the model it is in a read-only phase and must
  answer the request as asked — a plan is appended only when the user
  asked for a change or for a plan.
- A compact reminder is attached to every prompt so the model never reads
  a reminder-free turn as the other mode: the read-only reminder while
  plan mode is on, and — once plan mode has been used — a "plan mode is
  off, act now" reminder after it is lifted. The session keeps only the
  newest one, so they do not accumulate
  ([ADR-0015](./spec/docs/adr/0015-plan-mode-per-prompt-reminder.md)).
- Leaving plan mode injects a one-time hidden notice that the mode is off
  and the write tools are back, so the model knows it may act instead of
  proposing yet another plan.
- The footer names the mode you toggled to and marks it `~` until your
  next prompt applies it: `[PLAN]` in plan mode, `[~PLAN]` while
  enabling is pending, `[NORMAL]` in normal mode, and `[~NORMAL]` while
  leaving is pending. Plan labels are colored `mdHeading`, `[NORMAL]` is
  dimmed to match the rest of the footer, and `[~NORMAL]` uses the
  plain text color.
- The message texts are read at load from files beside the module:
  [`plan-mode-prompt.txt`](./extensions/plan-mode-prompt.txt) for the
  on-instruction,
  [`plan-mode-off-prompt.txt`](./extensions/plan-mode-off-prompt.txt)
  for the off-notice,
  [`plan-mode-reminder.txt`](./extensions/plan-mode-reminder.txt) for the
  per-prompt on reminder, and
  [`plan-mode-off-reminder.txt`](./extensions/plan-mode-off-reminder.txt)
  for the per-prompt off reminder. Edit a file to change what plan mode
  tells the model; a missing or blank file stops the extension from
  loading.
- The mode is in memory only: restarting pi or resuming a session starts
  in normal mode.
- Plans name steps in plain language. A code like `S1` is not a user-facing
  name; if a code is used, it follows a plain title and is defined at first
  use.
- `bash` is not restricted, so plan mode is a guardrail, not a sandbox.
- Tool-set deltas persist in the session transcript but the mode's flags do
  not; a resume heals the active set (configured `edit`/`write` lost to a
  stale delta are restored at startup, before subtracting on enable, and
  unioned back on disable — with an honest off-notice when that fails).
  Restores are additive, so a tool that appears while the mode is applied
  survives the lift. See
  [ADR-0013](./spec/docs/adr/0013-plan-mode-resume-healing.md) and
  [ADR-0017](./spec/docs/adr/0017-plan-mode-additive-tool-restore.md).

### Shortcut

A keyboard shortcut toggles plan mode. Set it with a `planMode.shortcut`
value in `settings.json`:

```json
{
  "planMode": {
    "shortcut": "alt+space"
  }
}
```

The default is `alt+space`. A project `.pi/settings.json` wins over the
global `<agent-dir>/settings.json`; an absent or unusable value falls back
to the default. The shortcut cannot be changed through `keybindings.json`,
because extension shortcuts are not addressable there, so this setting is
the only way to change it. Some terminals and window managers intercept
`alt+space`; pick another key if the shortcut does nothing.

## Plan review

`/review-plan` runs a review loop over the plan you have just discussed in the
conversation. You type the command; the main agent does the rest.

- The main agent builds the full plan and sends it to the reviewer. In chat
  it shows only a compact "Plan under review": goal, scope, the plain step
  titles, verification, and rollback. Every step has a plain imperative
  title; a code such as `S3` may appear only after the title, never as the
  only name. The reviewer flags an unexplained code as a should-fix. It
  keeps a ledger of issue IDs across rounds. The reviewer answers with
  `VERDICT: ACCEPTED` or `CHANGES REQUIRED`, a design state,
  resolved IDs, blockers only, execution notes, owner decisions, answers,
  and out-of-scope follow-ups. The main agent amends the plan or gives a
  checkable reason, and the same reviewer looks again. Because it is the
  same agent, it remembers its earlier complaints.
- The loop is read-only and allowed in plan mode. The chat echo is a compact
  summary; the full plan goes to the reviewer. The echo and round 1 happen
  in the same turn, so the echo is not a checkpoint.
- The reviewer has no model pin. `/review-plan` does not pass a model, so it
  runs on the main session's model. `thinking: high` still applies. Change
  [`agents/plan-reviewer.md`](./agents/plan-reviewer.md) if you want a
  different prompt or turn cap.
- The reviewer follows an answer format the caller specifies; the v3 format
  is the default. A fresh reviewer can be given the issue ledger and reuses
  its IDs. It has 30 turns; a turn-limit cutoff is continued, not treated as
  a format error.
- The loop stops on `VERDICT: ACCEPTED`. Should-fix items and nits never
  trigger another revision; they are recorded as execution notes. Once the
  reviewer sets `DESIGN: SETTLED`, only a blocker can change the plan.
- Out-of-scope suggestions go to a follow-up list and do not block the plan.
  A recorded owner decision is settled; the reviewer does not reopen it.
- The loop is capped at five `Agent` calls. If blockers remain after the
  fifth, the main agent reports them instead of pretending they were
  resolved.
- If the reviewer's id is lost, for example after a compaction, the main agent
  restarts the review once and says that the reviewer's memory of earlier
  rounds is gone. A restart resets the ledger and gets a fresh five-call
  budget. A second loss stops the loop.
- No plan or review files are created. The plan travels as text in the agent
  prompt. pi-subagents still writes its own session records and `.output`
  transcripts on disk by default, as it does for any subagent.
- The reviewer gets the session's tools, including write and shell tools. Its
  "do not modify anything" rule is a prompt rule, not a sandbox.
- The command needs `@tintinweb/pi-subagents` (see [Install](#install)).

To include the reviewer's spend in `/cost`, open `/agents`, then `Settings`,
and turn on `Report usage to session`.

## Development

```bash
npm install          # installs dev deps (typescript, @types/node)
npm run typecheck    # tsc --noEmit
```

Load the working tree directly while iterating:

```bash
pi -e ./extensions/plan-mode.ts
```

The deprecated `zai_web_search` extension can still be loaded by hand with
`pi -e ./deprecated/zai-web-search.ts`; its configuration is kept in
[`deprecated/CONFIGURATION.md`](./deprecated/CONFIGURATION.md).

## License

MIT — see [LICENSE](./LICENSE).
