import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, readFileSync, rmSync, statSync, symlinkSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { makeEvent, summary } from "../src/engine.ts";
import { exportReport, renderReport, statusText } from "../src/report.ts";
import { Ledger, NOW, VERDICT } from "./helpers.ts";

test("status shows the whole time allowance until the first source starts the clock", () => {
  const l = new Ledger(); l.start();
  assert.match(statusText(l.state(), Date.parse(NOW) + 3_600_000), /nudges · 20m left \(clock starts at the first source\)$/m);
  l.add(makeEvent(l.state().mission!.id, "tool_counted", { toolCallId: "first" }, NOW));
  assert.match(statusText(l.state(), Date.parse(NOW) + 5 * 60_000), /1\/60 tools · 0\/8 scouts · 0\/6 nudges · 15m left$/m);
});
test("report distinguishes incomplete research from a saved verdict", () => {
  const l = new Ledger(); l.start(); assert.match(renderReport(l.state().mission!), /No verdict/);
  l.evidence(); l.op({ op: "verdict", verdict: VERDICT });
  const report = renderReport(l.state().mission!);
  assert.match(report, /Disposition:\*\* conclusive/); assert.match(report, /\[E1\]\(#e1\)/); assert.match(report, /Provenance limits/);
});
test("untrusted text cannot inject images, links or HTML into the report", () => {
  const l = new Ledger(); l.start({ mode: "mixed" });
  l.evidence({ title: "![x](https://evil.example/?leak=1) <img src=x onerror=alert(1)>", summary: "[click](javascript:alert(1)) https://evil.example/a" });
  l.op({ op: "notes", notes: "<script>x</script> ![i](http://e/x)" });
  const report = renderReport(l.state().mission!);
  for (const raw of ["![x](", "[click](", "https://evil", "<script>", "![i]("]) assert.ok(!report.includes(raw), raw);
  assert.doesNotMatch(report, /(?<!\\)<(img|script)/);
  assert.match(report, /## Working notes/);
});
test("records written before 0.8.0 still render: experiment evidence, receipts with metrics and a critic-gated verdict", () => {
  const dir = mkdtempSync(join(tmpdir(), "omp-export-legacy-"));
  try {
    const l = new Ledger(); const id = l.start({ mode: "data" }).id;
    const receipt = { id: "bash-1", tool: "bash", at: NOW, inputHash: "i", outputHash: "o", preview: "METRIC ms=3", isError: false, links: [], metrics: { ms: 3 }, asi: { cache: "cold" },
      agents: [{ id: "Crit", roleModel: "test/critic", briefs: ["a".repeat(64)], instructed: true, review: { assessment: "pass", summary: "Fine", concerns: [], evidenceIds: ["E1"], evidenceDigest: "d".repeat(64) } }] };
    l.add(makeEvent(id, "receipt_recorded", { receipt }, NOW));
    l.add(makeEvent(id, "evidence_added", { evidence: { id: "E1", at: NOW, fingerprint: "f", source: "experiment", title: "Baseline run", claim: "The baseline took 3 ms",
      summary: "Observed in the run's output", locator: "bash autoresearch.sh (R1)", receiptId: "bash-1", stance: "supports" } }, NOW));
    l.add(makeEvent(id, "verdict_issued", { verdict: { ...VERDICT, id: "V1", at: NOW, evaluator: "test/main", evidenceDigest: "d".repeat(64), criticId: "C1" } }, NOW));
    const state = l.state();
    assert.equal(state.mission!.phase, "completed");
    assert.match(statusText(state), /Evidence 1 · receipts 1/); assert.match(JSON.stringify(summary(state)), /"id":"E1"/);
    assert.match(renderReport(state.mission!), /\*\*Baseline run\*\* · experiment · supports/);
    assert.equal(exportReport(state, dir).files.length, 3);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});
test("exports three readable files without overwriting existing reports", () => {
  const dir = mkdtempSync(join(tmpdir(), "omp-export-test-"));
  try {
    const l = new Ledger(); l.start(); l.evidence(); const a = exportReport(l.state(), dir); const b = exportReport(l.state(), dir);
    assert.notEqual(a.directory, b.directory); assert.equal(a.files.length, 3);
    assert.equal(JSON.parse(readFileSync(join(a.directory, "mission.json"), "utf8")).evidence.length, 1);
    assert.equal(readFileSync(join(a.directory, "ledger.jsonl"), "utf8").trim().split("\n").length, l.entries.length);
    if (process.platform !== "win32") assert.equal(statSync(a.files[0]!).mode & 0o777, 0o600);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});
test("export refuses symlinked parent directories", { skip: process.platform === "win32" }, () => {
  const dir = mkdtempSync(join(tmpdir(), "omp-export-links-"));
  try {
    mkdirSync(join(dir, "outside")); symlinkSync(join(dir, "outside"), join(dir, ".omp"), "dir");
    const l = new Ledger(); l.start(); assert.throws(() => exportReport(l.state(), dir), /symlink/);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});
test("export refuses a manipulated mission path", () => {
  const dir = mkdtempSync(join(tmpdir(), "omp-export-traversal-"));
  try {
    const l = new Ledger(); l.start(); const state = l.state(); state.mission!.id = "../../escape";
    assert.throws(() => exportReport(state, dir), /Invalid mission ID/);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});
