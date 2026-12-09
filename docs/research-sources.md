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
