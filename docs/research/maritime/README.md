# Maritime game research program — orchestrator entry point

Owner direction, 2026-12-09. Seed baseline: [main at 12f45d9](https://github.com/faiz-muttaqin/midnight-manifest/commit/12f45d9d1aeeb2fd52349b8ed6688c2ab8470f61), through PR #28. This is a **research and pre-production handoff**, not an approval to build 80 levels, rename the product, alter current defaults or start new agents automatically.

The ambition: an original, enjoyable cooperative logistics and social-deduction game that teaches how maritime trade and port work have changed across the world. Fun, agency and accessibility come first; historical and operational authenticity informs mechanics and visual design rather than becoming a lecture. Southeast Asia is an important starting point, not the geographic limit. Research worldwide, respect regional differences and continuity of older technologies. Names are open: Midnight Manifest (existing), The Manifest (candidate), Trade Journey (campaign label), Midnight Shift (deduction label). No trademark/store/domain availability review or rename yet.

## Read in this order

| Document | Purpose |
| --- | --- |
| [Game design draft](game-design-draft.md) | Product pillars, modes, level progression, 8 candidate chapters / 80 level slots, first playable campaign scope |
| [Agent roles and research briefs](agent-briefs.md) | Specialist roles, bounded assignments, inputs, outputs and cross-review |
| [Research guidelines](research-guidelines.md) | Evidence quality, historical accuracy, game walkthrough method, asset rights, reporting rules |
| [Source and visual reference catalog](source-catalog.md) | Seed links by domain/era, individual archival image records and video targets; verification states |
| [Research tracker](tracker.md) | Research packets, dependencies, status, owners, gate criteria and decision log |
| [Report templates](report-template.md) | Copyable research, benchmark, case study, asset, design experiment and decision formats |
| [Level matrix](level-matrix.csv) | 80 candidate slots, first chapter seeded; not production backlog or a validated level design |

Keep current product, architecture and implementation sources separate: [product](../../product.md), [engineering](../../engineering.md), [advanced plan](../../advanced-gameplay-plan.md), [meeting/camera](../../meeting-camera-research.md), [work tracker](../../tracker.md), [asset pipeline](../../asset-pipeline.md). The main tracker is authoritative for shipped work. This research tracker is authoritative for research packets only.

At the reviewed baseline the main tracker records C0a/C0b meeting and quick claims, B2 optional pier prep, D1 bot refactor, F0 character facing, E1B follow camera and perspective setting as shipped (some experiments); C0c text remains blocked on moderation; G0 pacing, active-human A3, E1C visibility and other work remain pending. The load-test harness is present but production load testing requires owner approval. All-human fun and balance are not established. Keep this track parallel and avoid redoing those packages.

## Orchestrator contract

1. Refresh main, AGENTS.md and both trackers before each batch. Pin source commit and packet ID. Owner chooses next valuable Deep Research batch after this PR; all packets initially unassigned. Do not imply agents are running.
2. Assign a bounded scope and writable path to each specialist. Distinguish research agents (docs only) from implementation agents. One lead per packet; reviewers are independent. Work in separate branches/worktrees; no concurrent editing of shared canonical files or direct commits to main.
3. Researchers deliver evidence IDs, source locators, counterevidence and explicit uncertainty with actionable recommendations. Each report is independent, reproducible and links to exact inputs. They do not decide production scope or silently promote hypotheses.
4. Orchestrator reconciles contradictory reports, updates shared source registry/level matrix and research tracker in integration PRs. Record accept/reject/defer rationale and affected existing package IDs; do not mark a merged report as shipped gameplay. Seek owner approval for direction, budget, rename, default rules, new services or external tests.
5. Select next work by information value: which unresolved decision blocks a small prototype, how costly an incorrect assumption would be, evidence quality/gap, and effort. Score and explain; no predetermined Deep Research order beyond dependency and safety gates. Combine narrow tasks only when scope and evidence fit.
6. Gate sequence: R0 scope -> evidence reports -> cross-review -> integrated design v1 -> approved 3-level prototype -> human/real-device evidence -> 10-level chapter -> further chapters only after content economics and playability pass. Stop or re-scope at each gate. Existing G0/A3 and current release safety rules stay in force.

No mass asset download, competitor extraction, game purchases, live-host stress tests or user-facing changes are authorized by this handoff. Research sources are linked, not copied into runtime. All repository docs and UI copy use English.

## Immediate owner gameplay review

[OWNER-PLAY-001 / G0d](../../review-owner-gameplay-2026-12-09.md) is a P0 core-loop review prompted by the owner's reported 15-second assisted round. The existing game must present meaningful work, route choices and recoverable port problems, not just slower bots. The orchestrator should prioritize this scoped review alongside current G0/A3 and consider R-OPS-01 / R-BENCH / R-SYS as inputs; do not require completion of worldwide history before fixing the present gameplay.

## Reviewed task research

[Core-loop and Task Design Library](reports/R-SYS-task-interactions.md) synthesises the two recent Deep Research reviews with main a91aa43 and subsequent merged reports #30–32 (refreshed main 5d80fae), plus open runtime PRs #33–34. Validate merged manifest experiment; consider staging, bounded verification and conditional cart as supplements to the [integrated plan](integrated-plan.md), which owns the queue. See latest reconciliation in the report. Keep branch results and human evidence separate; orchestrator/QA review before implementation or promotion.

## Visual and spatial research (Partial, merged 2026-12-10)

- [R-ART reviewed direction](reports/R-ART-reviewed-direction.md), [owner visual audit](reports/R-ART-visual-audit.md) and [orchestrator handoff](reports/R-ART-orchestrator-handoff.md): candidate art direction (stylized miniature 3D as a target), corrected claims ART-R01 to R12, source ledger, candidate asset briefs ART-A01 to A09. Not an art bible or approved assets.
- [R-LEVEL spatial flow](reports/R-LEVEL-spatial-flow.md): pattern library and geometry experiment proposals (E1A-CS, E1A-BP). Proposals only.
- [E1A-0 route audit](../../e1a-route-audit.md): measured routes and carry slack on the current maps.
- [R-QA-03](reports/R-QA-03.md): independent source review of R-LEVEL and R-ART.
- Development packages built from these: [integrated plan](integrated-plan.md), Phase 1b.

## Historical visual material culture

[Visual reference registry](visual-reference-registry.md) links the reviewed SEA and partial global research, 29 reference rows and 50 candidate asset families. Includes exact available source URLs, inherited evidence states, rights gaps and task mappings. North Java c.1860–1890 is a CH01 working reference only; global candidates are not approved chapters. No source image reuse or final art decisions.
