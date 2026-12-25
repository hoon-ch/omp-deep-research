export type Mode = "web" | "data" | "mixed";
export type Disposition = "conclusive" | "inconclusive";
export type Phase = "active" | "paused" | "completed" | "cancelled";
export type Confidence = "low" | "medium" | "high";

/** Operator-chosen settings; they exist before an intake clarifies objective and mode. */
export interface MissionSettings {
  constraints: string[];
  deliverables: string[];
  maxContinuations: number;
  maxToolCalls: number;
  /** Per-pass cap on spawned subagents (each `task` item counts once). */
  maxChildren: number;
  maxMinutes: number;
  /** Optional per-pass caps on model usage (tokens, provider-reported USD), main session plus its subagents. */
  maxTokens?: number;
  maxCost?: number;
}
export interface MissionConfig extends MissionSettings {
  objective: string;
  mode: Mode;
}
export interface Intake {
  id: string;
  startedAt: string;
  draft: string;
  settings: MissionSettings;
}
export interface Pass {
  id: string;
  startedAt: string;
  /** Set by the pass's first counted acquisition, so reading the mission, planning and waiting for the user cost no time. Earlier ledgers carry it from creation. */
  deadlineAt?: string;
  continuations: number;
  planned?: boolean;
  toolCalls: string[];
  stopIds: string[];
  /** Subagents spawned in this pass. */
  children: number;
  /** Usage in this pass: main-session assistant messages plus subagent messages (children* is the subagent share). */
  tokens: number;
  cost: number;
  childTokens: number;
  childCost: number;
}
export interface Receipt {
  id: string;
  tool: string;
  at: string;
  inputHash: string;
  outputHash: string;
  preview: string;
  isError: boolean;
  /** `read` only: requested path/URL (HTTP(S) read selectors removed), plus host-reported URL and final URL after redirects. */
  opened?: string[];
  /** URLs that merely appear in the output (page links, scout suggestions): leads, never proof of reading them. */
  links: string[];
  /** Local files whose content the result returned (a read file, or files with returned grep/ast_grep matches), with the lines shown. */
  files?: ReceiptFile[];
  /** `glob`/`find`: local paths the result listed. Existence only, never content. */
  listed?: string[];
  /** `task` only: the agents the host reported for the call, so a call that spawned fewer than it asked for is visible. */
  agents?: TaskAgent[];
}
export interface ReceiptFile {
  /** Absolute path. */
  path: string;
  /** Merged 1-based line spans whose text the result showed; absent when the host did not report them. */
  lines?: [number, number][];
  /** The result showed the whole file. */
  complete?: true;
}
export interface TaskAgent {
  id: string;
}
export interface EvidenceInput {
  source: "web" | "file" | "listing";
  title: string;
  claim: string;
  summary: string;
  locator: string;
  receiptId: string;
  stance: "supports" | "contradicts" | "context";
}
export interface Evidence extends EvidenceInput {
  id: string;
  at: string;
  fingerprint: string;
}
export interface Finding {
  claim: string;
  evidenceIds: string[];
}
export interface VerdictInput {
  disposition: Disposition;
  confidence: Confidence;
  summary: string;
  findings: Finding[];
  caveats: string[];
}
export interface Verdict extends VerdictInput {
  id: string;
  at: string;
  evaluator: string;
}
export interface Mission extends MissionConfig {
  id: string;
  createdAt: string;
  phase: Phase;
  pass: Pass;
  pauseReason?: string;
  receipts: Receipt[];
  evidence: Evidence[];
  verdicts: Verdict[];
  notes: string;
}
export type EventType =
  | "ledger_reset"
  | "intake_started" | "intake_cancelled"
  | "mission_created" | "mode_set" | "pass_resumed" | "pass_paused" | "mission_cancelled" | "mission_cleared"
  | "tool_counted" | "children_released" | "receipt_recorded" | "continuation_requested"
  | "evidence_added" | "notes_updated" | "usage_recorded" | "verdict_issued";
export interface LedgerEvent {
  schemaVersion: 1;
  id: string;
  missionId: string;
  at: string;
  type: EventType;
  data: unknown;
  requestId?: string;
  requestHash?: string;
}
export interface ResearchState { mission?: Mission; intake?: Intake; events: LedgerEvent[]; }
export interface SessionEntry { id?: string; type: string; customType?: string; data?: unknown; }
