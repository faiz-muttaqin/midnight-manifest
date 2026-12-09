# R-ART — Original Character & Environment Art Direction: owner visual audit and development brief

Date: 2026-12-10. Status: **pre-research draft, not accepted art direction**. Author role: owner-feedback synthesis and research preparation. This is the persistent pre-research checkpoint for the forthcoming R-ART Deep Research; append the reviewed findings and original design proposals to this same PR before requesting review. No runtime changes, approved production assets, new agent assignments or final art decisions.

**Post-research update (2026-12-10):** The Deep Research report is now complete and selectively reviewed; see [reviewed direction](R-ART-reviewed-direction.md) and [orchestrator handoff](R-ART-orchestrator-handoff.md). This document remains the pre-research baseline snapshot. The later report governs corrections and current review status. No production approval.

## 1. Baseline and provenance

F (documented owner evidence): capture README identifies main `50694f3` ([A3 instrumentation #61](https://github.com/faiz-muttaqin/midnight-manifest/pull/61)), local dev, Canal Market, four seats (one human Crew and three bots), Port shift. Desktop 1280×800, mobile 740×360 landscape touch emulation; exported image sizes differ. The earlier Warehouse screenshot 156803.jpg shows a different quota (91 vs 68); exact configuration is not independently verified. Repo refreshed for this handoff: #61 and [#62 retention script](https://github.com/faiz-muttaqin/midnight-manifest/pull/62) merged; #53 corrected and open at the time (now merged as Partial, 9bbfb44); telemetry switched on 2026-12-09 at build 3577c50 per #64, no human round recorded at that point; #60 open. A3 instrumentation is not evidence of a completed human playtest.

Input: 30 screenshot uploads, 20 unique SHA-256 byte contents and 10 exact duplicates. Original screenshot files, capture README, contact sheet and detailed audit are retained in the owner's private ChatGPT Library, folder Midnight Manifest / R-ART / Visual baseline 2026-12-10. No raw screenshot or private share URL is committed here (display names/invite code visible). Upload filenames rather than original descriptive filenames are the visual crosswalk.

Unique screenshot IDs: 156803.jpg, 156808.png, 156809.png, 156810.png, 156811.png, 156812.jpg, 156813.png, 156814.png, 156815.png, 156816.png, 156817.png, 156818.png, 156819.png, 156820.png, 156821.png, 156822.jpg, 156823.png, 156824.jpg, 156825.png, 156826.png. Duplicate aliases (PNG): 156827=156808; 156828=156809; 156829=156810; 156830=156811; 156831=156815; 156832=156817; 156833=156819; 156834=156821; 156835=156823; 156836=156825. Private `r-art-audit-sheet.jpg` indexes the unique views.

Methods: inspect static screenshots, capture metadata and prior owner feedback; reconcile with existing [art direction](../../../art-direction.md), [asset pipeline](../../../asset-pipeline.md), [AGENTS](../../../../AGENTS.md), research tracker and current PR metadata. F = observed/documented fact; I = inference; H = hypothesis; P = proposal; U = unknown. See [research guidelines](../research-guidelines.md). No fresh historical/external research, actual motion inspection, production deployment verification, device profiling, all-human playtest, Compact-specific or Smuggler reveal capture confirmed.

## 2. Findings and scope routing

High confidence in the visible evidence below; proposed priority and gameplay effects are hypotheses, not tested outcomes. The central inference (I): the existing main menu key art and role portrait provide a recognizable identity, while the playable environment remains visually closer to a graybox. Translate this identity into the game rather than start from unrelated visual references.

| ID / priority (P) | Observed evidence (F) | Proposed direction (P) / scope |
| --- | --- | --- |
| ART-V01 / High | 156826 main menu: warm lantern-lit buildings, recognizable covered scale, boat; 156810 painted Crew reveal; 156808 SVG-like lobby avatars; simple 3D gameplay rig | Preserve teal/amber identity, translate painterly shapes into an original stylized 3D system; align proportions, headwear, color+symbol and silhouette across portraits and rig without requiring identical rendering styles. R-ART. |
| ART-V02 / Very high | 156803, 156813–15: Warehouse label, exposed cargo pickup slots, no recognizable storage building | Open-front storehouse/loading bay, storage dressing separate from available cargo, clear inbound and pickup context. Preserve legal pickup slots and arrival state. [Owner Warehouse feedback #60](https://github.com/faiz-muttaqin/midnight-manifest/pull/60#issuecomment-7564115123). R-ART, R-LEVEL/R-SYS only if new geometry/rules needed. |
| ART-V03 / High | 156817, 156819: scale represented by a small table; function visually weak | Recognizable weighing shelter/platform, scale and stamp tools; public-state feedback for authorized checks, no disclosure of private seal/check details. R-ART. |
| ART-V04 / High | 156821/156820: East/West Pier and boats read largely as colored rectangles | Distinct hull, mooring and loading affordance; distinguish destinations by silhouette, symbol and color. Do not enlarge authoritative interaction reach or add navigation surfaces unintentionally. R-ART. |
| ART-V05 / High | 156816: player partly occluded by obstacle; 156813/156814: headwear and cargo obscure body; 156818/156820: small avatars differentiated by color/headwear | Compare front, side, rear and diagonal silhouettes; idle, walk, carry, inspect poses; clear grip, role-neutral cosmetics, shared rig. Study occlusion/cutaway with E1B; E1C server-authorized information remains separate. |
| ART-V06 / High | 156812/156816/156817: uniform timber deck, rectangular pool, block stalls and repeated lamps | Distinct functional stall/obstacle forms, quay/water edge, restrained shading and material variation, modular architectural vocabulary. Preserve collision/navigation topology in art-only comparisons. |
| UX-V01 / Very high | 156824/156825: central objective/feed, overlapping labels; 156823/156822: controls cover lower view; 156815: held-crate card takes substantial space | R-UX: prioritize active action, objective and carry warning, collapse secondary feed, safe-area and label collision handling. Keep >=44 CSS px controls, accessible cues and private data. Keyboard hint observed during emulation with keyboard input; not proven real-phone bug. |
| UX-V02 / High | 156808/156809: large empty lobby panel, invite/start separated by long settings scroll | R-UX: make room code/invite/start easily reachable; primary presets and expandable advanced settings. Verify descriptions against current rules (old one-crate scale wording visible); no change to mechanics. |
| ART-V07 / Medium | 156813/156815: cargo seal, destination and carry time currently communicated through HUD | Distinct active cargo and destination shapes, correct public/private state mapping, no decorative false affordances, premature arrivals or role tells. R-ART/R-UX. |

## 3. Candidate art direction (not final)

Retain the existing proposed Lantern Market style: warm amber lanterns, dark jade water, timber, cloth awnings, inviting atmosphere, strong readable shapes. Fictional North Java canal/coastal market c.1860–1890 is a working research reference, not a canonical historical setting. [Historical registry #53](https://github.com/faiz-muttaqin/midnight-manifest/pull/53) is merged as Partial after R-QA-02 fixes; [R-QA-02](R-QA-02.md) and [#58](https://github.com/faiz-muttaqin/midnight-manifest/pull/58) constrain unverified props and claims. No media clearance.

| Candidate | Benefit / risk | How to compare |
| --- | --- | --- |
| A: improved procedural low-poly | Low migration cost, can preserve exact geometry; risk of continued graybox impression | Rework silhouettes and material/lighting hierarchy of same scene and existing rig. |
| B: stylized miniature 3D / modular kit (preferred research hypothesis) | Original toy-like characters, recognizable buildings, consistent atmosphere; requires art production and performance validation | One small station kit and shared character prototype, viewed at current phone/desktop camera zoom. |
| C: richer stylized 3D | More atmospheric detail; risk of clutter, occlusion, load time, GPU/thermal cost and mismatch to actual camera | Compare same functional scene, simplify detail if marginal value or performance fails. Do not promise cinematic rendering. |

No competitor extraction, copied costumes, role-specific appearance tells, generalization of one regional material culture across the world, or later technology inserted into early eras without evidence. Treat regional and period-specific architecture, hulls, clothing, lighting and tools as questions for source-based design. No new engine or rendering stack decision.

## 4. Development plan / dependency boundaries

The following ordering is a proposal for orchestrator review, not a queue override or approval to ship.

1. Preserve baseline: freeze existing shift, station locations, cargo slot positions, colliders, reach, camera and control behavior for an art-only comparison. A3 human baseline continues independently. Refresh main before implementation.
2. R-ART research: create visual bible, character system, station/environment concept sheets, material hierarchy and original modular asset vocabulary. Decide among A/B/C after reviewing evidence and representative-size mockups.
3. Candidate first visual slice: Warehouse open-front loading bay, Weighhouse identifiable scale and stamp table, West/East boat hulls and loading edges, simple functional obstacle/stall silhouettes. Fit to current legal footprint; if an object cannot fit without blocking/occlusion or false collision, split into a separate R-LEVEL proposal. Compare a roofed shed, open-front warehouse and walk-in warehouse; start with open-front option as a hypothesis. Distinguish decorative stock from active cargo, use low-cost feedback driven by authorized state. An incoming craft/cart/receiving bay can communicate provenance only as non-blocking visual context; actual receiving -> storage/sorting -> staging mechanics belong to separate R-SYS experiments. No new time cost or compulsory task.
4. Character slice: current procedural rig baseline, front/side/rear/diagonal turnaround, proportions and headwear, neutral seat identity, carry/inspect poses, animation and readability at actual gameplay scale. A shared skeleton and animation set are candidates, not a mandate to migrate to GLB.
5. Independent R-UX slice: responsive HUD, label overlap, compact lobby/advanced settings and role card/portrait consistency. Preserve touch and keyboard controls and all private information. Research can proceed in parallel; no unapproved runtime changes.
6. R-TECHART: compare procedural vs authored assets, material reuse, texture atlas/compression and device budgets from existing asset pipeline. Keep trusted colliders/interactions separate from visual mesh; validate scale, pivots, provenance, versions and compatibility. Art budgets remain hypotheses until measured. R-LEVEL [#60](https://github.com/faiz-muttaqin/midnight-manifest/pull/60) owns geometry experiments; do not bundle them with visual updates. E1C owns visibility authorization, not cosmetic fading.
7. After research and independent review: update this PR with evidence, design alternatives, approved-scope recommendation and explicit remaining gaps. Orchestrator owns tracker, source catalog, implementation prioritization and DEC decisions. Smuggler agency and full campaign expansion remain deferred.

## 5. Acceptance / review contract

- At actual supported camera zoom and touch/desktop view, a new player should identify Warehouse, scale, stamp, loading pier and available cargo by functional shape and cues, not just floating text. Compare matched screenshots with labels on/off for controlled recognition tasks; report denominators and errors, not universal numeric targets.
- Check avatar identity and facing recognition across angles and lighting, distinguish idle from carrying/inspecting; no role leakage or cosmetic advantage. Public animation cannot expose private evidence or reveal unannounced server state.
- Existing legal routes, slots, approach positions, colliders and reach unchanged for art-only arms; no visible solid walls players pass through, no occluded actionable cargo, no decorative props falsely suggesting actions. Test Compact and Canal separately, 4–8 seats and reconnect/rematch.
- Maintain contrast and non-color cues, 44 CSS px minimum targets, reduced motion, clear label/HUD hierarchy. Check crowded state (carry timer, scale queue, evidence) with real phones and desktop; emulation is only screening.
- Measure frame time distribution, draw calls, geometry/material/texture counts, load/decode bytes and thermal/memory behavior on representative devices; use existing exploratory pipeline budgets, not claims from concept art. Test fallback and compare baseline.
- Historical claims require exact dated item/page and observed-vs-inferred distinctions; original art and source rights reviewed before production. Keep evidence and permission separate.

## 6. Research brief and deliverables (pending Deep Research)

Question: how to turn existing key-art identity and procedural graybox into recognizable, original, performant stylized 3D characters and maritime environment while preserving cooperative logistics readability?

Produce:
- Visual bible: shape language, palette/materials/lighting, hierarchy of landmarks, walkable vs decorative, silhouette and readability rules, alternatives and tradeoffs.
- Character design system: original model-sheet/turnaround brief, proportion ranges as proposals, functional clothing/headwear, role neutrality, reusable animation poses and portrait alignment.
- Environment and station asset sheets: receiving/storehouse/loading bay, Weighhouse, stamp desk, piers/boats, stalls, cargo, canal/quay and optional surroundings. Functional component matrix, exact evidence and fictional deviations, modular variants by region/era.
- Comparative moodboard using exact source links and locators; primary developer art breakdowns, credible museum/archive evidence, official technical documentation, observed imagery only when viewed. Follow evidence states and rights protocol. Avoid unsupported historical claims and copied visual identity.
- Same-layout before/after proposals and camera-scale/occlusion tests; feasible first visual slice and separate engineering, UX, rights and historical follow-ups. Technical budgets as R-TECHART validation inputs rather than invented measurements.

## 7. Concept illustration reference

Private reference file `canal_market_at_dusk.png`, AI-generated concept illustration, ChatGPT image generation, 2026-12-10; source is the owner's previous visual-review conversation. Prompt intent: original stylized miniature waterfront market, readable open-front warehouse and scale, boats, dockworkers carrying crates, warm lanterns/teal water, inspired by current title/role art and baseline screenshots. Exact original prompt and source image are retained in that conversation; no manual image edits claimed. No image binary included in this draft; no external reuse or production rights review performed.

The image is an aspiration/mood reference only, **not a screenshot of implemented gameplay**, historical evidence, a scale-accurate map, a verified performance budget or an approved asset. It changes canal topology, bridge and station placement, camera angle and character scale, and shows potentially conflicting HUD actions. Do not trace it into runtime geometry. Later attach a reviewed concept-only image with full provenance if appropriate; prepare separate station sheets and same-layout mockups for implementation.

## 8. Explicit not done

No Deep Research started; no final art bible, historical archive recheck, rights clearance, binary asset import, scene/model/rig changes, tracker promotion, build/tests or physical-device benchmark. No evidence of balance, engagement or real-world architectural accuracy from stills. Keep this PR draft until the research packet is reviewed.
