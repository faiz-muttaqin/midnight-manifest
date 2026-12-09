# R-QA-03: review of PR #60 (R-LEVEL source ledger) and PR #63 (R-ART source ledger and dispositions)

Status: review submitted. Recommendation: **changes first, then merge both as Partial**.
Reviewer role: independent research and source reviewer (AI agent, Claude Haiku 5.5). Not an author of the reviewed reports.
Date: 2026-12-10
Targets:
- [PR #60](https://github.com/faiz-muttaqin/midnight-manifest/pull/60), branch `docs/r-level-reviewed-spatial-flow`, head 129f1fa, open. Scope here: RL-E01 to RL-E03 and consistency with R-BENCH FA-01 to FA-03. Geometry arithmetic was checked separately by the orchestrator and is not repeated here.
- [PR #63](https://github.com/faiz-muttaqin/midnight-manifest/pull/63), branch `docs/r-art-visual-baseline`, head 67cefc9, draft. Scope here: ART-S01 to ART-S14, ART-R01 to ART-R12, a crosswalk with the merged registry, and stale or overstated status in `R-ART-visual-audit.md` and `R-ART-orchestrator-handoff.md`. The orchestrator's code checks (F0 rig, DPR cap, Three.js version, centre distances) are not repeated.

Review base: `origin/main` at 9bbfb44 (PR #53 merged as Partial). Not edited, not merged. No file in #60 or #63 was changed.

## Overall recommendation

- **PR #60: changes first, then merge as Partial.** RL-E01 and RL-E02 say what the ledger claims, with two wording problems each. RL-E03 cannot be verified from this review because the thread was blocked. None of the fixes changes the packet's decisions.
- **PR #63: changes first, then merge as Partial.** Most sources check out. Three Rijksmuseum and Commons statements are out of date (the review found them open, not blocked), one object date and title do not match across the two sources, and the audit and handoff still describe #53 as open. No ART-S ID duplicates a registry row, and no claim in #63 contradicts the merged registry or R-QA-02.

Verdicts use pass, fix and cannot verify. Pass means the record supports the statement as written. Fix means it supports a related but different statement, or overstates. Cannot verify means the source could not be read here.

## Method and access

- Fetched public pages with a generic user agent and read the text directly. Used `pdftotext` for the ITS PDF. Used the Rijksmuseum object pages and JSON-LD, the Commons file page, UNESCO list 948, the Wikipedia Batavia article, the Gallivance and Bint blog posts, the 80.lv Medium article, the 88cars3d article, the Three.js GLTFLoader and WebGLRenderer docs, WCAG 2.5.5 and 2.5.8, the smart-interface cheatsheet, the gamedeveloper.com Overcooked and Luban articles, and the Develop post-mortem on mcvuk.com.
- Blocked: picryl.com returned HTTP 403 for all three ART-S01 to S03 aggregator locators. Reddit returned a network-security block page for both the www and old.reddit JSON endpoints (RL-E03).
- Read the merged historical registry on `origin/main` (`historical-references.csv`, 29 rows; `historical-assets.csv`, 50 rows) for the crosswalk.
- Read R-BENCH on `origin/main` for FA-01 to FA-03 and the A1 and A3 Overcooked sources.
- Not done: no image pixels or rights policy pages were inspected; no Met object page was read (client-rendered, and the earlier QA already recorded this); no build or test (docs only).

## 1. PR #60: R-LEVEL source ledger (RL-E01 to RL-E03)

| ID | Verdict | What was checked | Required wording change |
| --- | --- | --- | --- |
| RL-E01 | fix | Duncan, "Game Design Deep Dive: Building truly cooperative play in Overcooked", 26 August 2016, section "WHY: Make players work as an actual team". Confirmed: corridors that only one player fits through; relays between three or four players; players "fall into familiar roles" and finish "by performing the same action on repeat"; developer responses of more actions than players, delays on pots and plates, and disruptions (sliding counters, an earthquake, rats, floating counters, moving ice floes). | See changes 1 and 2 in section 6. The "I, medium" row says static topology alone may become routine. The developer names too few distinct jobs as the cause, and the fixes were task density, delays and disruption. The Develop post-mortem (A3, "TOO MANY COOKS") adds the closer support: "we did a lot of things with the level moving around ... so you didn't get into a routine". Cite that for the moving-layout point. "Body blocking" does not appear in the A1 text. |
| RL-E02 | fix | Luban, "Multiplayer Level Design In-Depth, Part 3: Technical Constraints and Accessibility", 22 November 2006, gamedeveloper.com (Gamasutra feature). Confirmed: "if the map is too large, the players will get bored because encounters will be rare"; map faults exploited by players; the balance discussion of map size. | See changes 3 and 4. The article also says open maps make it "difficult for bottlenecks, which could create destabilizing situations, to occur". That is a counter-indication for the narrow-lane and E1A-BP clearance arms and must be recorded. The "route redundancy for logistics" hypothesis is the reviewer's own, not from the article. The article says "In most cases, opt for relatively large maps" for competitive play; the row should say that rather than "not a prescription for larger maps". |
| RL-E03 | cannot verify | Reddit thread `1rzw9bj`. Both the www and old.reddit JSON endpoints returned a block page, so the top-level reply could not be read. | See change 5. Keep as a lead. The "examined" and "high about what the commenter said" labels cannot be confirmed from this review. Record the permalink, the capture date and the exact text, or lower the confidence. |

### Cross-check: RL-E01 against R-BENCH FA-01 to FA-03

R-BENCH is on `origin/main`, not in #60, so these are consistency checks, not changes to #60.

| R-BENCH row | Verdict | Note |
| --- | --- | --- |
| FA-01 | pass | "the same action on repeat" and "more actions to perform than players available" match A1 verbatim. The disruption list matches. A3's "do the same task over and over again" matches the extra A3 remark. R-BENCH labels its "delay" framing as its own, which is accurate. |
| FA-02 | fix (R-BENCH, separate correction) | R-BENCH says "three lives lost per missed order". A1 says the original design "gave the players 3 lives and would deduct a life every time the player failed to deliver an order in time". The correct wording is three lives, one lost per missed order. A3's account of the lives design and the timer win matches. |
| FA-03 | pass | A3 says "The very basic design of the game is having too many tasks with the amount of players you have" and "I think that was always part of it, to make sure there was panic there". "Design goal" is a fair reading. The row could add that the stated aim was panic, which is the point R-BENCH P-01 relies on. |

## 2. PR #63: source ledger ART-S01 to ART-S14

| ID | Verdict | What was checked |
| --- | --- | --- |
| ART-S01 | fix | Rijksmuseum candidate RP-F-2004-17, "Gezicht op de Ciliwung in Batavia", Jacobus Anthonie Meessen, dated **1864 to 1869**, photograph (albumen print), rights statement "Copyright Public domain", persistent ID 200467551. The Commons file (opened) is titled "Gezicht opde Ciliwung in **Jakarta**", dated **1864 to 1870**, source Rijksmuseum, licence template public domain. Title and date differ from the museum record, so the identity is probable but not confirmed. The picryl locator returned HTTP 403. The ledger's "direct opens blocked" is wrong for the Rijksmuseum and Commons pages. |
| ART-S02 | fix | Rijksmuseum RP-F-2004-16, "Palmen langs het water in Kali mati, Padang, Sumatra", Meessen, dated **1864 to 1869**, albumen print, "Copyright Public domain", persistent ID 200467552 (matches the ledger). Commons and picryl give 1864 to 1870, which should not be used. The "direct opens blocked" statement is out of date. |
| ART-S03 | fix | Rijksmuseum RP-P-OB-25.895, "Gezicht op huizen aan een rivier in Batavia", Willem Witsen, **ca. 1921**, technique **etching and aquatint**, rights statement "Copyright Publiek domein" (Dutch record). The ledger's date is right. The technique is more precise than "etching", and the "direct opens blocked" statement is out of date. |
| ART-S04 | pass | UNESCO list 948 (Hoi An Ancient Town): 1,107 timber-frame buildings, tiled houses, "an open market and a ferry quay", and backs of buildings "open to the river allowing easy loading and off-loading of goods from boats". Supports the functional analogy only, as the ledger says. |
| ART-S05 | pass | Gallivance, "Beyond the Lanterns: Unveiling the Historic Soul of Hoi An" (26 January 2024), a travel blog with lantern tags. No historical claim. Correctly recorded as mood only. |
| ART-S06 | pass | Wikipedia, Batavia, Dutch East India Company section: in 1610 a prince "gave Dutch merchants permission to build a wooden warehouse and houses on the east bank of the Ciliwung". It gives no construction detail, which supports ART-R03. Secondary, as the ledger says. |
| ART-S07 | fix (citation) | Now verifiable: "A Study of Port Facilities in Supporting Throughput at Sunda Kelapa Port", Syifa Fajar Maulani with five co-authors, *International Journal of Marine Engineering Innovation and Research*, Vol. 10 No. 4 (2025), DOI 10.12962/j25481479.v10i4, starting at p. 1309. It describes "warehouses (transit sheds)" and "storage yards". The paper says its throughput data are internal company data. The ledger's "full title, authors and pages unverified" should be replaced with this citation. |
| ART-S08 | pass | Bint photoBooks (2011 blog post on the Kurkdjian studio albums, by a Dutch photography critic): "in many cases the photographed scenes were entirely staged". Supports "staged" and "do not equate with neutral records". |
| ART-S09 | pass (wording) | 80.lv Medium article, "Character Design: Shape Language and Readability": a developer's talk on one character's silhouette and readability. The ledger calls it a "general illustration principle". It is better described as a developer talk about one character. Not a camera or gameplay result, as the ledger says. |
| ART-S10 | pass | 88cars3d article on FBX and GLB packaging. No triangle counts, GPU budgets or memory figures appear. Rejection as a benchmark is correct. |
| ART-S11 | pass | Three.js GLTFLoader docs: glTF 2.0 with Draco, KTX2, meshopt, and `EXT_mesh_gpu_instancing` supported. Matches "configurable compression, texture and instancing". |
| ART-S12 | pass | Three.js WebGLRenderer docs: "This renderer uses WebGL 2"; "WebGL 1 is not supported since r163". `renderer.info.memory` counts geometries and textures, not bytes. Matches the ledger's limits. |
| ART-S13 | pass | WCAG 2.5.5 Target Size (Enhanced), Level AAA, 44 by 44 CSS px. WCAG 2.5.8 Target Size (Minimum), Level AA, 24 by 24 CSS px, with five listed exceptions. Both match the ledger. |
| ART-S14 | pass | Smart interface cheatsheet: 44×44 px called "a little bit misleading" and a 30 to 48 px preference from another writer. Secondary, as the ledger says. |

## 3. PR #63: ART-R01 to ART-R12 dispositions

| ID | Verdict | Note |
| --- | --- | --- |
| ART-R01 | pass (add citation) | The rejection holds. The monochrome point rests on the record medium, albumen print (ART-S01 and S02 records), so cite it. The record gives no colour data, so "monochrome or toned" is an inference from the medium. |
| ART-R02 | pass | Supported by ART-S04 (UNESCO) for the functional analogy. ART-S05 is mood only. |
| ART-R03 | pass | ART-S06 supports "warehouse permission in 1610, no construction detail". ART-S03 supports "c. 1921, etching and aquatint, outside period". The "Padang is Sumatra" point is supported by the ART-S02 record. |
| ART-R04 | pass | ART-S07 is now verifiable (Sunda Kelapa, modern transit sheds and storage yards). It supports storage and transfer function only, as the disposition says. |
| ART-R05 | pass | Rejecting blanket clearance is correct. The three museum records do carry public domain statements, which the ledger does not mention. Those statements are record-level and not checked against the museum's rights policy, so no item is cleared. |
| ART-R06 | pass | None of ART-S01 to S14 supplies triangle, memory or GPU numbers. "No reliable basis" is correct. The repo's pipeline budgets are labelled exploratory in `asset-pipeline.md`. |
| ART-R07 | pass | The F0 baseline correction is supported by `art-direction.md` ("The existing procedural rig already has torso/head/limbs, front eyes and sash, walk/idle/carry poses and travel-facing yaw"). The "approximately 2 m" figure in the original report has no source here and is not relied on. |
| ART-R08 | pass | `art-direction.md` says role colours are private UI and "never a public avatar tell". Rejection of role-signalling costume is supported. No source here settles historical garments, which the disposition already defers. |
| ART-R09 | pass | Supported by the server-authority and rules-change rules in `AGENTS.md`. Not source-dependent. |
| ART-R10 | pass | Supported by the merged registry: ASSET-001 says "specific hull type and rig unverified"; GPROP-008 and ASSET-008 are leads. No registry row covers iron drums, so "omit or mark fictional" is the safe default. |
| ART-R11 | pass (align wording) | Supported by ART-S12 (WebGL 2 only). DPR 1.25 to 1.5 matches `asset-pipeline.md`. "p95 <33 ms" is labelled "existing target" in `asset-pipeline.md` but "exploratory project target" in #63. Use one label. |
| ART-R12 | pass | ART-S13 and S14 support 44 CSS px as the project rule and W3C's levels. #62 is a retention script (merged). #64 records the switch-on (2026-12-09, build 3577c50) and says "No human round is recorded yet". |

## 4. Crosswalk with the merged registry

No ART-S ID duplicates a registry row. No claim in #63 contradicts the merged registry or R-QA-02.

| ART-S | Registry status | Note |
| --- | --- | --- |
| S01 (RP-F-2004-17) | no row | Same subject area as HIST-001 (Havenkanaal, Batavia, NG-1988-30-D-1-1) and HIST-002 (De Uitkijk, NG-1988-30-D-5-1, 1862 to 1868). Different objects. Not a duplicate. Add a row if used. |
| S02 (RP-F-2004-16) | no row | Padang, Sumatra. No conflict. |
| S03 (RP-P-OB-25.895) | no row | Title is close to HIST-003 "Rivier te Batavia / aan de volgende plaat sluitende" (NG-2011-30-3, 1863 to 1866). Different object number, date and artist, so not a duplicate, but the two titles could be confused. Say so in the ledger. |
| S04 (UNESCO 948) | no row | Registry has other UNESCO rows (GREF-R01, R03, R04, R07, R08), none for Hoi An. No conflict. |
| S06, S07, S08 to S14 | not registry-type | No conflict. |

Registry rows checked against #63's design claims (ART-R01, R04, R10, A01, A02, A04): ASSET-001, ASSET-003, ASSET-005 (carrying pole, HIST-005 is a fruit porter), ASSET-008, ASSET-015 (scale and units missing), GPROP-002, GPROP-006 (reconstructed storehouses not verified), GPROP-008, GPROP-020 and GPROP-021 are all leads or abstractions. #63 treats them the same way.

## 5. Stale or overstated status

Statements to update. Orchestrator-owned tracker rows were not edited.

**`R-ART-visual-audit.md`**

- Section 1, "#53 corrected and open": #53 is merged as Partial (merge commit 9bbfb44, PR merged 2026-12-09).
- Section 3, "[Historical registry #53] is corrected but still open/Partial": same change.
- Section 1 does not mention #64. Telemetry is switched on (2026-12-09, build 3577c50), per #64. Add it.

**`R-ART-orchestrator-handoff.md`**

- Required reading, row 3: "#53 corrected but still open; independently verify eight fixes... recommend merge as Partial only if review passes". The eight fixes were confirmed (R-QA-02, PR #55, and the orchestrator's check), and #53 is merged as Partial.
- Required reading, row 2: "#64 documents owner-approved switch-on and smoke check". Accurate. Add the date and build.
- "At handoff check: #53 and #60 open, #63 draft open; #55/#58/#61/#62/#64 merged." #53 is now merged. #55, #58, #62 and #64 are merged. #61 was not checked here.
- Head snapshot "#53 11ea7ba9...": the pre-merge head. Label it historical.
- Integration rules, "Independently review open PRs in dependency order #53 -> #60 -> #63": now #60 then #63.
- Work-packet table, QA-HIST: "Independently confirm #53 eight fixes... Parallel with ... #55/#58". The fixes are confirmed. What remains is object identity for ART-S01 to S03 and rights for any image used.
- Work-packet table, QA-ART: "Check ART-R01–12, ART-S01–14, ART-A01–09". This review covers R01 to R12 and S01 to S14. ART-A01 to A09 are not reviewed here.

**`R-ART-reviewed-direction.md` (#63 itself)**

- ART-S01 to S03 "direct opens blocked" statements: out of date (section 2).
- ART-R11 "exploratory project target" versus `asset-pipeline.md` "existing target": align.

**Orchestrator-owned, not part of #60 or #63:** `docs/research/maritime/tracker.md` still lists R-ART as "Not started" and R-HIST-SEA as "Done, under review". Both lag #63 and #53 respectively. Update when the orchestrator records the R-QA-03 decision.

## 6. Required changes per PR

**PR #60 (R-LEVEL), before merge as Partial**

1. RL-E01, "I, medium" row: reword "static topology alone may become routine" to say that routine came from too few distinct jobs and no disruption, and that changing layouts and events broke it. Cite A3 for the moving-level remark.
2. RL-E01: remove "body blocking" from the do-not-transfer list, or attribute it to a source that says it.
3. RL-E02: add Luban's warning that open layouts prevent bottlenecks that "could create destabilizing situations". Record it as a counter-indication for narrow-lane and E1A-BP.
4. RL-E02: label "route redundancy for logistics" as the reviewer's hypothesis, not from the article. Replace "not a prescription for larger maps" with the article's own "opt for relatively large maps".
5. RL-E03: state that the thread text was not captured in review. Add the permalink, capture date and exact text, or lower the confidence and keep it as a lead.

Separate correction, not in #60: R-BENCH FA-02 on `origin/main` should read "three lives, one lost per missed order".

**PR #63 (R-ART), before merge as Partial**

1. ART-S01: state the Rijksmuseum record (RP-F-2004-17, Batavia, 1864 to 1869) and the Commons file (Jakarta, 1864 to 1870) separately. Mark identity as probable until the object number matches. Remove "direct opens blocked".
2. ART-S02: use the museum date (1864 to 1869). Remove "direct opens blocked". Record the albumen print medium.
3. ART-S03: state the technique as etching and aquatint, and the rights statement as "Copyright Publiek domein". Remove "direct opens blocked". Note that HIST-003 has a similar title but a different object.
4. ART-S07: replace "full title, authors and pages unverified" with the citation in section 2.
5. ART-S09: describe as a developer talk about one character.
6. ART-R01: cite the albumen-print medium as the basis for the monochrome point.
7. ART-R11: use one label for the 33 ms target, matching `asset-pipeline.md` or changing it there.
8. Audit and handoff: apply the changes in section 5.
9. Add a short crosswalk note to the ledger: no ART-S duplicates a registry row, and S03 is not HIST-003.
10. Keep the PR in draft until 1 to 9 are in, then move to ready and merge as Partial.

## 7. Not done

- No change to #60 or #63, no merge, no edit to `main`, and no edit to the trackers.
- No rights clearance for any image, and no image pixels inspected.
- No re-check of the R-LEVEL geometry, the F0 rig, the DPR cap or the Three.js version (the orchestrator did these).
- Reddit thread (RL-E03) not read. Picryl aggregator pages (ART-S01 to S03) not read.
- The Met object pages, the Rijksmuseum rights policy and the Commons licence templates were not read in full.
- No checks on ART-A01 to A09 or on R-BENCH rows beyond FA-01 to FA-03.
