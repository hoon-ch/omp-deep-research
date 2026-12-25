import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { resolve as resolvePath } from "node:path";
import { budgetReason, ENTRY_TYPE, executionEvent, intakeEvent, lifecycleEvent, makeEvent, modeEvent, prepareOperation, researchEntries, resetEvent, restore, spendReason, startEvent } from "./src/engine.ts";
import { answerText, citationNudge, citedUrls, FETCHED_ENTRY, fetchedUrls, persistedKeys, SKILL_PATH, unfetched, urlKey } from "./src/citations.ts";
import { HELP, parseCommand, specConfig } from "./src/command.ts";
import { blockedReason, childBlockedReason, executionGuidance, INTAKE_POLICY, intakeBlockedReason, isAcquisition, SUFFICIENCY_POLICY, systemPolicy, taskItemCount } from "./src/policy.ts";
import { buildReceipt } from "./src/receipts.ts";
import { exportReport, statusText } from "./src/report.ts";
import { runTable } from "./src/runs.ts";
import { toolSchema } from "./src/schema.ts";
import { parseSpec } from "./src/spec.ts";
import { object, ResearchError } from "./src/validation.ts";
import type { HostAPI, HostContext, HostUsage, StopEvent, ToolResult } from "./src/host.ts";
import type { LedgerEvent, Mission, MissionSettings, ResearchState, SessionEntry } from "./src/types.ts";

const modelId = (ctx: HostContext) => ctx.model ? `${ctx.model.provider}/${ctx.model.id}` : "unknown-host-model";
const isMain = (ctx: HostContext) => ctx.agent.kind === "main";
const messageOf = (e: unknown) => e instanceof Error ? e.message : String(e);
const STATUS_KEY = "omp-deep-research";
const PLAN_GUIDANCE = 'Before the first acquisition of this pass, record your plan with deep_research op="notes" in 3-5 short lines (the sub-questions and the sources or experiments you will check) and tell the user the plan in a sentence. Then continue without waiting for approval.';
const PROTOCOL_GUIDANCE = "Read skill://deep-research/mission.md first if you have not in this session; reading a skill is never counted against the mission.";

type Loaded = { state: ResearchState; error?: undefined } | { state?: undefined; error: string };

/**
 * OMP 18.6.1 runs subagents in-process and re-binds this factory per child session, so module state is shared between
 * the main session's instance and its children's. The main instance publishes its mission here (keyed by agent id);
 * a child spawned while that mission is active is bound to it, governed by it, and reports usage for the main instance
 * to persist. Children first seen with no active mission are not governed.
 */
interface LiveMission { mission: Mission; pendingTokens: number; pendingCost: number }
const live = new Map<string, LiveMission>();
const childBinding = new Map<string, { root: string; missionId: string }>();
function usageOf(usage: HostUsage | undefined): { tokens: number; cost: number } {
  const tokens = typeof usage?.totalTokens === "number" && Number.isFinite(usage.totalTokens) && usage.totalTokens > 0 ? Math.round(usage.totalTokens) : 0;
  const cost = typeof usage?.cost?.total === "number" && Number.isFinite(usage.cost.total) && usage.cost.total > 0 ? usage.cost.total : 0;
  return { tokens, cost };
}
/** The child's binding, created on first sight by walking parentId to a published main session with an active mission. */
function bindChild(ctx: HostContext): { entry: LiveMission; missionId: string } | undefined {
  let binding = childBinding.get(ctx.agent.id);
  if (!binding) {
    const parent = ctx.agent.parentId;
    const root = parent === undefined ? undefined : live.has(parent) ? parent : childBinding.get(parent)?.root;
    const entry = root === undefined ? undefined : live.get(root);
    if (!root || !entry || entry.mission.phase !== "active") return undefined;
    binding = { root, missionId: entry.mission.id };
    childBinding.set(ctx.agent.id, binding);
  }
  const entry = live.get(binding.root);
  return entry && { entry, missionId: binding.missionId };
}

/**
 * Ordinary research, shared with in-process subagents like the registry above: the pages a main session and its
 * subagents fetched (`keys`, of which the first `saved` are in the session), whether the session has loaded the
 * research skill (`armed`), and what the current user request did. Until the skill is loaded nothing is saved, so a
 * session that never researches keeps no trace.
 */
interface Fetches { keys: Set<string>; saved: number; armed: boolean; turn: { skill: boolean; web: boolean; nudged: boolean } }
const fetches = new Map<string, Fetches>();
const mainOf = new Map<string, string>();

/** OMP loads this default factory; all mission state comes from the active branch. */
export default function deepResearch(pi: HostAPI): void {
  pi.setLabel("OMP Deep Research");
  // Replay is cached per active branch tip: the same last research event id implies the same research history.
  let cache: { key: string; loaded: Loaded } | undefined;
  const planningPasses = new Set<string>();
  function load(ctx: HostContext): Loaded {
    const entries = researchEntries(ctx.sessionManager.getBranch());
    const last: SessionEntry | undefined = entries.at(-1);
    const eventId = last && typeof last.data === "object" && last.data && "id" in last.data ? String(last.data.id) : "";
    const key = `${entries.length}:${last?.id ?? ""}:${eventId}`;
    if (cache?.key !== key) {
      let loaded: Loaded;
      try { loaded = { state: restore(entries) }; } catch (e) { loaded = { error: messageOf(e) }; }
      cache = { key, loaded };
    }
    if (isMain(ctx)) {
      const m = cache.loaded.state?.mission; const entry = live.get(ctx.agent.id);
      if (!m) live.delete(ctx.agent.id);
      else if (entry) entry.mission = m;
      else live.set(ctx.agent.id, { mission: m, pendingTokens: 0, pendingCost: 0 });
    }
    return cache.loaded;
  }
  /** Persists subagent usage reported since the last main-session hook. */
  function flushChildUsage(ctx: HostContext) {
    const entry = live.get(ctx.agent.id); const m = load(ctx).state?.mission;
    if (!entry || !m || (!entry.pendingTokens && !entry.pendingCost)) return;
    persist(makeEvent(m.id, "usage_recorded", { source: "children", tokens: entry.pendingTokens, cost: entry.pendingCost }));
    entry.pendingTokens = 0; entry.pendingCost = 0;
  }
  /** Strict read for operations that must not proceed on an unreadable ledger. */
  function state(ctx: HostContext): ResearchState {
    const l = load(ctx);
    if (l.error !== undefined) throw new ResearchError(`Research ledger unreadable: ${l.error}. Run /deep-research reset-ledger to retire it (history is kept).`);
    return l.state;
  }
  const persist = (event: LedgerEvent) => pi.appendEntry(ENTRY_TYPE, event);
  /** UI when available; print/json modes have no UI, so command output goes to stderr instead of vanishing. */
  function output(ctx: HostContext, message: string, kind: "info" | "warning" | "error" = "info") {
    if (ctx.hasUI) ctx.ui.notify(message, kind);
    else process.stderr.write(`${kind === "info" ? "" : `[deep-research ${kind}] `}${message}\n`);
  }
  let own: Fetches | undefined;
  /** This main session's fetch record, restored from its active branch and published for its subagents. */
  function ownFetches(ctx: HostContext): Fetches {
    if (!own) {
      const saved = persistedKeys(ctx.sessionManager.getBranch());
      own = { keys: saved ?? new Set(), saved: saved?.size ?? 0, armed: saved !== undefined, turn: { skill: false, web: false, nudged: false } };
    }
    fetches.set(ctx.agent.id, own);
    return own;
  }
  /** A subagent's fetches belong to the main session it descends from. */
  function parentFetches(ctx: HostContext): Fetches | undefined {
    let main = mainOf.get(ctx.agent.id);
    if (main === undefined) {
      const parent = ctx.agent.parentId;
      main = parent === undefined ? undefined : fetches.has(parent) ? parent : mainOf.get(parent);
      if (main === undefined) return undefined;
      mainOf.set(ctx.agent.id, main);
    }
    return fetches.get(main);
  }
  /** Appends the unsaved fetch keys to the main session; even an empty entry marks the session as having loaded the skill. */
  function saveFetches(f: Fetches) {
    pi.appendEntry(FETCHED_ENTRY, { urls: [...f.keys].slice(f.saved) });
    f.saved = f.keys.size;
  }
  function recordFetches(event: ToolResult, ctx: HostContext) {
    const f = event.isError ? undefined : isMain(ctx) ? ownFetches(ctx) : parentFetches(ctx);
    if (!f) return;
    if (event.toolName === "web_search") f.turn.web = true;
    else if (event.toolName === "read" && typeof event.input.path === "string" && SKILL_PATH.test(event.input.path.trim())) {
      // Only the main agent's own read arms the check: its answer is the one checked.
      if (!isMain(ctx)) return;
      f.turn.skill = true;
      if (!f.armed) { f.armed = true; saveFetches(f); }
    } else for (const url of fetchedUrls(event.toolName, event.input, event.details)) {
      const key = urlKey(url);
      if (key === undefined) continue;
      f.turn.web = true;
      f.keys.add(key);
    }
  }
  /**
   * Ordinary research's only code-level check: once per user request, ask the agent to open or correct cited URLs the
   * session never fetched. Advisory: it never blocks an answer and never repeats.
   */
  function citationCheck(event: StopEvent, ctx: HostContext) {
    const f = ownFetches(ctx);
    if (!f.armed) return;
    if (f.saved < f.keys.size) saveFetches(f);
    const answer = event.last_assistant_message;
    if (f.turn.nudged || !(f.turn.skill || f.turn.web) || event.signal.aborted || answer?.stopReason === "aborted" || answer?.stopReason === "error" || ctx.hasPendingMessages()) return;
    const missing = unfetched(citedUrls(answerText(answer?.content)), f.keys);
    if (!missing.length) return;
    f.turn.nudged = true;
    return { continue: true, additionalContext: citationNudge(missing) };
  }
  /** A status line appears only for states that block tools until the user acts; a mission itself shows nothing. */
  function refresh(ctx: HostContext) {
    if (!isMain(ctx) || !ctx.hasUI) return;
    const l = load(ctx);
    ctx.ui.setStatus(STATUS_KEY, l.error !== undefined ? "Research ledger unreadable · /deep-research reset-ledger"
      : l.state.intake ? "Research intake open · /deep-research cancel abandons it" : undefined);
  }
  const pause = (ctx: HostContext, reason: string) => {
    const l = load(ctx);
    if (l.state?.mission?.phase === "active") {
      persist(lifecycleEvent(l.state, "pause", undefined, reason)); refresh(ctx);
      output(ctx, `Research paused: ${reason.trim().replace(/\.*$/, ".")} Evidence is saved. /deep-research resume continues; /deep-research export writes report.md.`, "warning");
    }
  };
  const activeMission = (ctx: HostContext) => { const m = load(ctx).state?.mission; return m?.phase === "active" ? m : undefined; };
  for (const name of ["session_start", "session_switch", "session_branch", "session_tree", "session_compact"] as const) pi.on(name, (_event, ctx) => {
    // A compaction keeps the branch; every other event may replace it, and with it what was fetched and saved.
    if (isMain(ctx) && name !== "session_compact") own = undefined;
    refresh(ctx);
  });

  pi.on("before_agent_start", (event, ctx) => {
    if (!isMain(ctx)) return;
    // A new user request gets its own citation check; continuations of one request do not fire this event.
    ownFetches(ctx).turn = { skill: false, web: false, nudged: false };
    const s = load(ctx).state;
    // External evidence is never interpolated into the system prompt.
    if (s?.intake) return { systemPrompt: [...event.systemPrompt, INTAKE_POLICY] };
    if (s?.mission?.phase === "active") return { systemPrompt: [...event.systemPrompt, systemPolicy(s.mission)] };
  });
  pi.on("session.compacting", (_event, ctx) => {
    if (!isMain(ctx)) return;
    const s = load(ctx).state;
    if (!s?.intake && s?.mission?.phase !== "active") return;
    return { context: ["OMP Deep Research state (intake or mission) is stored in custom session entries. Call deep_research(op='read') after compaction; do not reconstruct evidence from memory."] };
  });

  pi.on("tool_call", (event, ctx) => {
    if (!isMain(ctx)) {
      const bound = bindChild(ctx);
      if (!bound) return;
      const m = bound.entry.mission;
      if (m.id !== bound.missionId) return { block: true, reason: "The Deep Research mission that spawned you has ended; stop and return what you have." };
      const reason = childBlockedReason(m, event.toolName, event.input)
        ?? spendReason(m, Date.now(), bound.entry.pendingTokens, bound.entry.pendingCost);
      return reason ? { block: true, reason } : undefined;
    }
    flushChildUsage(ctx);
    const l = load(ctx);
    // Fail closed: if the ledger cannot be read, the research policy state is unknown.
    if (l.error !== undefined) return event.toolName === "deep_research" ? undefined
      : { block: true, reason: `Deep Research ledger unreadable (${l.error}). Ask the user to run /deep-research reset-ledger.` };
    const s = l.state; const m = s.mission;
    if (s.intake) {
      const reason = intakeBlockedReason(event.toolName, event.input);
      return reason ? { block: true, reason } : undefined;
    }
    if (!m || m.phase !== "active") return;
    const blocked = blockedReason(m, event.toolName, event.input, ctx.cwd);
    if (blocked) return { block: true, reason: blocked };
    // Parallel tool calls in one message reach this hook before the notes call executes, so a pending plan counts.
    if (event.toolName === "deep_research" && event.input.op === "notes") planningPasses.add(m.pass.id);
    if (!isAcquisition(event.toolName, event.input)) return;
    if (m.pass.toolCalls.length === 0 && !m.pass.planned && !planningPasses.has(m.pass.id)) return { block: true, reason: `Deep Research plan required. ${PLAN_GUIDANCE}` };
    if (m.pass.toolCalls.includes(event.toolCallId)) return;
    const exhausted = budgetReason(m);
    if (exhausted) return { block: true, reason: `${exhausted}. Use the recorded evidence to save an honest verdict; do not start new acquisition.` };
    const children = event.toolName === "task" ? taskItemCount(event.input) : 0;
    if (children && m.pass.children + children > m.maxChildren)
      return { block: true, reason: `Subagent budget: ${m.maxChildren - m.pass.children} of ${m.maxChildren} left this pass, ${children} requested. Spawn fewer scouts or explore yourself.` };
    persist(makeEvent(m.id, "tool_counted", { toolCallId: event.toolCallId, ...(children ? { children } : {}) }));
    refresh(ctx);
  });
  pi.on("tool_result", (event: ToolResult, ctx) => {
    recordFetches(event, ctx);
    if (!isMain(ctx) || !isAcquisition(event.toolName, event.input)) return;
    flushChildUsage(ctx);
    const m = activeMission(ctx);
    if (!m || !m.pass.toolCalls.includes(event.toolCallId) || m.receipts.some(r => r.id === event.toolCallId)) return;
    const receipt = buildReceipt(event, spec => ctx.models.resolve(spec), ctx.cwd);
    persist(makeEvent(m.id, "receipt_recorded", { receipt }));
    // A task call the host rejected (e.g. failed validation) or that spawned fewer agents than items must not keep
    // consuming --max-children. Without host-reported agents, a successful call keeps its charge.
    const unspawned = event.toolName === "task" && (event.isError || receipt.agents?.length) ? taskItemCount(event.input) - (receipt.agents?.length ?? 0) : 0;
    if (unspawned > 0) persist(makeEvent(m.id, "children_released", { toolCallId: event.toolCallId, children: unspawned }));
    refresh(ctx);
  });
  pi.on("message_end", (event, ctx) => {
    if (event.message.role !== "assistant") return;
    const { tokens, cost } = usageOf(event.message.usage);
    if (!tokens && !cost) return;
    if (!isMain(ctx)) {
      // Child usage is handed to the main instance; only it can append to the mission's session.
      const bound = bindChild(ctx);
      if (bound && bound.entry.mission.id === bound.missionId) { bound.entry.pendingTokens += tokens; bound.entry.pendingCost += cost; }
      return;
    }
    flushChildUsage(ctx);
    const m = activeMission(ctx);
    if (m) { persist(makeEvent(m.id, "usage_recorded", { source: "assistant", tokens, cost })); refresh(ctx); }
  });

  pi.on("agent_end", (event, ctx) => {
    if (!isMain(ctx) || event.willContinue) return;
    const last = [...event.messages].reverse().find(m => m.role === "assistant");
    if (last?.stopReason === "aborted" || last?.stopReason === "error") pause(ctx, `Agent stopped with ${last.stopReason}; explicit resume is required.`);
  });
  pi.on("session_stop", (event, ctx) => {
    if (!isMain(ctx)) return;
    flushChildUsage(ctx);
    const m = activeMission(ctx);
    if (!m) return citationCheck(event, ctx);
    if (event.signal.aborted || ["aborted", "error"].includes(event.last_assistant_message?.stopReason ?? "")) {
      pause(ctx, "Interrupted or failed; automatic continuation is disabled until explicit resume."); return;
    }
    if (ctx.hasPendingMessages()) return; // Never jump ahead of a queued user message.
    const exhausted = budgetReason(m);
    if (exhausted || m.pass.continuations >= m.maxContinuations) {
      pause(ctx, exhausted ?? "Continuation budget exhausted before a verdict was saved.");
      return;
    }
    const stopId = `${event.session_id}:${m.pass.id}:${event.turn_id}`;
    if (m.pass.stopIds.includes(stopId)) return;
    persist(makeEvent(m.id, "continuation_requested", { stopId }));
    refresh(ctx);
    const last = m.pass.continuations + 1 >= m.maxContinuations;
    return { continue: true, additionalContext: last
      ? "Final Deep Research continuation for this pass: read the durable mission and save a best-effort verdict NOW. Use inconclusive with caveats when evidence is insufficient. Do not launch new searches or experiments."
      : `Deep Research has no verdict for this active pass. Read the durable mission with deep_research and assess sufficiency before acquiring anything else. ${SUFFICIENCY_POLICY} Persist the resulting structured verdict within the remaining budget. Never fabricate sources or continue after cancellation.` };
  });

  pi.registerTool({
    name: "deep_research", label: "Deep Research", loadMode: "essential", approval: "write",
    description: "Operate a Deep Research mission: the audited mode (evidence ledger, budgets, verdict) that exists only after the user's /deep-research command. A research request in plain language needs no mission: research it directly and never call this tool for it. op='start' only completes an intake that command opened, with objective/mode/constraints/deliverables. Read summary/full/receipts/runs and research briefs; record receipt-backed evidence, runs, notes, critics and verdicts; export only when requested. Budgets, execution permission and critic configuration come only from the user, as do pause/resume/cancel/clear and changes to an existing mission's mode. Never replace active or paused work. No network or code execution occurs inside this tool. Protocol: skill://deep-research/mission.md.",
    parameters: toolSchema(pi.zod),
    async execute(toolCallId, input, signal, _onUpdate, ctx) {
      try {
        if (signal?.aborted) throw new ResearchError("Cancelled before research operation; no change was saved");
        if (!isMain(ctx)) throw new ResearchError("Only the main session owns research state; return your findings to the parent instead");
        const s = state(ctx);
        const raw = object(input);
        const prepared = prepareOperation(s, raw, toolCallId, modelId(ctx), ctx.cwd);
        // Persist before returning success. If persistence throws, the caller sees an error.
        if (prepared.event) persist(prepared.event);
        const m = raw.op === "start" && prepared.event ? state(ctx).mission! : undefined;
        const verdict = raw.op === "verdict" && prepared.event ? state(ctx).mission!.verdicts.at(-1)! : undefined;
        // A mission started mid-turn has not seen the mission system policy yet; return it with the start result.
        const result = raw.op === "export" ? exportReport(s, ctx.cwd)
          : m ? { ...object(prepared.result),
            next: ["Mission started.", PROTOCOL_GUIDANCE, PLAN_GUIDANCE, "Continue in this turn: research it now within its budgets and finish with a verdict.", executionGuidance(m)].filter(Boolean).join(" "), policy: systemPolicy(m) }
          : verdict ? { ...object(prepared.result),
            next: "Verdict saved. Now answer the user in chat: the disposition and confidence, each finding with its evidence IDs and sources, and every caveat. Mention that /deep-research export writes report.md locally." +
              (verdict.disposition === "inconclusive" ? " The mission is paused; /deep-research resume starts a follow-up pass." : "") }
          : raw.op === "read" && (raw.view === undefined || raw.view === "summary") && s.mission?.phase === "active" && s.mission.pass.toolCalls.length === 0
            ? { ...object(prepared.result), next: PLAN_GUIDANCE }
          : prepared.result;
        refresh(ctx);
        return { content: [{ type: "text", text: JSON.stringify(result, null, 2) }], details: { result } };
      } catch (error) {
        return { content: [{ type: "text", text: messageOf(error) }], details: { error: messageOf(error) }, isError: true };
      }
    },
  });
  /** Resolves the operator's critic selector to the host's canonical `provider/id`; never substitutes. */
  function resolveCritic(ctx: HostContext, settings: MissionSettings) {
    if (!settings.criticModel) return;
    const model = ctx.models.resolve(settings.criticModel);
    if (!model) throw new ResearchError(`Configured critic is unavailable: ${settings.criticModel}. No model substitution was made.`);
    settings.criticModel = `${model.provider}/${model.id}`;
    if (settings.criticModel === modelId(ctx)) throw new ResearchError("Select a critic model distinct from the main research model");
  }
  pi.registerCommand("deep-research", {
    description: "Audited research mission (ledger, budgets, verdict); plain-language research needs no command. intake, spec, harness, status, runs, mode, allow, deny, pause, resume, cancel, clear, export",
    async handler(args, ctx) {
      try {
        if (!isMain(ctx)) throw new ResearchError("Start research in the main OMP session");
        const command = parseCommand(args, modelId(ctx));
        if (command.op === "help") { output(ctx, HELP); return; }
        if (command.op === "reset-ledger") {
          const l = load(ctx);
          if (l.state?.intake || (l.state?.mission && ["active", "paused"].includes(l.state.mission.phase)))
            throw new ResearchError("The ledger is readable and has open work; use cancel or clear instead of reset-ledger");
          persist(resetEvent(l.error ?? "Operator reset")); refresh(ctx); output(ctx, "Research ledger reset. Earlier events stay in the session history but are no longer replayed."); return;
        }
        if (command.op === "status") { output(ctx, statusText(state(ctx))); return; }
        if (command.op === "runs") {
          const m = state(ctx).mission;
          if (!m) throw new ResearchError("No mission");
          output(ctx, runTable(m, 40).join("\n")); return;
        }
        if (command.op === "export") { const { directory } = exportReport(state(ctx), ctx.cwd); output(ctx, `Report written to ${directory}/report.md (also mission.json and ledger.jsonl).`); return; }
        if (command.op === "mode") {
          persist(modeEvent(state(ctx), command.mode)); refresh(ctx);
          output(ctx, `Mission mode set to ${command.mode}. Existing evidence is kept; new evidence and tools follow the new mode.`); return;
        }
        if (command.op === "allow" || command.op === "deny") {
          const permission = command.op === "allow" ? command.permission : "deny";
          persist(executionEvent(state(ctx), permission)); refresh(ctx);
          output(ctx, permission === "deny"
            ? "Execution permission revoked. Future active-research harness writes and bash/eval calls are blocked; already-running commands are not stopped."
            : permission === "harness"
              ? "Harness permission enabled; unrestricted exec revoked. Only writing ./autoresearch.sh and running `bash autoresearch.sh` are allowed. The harness is arbitrary code, not an OS sandbox."
              : "Exec permission enabled: bash/eval can modify your machine. This is not an OS sandbox.", permission === "deny" ? "info" : "warning");
          output(ctx, "Existing evidence, phase and budgets are kept. If paused, use /deep-research resume to continue."); return;
        }
        if (["pause", "cancel", "clear"].includes(command.op)) {
          const before = state(ctx);
          const busy = before.intake !== undefined || before.mission?.phase === "active";
          persist(lifecycleEvent(before, command.op as "pause" | "cancel" | "clear"));
          if (busy) ctx.abort();
          refresh(ctx); output(ctx, `Research ${command.op} saved. Session ledger retained.`); return;
        }
        const runsTurn = command.op === "start" || command.op === "spec" || command.op === "intake" || command.op === "resume";
        // OMP 18.6.1 print mode queues a command's follow-up turn but exits without running it (and never flushes the session).
        if (runsTurn && (ctx.mode === "print" || ctx.mode === "json"))
          throw new ResearchError("omp -p cannot run a mission started by a command; use interactive omp or `omp --mode rpc --no-ui` (send the command as a prompt and wait for session_settled)");
        if (command.op === "intake" && !ctx.hasUI) throw new ResearchError("An intake needs an interactive UI to ask clarifying questions; headless runs must use --mode or --spec");
        await ctx.waitForIdle();
        if (command.op === "start" || command.op === "intake" || command.op === "spec") {
          const settings = command.op === "start" ? command.config : command.settings;
          resolveCritic(ctx, settings);
          if (command.op === "spec") {
            const path = resolvePath(ctx.cwd, command.path);
            let text: string;
            try { text = readFileSync(path, "utf8"); } catch (e) { throw new ResearchError(`Cannot read spec ${command.path}: ${messageOf(e)}`); }
            const config = specConfig(parseSpec(text, command.path), command.settings, { path, sha256: createHash("sha256").update(text).digest("hex") }, command.mode);
            persist(startEvent(state(ctx), config));
          } else persist(command.op === "start" ? startEvent(state(ctx), command.config) : intakeEvent(state(ctx), command.draft, command.settings));
          if (settings.allowExec) output(ctx, "Execution enabled by --allow-exec: bash/eval can modify your machine. This is not an OS sandbox.", "warning");
          else if (settings.allowHarness) output(ctx, "Harness enabled by --harness: the agent may write and run ./autoresearch.sh, which is arbitrary code. This is not an OS sandbox.", "warning");
        } else if (command.op === "resume") persist(lifecycleEvent(state(ctx), "resume"));
        refresh(ctx);
        const mission = state(ctx).mission;
        const guidance = command.op !== "intake" && mission ? executionGuidance(mission) : undefined;
        if (guidance) output(ctx, "Execution is off: this mission only reads. If experiments are needed, /deep-research allow harness (only ./autoresearch.sh) or allow exec (any bash/eval) turns it on.");
        // Queued behind the command; interactive and RPC hosts run it once the command returns.
        await pi.sendUserMessage(command.op === "intake"
          ? `A Deep Research intake is open. Draft objective from the user: ${JSON.stringify(command.draft || "(none)")}. ${PROTOCOL_GUIDANCE} Settle the objective, constraints, deliverables and the mission mode (web, data or mixed) from the request and tell the user your reading in a sentence; ask one question only if its answer would change what is researched. Then call deep_research(op='start') and, once it succeeds, carry out the research immediately in the same turn.`
          : `Run the active OMP Deep Research mission. ${PROTOCOL_GUIDANCE} First call deep_research(op='read') for its explicit objective, mode, constraints and remaining budgets. ` + PLAN_GUIDANCE + " Identify mandatory questions and inspect relevant authoritative sources. Follow the adaptive scout-allocation policy: choose zero, one or multiple scouts for unresolved source-discovery work, merge overlapping lanes, and use cheap direct source checks when appropriate; independent question count alone does not justify fan-out. Assess task-dependent sufficiency before additional acquisition; inspect actual sources, record evidence receipts, and finish with an honest structured verdict. " +
            "Never modify product code or OMP's existing goal. Respect interruption. A conclusive or inconclusive verdict ends this pass. " + (guidance ?? ""), { attribution: "agent" });
      } catch (error) {
        output(ctx, messageOf(error), "error");
      }
    },
  });
}
