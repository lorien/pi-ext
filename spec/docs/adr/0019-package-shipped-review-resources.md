# ADR-0019: Package-shipped review resources

Date: 2026-12-10
Status: accepted

## Context

The `/review-plan` command and the `plan-reviewer` subagent must be
available after one `pi install` of this repository, on any machine,
without copying files into a personal agent directory or a project.

pi already ships prompt templates inside packages, declared under the
package's `pi` manifest. `@tintinweb/pi-subagents` adds a parallel
mechanism for subagent definitions under `pi.subagents`, with one
deliberate difference: it never scans a conventional `agents/` directory.
A package must declare its agents by name.

This package already has a `pi` key for its extension and skills. pi
treats a package with a `pi` key as fully explicit: it does not fall back
to scanning conventional directories, so every resource type has to be
listed.

pi-subagents reads only packages that pi itself has installed; a
transitive dependency or a directory in `node_modules` contributes
nothing. Package agents rank below every agent file in the project or
agent directory, so a local file can always shadow one.

## Decision

Keep the two resources in this repository and declare them in the
existing `pi` key:

```json
"prompts": ["./prompts/*.md"],
"subagents": { "agents": ["./agents"] }
```

`prompts/review-plan.md` is `/review-plan` and `agents/plan-reviewer.md`
is the reviewer. The package does not declare `@tintinweb/pi-subagents`
as a dependency: it is an extension package that the user installs once,
and a local install of this package would not install dependencies
anyway. The README names it as a prerequisite, and the package's other
resources load without it.

## Alternatives rejected

- **Copy the files into `~/.pi/agent/agents/` and `~/.pi/agent/prompts/`
  during setup.** Per-machine state, invisible to `pi install`, and it
  drifts from the repository copy.
- **Put them in a project's `.pi/agents/` and `.pi/prompts/`.** They would
  exist only in that project, and a project agent also outranks the
  package copy, which is the opposite of shipping one reviewed definition.
- **A setup script that writes the files.** Another install step, with no
  uninstall path, and the files still live outside the package.
- **Declare pi-subagents as a dependency.** pi loads installed packages
  from settings, not from another package's dependency tree, so this
  would add an install edge without making the agent appear.
- **Register the reviewer from the extension at runtime.** pi-subagents
  reads agent definitions from its registry at spawn time, not from an
  extension API, and a local agent file would still shadow it.

## Consequences

- Installing the package is the whole setup for the prompt; the agent also
  needs pi-subagents, installed once.
- The resources are read-only under the package install root. A user who
  wants to change the reviewer's model or prompt ejects or shadows the
  agent with a local file.
- Package agents are only read from installed packages, so a `pi -e` load
  of this repository shows the prompt but not the agent.
