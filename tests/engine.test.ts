import test from "node:test";
import assert from "node:assert/strict";
import { budgetReason, DEFAULT_SETTINGS, ENTRY_TYPE, intakeEvent, lifecycleEvent, makeEvent, modeEvent, resetEvent, restore, startEvent } from "../src/engine.ts";
import { blockedReason } from "../src/policy.ts";
import { buildReceipt } from "../src/receipts.ts";
import type { ToolResult } from "../src/host.ts";
import { object } from "../src/validation.ts";
import { Ledger, NOW, VERDICT } from "./helpers.ts";

test("creates an explicit bounded mission whose clock has not started", () => {
  const l = new Ledger(); const m = l.start();
  assert.equal(m.phase, "active"); assert.equal(m.mode, "web");
  assert.equal(m.pass.deadlineAt, undefined);
  assert.equal(budgetReason(m, Date.parse(NOW) + 24 * 3_600_000), undefined);
});
test("the pass clock starts at the first counted acquisition, restarts with a resumed pass, and recorded deadlines still bind", () => {
  const l = new Ledger(); l.start();
  // 19 minutes pass before the first source: a slow answer to a question costs the pass nothing.
  l.add(makeEvent(l.state().mission!.id, "tool_counted", { toolCallId: "a" }, "2026-10-06T00:19:00.000Z"));
  l.add(makeEvent(l.state().mission!.id, "tool_counted", { toolCallId: "b" }, "2026-10-06T00:30:00.000Z"));
  assert.equal(l.state().mission!.pass.deadlineAt, "2026-10-06T00:39:00.000Z");
  assert.equal(budgetReason(l.state().mission!, Date.parse("2026-10-06T00:38:59.000Z")), undefined);
  assert.match(budgetReason(l.state().mission!, Date.parse("2026-10-06T00:39:00.000Z"))!, /wall-clock/);
  l.add(lifecycleEvent(l.state(), "pause", NOW)); l.add(lifecycleEvent(l.state(), "resume", NOW));
  assert.equal(l.state().mission!.pass.deadlineAt, undefined);
  // A ledger written before the clock moved carries the deadline from creation.
  const recorded = new Ledger();
  const created = startEvent(recorded.state(), { ...structuredClone(DEFAULT_SETTINGS), mode: "web", objective: "Recorded by an earlier version" }, NOW);
  const data = object(created.data);
  recorded.add({ ...created, data: { ...data, pass: { ...object(data.pass), deadlineAt: "2026-10-06T00:20:00.000Z" } } });
  assert.match(budgetReason(recorded.state().mission!, Date.parse(NOW) + 21 * 60_000)!, /wall-clock/);
  recorded.add(makeEvent(recorded.state().mission!.id, "tool_counted", { toolCallId: "late" }, "2026-10-06T00:10:00.000Z"));
  assert.equal(recorded.state().mission!.pass.deadlineAt, "2026-10-06T00:20:00.000Z");
});
test("rejects invalid config", () => {
  for (const override of [{ mode: "invalid" }, { mode: undefined }, { maxContinuations: 9 }, { maxToolCalls: 0 }, { maxMinutes: NaN }]) {
    const l = new Ledger(); assert.throws(() => l.start(override as never));
  }
});
test("does not replace active or paused missions", () => {
  const l = new Ledger(); l.start(); assert.throws(() => l.start(), /open mission/);
  l.add(lifecycleEvent(l.state(), "pause", NOW)); assert.throws(() => l.start(), /open mission/);
});
test("a ledger written before 0.8.0 still replays: settings and events of removed features are skipped", () => {
  const l = new Ledger();
  const created = startEvent(l.state(), { ...structuredClone(DEFAULT_SETTINGS), mode: "mixed", objective: "Recorded by 0.7.1" }, NOW);
  const data = object(created.data);
  l.add({ ...created, data: { ...data, config: { ...object(data.config), allowExec: true, allowHarness: false, criticModel: "test/critic", primaryModel: "test/main",
    metric: { name: "ms", direction: "lower" }, spec: { path: "/plan.md", sha256: "a".repeat(64) } } } });
  const id = l.state().mission!.id;
  l.evidence();
  const retired = [["execution_set", { permission: "exec" }], ["segment_started", { segment: { index: 1 } }], ["run_logged", { run: { id: "R1" } }],
    ["run_flagged", { runId: "R1", reason: "Warm cache" }], ["critic_recorded", { critic: { id: "C1" } }]] as const;
  for (const [type, payload] of retired) l.entries.push({ type: "custom", customType: ENTRY_TYPE, data: { ...makeEvent(id, "notes_updated", payload, NOW), type } });
  const m = l.state().mission!;
  assert.equal(m.mode, "mixed"); assert.equal(m.evidence.length, 1);
  assert.deepEqual(Object.keys(m).filter(key => /allow|critic|metric|spec|runs|segments|primaryModel/i.test(key)), []);
  assert.deepEqual(l.state().events.map(e => e.type), ["mission_created", "receipt_recorded", "evidence_added"]);
  assert.throws(() => l.evidence({ source: "experiment", claim: "Measured" }), /evidence\.source must be one of: web, file, listing/);
  for (const op of ["run", "segment", "flag_run", "critic"]) assert.throws(() => l.op({ op }), /op must be one of/);
  for (const view of ["runs", "critic", "iterate"]) assert.throws(() => l.op({ op: "read", view }), /view must be one of/);
  // The recorded exec consent grants nothing.
  for (const tool of ["bash", "eval", "write"]) assert.ok(blockedReason(m, tool, { command: "bash autoresearch.sh", path: "autoresearch.sh" }), tool);
  l.op({ op: "verdict", verdict: VERDICT }); assert.equal(l.state().mission!.phase, "completed");
});
test("replays only custom entries in the selected branch", () => {
  const l = new Ledger(); l.start(); const branch = [...l.entries]; l.evidence();
  assert.equal(restore(branch).mission!.evidence.length, 0);
  assert.equal(l.state().mission!.evidence.length, 1);
  assert.equal(restore([{ type: "custom", customType: "unrelated", data: {} }]).mission, undefined);
});
test("duplicate event ids are replayed once", () => {
  const l = new Ledger(); l.start(); l.evidence(); const last = l.entries.at(-1)!;
  l.entries.push(last); assert.equal(l.state().mission!.evidence.length, 1);
});
test("unknown ledger versions and malformed events fail closed", () => {
  assert.throws(() => restore([{ type: "custom", customType: ENTRY_TYPE, data: { schemaVersion: 2 } }]), /Unsupported/);
  assert.throws(() => restore([{ type: "custom", customType: ENTRY_TYPE, data: null }]), /object/);
  assert.throws(() => restore([{ type: "custom", customType: ENTRY_TYPE, data: { ...makeEvent("m", "notes_updated", {}, NOW), type: "from_a_newer_version" } }]), /event\.type must be one of/);
});
test("cross-mission reordered events fail closed", () => {
  const l = new Ledger(); l.start(); l.add(makeEvent("wrong-mission", "notes_updated", { notes: "wrong" }, NOW));
  assert.throws(() => l.state(), /ordering/);
});
test("evidence requires an observed source receipt", () => {
  const l = new Ledger(); l.start(); assert.throws(() => l.evidence({ receiptId: "invented" }), /Unknown source receipt/);
});
test("deduplicates the same canonical source and normalized claim", () => {
  const l = new Ledger(); l.start(); l.evidence({ locator: "https://example.org/paper?utm_source=x#section" });
  const result = l.evidence({ claim: "Approach   A supports X" }) as { duplicate: boolean };
  assert.equal(result.duplicate, true); assert.equal(l.state().mission!.evidence.length, 1);
});
test("opposing stances are retained rather than deduplicated", () => {
  const l = new Ledger(); l.start(); l.evidence(); l.evidence({ stance: "contradicts" });
  assert.equal(l.state().mission!.evidence.length, 2);
});
test("mode gates reject mismatched evidence", () => {
  const web = new Ledger(); web.start(); assert.throws(() => web.evidence({ source: "file" }), /Web missions record every source as "web"/);
  const data = new Ledger(); data.start({ mode: "data" }); assert.throws(() => data.evidence(), /Data missions cannot record web evidence/);
});
test("a failed fetch cannot support source contents", () => {
  const l = new Ledger(); l.start(); const r = l.receipt({ isError: true });
  assert.throws(() => l.evidence({ receiptId: r.id }), /failed fetch/);
});
test("file evidence must come from reading the cited files, never from a scout report", () => {
  const l = new Ledger(); l.start({ mode: "data" });
  const file = (receipt: { id: string }, locator: string) => l.op({ op: "evidence", evidence: { source: "file", title: "t", claim: `c ${locator}`, summary: "s", locator, receiptId: receipt.id, stance: "supports" } });
  const scout = l.receipt({ tool: "read", files: [], opened: ["agent://FirmwareWakePipeline"] });
  assert.throws(() => file(scout, "firmware/audio_i2s.c:1429-1444"), /scout reports/);
  assert.throws(() => file(l.receipt({ tool: "task" }), "firmware/audio_i2s.c"), /scout reports/);
  const log = l.receipt({ tool: "read", files: [{ path: "/repo/docs/validation-log.md", lines: [[125, 190]] }] });
  assert.throws(() => file(log, "bridge/session_fsm.py:780-829"), /returned no content of \/repo\/bridge\/session_fsm\.py/);
  file(log, "docs/validation-log.md:130-133");
  const grep = l.receipt({ tool: "grep", files: [{ path: "/repo/firmware/main/wake.cc", lines: [[7, 12], [88, 88]] }, { path: "/repo/firmware/main/nvs_cfg.c", lines: [[4, 4]] }] });
  file(grep, "firmware/main/wake.cc:8-11,88; firmware/main/nvs_cfg.c:4");
  assert.throws(() => file(grep, "firmware/main/wake.cc:8; bridge/x.py:2"), /bridge\/x\.py/);
  assert.equal(l.state().mission!.evidence.length, 2);
});
test("file evidence cites only lines the receipt showed; a bare file needs the whole file", () => {
  const l = new Ledger(); l.start({ mode: "data" });
  const file = (receipt: { id: string }, locator: string) => l.op({ op: "evidence", evidence: { source: "file", title: "t", claim: `c ${locator}`, summary: "s", locator, receiptId: receipt.id, stance: "supports" } });
  const partial = l.receipt({ tool: "read", files: [{ path: "/repo/a.ts", lines: [[1, 50], [80, 90]] }] });
  assert.throws(() => file(partial, "a.ts"), /did not show all of \/repo\/a\.ts \(it showed only lines 1-50,80-90\)/);
  assert.throws(() => file(partial, "a.ts:45-60"), /did not show \/repo\/a\.ts:45-60/);
  assert.throws(() => file(partial, "a.ts:10,55"), /did not show \/repo\/a\.ts:55-55/);
  file(partial, "a.ts:10-20,85"); file(partial, "a.ts#L40-L50");
  assert.throws(() => file(l.receipt({ tool: "read", files: [{ path: "/repo/b.ts" }] }), "b.ts:3"), /host did not report which lines/);
  const whole = l.receipt({ tool: "read", files: [{ path: "/repo/c.ts", lines: [[1, 9]], complete: true }] });
  file(whole, "c.ts"); file(whole, "c.ts:2-4"); file(whole, "c.ts:1-9");
  // A complete read vouches for the whole file, never for line numbers it did not show.
  assert.throws(() => file(whole, "c.ts:999-1000"), /did not show \/repo\/c\.ts:999-1000 \(it showed only lines 1-9\)/);
  assert.throws(() => file(whole, "c.ts:9-10"), /did not show \/repo\/c\.ts:9-10/);
  assert.throws(() => file(whole, "c.ts:9-5"), /Invalid line range/);
  const pdf = l.receipt({ tool: "read", files: [{ path: "/repo/paper.pdf", complete: true }] });
  file(pdf, "paper.pdf");
  assert.throws(() => file(pdf, "paper.pdf:3"), /cite the file without a range/);
});
test("listing evidence records existence from a glob/find listing, never with line ranges", () => {
  const l = new Ledger(); l.start({ mode: "data" });
  const listing = (receipt: { id: string }, locator: string) => l.op({ op: "evidence", evidence: { source: "listing", title: "t", claim: `exists ${locator}`, summary: "s", locator, receiptId: receipt.id, stance: "context" } });
  const glob = l.receipt({ tool: "glob", listed: ["/repo/tests/a.test.ts", "/repo/tests/fixtures"] });
  listing(glob, "tests/a.test.ts; tests/fixtures/");
  listing(glob, "tests/, tests/fixtures");
  assert.throws(() => listing(glob, "tests/b.test.ts"), /did not list \/repo\/tests\/b\.test\.ts/);
  assert.throws(() => listing(glob, "test"), /did not list \/repo\/test$/);
  assert.throws(() => listing(glob, "tests/a.test.ts:3"), /paths only/);
  assert.throws(() => listing(l.receipt({ tool: "web_search" }), "tests/a.test.ts"), /glob\/find receipt/);
  listing(l.receipt({ tool: "grep", files: [{ path: "/repo/src/x.ts", lines: [[3, 3]] }] }), "src/x.ts");
  const web = new Ledger(); web.start();
  assert.throws(() => web.op({ op: "evidence", evidence: { source: "listing", title: "t", claim: "c", summary: "s", locator: "a.ts", receiptId: web.receipt({ tool: "glob", listed: ["/repo/a.ts"] }).id, stance: "context" } }), /not allowed in web mode/);
});
test("rejects javascript URLs and embedded credentials", () => {
  for (const locator of ["javascript:alert(1)", "https://user:password@example.org/"]) {
    const l = new Ledger(); l.start(); assert.throws(() => l.evidence({ locator }), /HTTP/);
  }
});
test("request ids make writes idempotent", () => {
  const l = new Ledger(); l.start(); const input = { op: "notes", notes: "Test next hypothesis", requestId: "stable-key" };
  l.op(input); const count = l.entries.length; const r = l.op(input) as { duplicate: boolean };
  assert.equal(r.duplicate, true); assert.equal(l.entries.length, count);
  assert.throws(() => l.op({ ...input, notes: "Different" }), /different input/);
});
test("conclusive verdict requires evidence-linked findings", () => {
  const l = new Ledger(); l.start(); assert.throws(() => l.op({ op: "verdict", verdict: VERDICT }), /Unknown evidence/);
  l.evidence(); assert.throws(() => l.op({ op: "verdict", verdict: { ...VERDICT, findings: [] } }), /cited findings/);
  assert.throws(() => l.op({ op: "verdict", verdict: { ...VERDICT, findings: [{ claim: "x", evidenceIds: [] }] } }), /at least one/);
});
test("verdict replay remains idempotent after mission completion", () => {
  const l = new Ledger(); l.start(); l.evidence();
  const input = { op: "verdict", requestId: "final-v1", verdict: VERDICT };
  l.op(input); assert.equal(l.state().mission!.phase, "completed");
  assert.equal((l.op(input) as { duplicate: boolean }).duplicate, true);
  assert.equal(l.state().mission!.verdicts.length, 1);
  assert.throws(() => l.op({ op: "notes", notes: "post-completion" }), /completed/);
});
test("inconclusive needs caveats and remains resumable", () => {
  const l = new Ledger(); l.start();
  const verdict = { disposition: "inconclusive", confidence: "low", summary: "No accessible evidence", findings: [], caveats: [] as string[] };
  assert.throws(() => l.op({ op: "verdict", verdict }), /limitations/);
  l.op({ op: "verdict", verdict: { ...verdict, caveats: ["Source access unavailable"] } });
  const oldPass = l.state().mission!.pass.id;
  assert.equal(l.state().mission!.phase, "paused");
  l.add(lifecycleEvent(l.state(), "resume", NOW));
  assert.equal(l.state().mission!.phase, "active"); assert.notEqual(l.state().mission!.pass.id, oldPass);
  assert.equal(l.state().mission!.verdicts.length, 1);
});
test("clear retires current mission without deleting ledger", () => {
  const l = new Ledger(); l.start(); l.evidence(); const count = l.entries.length;
  l.add(lifecycleEvent(l.state(), "clear", NOW));
  assert.equal(l.state().mission, undefined); assert.equal(l.entries.length, count + 1);
  l.start(); assert.equal(l.state().mission!.evidence.length, 0);
});
test("completed missions can be replaced, not resumed or cancelled", () => {
  const l = new Ledger(); l.start(); l.evidence(); l.op({ op: "verdict", verdict: VERDICT });
  assert.throws(() => l.add(lifecycleEvent(l.state(), "resume", NOW)), /paused/);
  assert.throws(() => l.add(lifecycleEvent(l.state(), "cancel", NOW)), /completed/);
  l.start(); assert.equal(l.state().mission!.phase, "active");
});
// Review regressions: host-shaped tool results go through buildReceipt, so these pin the receipt → evidence contract.
const hostReceipt = (l: Ledger, event: Omit<ToolResult, "isError" | "toolCallId">) =>
  l.receipt(buildReceipt({ ...event, toolCallId: `host-${++l.serial}`, isError: false }, "/repo", NOW));
test("R1: a link inside a page is not a read of the linked page; a host-observed redirect is", () => {
  const l = new Ledger(); l.start();
  const page = hostReceipt(l, { toolName: "read", input: { path: "https://a.example/doc" }, details: { kind: "url", url: "https://a.example/doc", finalUrl: "https://a.example/doc/v2" },
    content: [{ type: "text", text: "URL: https://a.example/doc/v2\n\nSee https://b.example/paper for details" }] });
  assert.throws(() => l.evidence({ locator: "https://b.example/paper", receiptId: page.id }), /did not open that URL/);
  l.evidence({ locator: "https://a.example/doc/v2", receiptId: page.id }); l.evidence({ locator: "https://a.example/doc", receiptId: page.id, claim: "Other" });
  assert.equal(l.state().mission!.evidence.length, 2);
});
test("R2: a search scope without returned matches backs no file evidence", () => {
  const l = new Ledger(); l.start({ mode: "data" });
  const file = (receiptId: string, locator: string) => l.op({ op: "evidence", evidence: { source: "file", title: "t", claim: `c ${locator}`, summary: "s", locator, receiptId, stance: "supports" } });
  const miss = hostReceipt(l, { toolName: "grep", input: { path: "src", pattern: "NO_SUCH_MATCH" }, details: { cwd: "/repo", files: [], matchCount: 0 }, content: [{ type: "text", text: "No matches found" }] });
  assert.throws(() => file(miss.id, "src/unread.ts:10-20"), /returned matches/);
  const hit = hostReceipt(l, { toolName: "grep", input: { path: "src", pattern: "x" }, details: { cwd: "/repo", files: ["src/a.ts"], matchCount: 1, displayContent: "# src/\n## a.ts#1A2B\n 2│ctx\n*3│x" }, content: [{ type: "text", text: "# src/a.ts\n3:x" }] });
  assert.throws(() => file(hit.id, "src/unread.ts:10-20"), /returned no content of \/repo\/src\/unread\.ts/);
  file(hit.id, "src/a.ts:2-3");
  assert.throws(() => file(hit.id, "src/a.ts:3-9"), /did not show \/repo\/src\/a\.ts:3-9 \(it showed only lines 2-3\)/);
  assert.throws(() => file(hit.id, "src/a.ts"), /did not show all of/);
  const dir = hostReceipt(l, { toolName: "read", input: { path: "src" }, details: { resolvedPath: "/repo/src", isDirectory: true }, content: [{ type: "text", text: "a.ts\nunread.ts" }] });
  assert.throws(() => file(dir.id, "src/unread.ts"), /returned matches/);
  const listed = hostReceipt(l, { toolName: "glob", input: { path: "src/*.ts" }, details: { files: ["src/unread.ts"] }, content: [{ type: "text", text: "src/unread.ts" }] });
  assert.throws(() => file(listed.id, "src/unread.ts"), /glob\/find file lists/);
});
test("source receipts are paginated newest-first", () => {
  const l = new Ledger(); l.start(); for (let i = 0; i < 15; i++) l.receipt();
  const p = l.op({ op: "read", view: "receipts" }) as { receipts: unknown[]; nextOffset: number; total: number };
  assert.equal(p.receipts.length, 12); assert.equal(p.nextOffset, 12); assert.equal(p.total, 15);
});
test("budgets stop new acquisition but do not erase state", () => {
  const l = new Ledger(); l.start({ maxToolCalls: 1, maxTokens: 5000, maxCost: 0.5 });
  assert.equal(budgetReason(l.state().mission!, Date.parse(NOW)), undefined);
  l.add(makeEvent(l.state().mission!.id, "usage_recorded", { tokens: 4000, cost: 0.6 }, NOW));
  assert.match(budgetReason(l.state().mission!, Date.parse(NOW))!, /cost budget/);
  l.add(makeEvent(l.state().mission!.id, "usage_recorded", { tokens: 1000, cost: 0 }, NOW));
  assert.match(budgetReason(l.state().mission!, Date.parse(NOW))!, /token budget/);
  l.add(makeEvent(l.state().mission!.id, "tool_counted", { toolCallId: "x" }, NOW));
  assert.match(budgetReason(l.state().mission!, Date.parse(NOW))!, /tool budget/);
  assert.match(budgetReason(l.state().mission!, Date.parse(NOW) + 21 * 60_000)!, /wall-clock/);
  l.add(lifecycleEvent(l.state(), "pause", NOW)); l.add(lifecycleEvent(l.state(), "resume", NOW));
  assert.equal(budgetReason(l.state().mission!, Date.parse(NOW)), undefined);
});
test("a conclusive verdict must confront contradicting evidence", () => {
  const l = new Ledger(); l.start(); l.evidence(); l.evidence({ claim: "B outperforms A", stance: "contradicts" });
  assert.throws(() => l.op({ op: "verdict", verdict: VERDICT }), /Contradicting evidence E2/);
  assert.throws(() => l.op({ op: "verdict", verdict: { ...VERDICT, caveats: ["E22 is unrelated"] } }), /E2/);
  l.op({ op: "verdict", verdict: { ...VERDICT, caveats: ["E2 measured a different workload"] } });
  assert.equal(l.state().mission!.phase, "completed");
});
test("mode changes are operator events that keep evidence", () => {
  const l = new Ledger(); l.start({ mode: "mixed" }); l.evidence();
  assert.throws(() => modeEvent(l.state(), "mixed", NOW), /already/);
  l.add(modeEvent(l.state(), "data", NOW));
  const m = l.state().mission!; assert.equal(m.mode, "data"); assert.equal(m.evidence.length, 1);
  assert.throws(() => l.evidence({ claim: "Another web fact" }), /Data missions cannot record web evidence/);
  l.op({ op: "verdict", verdict: VERDICT });
  assert.throws(() => modeEvent(l.state(), "web", NOW), /only an open mission/);
});
test("ledger reset retires unreadable history without deleting it", () => {
  const l = new Ledger(); l.start(); l.entries.push({ type: "custom", customType: ENTRY_TYPE, data: { schemaVersion: 99 } });
  assert.throws(() => l.state(), /Unsupported/);
  l.add(resetEvent("operator", NOW)); assert.equal(l.state().mission, undefined);
  assert.equal(l.start().phase, "active");
});

test("search snippets cannot substitute for an opened web source", () => {
  const l = new Ledger(); l.start(); const r = l.receipt({ tool: "web_search" });
  assert.throws(() => l.evidence({ receiptId: r.id }), /Read that exact URL/);
});
test("a real receipt cannot be used to invent an unrelated web locator", () => {
  const l = new Ledger(); l.start();
  assert.throws(() => l.evidence({ locator: "https://unobserved.example.org/fiction" }), /did not open that URL/);
});

const MISSION = { objective: "Which approach is faster on our workload?", mode: "data", constraints: ["Use the existing benchmark only"], deliverables: ["Ranked comparison"] };
test("intake creates no mission; start applies operator settings the tool cannot change", () => {
  const l = new Ledger();
  l.add(intakeEvent(l.state(), "compare approaches", { ...structuredClone(DEFAULT_SETTINGS), maxToolCalls: 7 }, NOW));
  assert.equal(l.state().mission, undefined); assert.equal(l.state().intake!.draft, "compare approaches");
  assert.throws(() => l.op({ op: "notes", notes: "early" }), /Intake is pending/);
  const input = { op: "start", maxToolCalls: 999, mission: { ...MISSION, maxToolCalls: 999, maxChildren: 32, maxContinuations: 8, maxMinutes: 240, maxTokens: 1000000, maxCost: 1000 } };
  l.op(input, "start-1");
  const m = l.state().mission!;
  assert.equal(l.state().intake, undefined); assert.equal(m.mode, "data"); assert.equal(m.maxToolCalls, 7);
  assert.equal(m.maxChildren, DEFAULT_SETTINGS.maxChildren); assert.equal(m.maxContinuations, DEFAULT_SETTINGS.maxContinuations);
  assert.equal(m.maxMinutes, DEFAULT_SETTINGS.maxMinutes); assert.equal(m.maxTokens, undefined); assert.equal(m.maxCost, undefined);
  assert.deepEqual(m.constraints, [...DEFAULT_SETTINGS.constraints, "Use the existing benchmark only"]);
  assert.deepEqual(m.deliverables, [...DEFAULT_SETTINGS.deliverables, ...MISSION.deliverables]);
  assert.equal((l.op(input, "start-1") as { duplicate: boolean }).duplicate, true);
  assert.equal(l.state().events.filter(e => e.type === "mission_created").length, 1);
  assert.throws(() => l.op({ ...input, mission: { ...input.mission, objective: "Different question" } }, "start-1"), /different input/);
  assert.throws(() => l.op({ op: "start", mission: MISSION }, "start-2"), /open mission exists/);
});
test("the tool alone cannot open a mission: start needs an intake the user's command opened", () => {
  const l = new Ledger();
  assert.throws(() => l.op({ op: "start", mission: MISSION }, "plain-request"), /only after the user's \/deep-research command/);
  assert.equal(l.state().mission, undefined); assert.equal(l.entries.length, 0);
  const m = l.start();
  for (const phase of ["active", "paused"] as const) {
    if (phase === "paused") l.add(lifecycleEvent(l.state(), "pause", NOW));
    assert.throws(() => l.op({ op: "start", mission: MISSION }), /open mission exists/);
    assert.equal(l.state().mission!.id, m.id); assert.equal(l.state().mission!.phase, phase);
  }
  l.add(lifecycleEvent(l.state(), "cancel", NOW));
  assert.throws(() => l.op({ op: "start", mission: MISSION }), /only after the user's \/deep-research command/);
  assert.equal(l.state().mission!.id, m.id);
});
test("a new mission does not inherit a cancelled mission's budgets", () => {
  const l = new Ledger();
  l.start({ mode: "data", maxToolCalls: 7 });
  l.add(lifecycleEvent(l.state(), "cancel", NOW));
  l.add(intakeEvent(l.state(), "next question", structuredClone(DEFAULT_SETTINGS), NOW));
  l.op({ op: "start", mission: MISSION });
  assert.equal(l.state().mission!.maxToolCalls, DEFAULT_SETTINGS.maxToolCalls);
});
test("an intake opened before 0.8.0 starts without the settings of removed features", () => {
  const l = new Ledger();
  const opened = intakeEvent(l.state(), "goal", { ...structuredClone(DEFAULT_SETTINGS), maxToolCalls: 7 }, NOW);
  const data = object(opened.data);
  l.add({ ...opened, data: { ...data, settings: { ...object(data.settings), allowExec: false, allowHarness: true, metric: { name: "ms", direction: "lower" }, criticModel: "test/critic", primaryModel: "test/main" } } });
  l.op({ op: "start", mission: MISSION });
  const m = l.state().mission!;
  assert.equal(m.phase, "active"); assert.equal(m.maxToolCalls, 7);
  assert.deepEqual(Object.keys(m).filter(key => /allow|critic|metric|primaryModel/i.test(key)), []);
});
test("intake start rejects a missing mode", () => {
  const l = new Ledger(); l.add(intakeEvent(l.state(), "", structuredClone(DEFAULT_SETTINGS), NOW));
  assert.throws(() => l.op({ op: "start", mission: { ...MISSION, mode: undefined } }), /mode must be one of/);
  assert.equal(l.state().mission, undefined);
});
test("an intake blocks new starts, cannot pause, and cancel retires it", () => {
  const l = new Ledger(); l.add(intakeEvent(l.state(), "x", structuredClone(DEFAULT_SETTINGS), NOW));
  assert.throws(() => l.start(), /intake is pending/); assert.throws(() => lifecycleEvent(l.state(), "pause", NOW), /no mission pass/);
  l.add(lifecycleEvent(l.state(), "cancel", NOW)); assert.equal(l.state().intake, undefined);
  assert.equal(l.start().phase, "active");
});
