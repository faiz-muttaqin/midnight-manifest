# Report and handoff templates

Copy into assigned `reports/<packet-id>.md`; preserve IDs. Use only relevant sections but make scope, limitations and evidence mandatory. Avoid claiming tests or media inspection not done.

## Specialist report

```markdown
# <packet ID> — <title>
Status: submitted / needs verification / reviewed
Author role:
Reviewer:
Date:
Base commit:
Decision question:
Scope (period/region/game version/platform/players):
Budget and exclusions:
Methods and exact searches:
What was actually opened/read/watched/played/tested:
What was not accessible / not done:

## Executive decision
Recommendation, alternatives, confidence and why; what would falsify it.

## Evidence ledger
| Finding ID | F/I/H/P/U | Claim | Source ID / exact URL | Locator (page/section/item/timecode) | Evidence state | Date/event date/context | Confidence / limitations |
| --- | --- | --- | --- | --- | --- | --- | --- |

## Findings and competing evidence
Explain sample, applicability, conflicts, source bias, unknowns.

## Translation into design
| Candidate ID | Evidence IDs | Player problem/choice | Mechanic/feedback/recovery | Learning/fiction caveat | Fit to mode | Effort/dependencies | Experiment and acceptance |
| --- | --- | --- | --- | --- | --- | --- | --- |

## Review and next steps
What to accept/reject/defer, open decisions and source/asset rights.
Suggested paths / separate PR scope (no runtime edits by research agent).
```

## Historical or operations case card

```markdown
Case ID:
Place / period / geography:
Primary evidence IDs:
Secondary/corroborating IDs:
Actual workflow and actors (diagram/table):
Goods, vessels, tools, clothing, architecture and records:
Problem: observed cause -> consequence -> response:
Technology adoption/continuity, uncertainty and anachronism cautions:
Labor/cultural/environmental context:
Proposed player action -> choice -> feedback -> recovery:
What is simplified/fictional; learning card and citations:
Rights/access / visual item IDs:
Review:
```

## Walkthrough observation

```markdown
Game / edition / build / platform:
Official/developer source and video URL:
Creator / session type / players / input:
Date, actual sampled time ranges (do not invent):
| Start–end | Direct observation | Interpretation | Transferable principle | Mismatch/risk |
| --- | --- | --- | --- | --- |
First/mid/late and retry/unlock sampled? What missing?
Core loop, difficulty, UI/assets, cooperation, onboarding and failure:
Documented development influence vs inferred similarity:
Original adaptation and test; reject copy:
```

## Visual reference record

```markdown
Reference ID:
Item title and exact catalog URL / institution / object ID:
Creator and creation date (vs upload date):
Place/period, confidence:
Visible details (directly inspected or metadata only):
Category: cargo / boat / structure / worker / equipment / layout / audio
License/rights URL, attribution, permitted use and restrictions:
Status: reference-only / approved for specified use / rejected:
Original design adaptation (not copy):
If an authorized file is stored: path, hash, edits, source terms, reviewer:
```

## Level / mechanic experiment

```markdown
Level/experiment ID, mode, chapter, learning goal:
Evidence and problem card IDs:
Config/build/seed and control:
Prior mechanics and one new variable:
Map/cargo/equipment/asset dependencies:
Objective, player decisions, feedback, recoverable failure:
Seat scaling and solo fallback, accessibility, information fairness:
Scoring/unlock and teaching/debrief:
Metrics, sample, acceptance, risks, rollback:
Results (only if run) / limits:
```

## Orchestrator decision / agent assignment

```markdown
Decision or packet ID:
Owner / lead / independent reviewer:
Base SHA and allowed paths:
Question, inputs, excluded work:
Budget and expected output:
Dependencies and gates:
Evidence/report references:
Alternatives and tradeoffs:
Decision: proposed / accepted / rejected / deferred / blocked
Rationale, uncertainty, owner approval:
Next action, PR and tracker updates:
```