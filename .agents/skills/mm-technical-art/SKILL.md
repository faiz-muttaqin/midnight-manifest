---
name: mm-technical-art
description: Prepare and optimize local procedural or authored glTF assets, materials, lighting and runtime integration for the existing Three.js WebGL2 renderer.
---

# Technical art

Read AGENTS.md, docs/asset-pipeline.md, docs/render-baseline.md, docs/external-skill-review.md and docs/visual-agent-workflow.md. Use official Three.js/Blender/glTF docs against installed versions.

Prefer procedural assets first. For an approved authored comparison, keep editable source separate from immutable export. In Blender (if installed and approved), clean topology, normals, UVs, transforms, origin/pivot, scale and clip names; verify export axes and units against the actual scene. Export GLB/glTF 2.0; inspect file structure, external URI references, materials, textures, mesh bounds and animations before runtime. Use local pinned, reviewed glTF Validator and glTF Transform if available; never download or execute unpinned npx commands automatically. No remote generators, credential probes or uploads without explicit approval.

Use shared materials, texture atlas/vertex colors, instancing and simple ambient/directional plus emissive accents. Choose compression only after matched measurement (uncompressed vs meshopt/Draco/KTX2 candidates; decoder/texture costs included). Do not add all decoders by default. GLTFLoader is optional, not a mandate; no new engine, R3F, Rapier or WebGPU migration. Asset manifest and authoritative collision are separate; no external glTF URI or unreviewed extension at runtime. Verify hashes, version compatibility, cleanup and fallback.

Use existing ?stats=1 and docs/render-baseline.md. Record frame p50/p95/p99, submit p95 (CPU, not GPU), draw calls, triangles, live counts, CSS/canvas size, DPR, load transfer on production build and device/browser/refresh. Compare same environment, visible tab and capture duration. Existing <4 MiB gameplay pack, p95 <33 ms entry Android and other budgets are proposed targets, not measured device guarantees. Test real devices and thermal steady state before claiming rollout readiness. Keep all performance evidence private-data-minimal. No dependency or install change authorized by this skill.
