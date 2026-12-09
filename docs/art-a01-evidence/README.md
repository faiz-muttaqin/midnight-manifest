# ART-A01 Warehouse preview: evidence and provenance

Package V1 of [integrated plan](../research/maritime/integrated-plan.md) Phase 1b. Code: `src/client/scenery/warehouse.ts`, switched by the **Scenery** setting (Current or Preview) or `?scenery=preview`.

## Provenance

- The storehouse is procedural Three.js geometry with flat Lambert colours (four instanced meshes). No texture, model, image or other asset was imported, so there is nothing to clear.
- Palette: timber, amber lamps and muted cloth and slate tones from [art direction](../art-direction.md). Shapes are toy-like. It is a fictional godown and makes no claim about any real port, period or construction.
- The screenshots below are captures of this build in the in-app browser, taken 2026-12-10 on one machine from commit of the PR branch. The 1280 x 800 pairs were downscaled by the capture tool to 800 x 500. They are not device evidence.

## Captures

All pairs use the same room, seed and avatar position. Eight seats and scaled cargo, so all eight legal cargo slots hold a crate. Labels on unless the name says otherwise.

| Layout | Viewport | Current | Preview | Preview, labels hidden |
| --- | --- | --- | --- | --- |
| Canal | 1280 x 800 | [current](canal-1280x800-current.jpg) | [preview](canal-1280x800-preview.jpg) | [labels off](canal-1280x800-preview-labels-off.jpg) |
| Canal | 740 x 360 | [current](canal-740x360-current.jpg) | [preview](canal-740x360-preview.jpg) | |
| Compact | 1280 x 800 | [current](compact-1280x800-current.jpg) | [preview](compact-1280x800-preview.jpg) | [labels off](compact-1280x800-preview-labels-off.jpg) |
| Compact | 740 x 360 | [current](compact-740x360-current.jpg) | [preview](compact-740x360-preview.jpg) | |

Labels hidden means the `.map-label` and `.name-tag` elements were hidden with CSS. The owner's label-off recognition check with at least three people has not been run.

## What the camera allows

The follow camera clamps 2 map units past the dock's back edge (`EDGE.backZ` in `scene.ts`). The storehouse starts at that edge, so only about 1.5 units of depth and about 1.4 units of height are visible, and the roof shows as a band along the top of the play area, partly under the HUD. A taller or deeper building would need a camera change, which this package does not make.
