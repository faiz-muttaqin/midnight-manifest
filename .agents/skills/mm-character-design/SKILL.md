---
name: mm-character-design
description: Design and refine role-neutral dockworker avatars, silhouettes, portrait alignment and carry poses for Midnight Manifest.
---

# Character design

Read AGENTS.md, docs/art-direction.md (F0), docs/visual-production-references.md and reviewed R-ART. Inspect src/client/character.ts, src/client/ui/avatar.tsx and seat look mapping. Existing procedural rig is already volumetric and animated; improve it first.

Make an original eight-seat identity board with front/side/rear/diagonal and actual camera crops. Show idle, walk, carry and inspect candidate poses; keep proportions readable at small scale. Use headwear, face plane, shoulders, feet and silhouette plus seat color, name and symbol. Practical fictional work clothing, avoid stereotypes or unverified specific historical claims. Private Crew/Smuggler portraits are mood only: public outfits, animations, colors and props cannot reveal hidden role or private state. No role-specific cosmetic advantage.

Keep collider, movement speed, yaw/turn behavior, cargo attach point and reach, existing authorized states and portrait/seat identity contract. Do not change animation semantics in a way that leaks private inspection or sabotage. Prefer reusable shapes/rig/materials; only compare authored GLB skeleton after approval. Capture game scale rather than only close-up turntables. Check crowd/carry readability at 4/8 seats and both layouts. Measure draw calls with V0: existing desktop baseline suggests ~21–29 extra calls per added avatar, not a mobile measurement. Preserve resource cleanup. Use independent review skill before requesting merge.
