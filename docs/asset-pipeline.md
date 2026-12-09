# Asset pipeline and performance

Status: proposed production workflow. Keep current procedural map until graybox validated.

## Authoring and deployment

Spatial Studio for map blockout (see [GLB exporter](https://github.com/faiz-muttaqin/spatial-studio/blob/main/packages/editor/src/lib/glb-export.ts)); Blender for authored props, rigging and animation. Export GLB/glTF, validate transforms/scale/pivots and animation names, optimize, test on devices, publish hash-named assets. UI icons via SVG/CSS; original concept/loading art via WebP/AVIF with appropriate fallback.

```text
market-v03.glb
market-v03.colliders.json
market-v03.interactions.json
market-v03.manifest.json
```

Visual geometry separate from authoritative collision and interaction data. Stable IDs, same coordinate space and map version; server loads trusted colliders. Manifest includes map ID, hash, paths, bytes, format/codec, provenance reference and compatibility. Verify manifest/hash and asset existence before publishing active pack; maintain immutable cache, previous active version, room version pinning, partial-download recovery, manual download and cleanup according to [engineering.md](engineering.md).

## Budget experiments

| Resource | Proposed ceiling / starting range |
| --- | --- |
| Lobby transferred | <300 KiB (existing target) |
| First gameplay pack transferred | <4 MiB (existing target) |
| Visible map triangles | 30k–80k |
| Avatar triangles | 3k–8k each |
| Texture atlases | 1–2 × 1024² initial |
| Active materials | <20 |
| Dynamic shadow casters | 0–4 |
| Render DPR | 1.25–1.5 cap |
| p95 frame time | <33 ms on representative entry Android (existing target) |

Numbers are exploratory, not measurements or guarantees; count total scene cost including eight avatars, materials, decoder bytes, GPU memory and draw calls. Prefer reused geometry/materials, instancing, baked AO, emissive props and limited dynamic lights. Profile thermal steady state, load/decode time, peak memory and frame time, not just GLB byte count.

## Compression decision

Three.js GLTFLoader supports Draco, meshopt, KTX2/Basis via configured decoders. Test uncompressed and each candidate on same scene; Draco may reduce static geometry bytes with decode tradeoff; meshopt candidate for animation and fast decode; KTX2 for GPU compressed textures (detect support, account for transcoder). Benchmark cold and warm caches and include decoder overhead. Don't add all decoders by default. Rig prototype 10–20 bones; one reusable animation set (idle/walk/carry/interact/inspect/point/celebrate/disappointed). Name assets consistently, e.g. market/station-weighhouse-v01 and avatar/rig-v01; preserve editable source and exported runtime files separately.

## Provenance and quality gate

Record asset ID, source/author, tool/generator and date, prompt/reference where applicable, human edits, license/terms at creation, hash and attribution. Verify rights for redistribution, fonts, sound and stock; no competitor assets or screenshots in game. Existing [storyboard prompt](../storyboard/assets/README.md) is a useful precedent. Review originality, cultural representation, silhouette and contrast. For generative assets, review and clean up before production.

## Stack decision

Keep React/imperative Three.js/Colyseus, WebGL2 and WebSocket. Evaluate R3F when component composition or lifecycle costs justify rewrite; PlayCanvas when editor iteration is a measured bottleneck; Godot Web when engine-level benefits justify WASM/WebGL2 export and migration. WebGPU and WASM only after coverage/profile evidence. See [engineering.md](engineering.md) and [sources](research-sources.md).

## Maritime visual reference research

See [source and visual catalog](research/maritime/source-catalog.md#visual-reference-board--item-level-photographsobjects) and [research guidelines](research/maritime/research-guidelines.md#6-visual-asset-and-photo-research). Start with original silhouette diversity (baskets, sacks, jars, bales, timber, barrels, boats and stalls) using identical mechanics before new cargo properties. Per-era/region boards require exact archive item records, date/location, creator and item-level rights; links are reference-only until approved, not runtime assets. Technical art and historian cross-review before GLB packs. Existing performance/collider/version/provenance gates apply. No mass asset import authorized.

## Material-culture evidence gate

Use the [historical visual registry](research/maritime/visual-reference-registry.md) and [candidate asset matrix](research/maritime/data/historical-assets.csv) when planning original meshes. Separate function from region/era-specific form, require exact item evidence for authenticity labels, preserve reference-only and rights-pending states, and retain provenance alongside asset versions. No change to GLB/collider/performance requirements or production approval.
