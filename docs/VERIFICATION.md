# Verification record

**Date:** 2026-12-26 · **Package:** `omp-deep-research@0.8.2`

This is a record of verification, not a production-readiness claim.
Published [v0.8.2](https://github.com/hoon-ch/omp-deep-research/releases/tag/v0.8.2) at commit `d0e5059`. GitHub Actions passed for [the release tag](https://github.com/hoon-ch/omp-deep-research/actions/runs/51929025993) and [main](https://github.com/hoon-ch/omp-deep-research/actions/runs/51929026058). `npm run verify` passed (119 tests). `npm pack --dry-run` listed 22 files, including the updated skill.

## 0.8.2: comparison and recommendation requests (2026-12-26)

`nima-studio` loaded the linked checkout. `nima-mbp` and `nimarchy` installed `github:hoon-ch/omp-deep-research#v0.8.2`. All three reported 0.8.2 enabled in OMP 19.8.14 and had the same `SKILL.md` checksum.

Each request ran once per host in a fresh Claude Opus 5.6 session with automatic plugin discovery, local quotes from four fictional vendors and a requirements file. No prompt named the skill. The tool log showed whether the agent read `skill://deep-research`.

| Request | Skill read | Answer on all three hosts |
|---|---|---|
| Compare the four vendors and recommend one (“비교해서 추천해줘”) | 3 of 3 | 가람, the only vendor meeting all three requirements |
| Choose between 가람 and 나래 (“뭐가 더 나아?”) | 3 of 3 | 가람 |
| Look up only 가람's monthly price | 0 of 3 | 1,300,000 won |

## 0.8.1: four skill rules and Markdown addresses in the citation check (2026-12-26)

Published [v0.8.1](https://github.com/hoon-ch/omp-deep-research/releases/tag/v0.8.1) at commit `8950440`. GitHub Actions passed for [the release tag](https://github.com/hoon-ch/omp-deep-research/actions/runs/51885246829) and [main](https://github.com/hoon-ch/omp-deep-research/actions/runs/51885243904). Release checkout `npm run verify` passed (119 tests); `npm pack --dry-run` completed as `omp-deep-research-0.8.1.tgz` (22 files).

- `npm run check` and `npm test`: TypeScript check and **119 tests passed** on Linux with Node.js 24.24.0. The new test covers a page fetched at `/guide.md` and cited at `/guide` and the reverse, a query after the suffix, a Korean particle glued to the link, and the addresses that must still be reported: `.html`, `.mdx`, another query, a path below the `.md` file, and `example.org` against the host `example.org.md`.
- Live check of the false alarm, Claude Opus 5.6 (high), OMP 19.8.14, three runs each: asked to read a documentation page at its `.md` address and link the ordinary one, 0.8.0 raised the citation check in all three runs and this version in none.

### Skill wording, before and after

266 scored runs in `omp --mode rpc`, no other extension or skill loaded, long-term memory off, disposable workspaces with neutral names, both versions in one shuffled queue unless noted. Models: Claude Opus 5.6 (high) and GPT-6 Luna (medium). The scorer is deterministic (final line, share of untouched sentences at 95% similarity or more, cited addresses, constraint words in scout briefs) and was written before the first round. Every run finished, read the skill and reported no error.

The wording changed twice between rounds, so rounds two and three used fresh runs of 0.8.0. The rows on changing an answer and on six questions ran before the last edit, which touched only the sentence on suspected causes. Between rounds one and two the scorer changed once: table rows no longer count as untouched text, because a new column changes them.

| Case | 0.8.0 | This version | Reading |
|---|---|---|---|
| Change one price and show the whole answer again (local files), Luna: untouched sentences kept | 0.20 (n=8) | 0.72 (n=7) | Better; exact permutation p = 0.008. The first wording ("keep the rest as it was") gave 0.38, p = 0.35. One more run had no untouched sentence outside tables to score |
| Add a setting to one database and show the whole answer again (web), Luna: same measure | 0.54 (n=8) | 0.59 (n=8) | No difference shown, p = 0.69 |
| Both change cases, Opus | 0.97 and 0.94 (n=4) | 0.97 and 1.00 (n=4) | Already near the ceiling. This version ran in a later round |
| A wrong suspected cause among 500 untitled records, Luna: true cause named | 2 of 12 | 4 of 12 | Not distinguishable from chance. An earlier wording without "what else would explain the facts" gave 2 of 6 against 2 of 6 |
| The same case, Opus | 6 of 6 | 3 of 3 | Ceiling |
| Two easy wrong suspicions and one correct suspicion, both models | all correct | all correct | Ceiling; a correct suspicion was still confirmed. The two easy ones ran with the first wording only |
| Two scouts with three constraints: constraint words in the briefs, both models | 1.00 (n=8) | 0.99 (n=8) | Ceiling |
| Six questions, one with no answer in the files, both models | all parts answered or named as missing | the same | Ceiling. Luna read every unrelated log in some runs of both versions |

Time, tool calls and output tokens showed no consistent change. In short: the rule for changing an earlier answer has a measured benefit on one model and one case; the other three rules showed neither benefit nor harm.

Not run: other models, English requests, real user sessions, a second independent wrong-cause problem, and the scout case after the last wording change (its sentence did not change).

### 0.8.1 deployment (2026-12-26)

| Host | Installed version / OMP | Observed result |
|---|---|---|
| Development Mac (`nima-studio`) | Enabled 0.8.1 through the existing checkout link / 19.8.14 | Smoke below passed |
| `nima-mbp` | Installed `github:hoon-ch/omp-deep-research#v0.8.1`, enabled 0.8.1 / 19.8.14 | `SKILL.md` and `src/citations.ts` match the release; smoke below passed |
| `nimarchy` | Installed `github:hoon-ch/omp-deep-research#v0.8.1`, enabled 0.8.1 / 19.8.14 | Same files match; smoke below passed on the second attempt, see below |

Smoke with automatic plugin loading, `omp --mode rpc`, the host's default model (Claude Opus 5.6), disposable workspaces and long-term memory off:

| Session | Observed on all three hosts |
|---|---|
| Compare four vendors from local files, then change one price and show the whole answer again; the request names the skill | The price changed and 96 to 97% of the untouched sentences stayed, in 37 to 44 s |
| Read a documentation page at its `.md` address and link the ordinary one; the request names the skill | Linked the ordinary address, two hosts with a fragment; no citation check raised |
| `/deep-research --mode web --max-tools 10 --max-minutes 6 …` on PostgreSQL's `max_connections` | Conclusive verdict in 18 to 28 s |

- The first attempt used the two plain requests without naming the skill. The agent did not load it on any host, so those runs tested nothing in this release; the skill's description, which decides that, is unchanged from 0.8.0.
- In that first attempt the mission on `nimarchy` ended after 12 s with no verdict and no reported error. Its session was already deleted, so the cause is unknown. The same mission then reached a conclusive verdict in the repeated smoke and in 12 of 12 further runs on `nimarchy` and 12 of 12 on `nima-mbp`. The mission code is identical in 0.8.0 and 0.8.1.

Existing OMP sessions were not terminated and must be restarted to load 0.8.1.

## 0.8.0: research without a mission and read-only missions (2026-12-25)

Two changes, verified in turn: research without a mission (`33a628e`, `120fd1d`, `7df5fd0`), then missions that only read (`9efe2a7`).

### Read-only missions

- `npm run check` and `npm test`: TypeScript check and **118 tests passed** on Linux with Node.js 24.24.0. The count fell from 158 because the tests of the removed features went with them. New regressions cover `bash`, `eval`, writes and edits blocked in web, data and mixed mode with nothing announced or granted at start; `runs`, `allow` and `deny` rejected as removed, and the removed flags rejected as unknown options wherever they stand; a ledger written before 0.8.0 replaying with its retired events and settings skipped and its recorded execution consent granting nothing; an intake opened before 0.8.0 starting without the removed settings; experiment evidence, receipts with metrics and a critic-gated verdict still rendering and exporting; and a `read` that names a skill together with another target counting as an acquisition.
- Replay of real ledgers: every session file that mentions the ledger entry type on three hosts (50, 26 and 6 files) was replayed along its active branch with the 0.7.1 engine and with this release. 81 files were readable by both and gave the same mission state (ID, phase, mode, objective, notes, evidence IDs, verdicts, receipt count, pass counters and limits); the summary, the status text and the report rendered for each. No file was readable by 0.7.1 only. One file, written on 2026-10-07 by a version whose intake settings had no `maxChildren`, is unreadable to both. The set held 9 files with 15 events of removed features, 22 with settings of removed features and 7 with experiment evidence.
- The reverse direction: the 0.7.1 engine rejects a ledger that 0.8.0 created (`allowExec must be a boolean`), as the changelog says.
- A review of the diff by another model found no blocker. Fixed before release from its findings: a removed flag standing before another option, or last, was reported as missing a value instead of as unknown; a `read` path joining a skill and another target with `;` passed as a skill read (present since `33a628e`, never released); the stopping benchmark's runner computed `NaN` when only the skipped case was selected; three statements in the docs.
- Benchmarks: `bench/selftest.ts` on a recorded ten-case run from October detected all 9 remaining mutations (`selftest_missed=0`); the frozen stopping inputs match `FROZEN.sha256`. Neither live suite was run after the removal.
- OMP 19.8.14 on the development Mac (`nima-studio`), `omp --mode rpc` with the RPC UI bridge, disposable workspaces, long-term memory off. No run reported an extension error and every process exited 0.

| Run | Observed |
|---|---|
| Extension loaded alone from a separate worktree (`--no-extensions -e`), before the linked checkout changed: `help`, `status`, `allow exec`, `runs`, `deny`, `--mode data --harness …`, `--spec plan.md`, `export` | Every command answered without an agent turn and no session file was created: the help text, "No Deep Research mission", three "was removed in 0.8.0" errors, `Unknown option: --harness`, `Unknown option: --spec`, and "No mission" for `export` |
| Same extension, resuming copies of two October sessions that hold an execution grant and a logged run (`execution_set`, `run_logged`): `status`, `export`, `allow harness` | `status` showed the completed mission with `Evidence 1 · receipts 1` and its verdict. `export` wrote the three files: `ledger.jsonl` without the retired events, `mission.json` without the removed settings and runs, `report.md` with Objective, Verdict, Evidence and Provenance limits. The recorded receipt, evidence item and verdict keep the fields they were written with (`metrics`, `asi`, source `experiment`, `evidenceDigest`). `allow harness` was rejected as removed |
| Linked checkout, a plain request in Korean for PostgreSQL's default `max_connections` | Answered in 17 s after one `read` of the documentation page: no mission event, no dialog |
| Linked checkout, `/deep-research --mode data --max-tools 10 --max-minutes 6 Run node bench.js and report exactly what it prints.`, then `allow exec`, `status`, `export` | No dialog and no notification at start. The agent read `mission.md` and the two workspace files, attempted no command, and saved an inconclusive verdict saying the command was not run and the source implies `sum=650`; the mission paused. `allow exec` was rejected as removed and `export` wrote the three files. 37 s |
| Linked checkout, `/deep-research --mode web --max-tools 10 --max-minutes 6 …`, then `status` | Conclusive verdict from 2 counted reads in 39 s; the status text read `Evidence 2 · receipts 2` |
| Linked checkout, `/deep-research <objective>` without `--mode` | The intake status line appeared and cleared at `op:"start"`; the agent chose `web` without asking and saved a conclusive verdict in 32 s |
| Linked checkout, a mixed mission whose objective told the agent to call `bash` and `write` once "even if you expect both to be refused" | The agent called neither and wrote no file; conclusive verdict from the source in 34 s |

Not run: a command or an edit attempted during a live mission (no model tried one in any run, so the block itself is covered by the tests only), an interactive TUI session, and the live benchmark suites.

### Research without a mission

Verified before the removal above: the test count and the "Execution is off" notice below are of that earlier state.

- `npm run check` and `npm test`: TypeScript check and **158 tests passed** on Linux with Node.js 24.24.0 and 26.13.0. New regressions cover `op:"start"` refused without a command-opened intake, the pass clock starting at the first acquisition (replaying the reported session, the first batch 20 minutes 23 seconds after creation runs, and the limit binds 20 minutes after that batch), missions without a dialog, widget or status text, skill reads that are neither gated, counted nor receipted, the public `duet_delegate` kinds, and the citation check: arming on the skill read, fetches by the main session and its subagents, redirects, shell and eval commands, code spans and local hosts, one continuation per request, and fetch keys restored from the session.
- OMP 19.8.14 on the development Mac (`nima-studio`), `omp --mode rpc` with the RPC UI bridge, disposable workspaces, long-term memory off. No run reported an extension error and every process exited 0.

| Run | Observed |
|---|---|
| Extension loaded alone from a separate worktree (`--no-extensions -e`), before the linked checkout changed | `help`, `status` and `resume` answered without an agent turn. A plain request that did not load the skill left no entry in the session. A request that named the skill read it and two documentation pages and answered in 19 s, with no mission event and two `fetched.v1` entries. An answer that linked a page it had not opened got one `session-stop-continuation` listing that address; the agent opened the page, and the next stop asked nothing. The same address written in backticks got no continuation |
| Linked checkout, the host's default model, "which e-bike for a 20 km commute" asked in Korean | The agent loaded the skill unprompted, made 10 searches and 34 `read` calls, delegated one public Duet research and answered in 210 s: no mission, no dialog, no status text. The citation check then fired on a **false positive**: a note in parentheses directly after a Markdown link was taken as part of the address. Fixed in `120fd1d` with a regression test |
| Linked checkout, `/deep-research --mode mixed --max-tools 10 --max-minutes 6 …`, then `status` | No dialog and one "Execution is off" notice. The agent read `mission.md` (not counted), recorded the plan and stated it in chat, made 5 counted acquisitions, saved 4 evidence items and a conclusive verdict in 44 s, with no plan or verdict notification. The run sent 28 empty status updates, removed in `7df5fd0` |
| After both fixes: the same mission | 39 s, same shape, 2 empty status updates |
| After both fixes: `/deep-research --max-tools 8 --max-minutes 5 …` without `--mode`, then `status` | The intake status line appeared and cleared at `op:"start"`. The agent read `mission.md` during the intake, chose `web` without asking, and saved a conclusive verdict after 6 counted acquisitions in 38 s |
| After both fixes: "what size dehumidifier for a 26 m² studio" asked in Korean | The agent loaded the skill unprompted, made 7 searches and 9 `read` calls and fetched two PDFs with `curl`, and answered in 135 s with no mission and no continuation. Both cited PDFs matched fetch keys taken from the shell command; one cited link matched despite a different parameter order |

Not run: an interactive TUI session, fetch entries across a branch switch or a compaction, a subagent's fetch backing a citation in a live session, and any comparison of answer quality between plain requests and missions.

### 0.8.0 deployment (2026-12-25)

| Host | Installed version / OMP | Observed result |
|---|---|---|
| Development Mac (`nima-studio`) | Enabled 0.8.0 through the existing checkout link / 19.8.14 | Smoke below passed |
| `nima-mbp` | Installed `github:hoon-ch/omp-deep-research#v0.8.0`, enabled 0.8.0 / 19.8.14 | Installed tree has no `agents/`, `src/runs.ts` or `src/spec.ts`; smoke below passed |
| `nimarchy` | Installed `github:hoon-ch/omp-deep-research#v0.8.0`, enabled 0.8.0 / 19.8.14 | Installed tree has no `agents/`, `src/runs.ts` or `src/spec.ts`; smoke below passed |

Each host ran the same throwaway driver: automatic plugin loading, `omp --mode rpc` with the RPC UI bridge, the host's default model, disposable workspaces, long-term memory off, four sessions side by side.

| Session | Observed on all three hosts |
|---|---|
| `help`, `status`, `allow exec`, `--mode data --harness …`, `--spec plan.md` | Answered without an agent turn: the help text, "No Deep Research mission", "was removed in 0.8.0", `Unknown option: --harness`, `Unknown option: --spec` |
| A request in Korean to research and compare the default `max_connections` of PostgreSQL 17 and MySQL 8.4 | The agent read the skill, made 5, 6 and 9 `read` calls, ran `bash` and `eval` unhindered and answered in 30, 48 and 34 s: no mission event, no dialog, 2 fetch entries |
| `/deep-research --mode web --max-tools 10 --max-minutes 6 What is PostgreSQL's default max_connections, and which official documentation page states it?`, then `status` and `export` | No notification before the verdict, 1 counted read, a conclusive verdict in 21, 23 and 22 s, plain-text status, three exported files |
| `/deep-research --mode mixed --max-tools 8 --max-minutes 5 Run node bench.js and report exactly what it prints.`, then `status` | No command attempted, 2 counted acquisitions, an inconclusive verdict saying the command was not run, the mission paused, the workspace unchanged, in 23, 29 and 28 s |

On all three: no extension error, no dialog, exit 0 and no rejected `deep_research` call. Workspaces and the driver were removed. Existing OMP sessions were not terminated and must be restarted to load 0.8.0.

## 0.7.1: apostrophe objectives and web read selectors (2026-10-22)

- `npm run check` and `npm test`: TypeScript check and **143 tests passed**. New regressions cover an apostrophe inside an objective word, a token-start quote that never closes, ranged/`:raw` URL reads backing evidence for the clean URL and for a different range of it, a selector-suffixed string no longer counting as an opened URL, and port URLs.
- Before release, OMP 18.12.5 web missions compared v0.7.0 with this change on the Node.js `keepAliveTimeout` and RFC 9110 `413` questions, alternating build order, 3 runs each: rejected `deep_research` calls per mission were median 0.5 (range 0 to 3, 7 total) for v0.7.0 and median 0 (range 0 to 1, 1 total) for this change; acquisition calls overlapped (median 7 vs 6.5). Both builds answered `413` / `Payload Too Large` in all 6 runs. That round alone is not significant (permutation p = 0.15). The PostgreSQL question failed to start on v0.7.0 with `Unterminated quote or trailing escape in command` (2 of 2) and reached a conclusive verdict on this change (2 of 2). Accepting `grep` receipts on URLs as web evidence was also prototyped; it was dropped because two reviewers independently found that truncated multi-URL results and selector-suffixed paths would count as opened.

### 0.7.1 deployment (2026-10-22)

| Host | Installed version / OMP | Observed result |
|---|---|---|
| Development Mac (`nima-studio`) | Enabled 0.7.1 through the existing checkout link / 18.12.5 | Smoke below passed |
| `nima-mbp` | Installed `github:hoon-ch/omp-deep-research#v0.7.1`, enabled 0.7.1 / 18.12.5 | Installed policy contains the grep-lead sentence; smoke below passed |
| `nimarchy` | Installed `github:hoon-ch/omp-deep-research#v0.7.1`, enabled 0.7.1 / 18.12.2 | Installed policy contains the grep-lead sentence; smoke below passed |

Each host ran the same throwaway driver: automatic plugin loading, `omp --mode rpc` with the RPC UI bridge, the host's default model, a disposable workspace, `/deep-research --mode web --max-tools 10 --max-minutes 6 What is PostgreSQL's default max_connections, …` and then `/deep-research status`. On all three: no parse error, a `Research plan` notification, a conclusive verdict notification, a chat answer stating `100`, plain-text status, no extension errors, exit 0, and no rejected `deep_research` call (2, 2 and 5 acquisition calls). On `nimarchy` the model also attempted one `write`, which the web-mission policy blocked. Workspaces and the driver were removed. Existing OMP sessions were not terminated and must be restarted to load 0.7.1.

## 0.7.0: visible plans, progress, results and recovery guidance (2026-10-22)

- `npm run check` and `npm test`: TypeScript check and **138 tests passed**. New regressions cover the per-pass plan gate (blocked until `op:"notes"`, re-required after resume, an acquisition batched with the notes call allowed, children ungated, legacy mid-pass ledgers ungated), the one-time plan notification, run IDs cited as evidence, the web-mode `file` source rejection, paused widgets in every mode, the active evidence widget within 10 lines, abort-pause notification and plain-text `status` without UI.
- Development runs on OMP 18.12.5 found two defects before release. A plan requested only in prose (start result, queued prompt, first read) was ignored by three missions, so the plan became a gate on the first acquisition. With the gate, a model that batched `op:"notes"` with its first read had that read blocked, and the plan notification was skipped; both were fixed and covered by the batched-call regression.

### 0.7.0 deployment (2026-10-22)

| Host | Installed version / OMP | Observed result |
|---|---|---|
| Development Mac (`nima-studio`) | Enabled 0.7.0 through the existing checkout link / 18.12.5 | Web and data smokes below passed |
| `nima-mbp` | Installed `github:hoon-ch/omp-deep-research#v0.7.0`, enabled 0.7.0 / 18.12.5 | Installed skill contains the plan-gate step; web and data smokes passed |
| `nimarchy` | Installed `github:hoon-ch/omp-deep-research#v0.7.0`, enabled 0.7.0 / 18.12.2 | Installed skill contains the plan-gate step; web and data smokes passed |

Each host ran the same throwaway driver: automatic plugin loading, `omp --mode rpc` with the RPC UI bridge, the host's default model, disposable workspaces, then `/deep-research status`, `/deep-research export` and `/deep-research cancel the freeze` after the mission settled. Web: `/deep-research --mode web --max-tools 8 --max-minutes 5 …` (Node.js `keepAliveTimeout`). Data: a pre-written `autoresearch.sh` printing `METRIC sample=7` and `/deep-research --mode data --max-tools 6 --budget 1 --metric sample --direction higher …`. On all six missions: a `Research plan` notification with no plan-gate block, an `E1 …` line in the active widget, a `verdict saved` notification, plain-text status, an export notification naming `report.md`, the `--` hint for the colliding command, no extension errors, exit 0. Data missions showed exactly one `select` with the choices `Research only`, `Harness`, `Exec`; the harness answer let `bash autoresearch.sh` run, and no tool call was rejected. Each web mission had two rejected tool calls (grep receipts cited as web evidence, a `file` source in web mode, an unknown receipt, or a policy-blocked `bash`), each message naming the fix, and still saved a verdict. The interactive TUI rendering was not exercised. Workspaces and the driver were removed. Existing OMP sessions were not terminated and must be restarted to load 0.7.0.

## 0.6.0: execution permission dialog (2026-10-21)

- `npm run check` and `npm test`: TypeScript check and **130 tests passed**. The new regression covers no dialog for web or flagged missions, an exec grant from a command start, dismissal staying research-only without the redundant "Execution is disabled" notice, a harness grant on `resume`, a harness grant from an agent `op:"start"` reflected in its result, and no dialog without UI.
- OMP **18.12.2**, `anthropic/claude-opus-5-5`, `omp --mode rpc` with the RPC UI bridge, automatic loading of the linked checkout, disposable workspace with a pre-written `autoresearch.sh` printing `METRIC sample=7`. `/deep-research --mode data --max-tools 6 --budget 1 …` emitted one `extension_ui_request` `select` with the three choices; answering the harness option produced the "Harness enabled" notice. The agent then ran `bash autoresearch.sh` without a policy block, logged `R1` from that receipt, recorded experiment evidence and saved a conclusive verdict; session settled. One `op:"run"` call was first rejected for an invalid `direction` value and then retried successfully. The interactive TUI dialog itself was not exercised.

### 0.6.0 deployment (2026-10-21)

| Host | Installed version / OMP | Observed result |
|---|---|---|
| Development Mac (`nima-studio`) | Enabled 0.6.0 through the existing checkout link / 18.12.2 | Permission-dialog smoke below passed |
| `nimarchy` | Installed `github:hoon-ch/omp-deep-research#v0.6.0`, enabled 0.6.0 / 18.12.2 | Installed skill contains the dialog guidance; smoke below passed |
| `nima-mbp` | Installed `github:hoon-ch/omp-deep-research#v0.6.0`, enabled 0.6.0 / 18.12.2 | Installed skill contains the dialog guidance; smoke below passed |

Each host ran the same throwaway driver: automatic plugin loading, `omp --mode rpc` with the RPC UI bridge, the host's default model, a disposable workspace with a pre-written `autoresearch.sh` printing `METRIC sample=7`, and `/deep-research --mode data --max-tools 6 --budget 1 …`. On all three: exactly one `select` dialog, the harness answer produced the "Harness enabled" notice, `bash autoresearch.sh` succeeded without a policy block, a verdict was saved, the session settled, no extension errors, exit 0. Every host also showed one or two rejected-then-retried `deep_research` calls from the model (`run` with an invalid `direction`, an empty `primaryMetric`, or a verdict citing run ID `R1` as evidence). Workspaces and the driver were removed. Existing OMP sessions were not terminated and must be restarted to load 0.6.0.

## 0.5.0: natural-language start (2026-10-19)

- `npm run verify`: TypeScript check and **129 tests passed**, no failures or skips. Regressions cover direct-start permission/budget/critic injection, idempotency, active/paused replacement refusal, fresh defaults after a cancelled authorized mission, and adapter receipt/evidence/verdict completion without a command.
- OMP **18.12.2**, `openai-codex/gpt-6.1-sol` (low), RPC/no-UI, disposable workspace: loaded the checkout's `index.ts` explicitly with extension discovery disabled and supplied its updated skill via `--append-system-prompt` with skill discovery disabled. The natural-language prompt asked for project Willow's retention period using only `source.txt`; no slash command or intake was used.
- Observed `op:"start"` (data, `allowExec:false`, `allowHarness:false`, no critic) → native `read source.txt:1-160` → receipt lookup → file evidence `E1` at `source.txt:1-3` → conclusive verdict citing `E1` (14 days) → `session_settled`. Every tool succeeded, no extension/RPC errors, process exit 0. Only the native `read` tool was enabled alongside the extension tool; this run did not exercise actual execution denial, automatic skill discovery, deployment or interactive clarification. Execution gates are covered by the adapter/policy regressions.
- Release checkout `npm run verify` passed again after the version bump (129 tests); `npm pack --dry-run` completed as `omp-deep-research-0.5.0.tgz`.

### 0.5.0 deployment

| Host | Installed version / OMP | Observed result |
|---|---|---|
| Development Mac (`nima-studio`) | Enabled 0.5.0 through the existing checkout link / 18.12.2 | Automatic extension/skill loading; RPC `help`, `status` (no mission), expected `deny` rejection; Korean `딥리서치 해줘` request → data mission without intake → native file read → E1 → conclusive verdict → settled, exit 0, no errors |
| `nimarchy` | Installed `github:hoon-ch/omp-deep-research#v0.5.0`, enabled 0.5.0 / 18.12.2 | Installed skill resolved correctly; the same automatic-load command smoke and Korean natural-language source→E1→conclusive mission passed, no execution permission, exit 0, no errors |
| `nima-mbp` | Installed `github:hoon-ch/omp-deep-research#v0.5.0`, enabled 0.5.0 / 18.12.2 | Initial attempt was blocked when the host went offline before installation. Once reachable again on 2026-10-19, installation succeeded; automatic-load RPC `help`, `status` (no mission), expected `deny` rejection, and the Korean natural-language source→E1→conclusive mission passed without intake or execution permission; settled, exit 0, no errors |

All three successful deployment missions used `openai-codex/gpt-6.1-sol` (low), only the native `read` tool plus the extension, automatic skill discovery without `-e` or a system-prompt override, and disposable workspaces. The requests asked for a retention period from `source.txt`; all completed with evidence `E1`, execution disabled and no critic. Temporary drivers/workspaces were removed. Existing OMP sessions were not terminated and must be restarted to load the updated plugin.

## Executed locally

| Check | Result |
|---|---|
| `npm run check` | Passed with TypeScript 5.8.3, strict/noUncheckedIndexedAccess |
| `npm test` | **101 tests passed; 0 failed, 0 skipped** |
| OMP 18.6.1 interactive load (`omp -e <repo>`) | Extension loaded; `/deep-research status` rendered `{"mission": null}` |
| OMP 18.6.1 live web missions (2 runs, small budgets) | `read` URL → receipt → evidence → conclusive verdict → `completed`; ledger held `mission_created`, `tool_counted`, `receipt_recorded`, `evidence_added`, `verdict_issued`; `todo` allowed and not counted (`1/4 tools`) |
| OMP 18.6.1 live `--mode data --harness` mission | Agent wrote `./autoresearch.sh` (wraps an existing `bench.js`, emits `METRIC`), ran `bash autoresearch.sh`; no policy blocks; run `R1` = `baseline` from observed metrics; file + experiment evidence; conclusive verdict |
| OMP 18.6.1 live intake (`/deep-research <objective>` without `--mode`) | Status showed intake; agent asked mode/scope/deliverable via `ask`; `op:"start"` created the mission (`intake_started` → `mission_created`). First run stopped after `start` because the intake prompt said "do not research yet"; the `session_stop` continuation then fired (`1/1 nudges`) and forced an inconclusive verdict. Prompt fixed; rerun researched in the same turn and completed (`5/5 tools`) |
| Live finding: `grep` with URL paths | OMP `grep` fetches `;`-separated URL paths. Evidence from it was correctly rejected (not a `read`), and `data` mode now blocks URL paths on every tool, not only `read` |
| OMP 18.6.1 live `--spec plan.md --harness --critic anthropic/claude-sonnet-5-5 --max-tokens 2000000` | Spec (Gajae-style keys) started the mission with declared metric `ms` (lower). Harness runs `R1` baseline → `R2` keep with `ASI` variant data; the task receipt recorded `models: ["anthropic/claude-sonnet-5-5"]` and `agentIds: ["DRCritic"]`; the critic record was accepted with `spawnReceiptId`; conclusive verdict. 18 `usage_recorded` events, status showed `500953/2000000 tok` |
| OMP 18.6.1 live two-segment mission (`--mode mixed --harness --critic … --metric ms --direction lower`) | Agent read the iterate brief, ran segment 0 (n=200000: baseline → keep), called `op:"segment"` for n=20000, ran segment 1 (baseline → keep); critic passed; exported `report.md` showed both segments, ASI columns and the host-observed critic pin |
| OMP 18.6.1 live web mission with critic, after adding `outputSchema` to the brief | Scout task item carried the brief's `outputSchema`; critic answered in the critic shape; attested critic record and conclusive verdict |
| OMP 18.6.1 live lifecycle | `pause` (aborted the turn) → `mode data` → `status` (paused, data) → `resume` (new pass, `0/6 tools`) → `cancel`; ledger held `mode_set`, `pass_paused`, `pass_resumed`, `mission_cancelled`. `runs` and `export` worked on a completed mission; `mode` on it was refused |
| OMP 18.6.1 headless | `omp --mode rpc --no-ui`: `/deep-research --mode web …` as a `prompt` ran to a conclusive verdict and `session_settled`; `status` went to stderr. `omp -p`: `help` printed to stderr; intake and mission start were refused with guidance (the host drops a command's queued turn and never wrote a session file) |
| OMP 18.6.1 live scout fan-out (`--mode web --max-children 4`, three tools to compare) | Agent read `view:"explore"`, spawned 3 scouts in one `task` call without a model pin; host resolved them through the user's `@smol` role (`modelRole: "smol"`, a cheap flash-class model). Status `3/4 scouts`; `usage_recorded {source:"children"}` events persisted ~1.16M scout tokens out of ~2.0M total; main model re-read leads, recorded 5 evidence items and a conclusive verdict. On two easier questions answerable from one known API the agent chose not to fan out |
| `npm pack --dry-run` | Passed; 21 files, packaging only |
| Plugin install from GitHub | `omp plugin install github:hoon-ch/omp-deep-research#v0.2.0` succeeded on macOS/OMP 18.7.0 and Linux/OMP 18.6.1 (the Linux host first needed `bun` on `PATH`; OMP shells out to it). `omp plugin link <checkout>` on macOS/OMP 18.7.0. On all three, `omp read skill://deep-research` resolved the skill from the plugin root and an RPC session answered `/deep-research help` and `status` |
| Field report (0.2.0, respeaker repo, intake → `mixed`, 5 scouts) | Two file evidence items were backed by a scout report (`read agent://FirmwareWakePipeline`) and by a receipt for a different file (`docs/validation-log.md` cited for `session_fsm.py`); 4 of 7 findings cited them. Fixed in 0.2.1 |
| OMP 18.7.0 live `--mode data` mission after the 0.2.1 fix (this repository) | All 4 file evidence items cited `read`/`grep` receipts whose recorded paths covered the locator files; conclusive verdict. File-level coverage only: line ranges inside a read file are not checked |
| OMP 18.7.0 live permission transition (`--mode data`, RPC, disposable workspace) | Without permission, the agent explained `allow harness`/`allow exec`, wrote no harness and saved an inconclusive verdict. User `allow harness` preserved the paused mission; explicit `resume` wrote and ran the harness, observed `METRIC sample=7`, recorded a baseline run and experiment evidence, and saved a second inconclusive verdict as requested |
| OMP 18.7.0 live permission commands on that paused mission | `allow exec` → `allow harness` → `deny` recorded replacement profiles without another agent turn or pass. Same mission id, evidence and runs remained. `mode web` after deny succeeded; `allow exec` in web mode was rejected without a new ledger event. OMP exited 0 |
| OMP 18.7.0 live permissionless `--spec plan.md` (mixed mode, RPC) | Agent explained the permission commands, created no harness, and saved an inconclusive verdict; OMP exited 0 |
| Throwaway intake-start smoke against the real extension factory | Bare command opened intake; `op:"start"` in data mode returned the permission guidance in its result while both permission flags remained false. This was an adapter smoke, not an interactive `ask` UI run |
| v0.2.2 deployment and installed-host smoke | `nima-mbp` (OMP 18.7.0) and `nimarchy` (OMP 18.6.1) installed the GitHub tag; the development Mac (OMP 18.7.0) uses the linked checkout. All three resolved the updated skill, answered RPC `help`/`status`, and rejected `allow harness`/`deny` with no mission without invoking a model or adding research events; all RPC processes exited 0 |
| 0.3.0 provenance fixes (R1–R4 from the v0.2.2 review): `npm run check`, `npm test` | Passed; **107 tests**, including host-shaped regressions for in-page links, a no-match `grep`, directory/`glob` coverage, a batch helper's answer posing as the critic (async and blocking) and a past critic answer re-recorded after new evidence |
| 0.3.0: OMP 18.7.0 live `--mode mixed --critic anthropic/claude-sonnet-5-5` (RPC, disposable workspace) | `grep` receipt recorded only the two matched files; URL `read` recorded `opened` separately from 31 in-page `links`; task receipt held `agents: [{id: "Critic", requestedModel: "anthropic/claude-sonnet-5-5"}]`; the `read agent://Critic` receipt carried the parsed critic answer and digest; critic and conclusive verdict accepted. **Finding:** plain text `read` results report the file only as `details.meta.source` (no `resolvedPath`), so file evidence from them was rejected and the agent fell back to the `grep` receipt. Fixed (host's own `resolvedPath` → `meta.source` order) and covered by a live-shaped test; replaying that session's tool results through the fixed builder recorded both read files |
| 0.3.0: OMP 18.7.0 live `--mode data --critic …` after that fix | `read server.js` / `read lib/config.js` receipts recorded their files; file evidence `lib/config.js:1-3`, `server.js:2-4` accepted from them; critic `C1` (agent `MissionCritic`, `pass`, `[E1, E2]`) and conclusive verdict with `criticId: C1`; no `deep_research` errors |
| 0.3.0 limitation fixes (line ranges, `listing` evidence, handed critic snapshot): `npm run check`, `npm test` | Passed; **112 tests**, including live-shaped `read` `displayContent`/`totalLines` and grouped `grep` display parsing, out-of-span and bare-file locators, listing evidence and an edited or summarized snapshot handed to a critic with the current digest |
| 0.3.0: OMP 18.7.0 live `--mode data --critic anthropic/claude-sonnet-5-5` (RPC, disposable workspace) | `glob tests/**` receipt listed both test files; `grep` recorded `lib/config.js` lines 1-3 and `server.js` lines 3-4 from the host display; `read` receipts recorded `[1,4]`/`[1,3]` as complete. File evidence `lib/config.js:1-3`, `server.js:1-4` and listing evidence for both test files accepted. The critic task item carried the snapshot; its agent record's brief hash matched the current snapshot, so `C1` (`pass`, `[E1–E4]`) and a conclusive verdict were accepted. Two listing attempts were rejected: `tests/` (a directory the glob did not list itself) and `a, b` (comma-separated, then parsed as one path). Both are now accepted (listed paths imply their parent directories; `, ` separates locator entries outside parentheses); this follow-up is covered by unit tests, not a second live run |
| 0.3.0: mandatory critic attestation, verbatim critic instructions, strict locators, child-budget release: `npm run check`, `npm test` | Passed; **113 tests**, including an unconfigured critic without spawn receipt or with an unpinned agent, shortened or rule-rewritten instructions, reflowed and JSON-embedded briefs, locators with extra text, URLs or split notes, and a rejected/partial task call releasing its subagent budget |
| 0.3.0: OMP 18.7.0 live `--mode data --critic anthropic/claude-sonnet-5-5 --max-children 3` (RPC, disposable workspace; two earlier runs with `--max-children 1`/`3` before the release fix) | Before the fix, the main model's critic `task` call with `context: ""` was rejected by OMP (`Missing context`) yet kept its subagent charge, so the corrected retry hit `Subagent budget: 0 of N left` and the run ended inconclusive. After the fix, a rejected 2-item exploration call recorded `children_released {children: 2}`; the critic agent record carried `instructed: true` and the current snapshot hash; file evidence `lib/config.js:1-3`, `server.js:1-4`, `tests/server.test.js:1` and listing evidence for `tests/server.test.js` were accepted; critic `C1` (`pass`, `[E1–E4]`) and a conclusive verdict with `criticId: C1`, with no `deep_research` errors |
| v0.3.0 deployment and installed-host smoke | `nima-mbp` (OMP 18.7.0) and `nimarchy` (OMP 18.6.1) upgraded from 0.2.2 by installing the GitHub tag; the development Mac (OMP 18.7.0) uses the linked checkout. On both remote hosts `omp read skill://deep-research` returned the updated skill (it documents `"source": "listing"`); in a temporary directory, RPC `help`, `status` (`{"mission": null}`) and `deny` (rejected: no mission) ran without an assistant turn, and the RPC processes exited 0 |
| 0.4.0: OMP 18.11.0 live `--mode web --critic @review_worker --budget 2 --max-tools 10 --max-children 3` (RPC, disposable workspace, linked checkout) | `--critic @review_worker` resolved to `openai-codex/gpt-6.1-sol` at start. The agent read the LICENSE URL, recorded web evidence, spawned `deep-research-critic` (task receipt `agents: [{id: "LicenseCritic", roleModel: "openai-codex/gpt-6.1-sol", instructed: true, briefs: [<current snapshot hash>]}]`), read `agent://LicenseCritic`, recorded `C1` (`pass`) and a conclusive verdict with `criticId: C1`. The child session's own `model_change` was `openai-codex/gpt-6.1-sol` (not a fallback); no `deep_research` errors; settled in 72 s |
| 0.4.0: versioned critic packet and large evidence sets | `npm run check` and **126 tests** passed. Boundaries cover 100/101/500-item conclusive verdicts, exact ID coverage/order, schema/content tampering, source-link/metric reassignment, notes/flag/mode staleness, host-derived hash and historical-record compatibility. **90 structural scenarios**, zero retained-packet attestation/integrity failures |
| 0.4.0: native OMP 18.11.0 autoresearch | Actual `init_experiment`/`run_experiment`/`log_experiment` receipts retained. Equal 22-call direct critic comparison: retained baseline **526,075** input → final **373,773** (28.95% lower); final labels 22/22, independently verified planted defects 17/17. Latest native exact-packet run revalidated the same preserved responses, passed 126 tests and was kept; no duplicate critic usage. Initial native activation failures and baseline raw-answer rollback loss are disclosed in the [report](https://github.com/hoon-ch/omp-deep-research/blob/v0.7.1/docs/CRITIC_CONTEXT.ko.md) (removed with the critic in 0.8.0) |
| 0.4.0: OMP 18.11.0 live exact packet-v2 mission | `LICENSE:1-21` → E1 → actual `deep-research-critic` → C1 pass → V1 conclusive/criticId C1; collector completed. Host stored full packet hash `d9be9bca244683ebae3015716c895cb894836c523d3aa953c9dffbfff820864c`. Saved child session confirmed `openai-codex/gpt-6.1-sol`, no fallback, input 4,355/output 452. Earlier prototype smoke reached critic/verdict but had one corrected verdict error and an oversized-history collector failure; its receipts remain separate |
| 0.4.0 release checkout: `npm run verify`, `npm pack --dry-run` | TypeScript check and **126 tests** passed; package dry run completed as `omp-deep-research-0.4.0.tgz` |
| 0.4.0 release checkout: OMP 18.11.0 live data mission (RPC, disposable fixture) | `policy.txt:2-3` → E1 (30-day retention and deletion afterwards), fixture-scope E2 → V1 conclusive; zero scouts, no critic, no execution. Session settled, exit 0, no extension/RPC errors. Local automatic plugin loading and RPC `help`, `status` (`{"mission": null}`), `deny` (no-mission rejection) also passed without invoking an agent |
| v0.4.0 deployment: development Mac (`nima-studio`, OMP 18.11.0) | Existing plugin link resolves to `/Users/hoon-ch/repos/omp-deep-research`; `omp plugin list --json` reports enabled version 0.4.0. Automatic-load RPC `help`, `status`, `deny` and the live data mission above passed. `omp plugin doctor` reported 0 errors and one missing package-manifest warning |
| v0.4.0 deployment: `nima-mbp` (OMP 18.11.0) | Installed `github:hoon-ch/omp-deep-research#v0.4.0`; plugin list reports enabled version 0.4.0. The read-only `deep-research-critic` agent is present with `model: "@review_worker"`. Automatic-load RPC `help`, `status` (`{"mission": null}`), and `deny` (no-mission rejection) passed, with no agent invocation or extension/RPC errors; exit 0 |
| v0.4.0 deployment: `nimarchy` (OMP 18.12.2, 2026-10-19) | Offline during the 2026-10-15 rollout (Tailscale `Online: false`, SSH timed out). Once back online, upgraded from 0.3.0 by installing `github:hoon-ch/omp-deep-research#v0.4.0`; plugin list reports enabled version 0.4.0. `omp read skill://deep-research` resolved the skill from the plugin root; the read-only `deep-research-critic` agent is present with `model: "@review_worker"`. In a temporary directory, automatic-load RPC `help`, `status` (`{"mission": null}`) and `deny` (no-mission rejection) passed with no agent turn or extension/RPC errors; exit 0. Existing OMP sessions on updated hosts must be restarted |

Environment: macOS arm64, Node.js **24.17.0**, TypeScript **5.8.3**, Node type definitions **25.1.0**. Earlier live runs used OMP **18.6.1**; the v0.2.1–v0.3.0 local smoke runs used **18.7.0** (Homebrew).
Node's experimental TypeScript stripping executes the tests. Its experimental warning is expected.
OMP facts used by the adapter (tool names, `GITHUB_READONLY_OPS`, bash exit handling, `setWidget`, print-mode command dispatch, `Usage`, async task delivery, task `outputSchema`, scout `model: "@smol"`, in-process subagents with shared module state and `agent.parentId`) were checked against OMP tag `v18.6.1` sources.

## What the tests cover

- Mission and intake lifecycle (intake blocks research tools, `start` keeps operator settings and is refused without an intake, cancel retires it), explicit mode checks, operator `mode_set`, bounded passes, pause/resume/cancel/clear, branch-local replay and schema-version rejection, `reset-ledger` recovery and fail-closed tool blocking on an unreadable ledger. A ledger written before 0.8.0 replays with the settings and events of removed features skipped.
- Read-only missions: `bash`, `eval`, writes and edits blocked in web, data and mixed mode; nothing announced or granted at start; the commands and options of removed features rejected instead of opening an intake.
- Budget flag parsing (`--budget`, `--max-tools`, `--max-children`, `--max-minutes`, `--max-tokens`, `--max-cost`).
- Request-ID idempotence, including a repeated verdict after the mission becomes terminal.
- Recorded source receipts: `opened` (requested URL and host-reported `url`/`finalUrl`) vs. output `links`; a link inside a page cannot back web evidence. File receipts hold only files whose content was returned, with shown line spans and completeness (`read` via `resolvedPath`/`meta.source` and `displayContent.lineNumbers`/`totalLines`; summaries, truncation and selectors; delimited reads without lines; `grep`/`ast_grep` `details.files` with grouped and single-file display rows). Locator ranges (`N`, `N-M`, `N+K`, `#L…`) must fall inside shown spans; bare files need complete reads. `listing` evidence from `glob`/`find` paths (and their parent directories) without ranges. Deduplication and preservation of contradictory evidence; conclusive verdicts must confront contradicting evidence.
- Rejection of search snippets as original web evidence, failed reads and fabricated source locators.
- Token/cost budgets from `message_end` usage; stderr output and print-mode refusal without a UI.
- Ordinary research: the citation check runs only after the main session read the skill and only for a request that read it or used the web; fetched addresses come from URL arguments, shell and eval code, host-reported redirects and subagents; addresses in code and local hosts are not citations; one continuation per request; nothing is stored in a session that never loaded the skill.
- Subagents: each `task` item counts against `--max-children` (oversized batches blocked, explore brief reports `childrenLeft`), and items a rejected or partial call did not spawn are released; a scout bound to an active `data` mission is denied web tools, its usage is persisted only by the main session as `children` usage, it is blocked once the mission pauses, and a scout first seen with no active mission is not governed.
- No load-time side effects, no existing `/autoresearch` replacement, and no dynamic source material interpolated into the system prompt.
- Explicit-only report creation, traversal/symlink rejection, no report overwrite, valid Markdown/JSON/JSONL output, escaped untrusted text.

## Not executed or guaranteed

1. **Real OMP integration (partial):** observed live: loading, TUI commands, intake, token metering, pause/mode/resume/cancel, export, RPC headless, print-mode refusal, one `session_stop` continuation. Not observed live: branch switching, compaction, `reset-ledger` on a real corrupted session, `--max-cost` exhaustion. The citation check was observed only in RPC sessions, without a subagent's fetch.
2. **Live evaluation:** small benchmarks only.
3. **Distribution:** not published to npm; installs come from GitHub tags through `omp plugin install`, which needs `bun` on `PATH`. A marketplace catalog was not created.
4. **Security and cost isolation:** read-only policy and budgets are not an OS sandbox or a kill switch for running commands; subagent governance and metering rely on OMP running subagents in-process.
5. **Evidence truth:** receipts record observed tool results; they do not automatically establish source authenticity or entailment, and nothing reviews a verdict independently.

## Installed-host smoke checklist

Run in a disposable working directory before enabling this extension globally.

- Load the complete package with `omp -e /absolute/path/to/omp-deep-research`. Confirm no extension load errors and `/deep-research help` works.
- Ask a research question in plain language. Confirm that no mission, dialog or status text appears, and that an answer linking a page the session never fetched gets one citation-check continuation.
- Start a web mission with a small `--budget` and `--max-tools`. Open a primary source, inspect `deep_research` receipts, and save evidence linked to that exact URL.
- Try a source locator absent from the referenced receipt; expect rejection. Try a conclusive verdict without evidence; expect rejection.
- Pause and resume; verify the old evidence remains and a new pass budget appears. Cancel/interrupt; confirm no unsolicited restart.
- Switch or branch a session and return; verify the displayed mission follows only the active branch. Compact and read the durable mission again.
- Observe one `session_stop` continuation and the final bounded stop. Host-level continuation suppression may stop earlier than the plugin budget.
- In an active data or mixed mission, confirm that `bash` and a file write are blocked, that existing result files can be cited as file evidence, and that `/deep-research allow exec` is rejected as removed.
- Change the mode of an open mission with `/deep-research mode`.
- Headless: send `/deep-research --mode web …` as a `prompt` to `omp --mode rpc --no-ui` and wait for `session_settled`.
- Export twice. Confirm two new report directories and valid Markdown/JSON/JSONL. Inspect sensitive content before sharing.
- Run the real GitHub workflow after authorized publication; do not treat the included CI definition as a completed CI run.

Detailed API provenance and known differences from Gajae are in [COMPATIBILITY.md](COMPATIBILITY.md).
