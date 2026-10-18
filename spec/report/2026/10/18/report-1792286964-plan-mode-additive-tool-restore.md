## Report on task: Plan-mode additive tool restore (ADR-0017)

Ad-hoc owner request (2026-10-18) after a live incident: an MCP server was
added to `mcp.json` mid-session, connected successfully (its `/mcp` line
read `connected, 16 tools`), and its single `direct` tool never reached
the model. Two `/reload` calls did not help. Root cause: the plan-mode
extension restored a full snapshot of the active tool set on `disable`
(ADR-0013's checkpoint), so a tool that became available while the mode
was applied was erased by the next toggle, and `setActiveToolsByName()`
also dropped its pending activation.

### Done

- `extensions/plan-mode.ts`: removed the `toolsBeforePlan` checkpoint.
  `enable` now heals and then subtracts the write tools from whatever is
  active; `disable` heals by union (`healToolSet()`), the same operation
  `session_start` already used. `healToolSet()` itself delegates to
  `withConfiguredWriteTools()`, so every restore is additive and shared.
- Tests: new `additive tool restore (ADR-0017)` suite — a tool registered
  while the mode is applied survives the lift, and a restore never drops a
  tool the mode did not remove. The mock pi gained `registerTool`/`addTool`
  to simulate a mid-session MCP connection. 57/57 pass.
- Docs: new ADR-0017; ADR-0013 marked revised; `architecture.md`, the
  module header comment, and `README.md` updated to describe the additive
  restore.

### Spec/ADR amendments

- ADR-0017 accepted; ADR-0013 revised, its decisions 2 and 3 replaced by
  "heal, then subtract" and "union restore".
- `architecture.md` keeps the ADR-0013 section title and now states there
  is no checkpoint.

### Future-task notes

- `[open]` A tool the agent or the owner turns off *during* plan mode is
  not restored on `disable`, by design (the union preserves the current
  set). If that ever proves wrong, the restore needs a way to distinguish
  intentional removals from the mode's own subtraction.
- `[open]` The same clobbering class exists for any extension that
  snapshots `getActiveTools()` and replays it later; the rule worth
  recording is "restore by union, subtract by filter".

### Tooling/process

- `[acted]` The dev `node_modules` in this checkout held symlinks into a
  removed per-user pi install, so `npm test`, `tsc`, and the mock suites
  failed with `ERR_MODULE_NOT_FOUND` before any change. Repointed
  `@earendil-works/pi-coding-agent`, `pi-ai`, and `typebox` at the current
  release tree; `npm run check` is green again. Consider a note in
  `testing.md` that the peer dependencies are resolved from the installed
  pi release, not from the registry.
- `[open]` `npm run check` runs before the report is written, and the
  report is markdown too, so `check:md` must be re-run after this file
  lands.
