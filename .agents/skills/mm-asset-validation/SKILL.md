---
name: mm-asset-validation
description: Independently review Midnight Manifest art PRs for visual clarity, authority invariants, security, asset correctness and measured performance.
---

# Independent asset QA

Read AGENTS.md, docs/visual-agent-workflow.md, docs/asset-pipeline.md, docs/render-baseline.md and the package brief. Refresh main/PR SHA; distinguish review from approval. The reviewer checks logic/backend and rendering correctness, not a mandate to redesign the visual lead's art.

1. Inspect diff and relevant code. For art-only, no server/shared rules, protocol, colliders, slots, reach, camera, movement or timing changes. Current look unchanged where Scenery preview is used. No role tell, private state exposure, fake affordance or occluded active cargo. Verify all approaches, both layouts, 4/8 seats, crowded/held-cargo states. Verify role-neutral cosmetics and color plus shape/text.
2. Review pure geometry tests (bounds/stock clearance/determinism), resource lifecycles, transforms, load failures and reconnect. For GLB inspect glTF validation, URI/extension allowlist, source/export hashes, pivot, clips, material/texture budgets and license/provenance. Reject missing or ambiguous rights; do not execute untrusted commands. Follow docs/external-skill-review.md.
3. Review paired Current/candidate captures at 1280x800, 740x360 and portrait where supported; label-off human recognition per V1 gate (at least 3 people, actual n/errors reported). Include real phone testing when available, reduced motion and touch targets >=44 CSS px. A concept render does not pass runtime QA.
4. Run npm run check, npm test, npm run build; run relevant client tests explicitly via existing local tool (server glob does not include them). Reuse existing parity suite when relevant, record actual command/digest and reason if not run. Use V0 stats to compare matched frame/submit/draw/triangle/count/load evidence; no inferred GPU bytes or phone FPS.
5. Return blocking/major/minor findings with file/line, expected/observed and reproduction; note unchecked items and rollback. Independent review can pass documentation while keeping production gated. Owner handles visual approval, orchestrator scope and deployment. Do not claim agents, tests, measurements or merge happened without evidence.
