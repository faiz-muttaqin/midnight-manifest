# Maritime research tracker

Baseline 2026-12-09, PR #28 main. Separate from [implementation tracker](../../tracker.md). All specialist packets unassigned and not started; seed draft/catalog prepared by the initiating assistant. No agents launched. Owner will choose Deep Research batches and delegate to orchestrator. Research status values: Seeded, Queued, Assigned, Investigating, Submitted, Needs verification, Reviewed, Accepted/Rejected/Deferred, Blocked. Accepted report does not mean shipped. Orchestrator records assignment, report link, source IDs, base SHA, reviewer, date and decision ID. Add rows for regional subdivisions instead of overwriting scope.

| ID | Lead / scope | State | Depends on | Output / gate |
| --- | --- | --- | --- | --- |
| R0 | Orchestrator: scope/budget, owner selection | Seeded | This handoff reviewed | Approved packet scope and priority; no runtime approval |
| R-BENCH | Benchmark + documented development lineage | Submitted; merged #30; needs verification | R0 | Actual timestamped walkthrough samples and developer sources, transfer/reject |
| R-LEARN | Difficulty/flow/learning, 4% verification | Submitted; merged #31; needs verification | R0 | Evidence and measurable alternatives |
| R-HIST-SEA | Nusantara, Melaka, Singapore | Queued | R0 | Dated case/timeline/visual records |
| R-HIST-IO | Swahili, Arabia, South Asia | Queued | R0 | Regional case cards, independent evidence |
| R-HIST-EA | East Asian ports | Queued | R0 | Regional evidence |
| R-HIST-EU | Mediterranean/Atlantic Europe | Queued | R0 | Regional evidence and sensitive histories |
| R-HIST-AM | Americas/Caribbean | Queued | R0 | Regional evidence and sensitive histories |
| R-HIST-OC | Oceania/Pacific | Queued | R0 | Regional evidence |
| R-HIST-TECH | Cross-region steam/mechanization/container timeline | Queued | R0 | Adoption/overlap, avoid linear universal claims |
| R-OPS-01 | CH01–02 local/fishing/coastal | Submitted; merged #32; needs verification | R0; align date with history | Real workflow and problem cards |
| R-OPS-02 | CH03–04 merchant/quay | Queued | R0; align date with history | Real workflow and problem cards |
| R-OPS-03 | CH05–06 industrial/general cargo | Queued | R0; align date with history | Real workflow and problem cards |
| R-OPS-04 | CH07–08 container/automation | Queued | R0 | Real workflow and problem cards |
| R-SYS | Shared verbs and two mode rulesets | Queued | Initial R-BENCH, R-LEARN and relevant ops findings | Alternatives, prototype mechanics and costs |
| R-LEVEL | Curriculum, map, matrix, prototype 3 levels | Queued | R-SYS, R-LEARN, CH01 case cards | 3-level spec and chapter candidate matrix |
| R-ART | Visual bible, moodboards, original designs | Queued | Initial historical/ops cases | Per-era asset brief, references and rights |
| R-TECHART | Asset production and budgets | Queued | R-ART; current stack audit | Modular pipeline and measured prototype plan |
| R-ARCH | Feasibility, code audit, config/authority | Queued | R0; refine after R-SYS | Incremental architecture and PR estimates |
| R-UX | Mode, progression, touch and teaching UX | Queued | R-SYS/R-LEVEL initial | Wireframes and user tests |
| R-NARR | Educational notes, terminology, context | Queued | R-HIST/R-OPS, R-LEVEL | Fact/fiction-tagged content |
| R-AUDIO | Ambience and feedback | Queued | R-ART/R-HIST | Source/rights and accessible sound plan |
| R-QA | Independent research + test gates | Queued | R0; review all reports as submitted | Evidence, safety, access, fairness and validation |
| R-RIGHTS | IP, source rights, naming/culture review | Queued | R0; review reports/art | No blocked source reuse; name options not clearance |
| R-INT | Integrate reviewed GDD and implementation queue | Queued | Selected reviewed packets | Decision record, owner-approved prototype scope |

## Candidate priority rubric (not assigned)

For each packet score 1–5 with rationale: decision impact, uncertainty reduction, dependency unblock, cost/risk of wrong assumption; divide or compare with estimated effort, access and overlap. Prefer minimal evidence that changes near-term decisions. Compare e.g. CH01 operations + asset reference, difficulty research, benchmark/prototype architecture before broad historical coverage; do not predetermine next Deep Research without owner review. Parallelize non-overlapping regional/technical research; defer deep later-era asset details until chapter scope justified.

## Stage gates and acceptance

| Gate | Required evidence | Owner decision |
| --- | --- | --- |
| S0 handoff | Draft + source/roles/templates/matrix, review PR | Select orchestrator and research packets |
| S1 evidence | Independent reviewed source-backed reports, conflicts/gaps | Prioritize prototype and open decisions |
| S2 integrated GDD | Mode rules, 3 levels, reuse plan, cost, metrics, rights and compatibility | Approve prototype scope, not 80 levels |
| S3 prototype | Playable 3 levels, actual human/device tests, iteration, existing mode not regressed | Stop/refine/expand |
| S4 chapter | 10 levels, measured mastery/retry and content authoring cost, safety/access | Approve more chapters |
| S5 expansion | Per-chapter evidence, content budget, player learning/fun, release regression | Expand up to 80/120 only when justified |

## Decision log (seed)

| ID | Decision / proposal | State | Rationale / evidence |
| --- | --- | --- | --- |
| DEC-001 | Keep current name; consider The Manifest | Open | Owner suggestion; trademark/search/identity review outstanding |
| DEC-002 | Two shared-core modes: campaign + deduction | Proposed | Owner direction; R-SYS/R-ARCH, prototype needed |
| DEC-003 | 8x10 level slots; 12x10 stretch | Proposed | Scope/cost unvalidated; no release promise |
| DEC-004 | 4% as testable within-chapter hypothesis, not compound global rule | Proposed | Math and flow caveat; R-LEARN required |
| DEC-005 | Global maritime history with SEA anchor, distinct place/time, technology coexistence | Owner direction | Historians/ops must verify cases |
| DEC-006 | Fun before realism, evidence-labelled educational abstraction, original assets | Owner direction | Cross-review across disciplines |
| DEC-007 | Research parallel to existing core game; no default change | Seed boundary | Existing implementation tracker remains authority |
| DEC-008 | First 3-level prototype, then 10-level chapter | Proposed | Avoid high-cost content before human evidence |

Next integration PR should record actual owner, assignment date, report paths and statuses. Do not change other agents' statuses without evidence; explicit blocked reason and next step.

## Linked immediate game review

OWNER-PLAY-001 / G0d: [owner gameplay feedback](../../review-owner-gameplay-2026-12-09.md), 15s displayed final delivery, human Smuggler, reported bots. P0 current-loop review in the [implementation tracker](../../tracker.md); research inputs R-SYS/R-LEVEL/R-OPS-01/R-BENCH/R-QA. Unassigned. DEC-009 (owner direction): prioritize meaningful logistical decisions and physical/operational obstacles over slowing bots or expanding content; alternatives and acceptance require evidence. No new implementation approved, no change to S0–S5 campaign gates.

## Research integration proposal (2026-12-09)

R-SYS partial report: [core-loop and task interactions](reports/R-SYS-task-interactions.md), **Reviewed with revisions (integration author); independent review pending**. Full R-SYS/R-LEVEL/R-ARCH still open. Initial main a91aa43; refreshed main 5d80fae includes #30 R-BENCH, #31 R-LEARN and #32 R-OPS-01 as submitted reports, not accepted findings. #33 G0 and #34 E2 implementation PRs remain open at refresh. No claim of assigned agents or accepted full packets. Orchestrator refresh heads and review independently. DEC-010 proposed: TL-X1a reuse manifest orders, isolate staging, then verify, conditional cart; reject arbitrary delays, waves without productive work, compulsory modal minigames. DEC-011 proposed: preserve current seal/role rules in task experiments, compare sabotage and E3 separately. See TL-E01–09 and pending QA/owner gate. No change to S0–S5 or level matrix.
