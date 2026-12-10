# Visual production reference board

Internal reference board for Codex and independent reviewers. These are **existing original repository images**, not new imported assets. Existing provenance is in [art README](../src/client/assets/art/README.md) and [V1 evidence README](art-a01-evidence/README.md). No private conversation screenshots, room links or third-party imagery copied. The target is a coherent stylized miniature working harbor, not a literal reproduction of illustration geometry.

## Target mood — title and character

![Existing harbor key art](../src/client/assets/art/og-image.jpg)

Existing generated illustration: use warm amber lights, layered timber buildings, deep teal water, strong silhouette and restrained details as mood. It is not a playable screenshot, historical reconstruction or scale specification.

![Existing Crew role portrait](../src/client/assets/art/role-crew.webp)

Use approachable chunky proportions, matte cloth and clear shapes. This is private role UI art: do **not** make public avatar costume, color or animation reveal a role. Build the same role-neutral worker family for all seats.

![Existing departure illustration](../src/client/assets/art/result-crew.webp)

Boat inspiration: hull, canopy, cargo and mooring relationships. Do not infer a dated vessel type from generated art. V3 must preserve existing pier approaches and reach.

## Actual V1 baseline and preview

| Layout / viewport | Current | Preview |
| --- | --- | --- |
| Canal desktop | ![Current](art-a01-evidence/canal-1280x800-current.jpg) | ![Preview](art-a01-evidence/canal-1280x800-preview.jpg) |
| Canal phone landscape | ![Current](art-a01-evidence/canal-740x360-current.jpg) | ![Preview](art-a01-evidence/canal-740x360-preview.jpg) |
| Compact desktop | ![Current](art-a01-evidence/compact-1280x800-current.jpg) | ![Preview](art-a01-evidence/compact-1280x800-preview.jpg) |
| Compact phone landscape | ![Current](art-a01-evidence/compact-740x360-current.jpg) | ![Preview](art-a01-evidence/compact-740x360-preview.jpg) |

Labels hidden: [Canal](art-a01-evidence/canal-1280x800-preview-labels-off.jpg), [Compact](art-a01-evidence/compact-1280x800-preview-labels-off.jpg). These are evidence from #69, not newly rendered or independently re-tested in this documentation PR. Desktop images downscaled by capture tool, mobile is emulated, not physical-device evidence. Read the camera limitation in the V1 README.

## What the visual agent should produce next

- A small original design sheet for each selected station: front/side/top, three-quarter view at actual gameplay zoom, material swatches, legal footprint/approaches, active vs decorative cue. Include Current and Preview beside the proposed target.
- Warehouse: recognizable bay, roof/posts, storage context and clear active crate row. Do not use a bigger building to force camera/geometry changes.
- Weighhouse: unmistakable scale silhouette and work surface; two-check capacity is an existing Port shift rule, not an art decision. Stamp: distinct handle and work surface; avoid imaginary actions.
- Piers: readable hull and loading edge, distinguish East and West by shape/symbol and text, not just hue. Keep all navigation and loading unchanged.
- Character: front, side, rear and diagonal at actual camera, eight-seat silhouette board, carried crate pose and idle/inspect; role-neutral identities.
- Palette/material: existing art direction tokens, matte timber/cloth, dark jade water and amber accents; selective detail, quiet playable deck and clear affordances.

Every added image needs its own original source/tool, exact prompt if generated, date, edits, hash, status and license/terms as appropriate. Keep proposed concept sheets outside runtime assets. Historical images are links only until item-level permission and evidence review. For future visual evidence, use an approved redacted capture directory and compare actual build SHA with matching settings. No need to duplicate the images above.
