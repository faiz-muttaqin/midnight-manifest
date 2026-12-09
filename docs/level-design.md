# Level design — graybox before art

**Playable graybox.** Canal market is available in the lobby beside Compact market, whose baseline dock bounds are 18.8 × 11.2 units. The Canal market's bounding footprint is about 2.2 times larger. The Warehouse is on the north side, the Weighhouse sits west, and the piers sit farther apart on the south side. North Crossing and Canal Walk give separate routes around the water and stalls. Compare travel time, path choice, and how well groups notice sabotage. Both layouts use the same cargo and time limits. [World geometry](../src/shared/world.ts) · [Map renderer](../src/client/scene.ts)

## Graybox v2 proposal

```text
                   EAST PIER / BOAT
                 /                  \
          East Stamp --- alley --- Harbor Office
              |           |            |
         Weighhouse -- Market Hub -- Sorting Shed
              |           |            |
          West Stamp --- alley --- Small Jetty
                 \                  /
                   WEST PIER / BOAT
                           |
                       Warehouse
```

Topology schematic only, not scale or final coordinates. Connect warehouse to hub and both paths; provide two loops and cross-routes. Distinct named landmarks and readable sightlines. Let players choose a safe visible route or a short partially hidden route; no maze or unavoidable single chokepoint. Stamp locations should support legitimate visits and counterplay.

## Visibility and collision

Use stalls, awnings and stacks to create partial sightlines without collision clutter. Fade foreground roofs to keep the local avatar visible, without revealing hidden opponents. If line-of-sight becomes a mechanic, **server filters** other-player positions, private actions and evidence; cosmetic client fog alone leaks data. Define occluders separately from collider data; decide whether hidden actors disappear immediately or with bounded interpolation; do not send hidden snapshots to unauthorized recipients. Public global events remain explicit. Test reconnect, edge-of-visibility and spectator/reveal policy. Do not introduce LOS merely for visual style; compare open vs occluded layouts first.

Use shared X/Z collision rectangles and named station IDs in graybox; verify interaction markers align with server positions. Keep map navigable on keyboard and touch, no roof or labels obscuring important controls. No mandatory blind navigation; use landmarks, accessible map/help and safe route.

## Measure before authoring

Log route choice and aggregated travel duration, congestion at station, time until first action, opportunities for witness/claim, action rejection and confusion. Review whether players can describe routes unaided. Test 4, 6 and 8 players and no-voice groups. Compare one geometry change at a time; measure if Crew can still meet deadline and Smuggler has plausible opportunities. Freeze topology only after useful playtest evidence. Export authored scene with [asset pipeline](asset-pipeline.md) and retain graybox regression fixture.

## Stage-two information topology

Compare existing Compact and Canal with the same workload and bot policy before modifying geometry. Score each candidate area qualitatively by traffic, visibility, strategic value, deception opportunity: warehouse/hub high traffic and visibility; weighhouse medium visibility; shortcut/stamp alley less visible and more risky; Harbor Office visible enough for legitimate visits. Preserve a longer safe route and a shorter risky route without a mandatory chokepoint. Ask whether players can name where events happened, deliberately shadow someone, choose a route, witness another player without constant visibility, and sometimes act unseen. Collect aggregate route/encounter/congestion metrics and claim usefulness; no raw position histories by default.

If LOS becomes a rule, filter per-recipient movement snapshots **and** any derived crate positions/carrier data, actions, labels, observations and logs that otherwise reveal hidden actors. Bots must receive the same projection; quantization is not secrecy. Define last-known positions separately from current data, explicit removal from interpolation buffers, reconnect semantics, spectator/reveal policy and tests that inspect wire payloads. Never trust client fog to enforce visibility. Keep open-map baseline, compare one geometry/visibility change at a time, and defer final GLB authoring until human playtest supports topology. See [advanced plan](advanced-gameplay-plan.md).
