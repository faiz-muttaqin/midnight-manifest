# Art direction — Lantern Market

Status: proposed visual system; not final assets. See [blueprint](design-blueprint.md) and [sources](research-sources.md).

## Visual language

Stylized low-poly 3D, orthographic elevated camera, toy-like chunky silhouettes, dark jade water, weathered timber, amber lanterns and cloth awnings. The fictional market should feel lived-in and inviting rather than photorealistic or grim. Keep walkable surfaces and important objects brighter than background decoration; distinguish interactables by silhouette, symbol, label and light. Avoid dense props behind avatars. Review cultural references with SEA players; avoid reducing real communities to stereotypes. Preserve an original character identity (no spacesuit lookalikes or borrowed costumes).

2D sprites are a fallback if measured device coverage requires them, not inherently incompatible with spatial deduction; realistic 3D has higher art/performance cost. The existing procedural Three.js scene is the starting point. Evolve to authored low-poly assets only after graybox playtests.

## Proposed tokens

| Token | Value / rule |
| --- | --- |
| bg-deep | #081E22 |
| surface | #102C30 |
| surface-2 | #193A3E |
| text-main | #FFF3D8 |
| text-muted | #D6E7E1 |
| accent-amber | #FFD58B |
| crew-jade | #9CE9BF |
| smuggler-plum | #E4C9FF |
| danger | hue + warning icon + pattern, never hue alone |
| spacing | 4, 8, 12, 16, 24, 32 CSS px |
| radius | 10, 14, 20 CSS px |
| touch primary | 48–56 CSS px |
| focus | visible 3 CSS px outline |

These are starting points; test actual contrast over backgrounds, not just hex pairs. WCAG 2.2 target size minimum is 24 CSS px with exceptions; enhanced is 44 CSS px. Use larger targets for active gameplay. WCAG 4.5:1 normal text / 3:1 large text and relevant non-text contrast are checks for semantic UI, not a claim of overall game compliance. Apple 44 pt and Material 48 dp are platform guidance, not identical CSS units.

Use a distinctive serif display face for title/lobby if licensed and performant; readable sans-serif for HUD and body (start at 14–16 CSS px), tabular numbers for clocks. Test longer translations, text zoom, reduced motion, color vision and low screen brightness. Give each player color + symbol + name; every seal uses text + shape; role colors are private UI, never a public avatar tell.

## Art production brief

- Character: single reusable stylized rig, readable headwear/body shape, clear carry pose, walk cycle, neutral silhouette for both roles, cosmetics not conveying advantage.
- Environment: each station recognizable at a glance: warehouse crates, weighhouse scale, stamp table, pier/boat silhouette, market square. Signage and roof shapes are landmarks.
- Lighting: ambient/directional light, baked AO or vertex color, emissive lantern geometry; avoid many real-time lights. Keep clues legible in any lighting condition.
- Icons: consistent stroke/filled family, SVG, text alternatives, focus states; use icon labels for new players.
- Effects: small readable bursts on confirmed interactions, no excess bloom or camera shake. Results use jade/gold or plum/gold and explicit text explaining the outcome.

Reference concept: [existing storyboard art and prompt](../storyboard/assets/README.md). This illustration is not playable geometry. Use it as mood reference; generate original model sheets, props and palette swatches before full production. See [asset pipeline](asset-pipeline.md).

## F0 — directional 3D character readability

Owner preference: natural elevated 3/4 third-person view and more visibly volumetric characters. The existing procedural rig already has torso/head/limbs, front eyes and sash, walk/idle/carry poses and travel-facing yaw. First polish the existing rig: readable front/side/rear silhouettes, face plane/nose, shoulders and feet, rear clothing, retained idle facing, shortest-arc turn easing and cargo held ahead. Keep role-neutral design, same collider, hit reach, scale and performance. Compare front/side/rear/diagonal at actual mobile zoom rather than only isolated model renders; use same character family and seat identity across portraits. No authored GLB requirement or new animation engine yet. Later assets remain gated by core-loop/graybox results. See [F0 and E1B](meeting-camera-research.md#natural-viewpoint-and-directional-character-readability-owner-feedback).

## Historical reference inputs (not final art direction)

[SEA reference pack](research/maritime/reports/R-HIST-SEA-material-culture.md) proposes a fictional North Java c.1860–1890 working reference, with Makassar and Singapore separate alternatives. [Global discovery packet](research/maritime/reports/R-HIST-global-material-culture.md) provides comparisons and leads. Preserve fictional market identity, original silhouettes and gameplay cues; do not mix historical eras or present generic props as authentic. R-ART/R-TECHART and historian/rights review remain required.
