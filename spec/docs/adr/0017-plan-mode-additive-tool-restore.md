# ADR-0017: Plan mode restores tools additively, without a checkpoint

Date: 2026-10-18
Status: accepted

## Context

ADR-0013 kept a restore checkpoint: `enable` snapshotted `pi.getActiveTools()`
into `toolsBeforePlan`, and `disable` replayed that snapshot unioned with the
configured write tools. The snapshot is a full picture of the active set at the
moment the mode was applied, so anything that becomes available afterwards is
missing from it: an MCP server that connects after `/reload` registers a new
`direct` tool, the tool is activated normally, and the next `disable` overwrites
the whole set with the older snapshot. `setActiveToolsByName()` additionally
drops pending activations when a loadout removes a tool, so the tool does not
come back on its own.

Observed live: a `jsonseo` MCP server with `exposure: hidden` and
`toolExposure: { "google_search": "direct" }` reported `connected, 16 tools`
in `/mcp`, and the config loader resolved the tool to `direct`, yet the model
never received it. The server was added to `mcp.json` mid-session and connected
after a `/reload`, and the session had toggled plan mode several times; two
further `/reload` calls could not fix it, because each following toggle
restored the stale snapshot again. Nothing surfaced an error: the extension
was doing exactly what ADR-0013 specified.

## Decision

Drop the checkpoint. Both transitions now use the same union restore that
`session_start` already used:

- `enable` heals the configured write tools and then subtracts them from
  whatever is active: `pi.setActiveTools(withoutWriteTools(pi.getActiveTools()))`.
- `disable` heals by union: `healToolSet()` restores every configured write
  tool missing from the active set and keeps the rest untouched.

Restores are strictly additive. Nothing that appears while the mode is applied
is lost, and nothing the agent or the owner turned off is resurrected, which is
the property the checkpoint was meant to provide in the first place.

## Alternatives rejected

- **Refresh the checkpoint on every prompt while applied.** Distinguishing
  "removed by the mode" from "removed by the user or the agent" needs the
  extension to track every tool the harness removes for other reasons, which
  `pi` does not report.
- **Union the checkpoint with every registered tool on `disable`.** That would
  also activate `codemode` and `deferred` MCP tools and any tool the session
  deliberately turned off, turning a restore into a widening of exposure.
- **Reconnect MCP servers after each toggle.** A user-visible workaround on the
  wrong layer: the extension must not corrupt the active set in the first
  place.
