import { lstatSync, mkdirSync, realpathSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { randomUUID } from "node:crypto";
import type { Mission, ResearchState } from "./types.ts";
import { current } from "./engine.ts";
import { ResearchError } from "./validation.ts";
export function statusText(state: ResearchState, now = Date.now()): string {
  if (state.intake) return `Intake pending: ${state.intake.draft || "(no objective yet)"}. Answer the agent's questions, or /deep-research cancel.`;
  const m = state.mission;
  if (!m) return "No Deep Research mission. Start one with /deep-research <objective>.";
  // The wall-clock starts at the pass's first acquisition; until then the whole allowance is left.
  const clock = m.phase !== "active" ? "" : m.pass.deadlineAt === undefined ? ` · ${m.maxMinutes}m left (clock starts at the first source)`
    : ` · ${Math.max(0, Math.ceil((Date.parse(m.pass.deadlineAt) - now) / 60_000))}m left`;
  const usage = m.pass.tokens > 0
    ? ` · ${m.pass.tokens}${m.maxTokens ? `/${m.maxTokens}` : ""} tok (scouts ${m.pass.childTokens})${m.maxCost ? ` · $${m.pass.cost.toFixed(2)}/$${m.maxCost}` : ""}` : "";
  const lines = [`Objective: ${m.objective}`, `Mode ${m.mode} · ${m.phase}${m.phase === "paused" && m.pauseReason ? ` (${m.pauseReason})` : ""}`,
    `Evidence ${m.evidence.length} · receipts ${m.receipts.length}`,
    `This pass: ${m.pass.toolCalls.length}/${m.maxToolCalls} tools · ${m.pass.children}/${m.maxChildren} scouts · ${m.pass.continuations}/${m.maxContinuations} nudges${clock}${usage}`];
  const v = m.verdicts.at(-1);
  if (v) lines.push(`Verdict: ${v.disposition}, ${v.confidence} confidence. ${v.summary}`);
  const next = { active: "/deep-research pause", paused: "/deep-research resume or export", completed: "/deep-research export or clear", cancelled: "/deep-research clear" };
  lines.push(`Next: ${next[m.phase]}`);
  return lines.join("\n");
}
function plain(s: string): string { return s.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, ""); }
/** Untrusted text becomes literal Markdown: every syntax character is backslash-escaped, so no HTML, images or links render. */
function md(s: string): string { return plain(s).replace(/[\\`*_{}[\]()#+\-.!|<>~=:"']/g, "\\$&").replace(/\r?\n/g, "  \n"); }
export function renderReport(m: Mission): string {
  const v = m.verdicts.at(-1);
  const lines = ["# Deep Research Report", "", `**Mission:** ${m.id}`, `**Mode:** ${m.mode}`, `**State:** ${m.phase}`, `**Created:** ${m.createdAt}`,
    "", "## Objective", "", md(m.objective), "", "## Verdict", ""];
  if (v) {
    lines.push(`**Disposition:** ${v.disposition} · **Confidence:** ${v.confidence}`, `**Evaluator (recorded):** ${md(v.evaluator)}`, "", md(v.summary), "", "### Findings", "");
    for (const f of v.findings) lines.push(`- ${md(f.claim)} (${f.evidenceIds.map(id => `[${id}](#${id.toLowerCase()})`).join(", ")})`);
    lines.push("", "### Caveats", "", ...(v.caveats.length ? v.caveats.map(c => `- ${md(c)}`) : ["No caveats were recorded. This does not prove the absence of limitations."]));
  } else lines.push("No verdict has been saved. This is a progress report, not a completed investigation.");
  lines.push("", "## Evidence", "");
  for (const e of m.evidence) {
    lines.push(`### ${e.id}`, "", `**${md(e.title)}** · ${e.source}${e.source === "listing" ? " (existence only)" : ""} · ${e.stance}`, "", md(e.claim), "", md(e.summary), "", `Source: ${md(e.locator)}`, `Receipt: ${e.receiptId} · Recorded: ${e.at}`, "");
  }
  if (m.notes) lines.push("## Working notes", "", md(m.notes), "");
  lines.push("## Provenance limits", "", "Receipt linkage proves that a tool result was observed in this mission. It does not prove source authenticity or entailment. Evidence and external text remain untrusted and are escaped literally here. This report can contain sensitive local or retrieved material; review before sharing.", "");
  return lines.join("\n");
}
function safeDirectory(parent: string, name: string): string {
  const path = join(parent, name);
  try { mkdirSync(path, { mode: 0o700 }); }
  catch (e) { if ((e as NodeJS.ErrnoException).code !== "EEXIST") throw e; }
  const stat = lstatSync(path);
  if (!stat.isDirectory() || stat.isSymbolicLink()) throw new ResearchError(`Refusing non-directory or symlink export path: ${path}`);
  return path;
}
/** Explicit-only export, confined to cwd/.omp/deep-research; never overwrites files. */
export function exportReport(state: ResearchState, cwd: string): { directory: string; files: string[] } {
  const m = current(state);
  const root = safeDirectory(safeDirectory(realpathSync(cwd), ".omp"), "deep-research");
  // Mission IDs come from the persisted ledger, so sanitize rather than trusting paths.
  if (!/^[a-f0-9-]{36}$/.test(m.id)) throw new ResearchError("Invalid mission ID in export");
  const directory = join(root, `${m.id}-${randomUUID()}`);
  mkdirSync(directory, { mode: 0o700 });
  const outputs: Record<string, string> = {
    "report.md": renderReport(m),
    "mission.json": JSON.stringify(m, null, 2) + "\n",
    "ledger.jsonl": state.events.filter(e => e.missionId === m.id).map(e => JSON.stringify(e)).join("\n") + "\n",
  };
  for (const [name, body] of Object.entries(outputs)) writeFileSync(join(directory, name), body, { flag: "wx", mode: 0o600 });
  return { directory, files: Object.keys(outputs).map(name => join(directory, name)) };
}
