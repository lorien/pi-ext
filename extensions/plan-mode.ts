/**
 * Plan mode — a togglable read-only mode.
 *
 * `/plan` toggles plan mode. The toggle records the *desired* mode and
 * updates the footer; it never touches the tool set or the conversation.
 * The change is applied at the next `before_agent_start`, so a run always
 * executes under the mode it started with and a mid-run toggle cannot
 * change tools or instructions for the running agent. A toggle reversed
 * before the next prompt collapses to no transition at all.
 *
 * Applying a transition swaps the active tool set — recording the previous
 * list and removing `edit` and `write` to enable the mode, restoring the
 * recorded list to disable it — and injects a hidden message: the full
 * read-only instruction when the mode turns on, a short notice that the
 * mode is off when it turns off. A compact reminder is then attached to
 * *every* prompt so the mode is visible on the current turn instead of
 * only at its transition (ADR-0015): models read the mode from the
 * reminder attached to the message they are answering, and a reminder-free
 * turn otherwise reads as the opposite mode. While the mode stays applied
 * the reminder is `plan-mode-context`; after a lift, and only in a session
 * where the mode was used, it is `plan-mode-off`, so the model does not
 * keep planning after the lift.
 *
 * The `context` hook keeps exactly one mode message per request — the
 * newest of the type the applied mode calls for — so reminders do not
 * pile up and a contradicting message never survives: while the mode is
 * applied, the newest read-only message is kept and off-notices are
 * dropped; while it is off, the newest off-notice is kept and read-only
 * messages are dropped.
 *
 * The message texts live in sibling files read at load; a missing or
 * blank file fails the extension load rather than injecting nothing.
 *
 * The footer always names the desired mode and marks it `~` until the
 * next prompt applies it: `[PLAN]` and `[~PLAN]` toward plan mode,
 * `[NORMAL]` and `[~NORMAL]` toward normal mode. The plan labels are
 * colored `mdHeading`, `[NORMAL]` is `dim` like the footer's own text,
 * and `[~NORMAL]` uses `text`.
 *
 * The toggle is also a keyboard shortcut, configurable through a
 * `planMode.shortcut` setting because extension shortcuts cannot be
 * remapped through `keybindings.json`. The default is `alt+space`.
 *
 * State is in memory only: a restart or session resume starts in normal
 * mode.
 *
 * Resumes heal the tool set (ADR-0013, ADR-0017). `setActiveTools` deltas
 * persist in the session transcript, so a resume can replay a "write tools
 * removed" delta from a previous process while this process starts in
 * normal mode — edit/write would stay gone forever. On `session_start`,
 * before subtracting on `enable`, and on `disable`, the extension restores
 * any configured write tool missing from the active set. Restores are
 * additive: `enable` subtracts the write tools from the active set and
 * keeps no checkpoint, `disable` unions the write tools back, so a tool
 * that appears mid-mode (an MCP server connecting after `/reload`) is
 * never recorded away. The off-notice reports honestly when a write tool
 * could not be brought back.
 *
 * A standing guideline rides the system prompt (ADR-0014). The one-time
 * hidden messages live at their transition point in the transcript, so
 * their pull on the model decays as the session grows — a live incident
 * showed an explicit user build order overriding the mode. While the mode
 * is applied, a read-only guideline (with a `var/` scratch allowance) is
 * kept in `systemPromptOptions.promptGuidelines` on every
 * `before_agent_start`, so it is present in every request and cannot be
 * forgotten mid-session. After the first lift, an off-guideline ("you may
 * edit files again") replaces it; a session that never applied plan mode
 * carries no plan-mode prompt content at all. Idempotent per request:
 * guideline strings are recognized by their `Plan mode` prefix and
 * re-synced, never stacked.
 */

import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  CONFIG_DIR_NAME,
  type ExtensionAPI,
  type ExtensionContext,
  getAgentDir,
} from "@earendil-works/pi-coding-agent";

/** The key type `pi.registerShortcut()` accepts. */
type ShortcutKey = Parameters<ExtensionAPI["registerShortcut"]>[0];

/** customType identifying this extension's on-instruction message. */
export const PLAN_CONTEXT_TYPE = "plan-mode-context";

/** customType identifying this extension's off-notice message. */
export const PLAN_OFF_TYPE = "plan-mode-off";

/** Shortcut used when no `planMode.shortcut` is configured. */
export const DEFAULT_SHORTCUT = "alt+space";

/** Settings section and key that hold the configured shortcut. */
const CONFIG_KEY = "planMode";
const SHORTCUT_KEY = "shortcut";

/** Tools removed from the active set while plan mode is on. */
const WRITE_TOOLS = ["edit", "write"];

/** File holding the instruction injected when plan mode turns on. */
const PLAN_PROMPT_FILE = fileURLToPath(
  new URL("./plan-mode-prompt.txt", import.meta.url),
);

/** File holding the notice injected when plan mode turns off. */
const PLAN_OFF_PROMPT_FILE = fileURLToPath(
  new URL("./plan-mode-off-prompt.txt", import.meta.url),
);

/** Instruction injected as a hidden message when plan mode turns on. */
const PLAN_INSTRUCTION = loadPlanInstruction(PLAN_PROMPT_FILE);

/** Notice injected as a hidden message when plan mode turns off. */
const PLAN_OFF_INSTRUCTION = loadPlanInstruction(PLAN_OFF_PROMPT_FILE);

/** File holding the reminder attached to every prompt while applied. */
const PLAN_REMINDER_FILE = fileURLToPath(
  new URL("./plan-mode-reminder.txt", import.meta.url),
);

/** Hidden reminder attached to every prompt while plan mode is applied. */
export const PLAN_REMINDER = loadPlanInstruction(PLAN_REMINDER_FILE);

/** File holding the reminder attached to every prompt after a lift. */
const PLAN_OFF_REMINDER_FILE = fileURLToPath(
  new URL("./plan-mode-off-reminder.txt", import.meta.url),
);

/** Hidden reminder attached to every prompt once plan mode has been lifted. */
export const PLAN_OFF_REMINDER = loadPlanInstruction(PLAN_OFF_REMINDER_FILE);

/** File holding the standing system-prompt guideline while the mode is applied. */
const PLAN_GUIDELINE_ON_FILE = fileURLToPath(
  new URL("./plan-mode-guideline-on.txt", import.meta.url),
);

/** File holding the standing system-prompt guideline after the first lift. */
const PLAN_GUIDELINE_OFF_FILE = fileURLToPath(
  new URL("./plan-mode-guideline-off.txt", import.meta.url),
);

/** Standing system-prompt guideline while plan mode is applied. */
export const PLAN_GUIDELINE_ON = loadPlanInstruction(PLAN_GUIDELINE_ON_FILE);

/** Standing system-prompt guideline after the first lift in a session. */
export const PLAN_GUIDELINE_OFF = loadPlanInstruction(PLAN_GUIDELINE_OFF_FILE);

/** Prefix identifying this extension's guideline strings (text edits tolerated). */
export const PLAN_GUIDELINE_PREFIX = "Plan mode";

/**
 * Read a plan-mode prompt from `path`, trimmed. Throws when the file
 * cannot be read or holds only whitespace: an injection with no text
 * would leave the mode without guidance.
 */
export function loadPlanInstruction(path: string): string {
  let raw: string;
  try {
    raw = readFileSync(path, "utf8");
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error);
    throw new Error(`Plan mode instruction unreadable: ${path} (${reason})`);
  }

  const instruction = raw.replace(/^\uFEFF/, "").trim();
  if (!instruction) {
    throw new Error(`Plan mode instruction is empty: ${path}`);
  }
  return instruction;
}

/** `active` without the write tools, preserving order. */
export function withoutWriteTools(active: string[]): string[] {
  return active.filter((name) => !WRITE_TOOLS.includes(name));
}

/**
 * Write tools that are *configured* (`allNames`) but missing from `active`.
 * A non-empty result means the active set was gutted by a stale transcript
 * delta (a resume replays tool deltas but not the extension's flags).
 */
export function missingWriteTools(active: string[], allNames: string[]): string[] {
  return WRITE_TOOLS.filter(
    (name) => allNames.includes(name) && !active.includes(name),
  );
}

/** The guideline that should ride the system prompt, or none (ADR-0014). */
export function wantedGuideline(
  appliedOn: boolean,
  everApplied: boolean,
): string | null {
  if (appliedOn) return PLAN_GUIDELINE_ON;
  return everApplied ? PLAN_GUIDELINE_OFF : null;
}

/**
 * `names` plus every configured write tool — the restore set for every
 * heal. Unioning (not replacing) keeps a stale or partial active set from
 * permanently losing the write tools, and leaves everything else in place.
 */
export function withConfiguredWriteTools(
  names: string[],
  allNames: string[],
): string[] {
  return [...new Set([...names, ...missingWriteTools(names, allNames)])];
}

/** A mode transition to apply at the next run boundary. */
export type ModeTransition = "enable" | "disable" | "none";

/**
 * The transition implied by the desired and applied modes, plus the
 * applied mode afterwards. A toggle reversed before the next run
 * collapses to `"none"`, so the model is only ever told about the net
 * change.
 */
export function resolveTransition(
  desiredOn: boolean,
  appliedOn: boolean,
): { transition: ModeTransition; appliedOn: boolean } {
  if (desiredOn === appliedOn) {
    return { transition: "none", appliedOn };
  }
  return {
    transition: desiredOn ? "enable" : "disable",
    appliedOn: desiredOn,
  };
}

/**
 * The footer label for the mode. It always names the desired mode and
 * marks it pending with `~` until the next prompt applies it: `[PLAN]`
 * and `[~PLAN]` toward plan mode, `[NORMAL]` and `[~NORMAL]` toward
 * normal mode. A `~` label means the mode still in effect is the other
 * one.
 */
export function statusLabel(desiredOn: boolean, appliedOn: boolean): string {
  const name = desiredOn ? "PLAN" : "NORMAL";
  return desiredOn === appliedOn ? `[${name}]` : `[~${name}]`;
}

/** Theme color tokens used for the footer labels. */
export type StatusToken = "dim" | "text" | "mdHeading";

/**
 * The theme color token for a footer label: `dim` for applied normal
 * mode, matching the footer's own text; `text` while a lift is pending;
 * `mdHeading` for the plan-mode labels.
 */
export function statusToken(label: string): StatusToken {
  if (label === "[NORMAL]") return "dim";
  if (label === "[~NORMAL]") return "text";
  return "mdHeading";
}

/**
 * The plan-mode messages to keep for a request: exactly one, the newest of
 * the type the applied mode calls for. While the mode is applied that is
 * the newest read-only reminder and no off-notice; while it is off, the
 * newest off-notice and no reminder. Unrelated messages pass through. This
 * keeps re-asserted reminders from piling up and a contradicting message
 * from surviving (ADR-0015).
 */
export function keepModeMessages<T>(messages: readonly T[], appliedOn: boolean): T[] {
  const typeOf = (message: T): string | undefined =>
    (message as { customType?: string } | null | undefined)?.customType;
  const wanted = appliedOn ? PLAN_CONTEXT_TYPE : PLAN_OFF_TYPE;
  let newest = -1;
  for (let index = messages.length - 1; index >= 0; index -= 1) {
    if (typeOf(messages[index] as T) === wanted) {
      newest = index;
      break;
    }
  }
  return messages.filter((message, index) => {
    const type = typeOf(message);
    if (type !== PLAN_CONTEXT_TYPE && type !== PLAN_OFF_TYPE) return true;
    return index === newest;
  });
}

/** The `planMode.shortcut` value in one settings file, or undefined. */
function readShortcutFromSettings(path: string): string | undefined {
  let raw: string;
  try {
    raw = readFileSync(path, "utf8");
  } catch {
    return undefined;
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw.replace(/^\uFEFF/, ""));
  } catch {
    return undefined;
  }

  if (typeof parsed !== "object" || parsed === null) return undefined;
  const section = (parsed as Record<string, unknown>)[CONFIG_KEY];
  if (typeof section !== "object" || section === null) return undefined;

  const value = (section as Record<string, unknown>)[SHORTCUT_KEY];
  return typeof value === "string" && value.trim() ? value.trim() : undefined;
}

/**
 * Resolve the plan-mode shortcut. Precedence: project `.pi/settings.json` >
 * `<agent-dir>/settings.json` > `alt+space`. An absent, unreadable, or
 * unusable setting falls back to the default rather than failing.
 */
export function resolveShortcut(cwd: string): string {
  const projectSettings = join(cwd, CONFIG_DIR_NAME, "settings.json");
  const fromProject = readShortcutFromSettings(projectSettings);
  if (fromProject) return fromProject;

  const globalSettings = join(getAgentDir(), "settings.json");
  return readShortcutFromSettings(globalSettings) ?? DEFAULT_SHORTCUT;
}

export function planModeExtension(pi: ExtensionAPI): void {
  let desiredOn = false;
  let appliedOn = false;
  /** Whether plan mode was ever applied in this session (per process). */
  let everApplied = false;
  let shortcutRegistered = false;

  /** The footer markup for the current desired/applied pair. */
  function statusMarkup(ctx: ExtensionContext): string {
    const label = statusLabel(desiredOn, appliedOn);
    return ctx.ui.theme.fg(statusToken(label), label);
  }

  function refreshStatus(ctx: ExtensionContext): void {
    ctx.ui.setStatus("plan-mode", statusMarkup(ctx));
  }

  /**
   * Restore write tools lost to a stale transcript delta. Returns the
   * healed names, or undefined when the active set already holds every
   * configured write tool (ADR-0013).
   */
  function healToolSet(): string[] | undefined {
    const active = pi.getActiveTools();
    const allNames = pi.getAllTools().map((tool) => tool.name);
    const missing = missingWriteTools(active, allNames);
    if (missing.length === 0) return undefined;
    pi.setActiveTools(withConfiguredWriteTools(active, allNames));
    return missing;
  }

  /** Record a toggle. The next prompt applies it; nothing else changes. */
  function toggle(ctx: ExtensionContext): void {
    desiredOn = !desiredOn;
    refreshStatus(ctx);
    ctx.ui.notify(
      desiredOn
        ? "Plan mode enabled. Takes effect on your next prompt."
        : "Plan mode disabled. Takes effect on your next prompt.",
      "info",
    );
  }

  pi.on("session_start", (_event, ctx) => {
    // A fresh extension state is normal mode; clear any stale status.
    refreshStatus(ctx);
    if (!appliedOn) {
      // A resume replays tool deltas but not our flags: heal write tools a
      // previous process removed while it was in plan mode.
      const healed = healToolSet();
      if (healed) {
        ctx.ui.notify(
          `Plan mode: restored write tool(s) lost to a stale session delta: ${healed.join(", ")}`,
          "info",
        );
      }
    }
    if (shortcutRegistered) return;
    shortcutRegistered = true;
    pi.registerShortcut(resolveShortcut(ctx.cwd) as ShortcutKey, {
      description: "Toggle plan mode (read-only)",
      handler: async (shortcutCtx) => toggle(shortcutCtx),
    });
  });

  pi.registerCommand("plan", {
    description: "Toggle plan mode (read-only)",
    handler: async (_args, ctx) => toggle(ctx),
  });

  pi.on("before_agent_start", (event, ctx) => {
    const { transition, appliedOn: nextAppliedOn } = resolveTransition(
      desiredOn,
      appliedOn,
    );

    let result: ReturnType<typeof transitionMessage> | undefined;
    if (transition !== "none") {
      appliedOn = nextAppliedOn;
      if (transition === "enable") {
        // Heal first, then subtract. No checkpoint is taken, so a tool that
        // appears while the mode is applied (an MCP server connecting after
        // /reload) is never recorded away (ADR-0017).
        everApplied = true;
        healToolSet();
        pi.setActiveTools(withoutWriteTools(pi.getActiveTools()));
      } else {
        // Union restore: bring back the configured write tools and keep
        // everything that appeared or was enabled while the mode was applied.
        healToolSet();
      }
      refreshStatus(ctx);
      result = transitionMessage(transition);
    } else if (appliedOn) {
      // Re-assert the mode on every prompt, not only at its transition
      // (ADR-0015): the model reads the mode from the reminder attached to
      // the message it is answering, and a reminder-free turn otherwise
      // reads as mode-off.
      result = reminderMessage(PLAN_CONTEXT_TYPE, PLAN_REMINDER);
    } else if (everApplied) {
      // After a lift, re-assert the off state on every prompt the same way;
      // otherwise the heavily reinforced read-only stance outlives the mode
      // and the model keeps proposing plans instead of acting.
      result = reminderMessage(PLAN_OFF_TYPE, PLAN_OFF_REMINDER);
    }

    // Standing guideline (ADR-0014): re-synced on every prompt, never
    // stacked. Runs after the transition so it reflects the applied mode.
    syncGuideline(event);

    return result;
  });

  /** The one-time hidden message for a mode transition. */
  function transitionMessage(transition: "enable" | "disable") {
    const enabling = transition === "enable";
    let content = enabling ? PLAN_INSTRUCTION : PLAN_OFF_INSTRUCTION;
    if (!enabling) {
      const stillMissing = missingWriteTools(
        pi.getActiveTools(),
        pi.getAllTools().map((tool) => tool.name),
      );
      if (stillMissing.length > 0) {
        content += `\n\nWarning: ${stillMissing.join(", ")} ${stillMissing.length === 1 ? "is" : "are"} configured but still inactive after the restore.`;
      }
    }
    return {
      message: {
        customType: enabling ? PLAN_CONTEXT_TYPE : PLAN_OFF_TYPE,
        content,
        display: false,
      },
    };
  }

  /** The hidden reminder for a mode, attached to every prompt while it holds. */
  function reminderMessage(customType: string, content: string) {
    return {
      message: {
        customType,
        content,
        display: false,
      },
    };
  }

  /**
   * Keep exactly one plan-mode guideline in `promptGuidelines`: the ON text
   * while applied, the OFF text only after the mode was used in this
   * session, nothing otherwise (ADR-0014). Our strings are recognized by
   * prefix, so a text edited between runs is replaced, never stacked.
   */
  function syncGuideline(event: {
    systemPromptOptions?: { promptGuidelines?: string[] };
  }): void {
    const guidelines = event.systemPromptOptions?.promptGuidelines;
    if (guidelines === undefined) return;
    const kept = guidelines.filter((line) => !line.startsWith(PLAN_GUIDELINE_PREFIX));
    guidelines.length = 0;
    guidelines.push(...kept);
    const wanted = wantedGuideline(appliedOn, everApplied);
    if (wanted) guidelines.push(wanted);
  }

  pi.on("context", (event) => ({
    messages: keepModeMessages(event.messages, appliedOn),
  }));
}

export default planModeExtension;
