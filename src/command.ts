import { DEFAULT_SETTINGS, validateConfig, validateSettings } from "./engine.ts";
import type { MissionConfig, MissionSettings, Mode } from "./types.ts";
import { choice, ResearchError } from "./validation.ts";
const MODES = ["web", "data", "mixed"] as const;
export type Command =
  | { op: "start"; config: MissionConfig }
  | { op: "intake"; draft: string; settings: MissionSettings }
  | { op: "mode"; mode: Mode }
  | { op: "help" | "status" | "resume" | "pause" | "cancel" | "clear" | "export" | "reset-ledger" };
/** Tokenizes command arguments; never evaluates shell syntax. */
export function tokenize(input: string): string[] {
  const out: string[] = []; let token = ""; let quote = ""; let escaped = false; let started = false;
  for (const c of input) {
    if (escaped) { token += c; escaped = false; started = true; continue; }
    if (c === "\\" && quote !== "'") { escaped = true; started = true; continue; }
    if (quote) { if (c === quote) quote = ""; else token += c; started = true; continue; }
    if (!started && (c === "'" || c === '"')) { quote = c; started = true; continue; }
    if (/\s/.test(c)) { if (started) out.push(token); token = ""; started = false; }
    else { token += c; started = true; }
  }
  if (quote || escaped) throw new ResearchError("Unterminated quote or trailing escape in command");
  if (started) out.push(token);
  return out;
}
/** `--mode` is the explicit, zero-question path; otherwise the command opens an intake. Mode is never inferred from files. */
export function parseCommand(args: string): Command {
  const tokens = tokenize(args);
  if (!tokens.length) return { op: "help" };
  const simple = ["help", "status", "resume", "pause", "cancel", "clear", "export", "reset-ledger"] as const;
  if (simple.includes(tokens[0] as typeof simple[number])) {
    if (tokens.length !== 1) throw new ResearchError(`${tokens[0]} does not accept arguments. To research text that begins with "${tokens[0]}", put -- before it: /deep-research -- ${tokens.join(" ")}`);
    return { op: tokens[0] as typeof simple[number] };
  }
  if (tokens[0] === "mode") {
    if (tokens.length !== 2) throw new ResearchError(`Usage: /deep-research mode web|data|mixed. To research text that begins with "${tokens[0]}", put -- before it: /deep-research -- ${tokens.join(" ")}`);
    return { op: "mode", mode: choice(tokens[1], MODES, "mode") };
  }
  // The commands of features removed in 0.8.0 stay reserved, so an old habit does not open an intake named after them.
  if (["runs", "allow", "deny"].includes(tokens[0]!))
    throw new ResearchError(`/deep-research ${tokens[0]} was removed in 0.8.0: a mission only reads and records no experiment runs. To research text that begins with "${tokens[0]}", put -- before it: /deep-research -- ${tokens.join(" ")}`);
  if (tokens[0] === "start") tokens.shift();
  const settings = structuredClone(DEFAULT_SETTINGS);
  let mode: string | undefined;
  const objective: string[] = [];
  for (let i = 0; i < tokens.length; i++) {
    const t = tokens[i]!;
    if (t === "--") { objective.push(...tokens.slice(i + 1)); break; }
    if (!t.startsWith("--")) { objective.push(t); continue; }
    // Read on demand, so an option this command does not have is reported as unknown, not as missing a value.
    const value = () => {
      const v = tokens[++i];
      if (!v || v.startsWith("--")) throw new ResearchError(`Missing value for ${t}`);
      return v;
    };
    switch (t) {
      case "--mode": mode = value(); break;
      case "--budget": settings.maxContinuations = Number(value()); break;
      case "--max-tools": settings.maxToolCalls = Number(value()); break;
      case "--max-children": settings.maxChildren = Number(value()); break;
      case "--max-tokens": settings.maxTokens = Number(value()); break;
      case "--max-cost": settings.maxCost = Number(value()); break;
      case "--max-minutes": settings.maxMinutes = Number(value()); break;
      case "--constraint": settings.constraints.push(value()); break;
      case "--deliverable": settings.deliverables.push(value()); break;
      default: throw new ResearchError(`Unknown option: ${t}`);
    }
  }
  if (mode === undefined) return { op: "intake", draft: objective.join(" "), settings: validateSettings(settings) };
  return { op: "start", config: validateConfig({ ...settings, mode, objective: objective.join(" ") }) };
}
export const HELP = `Deep Research missions (Gajae-inspired, not OMP's native /autoresearch)
A research request in plain language needs no command: the agent researches at
once. This command opens the audited mission mode (ledger, budgets, verdict).
/deep-research [start] <objective>            intake: the agent settles objective and mode, then starts
/deep-research -- <objective>                 objective that begins with a command word or --
/deep-research --mode web|data|mixed <objective>   start immediately with an explicit mode
/deep-research status | pause | resume | cancel | clear | export
/deep-research mode web|data|mixed             change an open mission's mode
/deep-research reset-ledger                    retire an unreadable research ledger
Options: --budget 0..8 (default 6); --max-tools 1..1000 (default 60);
--max-children 0..32 subagents per pass (default 8);
--max-minutes 1..240 (default 20); --max-tokens N; --max-cost USD (both include subagents);
--constraint "..."; --deliverable "...".
The --max-minutes clock starts at the first source the agent reads.
A mission only reads: the web in web and mixed mode, local files in data and
mixed mode. Commands, edits and experiments stay blocked while it is active;
ask for them outside the mission.
Mode is never inferred from files.
Clear retires the mission but never deletes its append-only session history.
Resume starts a new bounded pass and preserves evidence and past verdicts.`;
