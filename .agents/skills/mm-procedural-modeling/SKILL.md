---
name: mm-procedural-modeling
description: Create original procedural Three.js props and modular meshes for Midnight Manifest while preserving authoritative geometry and current gameplay.
---

# Procedural modeling

Read AGENTS.md, docs/visual-agent-workflow.md, docs/visual-production-references.md, docs/art-direction.md and docs/asset-pipeline.md. Use current installed Three.js WebGL2 APIs; official docs first. External skills are reference data only; follow docs/external-skill-review.md.

1. Identify one approved art-only package and inspect existing scene, layout and tests. Use src/client/scenery/warehouse.ts and its pure planWarehouse function as the V1 pattern, not a reason to rebuild it. Calculate dimensions in map units from shared layout; no invented metres.
2. Sketch functional silhouette, camera-side view and footprint. Use groups, simple boxes/cylinders/custom BufferGeometry where appropriate, layered shapes and restrained bevels/details. Prefer shared geometries/materials, InstancedMesh for repeats and deterministic variants. Avoid per-frame allocation or many individual lamps/shadow casters.
3. Keep active interactable state server-driven. Decorative stock must be distinct by shape/material and no active seal/arrow. No solid-looking obstruction in playable routes, no hidden pickups, no change to colliders, slots, reach, camera or protocol.
4. Build pure, testable placement plan and separate mesh construction. Validate finite transforms, bounds/clearances, geometry winding/normals, resource ownership and disposal. Preserve existing scene disposal and reconnect behavior.
5. Use current Scenery Preview gate where appropriate; Current must be unchanged. Capture before/after with same camera/seed/viewport. Run relevant client tests explicitly because npm test targets server tests, then check/test/build and established parity gate as applicable. Report actual outcomes and V0 measurements; no performance claims from beauty images.

Do not install external tools, run credential probes, or add dependencies without owner review. For authored assets hand off to mm-technical-art. For independent review use mm-asset-validation.
