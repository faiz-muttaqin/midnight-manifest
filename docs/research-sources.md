# Research sources and evidence boundaries

Synthesis of Deep Research completed 2026-12-09. Links were present in the research report; not independently re-opened during documentation conversion. Official descriptions establish features, not why a game succeeds or what will work here. Study results support general principles, not exact tuning numbers. No third-party screenshots or assets copied into this repository. Use source pages for visual reference only.

## Games and design lessons

| Source | Lesson / inference to test |
| --- | --- |
| [Among Us — Innersloth](https://www.innersloth.com/games/among-us/), [Steam](https://store.steampowered.com/app/945360/) | Simple task verbs, teamwork/betrayal and discussion |
| [Innersloth colorblind update (2022)](https://www.innersloth.com/bug-bashing-bonanza-update/), [FAQ](https://www.innersloth.com/faq/) | Don't rely on color or role assignment patterns alone |
| [Super Sus roles](https://www.supersus.io/en/roles), [notices](https://www.supersus.io/id/notices), [role UI reference](https://www.taptap.io/post/1031545) | Role breadth, contextual ability controls; avoid early role explosion |
| [Project Winter](https://projectwinter.co/about.html), [press kit](https://www.projectwinter.co/presskit/presskit.html) | Cooperation and communication can be part of deception |
| [Overcooked! 2 — Team17](https://www.team17.com/games/overcooked-2), [visual reference](https://www.nintendo.com/au/games/nintendo-switch/overcooked-2/) | Interdependent simple jobs and changing layouts |
| [Unrailed!](https://unrailed-game.com/unrailed.html) | Resource and route coordination, changing conditions |
| [Goose Goose Duck](https://gaggle.fun/goose-goose-duck?action=launch&g=) | Variation across environments and roles |
| [Town of Salem gameplay](https://www.blankmediagames.com/gameplay/) | Information gathering, claims and discussion phases |
| [Game Developer: From Mafia to Among Us (2021)](https://www.gamedeveloper.com/design/from-mafia-to-among-us-can-social-deduction-evolve-as-online-multiplayer-) | Commentary on simple spatial language and social deduction; not controlled evidence |

## Interface and accessibility

- [WCAG 2.2](https://www.w3.org/TR/wcag/) and [quick reference](https://www.w3.org/WAI/WCAG22/quickref/): target sizes, contrast, focus, non-color cues.
- [Apple game controls](https://developer.apple.com/design/human-interface-guidelines/game-controls) and [designing for games](https://developer.apple.com/design/human-interface-guidelines/designing-for-games/): thumb reach, contextual controls, safe areas and readability; platform units are not identical to CSS pixels.
- [Apple WWDC24 design guidance](https://developer.apple.com/videos/play/wwdc2024/10085/), [Material toolbar guidelines](https://m3.material.io/components/toolbars/guidelines): touch target and layout guidance.
- [MDN env()](https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/Values/env), [MotionConfig](https://motion.dev/docs/react-motion-config): safe-area values and reduced-motion policy.

## Technology

- [Three.js GLTFLoader](https://threejs.org/docs/pages/GLTFLoader.html), [KTX2Loader](https://threejs.org/docs/pages/KTX2Loader.html): loader and compression support.
- [Colyseus netcode](https://docs.colyseus.io/netcode), [client prediction](https://docs.colyseus.io/netcode/client-prediction): prediction, reconciliation and authoritative patterns; verify against pinned installed version before adopting APIs.
- [PlayCanvas compressed meshes](https://developer.playcanvas.com/user-manual/graphics/meshes/compressed-meshes/), [render settings](https://developer.playcanvas.com/user-manual/editor/interface/settings/rendering/): codec and renderer tradeoffs.
- [Godot Web export](https://docs.godotengine.org/en/latest/tutorials/export/exporting_for_web.html?highlight=webgl): WASM/WebGL2 and hosting requirements; latest docs may differ from stable releases.

## Research

- Liu, Xu & Claypool, [A Survey and Taxonomy of Latency Compensation Techniques for Network Computer Games](https://doi.org/10.1145/3519023): latency compensation depends on game/network conditions.
- [The Effects of Network Latency on Competitive First-Person Shooter Game Players (2021)](https://ieeexplore.ieee.org/document/9465419/): FPS user study, not a direct estimate for Midnight Manifest.
- [The relationship between the skill-challenge balance, game expertise, flow and the urge to keep playing complex mobile games](https://pmc.ncbi.nlm.nih.gov/articles/PMC8943660/); [Being enjoyably challenged is the key to an enjoyable gaming experience (2018)](https://pmc.ncbi.nlm.nih.gov/articles/PMC5954478/); [Flow Experiences During Visuomotor Skill Acquisition (2019)](https://www.frontiersin.org/journals/psychology/articles/10.3389/fpsyg.2019.01126/full): support exploring appropriate challenge, not universal retention targets or manipulative design.

## Local baseline

[Product](product.md), [Engineering](engineering.md), [Delivery](delivery.md), [Voice](voice.md), [Storyboard](../storyboard/index.html), [scene](../src/client/scene.ts), [play UI](../src/client/play.tsx), [world](../src/shared/world.ts), [server](../src/server/market-room.ts) and [integration tests](../src/server/market-room.test.ts). The research inspected code and docs; it did not run or benchmark the game. Numerical proposals are starting hypotheses and should be revised with measured data.

## Stage two: advanced game design and AI

Deep Research stage two completed 2026-12-09. The following links and descriptions come from the completed report; not independently re-opened during this documentation conversion. Developer interviews are qualitative precedent; frameworks and AI talks are design tools, not evidence of Midnight Manifest-specific numerical targets.

| Reference | Use and limitation |
| --- | --- |
| Hunicke, LeBlanc, Zubek (2004), [MDA: A Formal Approach to Game Design and Game Research](https://aaai.org/papers/ws04-04-001-mda-a-formal-approach-to-game-design-and-game-research/) | Connect rules to dynamics and intended experience; not a balance guarantee |
| [Innersloth developer interview, Nintendo (2021)](https://www.nintendo.com/en-ca/whatsnew/among-us-dev-recounts-how-the-game-took-flight/) | Tasks as reasons to move and encounter others |
| Ghost Town Games, [Building truly cooperative play in Overcooked (2016)](https://www.gamedeveloper.com/design/game-design-deep-dive-building-truly-cooperative-play-in-i-overcooked-i-) and [IGF interview (2017)](https://www.gamedeveloper.com/design/road-to-the-igf-ghost-town-games-i-overcooked-i-) | Interdependence and playtest-driven constraints; test soft dependencies here |
| [Designing for deception in Project Winter (2019)](https://www.gamedeveloper.com/design/q-a-designing-for-deception-in-werewolf-inspired-i-project-winter-i-) | Trait​or tools and survivor counterplay; not copying exile/elimination |
| [Among Us VR GDC discussion (2023)](https://www.gamedeveloper.com/marketing/bringing-sus-vibes-to-a-new-perspective-with-among-us-vr) | Spatial communication and interaction; VR findings not directly transferable to browser |
| [Keeping the Story Straight: A Comparison of Commitment Strategies for a Social Deduction Game](https://cdn.aaai.org/ojs/13015/13015-52-16532-1-2-20201228.pdf) | Claim consistency and adapting to partial information |
| Yoo & Kim (2024), [Finding deceivers in social context with large language models and how to find them: the case of the Mafia game](https://doi.org/10.1038/s41598-024-81997-5) | Language-based deception research; not justification for LLM runtime bots |
| Dill & Mark, [Improving AI Decision Modeling Through Utility Theory](https://gdcvault.com/play/1012841/Improving-AI-Decision-Modeling-Through) and [Game AI Pro: An Introduction to Utility Theory](https://www.gameaipro.com/GameAIPro/GameAIPro_Chapter09_An_Introduction_to_Utility_Theory.pdf) | Response curves, scoring and weighted choices |
| [Thinking Like Players: How Halo Infinite's Bots Make Decisions (GDC 2022)](https://media.gdcvault.com/GDC%2B2022/Speaker%2BSlides/ThinkingLikePlayersHowHaloInfinitesBotsMakeDecision_ChinDeyerle_Brie.pdf) | Utility behavior selection precedent; different genre |
| Damian Isla, [Handling Complexity in the Halo 2 AI (GDC 2005)](https://www.gamedeveloper.com/programming/gdc-2005-proceeding-handling-complexity-in-the-i-halo-2-i-ai) | Hierarchical behavior execution |
| [Playtesting and Metrics](https://www.gdcvault.com/play/1015996/Playtesting-and-Metrics-Getting-the), [Implementing an In-House Playtesting Process](https://www.gdcvault.com/play/1016703/Implementing-an-In-House-Playtesting), [Games User Research process](https://gdcvault.com/play/1021677/Every-Game-Is-A-Hit) | Combine observation and telemetry from early iteration |
| [Android technical quality](https://developer.android.com/quality/technical), [Apple game controls](https://developer.apple.com/design/human-interface-guidelines/game-controls) | Device performance and accessible controls; native platform guidance is not identical to web measurements |

Local evidence: [solo bot evaluation](solo-bot-evaluation.md), [bot controller](../src/server/bot-controller.ts), [market room](../src/server/market-room.ts), [protocol](../src/shared/protocol.ts), [role reveal](../src/client/ui/role-reveal.tsx). See [advanced gameplay plan](advanced-gameplay-plan.md) for synthesis and reviewed decisions. No new benchmark or human result in this PR.

## Stage three: meetings, map and camera

Completed Deep Research 2026-12-09, reviewed against PR #18. Links and source descriptions from the report, not independently reopened for this conversion. See [decision record](meeting-camera-research.md) for experimental design and limitations.

| Source | Transferable lesson / limits |
| --- | --- |
| [Among Us official](https://www.innersloth.com/games/among-us/); developer updates [2018-10-10](https://www.innersloth.com/hats-in-my-version-2018-10-10/), [2018-10-16](https://www.innersloth.com/gamebreaking-fixes-in-among-us-2018-10-16/), [2019-07-04](https://www.innersloth.com/bug-fixes-for-among-us-2019-7-4/) | Protected discussion, voting deadlines, emergency cooldown; historical settings, not universal tuning |
| [Town of Salem gameplay](https://www.blankmediagames.com/gameplay/), [Project Winter official](https://projectwinter.co/about.html), [developer Q&A](https://www.gamedeveloper.com/design/q-a-designing-for-deception-in-werewolf-inspired-i-project-winter-i-) | Separate discussion and decision; investigation or access restrictions as alternatives to immediate removal; Project Winter itself includes lethal mechanics |
| [Goose Goose Duck](https://store.steampowered.com/app/1568590/Goose_Goose_Duck/), [Super Sus](https://store.steampowered.com/app/2920270/Super_Sus/), [Deceit 2](https://store.steampowered.com/app/2064870/Deceit_2/), [Unrailed!](https://store.steampowered.com/app/1016920/Unrailed/) | Compare continuous cooperation and social communication; official descriptions establish features, not causal fun evidence |
| [Overcooked postmortem](https://mcvuk.com/development-news/the-develop-post-mortem-overcooked/), [Ghost Town Games IGF interview](https://www.gamedeveloper.com/design/road-to-the-igf-ghost-town-games-i-overcooked-i-) | Shared-screen readability and level iteration; not a reason for global visibility in hidden-role networking |
| [Toward a Design Theory of Game-Mediated Social Experiences: A Study of Among Us (CHI PLAY 2021)](https://doi.org/10.1145/3450337.3483469) | Small qualitative study supports evaluating richer communication; not mandatory voice |
| [Voice in Virtual Worlds (2015)](https://doi.org/10.1080/07370024.2014.987346) | Voice/text affordances and tradeoffs |
| [Design guidelines for landmarks to support navigation in virtual environments](https://doi.org/10.1145/302979.303062) | Readable landmarks as orientation aid; not proof of viewport size |
| [Colyseus Rooms](https://docs.colyseus.io/room), [SDK](https://docs.colyseus.io/sdk), [WebSocket RFC 6455](https://www.rfc-editor.org/rfc/rfc6455.html) | Existing transport supports room messages; verify pinned API and actual egress |

Local baseline: [world](../src/shared/world.ts), [scene](../src/client/scene.ts), [room](../src/server/market-room.ts), [protocol](../src/shared/protocol.ts). No borrowed competitor assets. Route estimates are report-derived geometry approximations, not rerun or telemetry. No human playtest, live inspection or performance benchmark in this conversion.

## Stage-four seed program (pending specialist research)

[Maritime source catalog](research/maritime/source-catalog.md) records located sources and explicitly unverified leads for global history, port operations, game benchmarks/walkthroughs, difficulty research and archive photo items. It is a seed bibliography, not a completed Deep Research report. See [guidelines](research/maritime/research-guidelines.md) and [research tracker](research/maritime/tracker.md).
