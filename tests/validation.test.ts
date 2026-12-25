import test from "node:test";
import assert from "node:assert/strict";
import { canonicalUrl, hash } from "../src/validation.ts";
import { parseCommand, tokenize } from "../src/command.ts";
import { blockedReason, intakeBlockedReason } from "../src/policy.ts";
import { buildReceipt, locatorRefs } from "../src/receipts.ts";
import { Ledger } from "./helpers.ts";

test("operator commands parse a mode change and usage budgets", () => {
  assert.deepEqual(parseCommand("mode mixed"), { op: "mode", mode: "mixed" });
  const budgets = parseCommand("--mode data --max-tokens 50000 --max-cost 2.5 Compare");
  if (budgets.op !== "start") throw new Error("Expected start");
  assert.equal(budgets.config.maxTokens, 50000); assert.equal(budgets.config.maxCost, 2.5);
  for (const c of ["mode web extra", "--max-cost 0 --mode web x"]) assert.throws(() => parseCommand(c));
});
test("commands and options of removed features are rejected, never read as an objective", () => {
  for (const command of ["runs", "deny", "allow", "allow harness", "allow exec"]) assert.throws(() => parseCommand(command), /was removed in 0\.8\.0/, command);
  // The removed flags took no value: wherever they stand, they are unknown options, not options missing a value.
  for (const command of ["--spec plan.md", "--mode data --harness Benchmark", "--harness --mode data Benchmark", "--mode mixed Benchmark --allow-exec", "--mode web --critic test/critic Inspect", "--mode data --metric ms Compare", "--direction lower --mode data Compare"])
    assert.throws(() => parseCommand(command), /Unknown option: --(spec|harness|allow-exec|critic|metric|direction)/, command);
  const escaped = parseCommand("-- allow lists versus deny lists");
  if (escaped.op !== "intake") throw new Error("Expected intake");
  assert.equal(escaped.draft, "allow lists versus deny lists");
});
test("task receipts list each agent the call spawned once", () => {
  const spawned = buildReceipt({ toolName: "task", toolCallId: "t1", isError: false,
    input: { context: "c", tasks: [{ agent: "scout", task: "a" }, { agent: "scout", task: "b" }] },
    content: [{ type: "text", text: "Spawned 2 background agents" }],
    details: { results: [{ index: 1, id: "Help" }], progress: [{ index: 1, id: "Help" }, { index: 0, id: "Scout" }, { index: 2 }] } }, "/repo");
  assert.deepEqual(spawned.agents, [{ id: "Help" }, { id: "Scout" }]);
  const rejected = buildReceipt({ toolName: "task", toolCallId: "t2", isError: true, input: { agent: "scout" }, content: [{ type: "text", text: "Missing `context`." }], details: { results: [] } }, "/repo");
  assert.deepEqual(rejected.agents, []);
});
test("read receipts separate opened URLs from links; a scout report is not a file", () => {
  const read = (path: string, details: unknown, text: string) => buildReceipt({ toolName: "read", toolCallId: "r", isError: false, input: { path }, content: [{ type: "text", text }], details }, "/repo");
  const page = read("https://e.org/a", { kind: "url", url: "https://e.org/a", finalUrl: "https://www.e.org/a/" }, "URL: https://www.e.org/a/\n\nSee https://other.org/b");
  assert.deepEqual(page.opened, ["https://e.org/a", "https://www.e.org/a/"]); assert.deepEqual(page.links, ["https://www.e.org/a/", "https://other.org/b"]);
  assert.deepEqual(read("agent://Scout", { resolvedPath: "/home/.omp/artifacts/Scout.md", displayContent: { text: "Leads", startLine: 1 } }, "1:Leads").files, []);
});
test("local receipts record files and the exact lines a result showed, never the searched scope", () => {
  const run = (tool: string, input: Record<string, unknown>, details: unknown) => buildReceipt({ toolName: tool, toolCallId: "r", isError: false, input, content: [{ type: "text", text: "x" }], details }, "/repo");
  // OMP 18.7.0 plain text read, as observed live: no resolvedPath, only meta.source; totalLines means it reached EOF.
  const lines4 = { text: "a\nb\nc\nd", startLine: 1, lineNumbers: [1, 2, 3, 4] };
  assert.deepEqual(run("read", { path: "server.js" }, { totalLines: 4, displayContent: lines4, meta: { source: { type: "path", value: "/repo/server.js" } } }).files,
    [{ path: "/repo/server.js", lines: [[1, 4]], complete: true }]);
  assert.deepEqual(run("read", { path: "big.ts" }, { resolvedPath: "/repo/big.ts", displayContent: lines4 }).files, [{ path: "/repo/big.ts", lines: [[1, 4]] }]);
  assert.deepEqual(run("read", { path: "log.md:125-127" }, { resolvedPath: "/repo/log.md", totalLines: 400, displayContent: { text: "x", startLine: 124, lineNumbers: [124, 125, 126, 127, null, 300] } }).files,
    [{ path: "/repo/log.md", lines: [[124, 127], [300, 300]] }]);
  assert.deepEqual(run("read", { path: "big.ts" }, { resolvedPath: "/repo/big.ts", summary: { lines: 9 }, displayContent: { text: "elided", startLine: 1 } }).files, [{ path: "/repo/big.ts" }]);
  assert.deepEqual(run("read", { path: "paper.pdf" }, { resolvedPath: "/repo/paper.pdf" }).files, [{ path: "/repo/paper.pdf", complete: true }]);
  assert.deepEqual(run("read", { path: "db.sqlite:users" }, { resolvedPath: "/repo/db.sqlite" }).files, [{ path: "/repo/db.sqlite" }]);
  assert.deepEqual(run("read", { path: "src" }, { resolvedPath: "/repo/src", isDirectory: true }).files, []);
  assert.deepEqual(run("read", { path: "a.ts;agent://X;missing.ts" }, { displayReadTargets: ["a.ts:1-9", "agent://X", "missing.ts"], displayReadTargetLinks: ["/repo/a.ts", "/tmp/X.md", null] }).files, [{ path: "/repo/a.ts" }]);
  assert.deepEqual(run("grep", { path: "src", pattern: "NO_SUCH_MATCH" }, { files: [], matchCount: 0 }).files, []);
  // Grouped grep display as observed live on OMP 18.7.0.
  const grouped = "# server.js#594D\n 3│const server = http.createServer();\n*4│server.listen(port);\n\n# lib/\n## config.js#5B6E\n*1│// Port\n*2│const DEFAULT_PORT = 8080;\n*3│module.exports = {};";
  assert.deepEqual(run("grep", { pattern: "x" }, { cwd: "/repo", files: ["lib/config.js", "server.js", "local://n.md"], displayContent: grouped }).files,
    [{ path: "/repo/lib/config.js", lines: [[1, 3]] }, { path: "/repo/server.js", lines: [[3, 4]] }]);
  assert.deepEqual(run("grep", { path: "a.ts", pattern: "x" }, { cwd: "/repo", files: ["a.ts"], displayContent: "  9│ctx\n*10│hit\n   │...\n*40│hit" }).files, [{ path: "/repo/a.ts", lines: [[9, 10], [40, 40]] }]);
  assert.deepEqual(run("glob", { path: "src/*" }, { cwd: "/repo", files: ["src/a.ts", "src/sub/"] }).listed, ["/repo/src/a.ts", "/repo/src/sub"]);
  assert.deepEqual(run("find", { query: "q" }, { cwd: "/repo", hits: [{ rel: "docs/b.md" }] }).listed, ["/repo/docs/b.md"]);
  for (const tool of ["glob", "find", "web_search"]) assert.equal(run(tool, { path: "src" }, { files: ["src/a.ts"] }).files, undefined);
});
test("locators name files with line ranges and nothing unchecked; a bare file cites all of it", () => {
  assert.deepEqual(locatorRefs("a.ts:10-20,30; b/c.md:4+3 (note, see f(x)), d.ts#L5-L9; /abs/e.ts(why)", "/repo"), [
    { file: "/repo/a.ts", ranges: [[10, 20], [30, 30]] }, { file: "/repo/b/c.md", ranges: [[4, 6]] }, { file: "/repo/d.ts", ranges: [[5, 9]] }, { file: "/abs/e.ts" }]);
  for (const bad of ["a.ts:20-10", "a.ts:0", "a.ts:5+0"]) assert.throws(() => locatorRefs(bad, "/repo"), /Invalid line range/);
  for (const bad of ["a.ts:1-3 and b.ts:5", "server.js lines 2-4", "a.ts (note) b.ts", "a.ts (x) b.ts (y)", "https://x.org/y", "agent://Scout", "(only a note)"])
    assert.throws(() => locatorRefs(bad, "/repo"), /must be a local path with optional line ranges/);
});
test("canonical URL strips tracking only, preserving meaningful parameters", () => {
  assert.equal(canonicalUrl("https://EXAMPLE.org/p?b=2&utm_source=x&a=1#part"), "https://example.org/p?a=1&b=2");
});
test("stable hash ignores object key order but not array order", () => {
  assert.equal(hash({ b: 2, a: 1 }), hash({ a: 1, b: 2 })); assert.notEqual(hash([1, 2]), hash([2, 1]));
});
test("tokenizer respects quotes without evaluating shell expressions", () => {
  assert.deepEqual(tokenize('--mode web "hello world" $(whoami)'), ["--mode", "web", "hello world", "$(whoami)"]);
  assert.throws(() => tokenize('"unterminated'), /Unterminated/);
});
test("command preserves apostrophes inside objective words", () => {
  const c = parseCommand('--mode web --constraint "a b" --constraint \'two words\' -- What is PostgreSQL\'s default max_connections and why don\'t we change it\\?');
  if (c.op !== "start") throw new Error("Expected start");
  assert.equal(c.config.objective, "What is PostgreSQL's default max_connections and why don't we change it?");
  assert.deepEqual(c.config.constraints, ["Research only; do not implement or modify product code.", "a b", "two words"]);
  assert.throws(() => parseCommand('--mode web "unterminated'), /Unterminated/);
});
test("command parses budgets and the objective", () => {
  const c = parseCommand("--mode mixed --budget 3 --max-tools 10 --max-children 2 --max-minutes 45 Compare A and B");
  if (c.op !== "start") throw new Error("Expected start");
  assert.deepEqual([c.config.maxContinuations, c.config.maxToolCalls, c.config.maxChildren, c.config.maxMinutes], [3, 10, 2, 45]);
  assert.equal(c.config.mode, "mixed"); assert.equal(c.config.objective, "Compare A and B");
});
test("without --mode the command opens an intake instead of inferring a mode", () => {
  const c = parseCommand("--max-tools 5 Inspect current releases");
  if (c.op !== "intake") throw new Error("Expected intake");
  assert.equal(c.draft, "Inspect current releases"); assert.equal(c.settings.maxToolCalls, 5);
  assert.equal(parseCommand("start").op, "intake");
  assert.deepEqual(parseCommand(""), { op: "help" }); assert.deepEqual(parseCommand("resume"), { op: "resume" });
});
test("invalid flags and lifecycle arguments are rejected", () => {
  for (const c of ["--unknown 3 goal", "--budget", "--budget 20 goal", "--mode invalid goal", "status garbage", "--mode web"])
    assert.throws(() => parseCommand(c));
});
test("double dash permits goal text beginning with flags or reserved words", () => {
  const c = parseCommand("start --mode web -- --strange status"); if (c.op !== "start") throw new Error("Expected start");
  assert.equal(c.config.objective, "--strange status");
});
test("intake permits only control tools and skill reads", () => {
  for (const tool of ["ask", "todo", "deep_research"]) assert.equal(intakeBlockedReason(tool, {}), undefined);
  assert.equal(intakeBlockedReason("read", { path: "skill://deep-research/mission.md" }), undefined);
  assert.match(intakeBlockedReason("read", { path: "skill://deep-research/mission.md;src/secret.ts" })!, /intake/);
  for (const tool of ["read", "web_search", "task", "bash", "eval"]) assert.match(intakeBlockedReason(tool, { path: "src/a.ts" })!, /intake/);
});
test("a mission blocks product writes, interpreters, goal changes and unknown tools in every mode", () => {
  for (const mode of ["web", "data", "mixed"] as const) {
    const m = new Ledger().start({ mode });
    for (const tool of ["write", "edit", "ast_edit", "bash", "eval", "goal", "lsp", "unknown_mcp"]) assert.ok(blockedReason(m, tool, {}), `${mode} ${tool}`);
    assert.ok(blockedReason(m, "write", { path: "autoresearch.sh" })); assert.ok(blockedReason(m, "bash", { command: "bash autoresearch.sh" }));
    for (const tool of ["read", "grep", "ast_grep", "todo", "think", "deep_research"]) assert.equal(blockedReason(m, tool, {}), undefined, `${mode} ${tool}`);
  }
  const m = new Ledger().start();
  assert.equal(blockedReason(m, "web_search", {}), undefined); assert.equal(blockedReason(m, "github", { op: "file_read" }), undefined);
  for (const op of ["pr_create", "pr_checkout", "pr_push", undefined]) assert.ok(blockedReason(m, "github", { op }));
});
test("data mode blocks parent web acquisition", () => {
  const l = new Ledger(); const m = l.start({ mode: "data" });
  assert.ok(blockedReason(m, "web_search", {})); assert.ok(blockedReason(m, "read", { path: "https://example.org" }));
  assert.ok(blockedReason(m, "read", { path: "www.example.org" })); assert.ok(blockedReason(m, "github", { op: "file_read" }));
  assert.ok(blockedReason(m, "grep", { path: "data.csv;https://example.org/x.json", pattern: "x" }));
  assert.equal(blockedReason(m, "read", { path: "data.csv" }), undefined); assert.equal(blockedReason(m, "grep", { path: "src;data", pattern: "x" }), undefined);
});
test("only explicit native scouts without custom tools can be delegated", () => {
  const l = new Ledger(); const m = l.start();
  assert.equal(blockedReason(m, "task", { tasks: [{ agent: "scout", task: "Inspect sources" }] }), undefined);
  for (const p of [{ task: "Code" }, { agent: "build" }, { agent: "scout", tools: [] }, { tasks: [{ agent: "scout" }, { agent: "build" }] }, { tasks: [{ agent: "deep-research-critic" }] }, { tasks: [{ agent: "reviewer" }] }])
    assert.ok(blockedReason(m, "task", p));
});
test("paused missions release the parent tool policy", () => {
  const l = new Ledger(); const m = l.start(); m.phase = "paused"; assert.equal(blockedReason(m, "write", {}), undefined);
});
