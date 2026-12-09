# Specialist roles and research assignment briefs

Production roles are adapted from [ScreenSkills games job profiles](https://www.screenskills.com/job-profiles/browse/games/) and [Microsoft game industry careers](https://developer.microsoft.com/en-us/games/resources/industry-careers/). Job titles vary by studio. These are agent responsibilities, not a claim that agents are staffed or a prescription to hire a large team. One agent may cover several compatible packets, but separate author and reviewer for high-impact evidence.

## Responsibility map

| Role | Packet | Assignment / required artifact | Cross-review |
| --- | --- | --- | --- |
| Producer / lead designer / orchestrator | R0, R-INT | Scope, priorities, dependency graph, decision log, integrated GDD/roadmap; manages reviews and owner approvals | Owner, QA lead |
| Game systems designer | R-SYS | Two-mode loop, verbs, economy/scoring, reversible problem mechanics, counterplay and cost | Ops, level, UX |
| Game design researcher / benchmark analyst | R-BENCH | Compare playable games and actual walkthroughs; timestamped observations, transfer/reject matrix, development lineage | Systems, originality |
| Difficulty and learning researcher / game user researcher | R-LEARN | Evidence on flow/4%, onboarding/mastery, multidimensional calibration, accessibility, experiment plan | Level, QA |
| Maritime historian / regional researchers | R-HIST-* | Dated regional timeline, primary records, work/tools/clothes/architecture, contested interpretations and omissions | Independent historian, ops |
| Port operations / logistics researcher | R-OPS-* | Receiving-to-dispatch workflows, constraints, safety, case evidence per chapter, abstraction opportunities | Historian, systems |
| Level designer | R-LEVEL | Teach/practice/combine curriculum, 3-level graybox spec, chapter/level matrix, map flow and dependencies | Systems, learning, UX |
| Art director / environment and character concept artist | R-ART | Original visual bible, era/region moodboards with citations, object and clothing taxonomy, silhouettes/scale, NPC cues | Historian, technical art, originality |
| Technical artist / 3D pipeline specialist | R-TECHART | Modular asset pack plan, GLB/procedural comparison, collider/pivot/LOD/animation/texture budgets, sample workflow | Art, engineering, QA |
| Gameplay/network engineer and AI designer | R-ARCH | Audit current code/trackers, scenario/config/ruleset seams, authority and bots, persistence, migration and effort | Systems, QA, security |
| UI/UX designer and accessibility researcher | R-UX | Mode selection, campaign map, order readability, touch/keyboard, teach and debrief, accessibility and clarity | Level, learning, technical art |
| Narrative / educational content designer | R-NARR | Optional fact cards, historical source mapping, terminology/localization, sensitive histories, contextual storytelling | Historian, UX |
| Audio designer | R-AUDIO | Era-appropriate ambience, feedback and sound accessibility; source/rights plan, no required audio | Art, historian, UX |
| QA / game user research lead | R-QA | Test matrix, playtest plan, accessibility/security/performance gates, evidence review and content cost | Independent of authors |
| IP / provenance / historical integrity reviewer | R-RIGHTS | Originality, naming check strategy, asset rights/attribution, evidence conflicts and red flags | Producer, historian, art |

## Packet briefs

All agents read [guidelines](research-guidelines.md), [source catalog](source-catalog.md), [templates](report-template.md), [draft](game-design-draft.md) and current [work tracker](../../tracker.md). Each gets a packet ID, explicit questions, max scope/time/token budget set by orchestrator, base SHA, output file, review criteria. Return source IDs and exact locators, don't write shared tracker or core files except assigned integrator. Default output path `reports/<packet-id>.md` under this directory (create only when report exists). No placeholder reports presented as completed. Research only by default.

### R-BENCH — game development lineage and gameplay

Compare Overcooked 1/2, Moving Out 2, Unrailed 2, Docked, Sailwind, Anno 1800 Docklands, Port Royale 4 and selectively other candidates. Include Among Us and relevant social deduction for second mode, earlier research links. For each, verify title/build/platform, development dates with official developer talks/postmortems, design influences as documented (not inferred as fact), how progression and constraints evolved between releases, core loop/controls, input affordance, asset variety, level curves, solo/co-op scaling, unlocks, failure/retry, readability, rhythm and reception with limitations. Watch specific early/middle/late levels or official/demo/playable sessions if accessible; log exact timestamps, observations, what was not seen. Distinguish footage from first-hand play. Compare a casual co-op and a simulator's treatment of the same loading job. Extract transferable principles, not copied layouts/UI/art. Report examples, anti-patterns, shortlist and prototype questions. Optional own subpacket for historical development of the game genre and original inspirations; no invented lineage.

### R-LEARN — difficulty and learning science

Find original flow/challenge-skill literature, exact provenance of 4% rule and whether empirical support exists, recent peer-reviewed DDA/learning research including method, sample, tasks, outcomes and limitations. Compute accumulation correctly; differentiate task load, skill estimates and subjective difficulty. Compare chapter-reset curve, gentle ramp, sawtooth curriculum, adaptive assists and fixed progression. Design meaningful difficulty dimensions per player count and era, 30–60s instructional windows only where appropriate, measurement protocols, uncertainty/stop rules, accessibility and no competitive manipulation. Deliver alternative curves, parameter/metric definitions, sample level examples and small matched tests. Do not claim exact optimal rate.

### R-HIST — regional/era research split

Divide by geography and era rather than ask one agent to cover all history. Suggested packets: SEA (Nusantara/Melaka/Singapore), Indian Ocean (Swahili coast, Arabia, South Asia), East Asia (Quanzhou/other ports), Mediterranean/Atlantic Europe, Americas/Caribbean, Oceania/Pacific; additional modern industrial/container tech timeline cross-regional. Each: choose bounded port/date range; map evidence for vessels, shore infrastructure, occupations, clothing/materials, trade goods, handling tools, market/warehouse practices, record keeping, power relationships, technology adoption and surviving older practices. At least two independent credible sources for pivotal claims where available; explain disagreement and gaps. Use local-language sources with translation checks. Avoid importing modern photos/procedures into earlier dates. Return timeline, case cards, annotated image/object leads and anachronism warnings. No fictional reconstruction presented as a fact.

### R-OPS — real port and market workflows split

Packets can align to CH01–02 (fish/local/coastal), CH03–04 (merchant/warehouse/lighterage), CH05–06 (steam/break-bulk/mechanized), CH07–08 (container/automation); expand into regional cases when needed. Map cargo flow, roles, equipment, capacity/queues, quality/safety, interfaces with road/rail/market/ship, common disruptions, recovery/tradeoffs. Cite port authority/ILO/FAO/IMO/UNCTAD/research, practitioner public interviews or recorded workflow; distinguish regulation/guidance from observed practice and operator marketing. For each problem, output a problem card with real cause/effect, date/location, simplified game rule, choices/feedback/recovery, fairness and educational caveat. Prefer workflow abstractions over procedural heavy-machinery or port security training. Compare historical sources with modern procedures, not assumed equivalence. Include climate, tide/weather and environmental issues only with contextual evidence.

### R-SYS, R-LEVEL and R-UX — translate into play

After initial benchmark/learning/historian/ops evidence, define reusable verbs and contrasting mechanics. For each card give goal, inputs, outputs, choice, pressure, failure/recovery, co-op/solo accessibility, Smuggler fairness, teaching moment, observable metric and implementation cost. Choose prototype 3-level curriculum; populate candidate matrix (not all 80 detailed before prototype results). Each chapter has an introductory, practice, combine and mastery sequence, reuse layout/asset packs, separate new mechanic from workload/time changes. UX builds low-fidelity wireframes and flows (desktop and real mobile). No required new engine or brand changes.

### R-ART, R-TECHART, R-NARR and R-AUDIO — evidence to original asset brief

Create era-specific reference sheets with exact item links and rights state, region/date labels and uncertainty. Classify environment/architecture, vessels, cargo shapes, workers and clothing, work tools, transport equipment, market life, UI symbols, soundscape. Define original modular designs distinct from references; technical art proposes reuse and budgets measured at actual gameplay zoom, collision separate from mesh, shared rig, role-neutral look, instancing, texture/material pack and provenance. Start with cosmetic variants of current cargo and stations, no new rule. Narrative records fact vs fiction and educational explanation, contextualize harm without reward. Audio avoids copied sound, optional volume, visual feedback parity. No bulk download or generation until rights/scope confirmed.

### R-ARCH and R-QA — feasibility and gates

Read pinned code, product and implementation tracker. Audit actual seams before proposing refactor: cargo/ID assumptions, mode/phase, rulesets, order config, map registry, scenario version, interactions and bots, UI, scoring/progression storage, security. Compare incremental changes vs data-driven schema; estimate engineering/asset/testing per chapter and shared costs, reversible PR boundaries; don't add engines, database or LLM absent need. QA independently checks reproducibility, accessibility, performance, fairness, multiplayer reconnect, persistence and real-device/user evidence. Existing G0/A3 and moderation/visibility constraints remain. No production traffic/test without explicit owner approval.

### R-RIGHTS / R-INT — independent review and synthesis

Review claims and sources (titles/dates/locators, image rights, license compatibility, evidence strength), original mechanics/art expression, cultural representation and naming search (not legal clearance). Orchestrator resolves tensions (fun vs realism, pace vs learning, fidelity vs perf, role fairness vs realism) in decision records. Reject unsupported recommendations, identify missing evidence, choose next high-value research and implementation packages with owner. No automatic merge of experimental runtime changes or launch tasks by research agents.

## Immediate review assignment candidate — G0d

Owner feedback [OWNER-PLAY-001](../../review-owner-gameplay-2026-12-09.md) requests review of a 15-second assisted round and real operational/physical challenges. Orchestrator should give R-SYS and R-LEVEL a bounded current-loop review with R-OPS-01, R-BENCH, AI/engineering and independent R-QA input. Reproduce current baseline, distinguish bot speed from shallow tasks, compare real-inspired workflow and obstacles, both role opportunities and all-human cases, select one reversible graybox experiment. G0d is tracked in the existing implementation tracker as P0 review, not agent assignment or approved rule. Do not wait for global history or campaign design to address current pacing.
