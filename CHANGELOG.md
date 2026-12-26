# Changelog

## 0.8.2 — 2026-12-26

- **Comparisons and recommendations:** the skill description now explicitly covers requests to help choose between options, including comparisons based entirely on local files, without asking for research by name.

## 0.8.1 — 2026-12-26

- **Changing part of an answer keeps the rest:** asked to change an earlier answer, the skill now tells the agent to change only what the request affects and to copy every other sentence and citation word for word.
- **Your guess is a hypothesis:** when the request suggests an answer or a cause, the agent looks for evidence against it and for what else would explain the facts before it concludes.
- **Scouts get your words:** a scout's brief carries the user's exact terms and constraints, and marks anything the agent added as its assumption.
- **No part of the question goes missing:** before answering, the agent checks that every part is answered or named as not found.
- **No false alarm for Markdown addresses:** the citation check no longer reports a page as never fetched when the session read it at its `.md` address and the answer links the ordinary one, or the reverse. Claude's and OpenAI's documentation serve every page at both. Sessions recorded by 0.8.0 benefit too.

## 0.8.0 — 2026-12-25

- **Plain-language research is no longer a mission:** asking in ordinary words ("research…", "compare…", "look into…") now makes the agent research at once with its ordinary tools, guided by the rewritten skill. No mission is created, no mode or permission is asked, no budget applies and nothing is shown. The skill covers stating how the request was read, asking at most one question when the answer would change the research, matching effort to the question, opening pages before citing them, working alone unless parts are independent, checking decisive claims against the source before answering, and an answer-first format in plain words.
- **Missions are opt-in:** only `/deep-research` opens a mission. `deep_research` `op:"start"` completes an intake that command opened and is refused without one, so the tool alone cannot open a mission. The mission protocol moved from the skill to `skill://deep-research/mission.md`.
- **Missions only read:** experiment execution is removed. `--harness`, `--allow-exec`, `/deep-research allow`, `deny` and `runs`, `--metric`/`--direction`, the tool's `run`, `segment` and `flag_run` operations, its `runs` and `iterate` views and `experiment` evidence are gone, along with the execution dialog. `bash`, `eval`, writes and edits are blocked in every mode while a mission is active and nothing grants them; an answer that needs a command or an experiment becomes a caveat in the verdict. Ask for experiments outside a mission, or use OMP's `/autoresearch` for metric-driven ones. Existing result files and logs are cited as file evidence.
- **No critic:** `--critic`, the `deep-research-critic` agent, the tool's `critic` operation and view and the critic gate on conclusive verdicts are removed. A verdict is the research model's own judgment of the recorded evidence.
- **No spec start:** `/deep-research --spec` is removed. Name the spec file in the objective and the agent reads it.
- **Earlier sessions still open:** ledgers written before 0.8.0 replay, with the events and settings of the removed features skipped; a mission recorded with execution consent or a critic continues without them. The reverse does not hold: a session whose mission 0.8.0 created is unreadable to 0.7.x and needs `/deep-research reset-ledger` after a downgrade.
- **Citation check for ordinary research:** once a session has read the skill, the extension records the addresses of the pages it fetches (main session and subagents) and, once per request, tells the agent which cited addresses have no fetch on record, so it can open them or correct the citations. It never blocks an answer, compares addresses only, and ignores addresses in code and local services.
- **Pass clock starts at the first source:** the `--max-minutes` clock starts at the pass's first acquisition call instead of at mission creation, so planning and waiting for the user no longer consume the pass. Before, a mission whose first acquisition came 20 minutes after its creation had every call refused.
- **Quiet missions:** the status-line counters, the evidence and run widget, the paused banner, and the plan and verdict notifications are gone. A pause is still announced once; `/deep-research status` shows state on demand. A status line remains only for an open intake and an unreadable ledger.
- **Lighter intake:** the agent settles objective and mode from the request and asks one question only when the answer would change the research, instead of always asking for goal, constraints, deliverables and mode. Reading a skill is allowed during an intake.
- **Skill reads cost nothing:** a `read` of a `skill://` path is never gated by the plan, counted against a mission's budget or receipted.
- **Public delegation in missions:** outside data mode, `duet_delegate` with kind `task`, `review` or `research` is allowed as a counted acquisition whose result is a lead; `code` delegation stays blocked.

## 0.7.1 — 2026-10-22

- **Objective apostrophes:** quotes open only at the start of a command token, so objectives such as `PostgreSQL's default max_connections` no longer fail to parse. Quoted tokens, escapes and `--` retain their behavior.
- **Web read selectors:** read receipts and web locators now identify the fetched URL without trailing display selectors, while preserving ports and host-reported redirects. URL grep/search/GitHub results remain leads; guidance directs agents to read the located lines and cite that read as web evidence.

## 0.7.0 — 2026-10-21

- **Verdict hand-off:** saving a verdict now notifies the user of its disposition and confidence and directs the agent to answer in chat with findings, evidence IDs, sources and all caveats. Inconclusive verdicts explain how to resume. Export remains explicit.
- **Pause visibility:** automatic pauses report their reason, saved evidence and recovery commands without a duplicate budget toast. Every paused mission shows its reason above the editor; data/mixed missions retain recent runs below it.
- **Readable status and export:** `/deep-research status` now shows plain-text mission or intake details and phase-appropriate next commands instead of JSON. `/deep-research export` prints the report path and names the accompanying JSON and JSONL files.
- **Time remaining:** active mission status lines and `/deep-research status` show the current pass's remaining minutes, rounded up and never below zero.
- **Actionable rejections:** findings that cite run IDs explain how to record experiment evidence first. Unknown evidence IDs list available IDs, and runs missing a metric or direction explain how to supply them.
- **Mode-aware policy guidance:** blocked calls distinguish web missions from data/mixed missions and point to mode or execution changes that only the user can make.
- **Command-word objectives:** help and argument errors explain how `--` lets an objective begin with a command word or flag. The optional `start` alias and existing parsing behavior are unchanged.
- **Evidence recovery guidance:** source/mode mismatches explain the correct source type or operator-only mode switch. Non-read web receipts direct the agent to read the exact URL, and unknown receipt errors list the three newest receipts or say none exist.
- **Pass plan preview:** each new or resumed pass blocks main-session acquisition until the agent records a 3-5-line plan with `op:"notes"`. The plan is saved in the ledger and shown in a `Research plan` notification, truncated to 800 characters with an ellipsis when needed. Later notes stay silent, children are not gated, and research continues without waiting for approval.
- **Permission names:** the execution dialog consistently names its choices Research only, Harness and Exec and states the arbitrary-code and sandbox limits.
- **Active progress widget:** active missions show the three newest evidence titles with IDs and stances. Data/mixed missions also show up to five recent runs; paused notices retain their existing run table.

## 0.6.0 — 2026-10-21

- **Execution permission dialog:** starting or resuming a data/mixed mission without `--harness`/`--allow-exec` now asks the user directly, through the extension's own host `select` dialog, whether to stay research-only or allow the harness or exec. This applies to command, spec, intake and natural-language starts. Previously the only way in was to know `/deep-research allow harness|exec`; in practice permission was granted on a paused mission and never resumed, so it never took effect. A grant records the same `execution_set` event as `allow`; dismissing the dialog or running without UI (`--no-ui`, print) keeps research-only. `ask` answers and model tool calls still never grant consent. The agent no longer repeats the allow-command advice at the start of every permissionless mission; if essential experiments stay blocked, it points to `resume`, which asks again.

## 0.5.0 — 2026-10-19

- **Natural-language starts:** user-requested Deep Research investigations can call `op:"start"` without a prior `/deep-research` intake. The engine applies default budgets, host-reported primary model, execution disabled and no critic; it ignores model-supplied operator settings. Command-opened intakes retain their configured settings. Active/paused work, explicit resume, execution consent, evidence provenance and verdict validation are unchanged. Tool/skill guidance distinguishes research requests from ordinary questions and coding, and asks only for missing material requirements.

## 0.4.0 — 2026-10-15

Fixes the three provenance gaps reported against v0.3.0 (`54328f5`) in issues #1–#3.

- **Evidence-aware stopping:** active research and non-final `session_stop` continuations share task-dependent sufficiency criteria. Inspect authoritative sources before delegating; fan out only substantial independent unresolved discovery gaps. Ledger/verdict schemas, provenance, critic packet validation, budgets and lifecycle guards are unchanged. `bench/stopping/` contains the frozen benchmark and aggregate research record, including the known scorer false negative and unsuccessful experiment classifications; existing benchmark entrypoints are preserved.

- **Fix (#1):** `op:"run"` accepted any receipt with `METRIC` text, so an example line in a scout report (`read agent://…`), a `task` result or a read file could become a `keep` run and move the best metric. Runs now require a `bash`/`eval` receipt (the call that ran the experiment); other receipts are rejected before classification. Existing result files are cited as experiment evidence, not imported as runs.
- **Fix (#2):** experiment evidence backed by a `read`/`grep` receipt only checked that the receipt returned some file, so relabelling `file` evidence as `experiment` could cite files and lines it never showed. Result-file experiment evidence now goes through the same file/line coverage check as file evidence; `bash`/`eval` run receipts keep a free-form locator. A failed `read` no longer backs experiment evidence; a failed run still does.
- **Fix (#3):** a complete read skipped the line-range check, so `a.ts:999-1000` passed for a three-line file. Ranges must lie inside the shown lines regardless of completeness; a bare file still needs a complete read, and a complete read without line data (non-text) can be cited only as a whole file.
- **Critic is opt-in.** Without `--critic`, the system policy told the agent to run a critic anyway ("configured or not"). In real missions it read the critic brief, could not pin a model, and listed "critic not run" in every verdict's caveats and final answer. The active-mission policy now carries the critic protocol only for missions started with `--critic`; otherwise it tells the agent not to read the brief, spawn a critic or mention a missing review. `op:"critic"` validation is unchanged.
- **Critic runs on a model role.** OMP 18.8.2 removed the per-item task `model`, so a configured critic could no longer be pinned and `--critic` missions could not end conclusive. The plugin now ships a read-only `deep-research-critic` agent (`agents/`, `tools: read`, `model: "@review_worker"`) that the parent policy allows only with `--critic`. `--critic` accepts a role alias such as `@review_worker`. Task receipts record the host-reported `modelRole` resolved to `roleModel`, which attests the critic when the host reports no `resolvedModel`; a retry fallback during an async critic's run is not detected.
- **Versioned critic review packet.** `view:"critic".snapshot` now declares `deep-research.critic-packet.v2` and `stable-json.v1`. Only evidence recording timestamps and engine-generated deduplication fingerprints are omitted; all claims, summaries, locators, source/stance/IDs, original receipt links, requirements, notes and complete run/segment reports remain. The source digest still binds the full ledger records. Versioned packet hashes bind every field including notes, are host-derived/stored on new critic records, and are checked again at verdict time. Notes/mode changes therefore require re-review. Outstanding old-format tasks must be rerun; historical recorded critics retain their original replay semantics. Operation inputs and critic answer schema are unchanged; report/JSON records add the reviewed packet hash.
- **Large critic responses.** Separate the 100-concern limit from evidence coverage: valid 101/500-item responses are no longer rejected by an unrelated parser cap. IDs must exactly match the current evidence order; omissions, duplicates, substitutions, extras and reorderings are rejected.
- **Compatibility:** runs and evidence already in a ledger are replayed unchanged; only new `run`/`evidence` calls are checked. Agents that logged runs from non-execution receipts must cite those files as experiment evidence instead.
- **Adaptive scout allocation:** system policy, runtime skill and mission start/spec/resume guidance now allocate zero, one or multiple scouts to unresolved source-discovery work, merge shared-source lanes and consider total child-plus-parent cost and remaining budgets. The scout brief stops at sufficient primary sources rather than a 3–6 lead quota. Existing task authorization, child accounting, critic attestation and provenance contracts are unchanged.
- **Research benchmark:** added `autoresearch.sh`, fixed A–J cases, local fixtures, provider-usage collection including grounded-search results, exact recounts of recorded provider usage, and deliberate-regression checks. See `docs/SCOUT_ALLOCATION.md` for repeated live results and limits; no universal zero-scout or complete dollar-cost claim.

## 0.3.0 — 2026-10-08

Fixes the four provenance gaps reported in the v0.2.2 review (`d69de22`) and closes the limitations left after them: line ranges, existence-only evidence, critic attestation for every critic and the material it was handed, and a strict locator grammar.

- **Fix (R1):** a `read` receipt let any URL that appeared in the page back web evidence. Receipts now separate `opened` (the requested path and the host-reported `url`/`finalUrl` after redirects) from `links` (URLs merely present in the output, kept as leads); web evidence must cite an opened URL.
- **Fix (R2):** file receipts stored the requested scope, so `grep(path:"src")` with no matches, a directory read or a `glob` covered every file below it. Receipts now record files whose content was returned: the host-resolved file of a `read` (selector kept) and files with returned `grep`/`ast_grep` matches. Directory coverage is gone; directory reads, `glob`/`find` lists, searches without matches and `agent://` reads cover no file.
- **Fix (R3):** task receipts kept independent model and agent-id lists, so another agent's response in the same batch passed as the pinned critic's. Task receipts now hold one record per agent (`id`, its own item's single-model pin, host-reported `resolvedModel` or fallback flag, structured answer) from `details.progress[]`/`details.results[]`; the agent that produced the recorded response must have run the critic model.
- **Fix (R4):** the critic digest was stamped at recording time, so a past critic answer could be re-recorded as a review of newer evidence. The critic brief's snapshot now carries `evidenceDigest`, the critic echoes it (required in the output schema), and `op:"critic"` takes assessment, summary, concerns, evidence IDs and the digest from the critic's structured answer; it must match the current digest and evidence set.
- **Line ranges are checked.** File receipts record `files` with the line spans the result showed (`read` `displayContent.lineNumbers`, `grep`/`ast_grep` match and context lines from the grouped display) and whether the whole file was shown. File locators cite ranges (`a.ts:10-20,30`, `N+K`, `#L5-L9`) that must lie inside shown spans; a bare file cites the whole file and needs a complete read.
- **Listing evidence.** New evidence source `listing` records that paths exist, from `glob` (`details.files`) or `find` (`details.hits`) receipts, without line ranges. The critic brief and report label it as existence only.
- **Critic handed material is attested.** Each task agent record carries `briefs`: stable hashes of critic snapshots embedded in its own task input (`notes` excluded). The critic must have been handed the current `view:"critic"` snapshot itself, so pairing the current digest with an edited, summarized or stale snapshot body is rejected.
- **Every critic is attested.** `spawnReceiptId` is required for all critic records, configured or not; the answering agent must have run the declared evaluator (reported model, else its single-model pin), so an unconfigured critic needs a pinned model distinct from the research model.
- **Critic instructions must be handed verbatim.** Task agent records carry `instructed` when the complete `view:"critic"` instructions appear in the agent's own assignment (whitespace-insensitive, prose or JSON string). Removed or rewritten rules are rejected; text added around the brief is not detected.
- **Strict locator grammar.** File and listing locators accept only `path[:ranges]` entries with one optional `(note)`, separated by `;` or `, `. Extra text (`a.ts and b.ts`, `server.js lines 2-4`), URLs and internal URIs are rejected, so no cited file escapes checking.
- **Fix:** a `task` call the host rejected (e.g. `Missing context`) still consumed `--max-children`, so a corrected critic retry could be blocked by the budget (observed live). Unspawned items are now released (`children_released`) when the result reports fewer agents than items.
- **Breaking:** `op:"critic"` input is now `{ evaluator, receiptId, spawnReceiptId }`, all required. Receipt fields `sourceRefs`, `models`, `agentIds` and `paths` are replaced by `opened`, `links`, `agents`, `files` and `listed`; receipts recorded by earlier versions cannot back new web/file evidence or critic records (read the source again or rerun the critic).

## 0.2.2 — 2026-10-07

- Operator-only `/deep-research allow harness|exec` and `deny` replace execution consent on an open mission and record `execution_set` with the prior flags. Grants require data/mixed mode; `allow harness` revokes unrestricted exec and `deny` clears both permissions. Existing evidence, runs, phase and pass budgets remain unchanged; a paused mission still needs explicit `resume`. Revocation does not stop already-running commands.
- Permissionless data/mixed missions, including intake and spec starts, now guide the user to the permission commands before experiments. `ask` answers and model tool calls never grant consent; essential unauthorized experiments produce an honest inconclusive verdict rather than restarting the mission.

## 0.2.1 — 2026-10-07

- **Fix:** file evidence was not checked against what was actually read, so a scout report read at `agent://<id>`, or a receipt for one file, could back a claim about another file. Read-like receipts now record the local paths they covered, and file evidence must cite files those paths cover; `task` summaries and `agent://` reads are rejected for file and experiment evidence.

## 0.2.0 — 2026-10-07

- Distributed as an OMP plugin from GitHub: `omp plugin install github:hoon-ch/omp-deep-research#v0.2.0`, or `omp plugin link <checkout>` for development. The one-off `scripts/publish-github.sh` helper and its tests are removed.
- Cheap parallel exploration: `view:"explore"` returns a lead-finding brief and output schema; the agent fans independent sub-questions out to `scout`s in one `task` call without pinning a model, so the user's scout role (`@smol` by default) does the searching and the main model judges and records evidence. `--max-children` (default 8) caps subagents per pass.
- Subagents spawned during an active mission are governed through a shared in-process registry: `data`-mode web limits, mission pause/cancel and time/token/cost limits apply to their tool calls, and their usage is persisted into the pass (`childTokens`/`childCost`; status shows `tok (scouts N)`). Usage is now recorded for every active mission, not only when a cap is set; blocking-task `details.usage` is no longer added separately (it would double count).
- **Breaking:** `--mode` is no longer defaulted to `web`. Without `--mode`, `/deep-research <objective>` opens an intake: no mission exists and only control tools run until the agent calls `deep_research op:"start"` with the clarified objective, mode, constraints and deliverables. Operator settings stay command-only.
- `--harness` (data/mixed): allows `write` only to a regular, unlinked `<cwd>/autoresearch.sh` and execution of exactly `bash autoresearch.sh` (synchronous, session root), matching Gajae's harness contract without opening general bash.
- `deep_research op:"read", view:"critic"` returns a critic brief adapted from Gajae `auto-critic.md`, with the full evidence/run snapshot and its digest.
- `data` mode blocks URL paths on every tool (OMP `grep`/`read` fetch URLs), not only `read`.
- Spec intake: `/deep-research --spec <file>` (declared `deep-research-mode:` or Gajae `autoresearch-mode:`, H1 objective, constraints, deliverables or acceptance criteria, optional metric); path and SHA-256 recorded.
- Operator mode change `/deep-research mode web|data|mixed` (`mode_set`), keeping evidence and enforcing execution consent.
- Metric contracts: `--metric/--direction`, spec or intake declaration; `op:"segment"` starts a new segment (optional new metric) and baseline/best/keep/discard are per segment. `ASI key=value` lines are parsed and kept on runs. Effect/MAD (Gajae run confidence) once a segment has three valid runs.
- `view:"iterate"` returns a next-experiment planner brief adapted from Gajae `auto-iterate.md`; `view:"runs"` returns per-segment run reports. Critic and iterate briefs carry an `outputSchema` for the scout task item.
- Critic attestation: with `--critic`, the critic record must reference the `task` call that pinned that model and a response receipt that is its result or a `read` of `agent://<id>` for an agent it spawned.
- A conclusive verdict must cite, or address by ID in a caveat, every contradicting evidence item.
- `--max-tokens` / `--max-cost` per-pass budgets from main-session `message_end` usage and blocking task usage.
- Run-table widget above the editor for data/mixed missions, `/deep-research runs`, and status-line run/usage counts.
- Ledger replay is cached per branch tip. An unreadable ledger blocks non-`deep_research` tools until `/deep-research reset-ledger`.
- `report.md` escapes untrusted text (no links, images or HTML from sources).
- Headless: command output goes to stderr without a UI; missions run under `omp --mode rpc --no-ui`; `omp -p` (which drops a command's queued turn in OMP 18.6.1) refuses to start or resume work instead of silently doing nothing.
- Status line shows run and usage counts; `docs/COMPATIBILITY.md` maps Gajae runtime behavior (not only its skill text) to this implementation, with remaining non-goals stated.

## 0.1.0 — 2026-10-06

Initial implementation: OMP-native `/deep-research` command and `deep_research` tool; web/data/mixed mission modes; append-only, branch-aware session events; observed source receipts; deduplicated evidence; metric-based experiment classifications and flags; optional critic receipts; idempotent verdict persistence; bounded advisory continuation; explicit pause/resume/cancel/clear; local Markdown/JSON/JSONL export; conservative parent-tool policy; Korean setup documentation; offline unit and adapter-contract tests; GitHub CI configuration and a guarded publishing helper.

Tool policy uses OMP 18.6.x built-in names (`todo`, `think`, `ast_grep`, `recall`, read-only `github` ops; `bash`/`eval` for `--allow-exec`). Web evidence requires a `read` receipt. Object hashing sorts keys by code point. CI uses `npm ci` with a committed lockfile.

Validated with offline unit and adapter-contract tests and two small live web missions in OMP 18.6.1 (TUI). Headless `omp -p` is not supported. The GitHub publishing helper has not been executed against a remote account.
