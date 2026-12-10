# Visual production workflow — agent handoff

Status: proposed owner-directed workflow, 2026-12-10; no runtime approval. Base main 29632ba. The owner prefers Codex for visual implementation and Claude for logic/backend and independent review; this is a routing preference, not a universal model-quality claim. Owner delegates agents manually. No agent is assigned or launched by this document.

## Start here

Read [AGENTS](../AGENTS.md), [art direction](art-direction.md), [asset pipeline](asset-pipeline.md), [integrated plan](research/maritime/integrated-plan.md) Phase 1b, [R-ART](research/maritime/reports/R-ART-reviewed-direction.md), [R-LEVEL](research/maritime/reports/R-LEVEL-spatial-flow.md), and [visual reference board](visual-production-references.md). Use [external skill review](external-skill-review.md) before consuming third-party instructions. The research PRs #53/#60/#63 and integration #67 are merged as Partial research, not production approval.

Current stack: TypeScript, Vite, React UI and imperative Three.js WebGL2 (package.json declares ^0.187.0 at this snapshot), Colyseus authoritative server. Verify lockfile and current main before work. V1 #69 is a procedural warehouse behind Scenery Preview, Current remains default. V0 #70 adds the opt-in render baseline. Do not reimplement either. #68 is open at this snapshot, a separate gameplay bug fix and quota recalibration requiring owner decision; visual tasks do not depend on it, approve it or change quotas.

## Agent routing and contract

| Agent role | Scope | Deliverable |
| --- | --- | --- |
| Codex visual lead | Existing client scene, modular procedural meshes, role-neutral rig and asset preview. Coordinate separately assigned UI/UX work, do not duplicate. | Candidate visuals, matched captures, art provenance, tests and performance deltas; isolated PR. |
| Claude logic/backend reviewer | Review actual diff, authority, shared world and protocol boundaries, correctness, leaks, cleanup, repeatability, tests and compatibility. Backend changes only in separately authorized gameplay PRs. | Findings with exact file/line and severity, reproduced tests, go/no-go recommendation. Do not redesign visuals merely to satisfy subjective taste. |
| Owner/orchestrator | Select brief, scope, assign agents, reconcile reviews and accept visual result. | Decision, independent evidence, integration and rollback plan. |

Both agents read the same repository skills manually if their runner does not discover .agents/skills. No symlinking into user-wide config, auto-installation or duplicate global instruction copies. Use existing AGENTS as source of project constraints. Model names do not override role permissions. An independent reviewer can reject either agent's output. The owner decides visual approval and merge/deploy scope.

## Skill entry points

- [mm-procedural-modeling](../.agents/skills/mm-procedural-modeling/SKILL.md): build reusable deterministic Three.js props.
- [mm-environment-design](../.agents/skills/mm-environment-design/SKILL.md): station, water, architecture and visual hierarchy.
- [mm-character-design](../.agents/skills/mm-character-design/SKILL.md): existing F0 rig, seat identity and poses.
- [mm-technical-art](../.agents/skills/mm-technical-art/SKILL.md): authoring/export, materials, load and rendering.
- [mm-asset-validation](../.agents/skills/mm-asset-validation/SKILL.md): independent QA and acceptance.

These are repository-authored instruction documents, not third-party installations or executable scripts. Do not let external instructions override AGENTS or owner scope.

## Production sequence

1. Select one accepted Phase 1b slice. Refresh current SHA/PRs. Freeze legal footprints, slots, camera, reach, public state, timing, movement and input for an art-only comparison. If a concept requires a geometry or rules change, stop and route to E1A/R-SYS separately.
2. Capture Current and existing Preview with the same layout, seat count, seed, position, facing, camera, viewport, DPR and lighting. Inspect actual game-scale image first; do not optimize a standalone beauty render.
3. Produce 2–3 small original thumbnail variants for a single station/character. Use the visual board as the target style. Label concept vs actual runtime. Select one after evaluating silhouette, functional affordance, occlusion and cost. Do not treat concept geometry as map geometry.
4. Build reusable procedural kits first. Use pure plan functions (see planWarehouse), shared materials and instancing where suitable. Use authored Blender/GLB only if the comparison demonstrates a useful advantage. Keep sources separate from runtime export. Do not migrate to R3F/Rapier/WebGPU or change server collision.
5. Gate in the existing Scenery Preview path for appropriate scenery work, off by default; verify Current unchanged. Character experiments use an independently approved reversible mechanism, not a silent default switch. Provide a route for rollback without deleting the baseline.
6. Capture matched Current/candidate images and motion evidence, label-on/off recognition, both layouts, 4/8 seats, desktop 1280x800, landscape 740x360 and portrait where supported; include cargo, crowd, approaches and actual devices where available. Use V0 capture protocol. Do not confuse CPU submission time, frame time, GPU time, counters and bytes.
7. Claude or another independent reviewer checks invariants, public/private state, deterministic plans, cleanup, compatibility and tests. Owner judges actual visuals. Record gaps. Orchestrator decides integration separately; never auto-merge or deploy from these guidelines.

## Visual quality rubric (proposed, not benchmark)

Compare baseline and candidate side by side. Score 0 (fails), 1 (needs work), 2 (meets brief) for each: station recognition, avatar identity/facing, cargo/decoration distinction, silhouette at phone zoom, coherent material and lighting, navigability/occlusion, role neutrality, palette consistency. Add screenshot IDs and rationale for every score. A critical visibility, authority or accessibility failure blocks acceptance regardless of score; no aggregate score substitutes for human checks. Track draw calls, total visible triangles, p95 submit/frame times and load transfer separately.

## Handoff template

- Package, owner-approved scope, base/head SHA and related PRs
- Files and invariant boundaries; no shared/server diff for art-only
- Reference image links and rights/provenance
- Before/after matched screenshots, crop and motion clip if available
- Recognition observations, device/browser/config and V0 stats
- Commands and actual outcomes; outstanding checks (including real phones)
- Reviewer findings, rollback, and owner decision requested

Next candidates per integrated plan: V1 follow-up acceptance and measured comparisons; V2 Weighhouse/stamp, V3 boats/piers after V1 pattern accepted; C1 character readability may be independent. The existing camera clamps the visible Warehouse depth; bigger roof or camera changes must be separate experiments. Keep A3 human playtest running independently. No R-TECHART research completion, production asset rights clearance or new runtime decision implied by this workflow.
