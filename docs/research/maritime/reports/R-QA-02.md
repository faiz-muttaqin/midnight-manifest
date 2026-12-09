# R-QA-02: review of PR #53, historical port asset registry (SEA and global references)

Status: review submitted. Recommendation: **changes first, then merge as Partial**.
Reviewer role: independent research and rights reviewer (AI agent, Claude Haiku 5.5). Not an author of the reviewed reports.
Date: 2026-12-10
Target: [PR #53](https://github.com/faiz-muttaqin/midnight-manifest/pull/53), branch `docs/historical-port-material-culture`, head 00120ca, 10 files, docs only. Not edited, not merged.
Review base: `origin/main` at fbb402d.

## Overall recommendation

Merge as **Partial** after the changes in section 6. The packet is honest about its limits: 29 reference rows, 50 asset rows, no image inspection, no downloads, no clearance, and a disclosed missing 40-item global ledger. Most identifiers and rights labels match the records I could open.

Changes first, because four things overstate the record:

1. HIST-001 says its persistent URL did not open. It did open, and it lists a second "Period" value (1865 to 1890) that the packet does not mention.
2. HIST-006 uses a report title. The catalogue title is different.
3. HIST-011 is recorded as "free-file status reported; exact terms unconfirmed". The Commons page is categorised CC-BY-SA-3.0, which carries attribution and share-alike conditions.
4. Two asset links claim support the record does not give: ASSET-005 (carrying pole) and ASSET-008 (produce bundles) cite HIST-005 and HIST-001 for content they do not show. GPROP-013 (amphora) cites Kilwa for a jar form that Kilwa's record does not mention.

None of these needs new research. They are wording, field and link corrections.

## Method and access

- Read the 10 changed files and the two reference and asset CSVs from the PR head.
- Opened 15 pages directly, without the summarising route: Rijksmuseum object page and JSON-LD for NG-1988-30-D-1-1 (200365448), HIST-005 (200367350) and HIST-006 (200335309) JSON-LD; Met collection API for 239942 and 478383; Met object pages for the same two (client-rendered, no catalogue text in the static HTML); UNESCO 1561, 144, 394 and 1150; Nagasaki City pages (Japanese, Shift-JIS decoded); Wikimedia Commons file 60008231.
- Verdicts: **pass** (record supports the PR's statement), **fix** (record supports a related but different statement, or the PR overstates), **cannot verify** (not in the sources I could read).
- Not done: IIIF or image pixel inspection; rights policy pages (Rijksmuseum, Met open-access, NAS, Commons templates) beyond what the record states; the 40-item global ledger, which the PR does not supply.

## 1. Claim-to-source mapping: HIST-001 and load-bearing references

| Item | PR statement | What I found | Verdict | Note |
| --- | --- | --- | --- | --- |
| HIST-001 identifiers | Woodbury & Page; NG-1988-30-D-1-1; 1865–1870; Batavia | Record title "Havenkanaal en de Boom te Batavia", creator Woodbury & Page, object number NG-1988-30-D-1-1, date "1865 - 1870", Batavia | Pass | Matches. |
| HIST-001 description | Harbour canal, bridge and fish-market context | Description names Havenkanaal, de Boom, Stadsbuitengracht, Vierkantsbrug, "Vismarkt" and the roadstead | Pass | Supports canal, bridge and fish market. It does not describe boats, produce or sacks. |
| HIST-001 period | Date 1865–1870 (no mention of another period) | Record also carries a "Period 1865 - 1890" field | Fix | Add the period field to the CSV; the packet should say which field each date comes from. |
| HIST-001 rights | Public domain, candidate pending recheck | Record shows "Copyright: Public domain" | Pass | Keep "candidate" status; the record statement is not a clearance. |
| HIST-001 URL | "Persistent URL did not open directly" ([R-HIST-SEA](../reports/R-HIST-SEA-material-culture.md)) | Both the id.rijksmuseum.nl URL and the object page opened | Fix | Correct the statement in the SEA report and the CSV note. |
| GREF-R01 Quanzhou (UNESCO 1561) | Stone docks, bridges, administrative remains, ceramic and iron production; Song-Yuan 10th to 14th centuries | Description lists "administrative buildings, stone docks ... ceramic and iron production ... ancient bridges"; "maritime emporium during the Song and Yuan periods (10th - 14th centuries)"; CC-BY-SA IGO 3.0 | Pass | Matches. |
| GREF-R02 Dejima (Nagasaki City) | Shallow water required transfer into small craft; extended unloading stonework; reconstructed storehouses | Japanese text: the sea around Dejima is shallow, so Dutch ships anchored away and goods went to small boats; the western revetment stone is an unloading place extended three times | Pass (transfer and stonework) | "Reconstructed storehouses" is not in the two pages I read. Cite a section or drop it. Use the Japanese text as the source, with a translation note. |
| GREF-R03 Kilwa (UNESCO 144) | Indian Ocean trade; 13th to 16th centuries; metals, perfumes, ceramics; no basket or offload method | "From the 13th to the 16th century ... gold, silver, pearls, perfumes, Arabian crockery, Persian earthenware and Chinese porcelain" | Pass | The "no basket or offload method" caveat is correct. |
| GREF-R04 Venice (UNESCO 394) | Maritime power from the 10th century; island city context | "Founded in the 5th century ... became a major maritime power in the 10th century" | Pass | Matches. |
| GREF-R05 Met 239942 | 74.51.357; Greek, Rhodian; late 3rd to mid 2nd century BCE; 81.2 cm; public domain | API: accession 74.51.357; culture "Greek, Rhodian"; dates −225 to −150 (late 3rd to mid 2nd century BCE); H. 81.2 cm; isPublicDomain true | Pass (metadata) | The stamp content ("stamps identifying maker, official and manufacturing month") is not in the API and the object page renders client-side. Cannot verify. Quote the catalogue essay from a readable copy, or mark the stamp claim as unverified. |
| GREF-R06 Met 478383 | 2008.355a–d; Byzantine, 5th to 7th century; copper alloy; public domain; sliding weight, two measure sets | API: accession 2008.355a–d; culture Byzantine; 5th–7th century; copper alloy; isPublicDomain true; object name "Weight" | Pass (metadata) | "Sliding weight" and "two measure sets" are not in the API. Cannot verify. |

## 2. Rights labels

| Item | Label in PR | Record or source | Verdict | Note |
| --- | --- | --- | --- | --- |
| HIST-001 | Public domain; candidate pending recheck | Record: "Copyright Public domain" | Pass | Candidate status correct. |
| HIST-002 to HIST-008 "(report)" labels | Public Domain (report) or Not Known (report) | Not reopened except HIST-005 and HIST-006 (record pages opened; no copyright field in the JSON-LD I read) | Cannot verify | Labels are marked "report" in the CSV, which is the honest form. Keep it. |
| HIST-005 | Public Domain (report) | Record dates 1860 to 1880 match. Rights field not found in the JSON-LD | Cannot verify | Keep "(report)". |
| HIST-006 | Public Domain (report) | Record dates 1857 to 1880 match. Rights field not found | Cannot verify | Keep "(report)". |
| HIST-011 (Makassar, Commons TMnr 60008231) | "free-file status reported; exact terms unconfirmed" | Commons page categories include CC-BY-SA-3.0; the CC0 link on the page is part of the upload form, not the file licence | Fix | Record CC-BY-SA-3.0 (attribution and share-alike) as the category on the page. Confirm the file's own licence template before any use. Do not call it free or public domain. |
| UNESCO descriptions (GREF-R01 to R04, R07) | Description CC-BY-SA IGO 3.0; media unknown | Each page carries "Description is available under license CC-BY-SA IGO 3.0" | Pass | The CSV correctly separates description licence from photo licence. |
| GREF-R05, R06 | Public Domain; candidate pending recheck | isPublicDomain true (API) | Pass | Candidate status correct. |
| Rijksmuseum rights policy | data.rijksmuseum.nl/policy | Not opened in full | Cannot verify | Fine as a link; no clearance implied. |

Nothing in the PR is marked usable or cleared. Every row carries `unknown/not cleared` or `candidate pending`, and no download or redistribution is approved. That is correct.

## 3. Overreach

| Item | Issue | Verdict | Fix |
| --- | --- | --- | --- |
| HIST-005 and ASSET-005 (carrying pole, hero priority) | The record is titled "Javanese porter with fruit" (1860 to 1880). It does not mention a pole. The CSV says "carrying-pole subject from report". | Fix | Keep the pole as a report claim, not a catalogue fact. Move ASSET-005 from hero toward functional or lead until the image shows a pole. |
| HIST-006 title | The PR uses "Indonesian woman with basket (report title)". The record is "Portret van een staande Indonesische vrouw met mand" (portrait of a standing Indonesian woman with basket), dated 1857 to 1880 (posed portrait). | Fix | Use the catalogue title. Note that it is a posed portrait, as the SEA report already warns. |
| ASSET-008 (produce and fish bundles) | Cites HIST-001 and HIST-005. HIST-001 mentions a fish market, not bundles. HIST-005 is a fruit porter. The CSV says "commodity specifics unverified", which is honest, but the link implies support. | Fix | Cite HIST-001 only as "market context". |
| ASSET-001 (small working boat) | Cites HIST-001, which names a canal and bridge but no boat type. | Fix (minor) | Keep HIST-001 as canal context; the boat type rests on HIST-011 and HIST-012. |
| GPROP-013 (transport jar or amphora) | Cites GREF-R03 (Kilwa). Kilwa's record names ceramics and porcelain, not jars or amphorae. | Fix | Cite Kilwa for "ceramic trade" only. The amphora link is GREF-R05. |
| Game abstractions (ASSET-012 crate, ASSET-015 weighing device, ASSET-016 tally and seal, ASSET-017 secular light) | Labelled "abstraction" in the CSV, with notes that the game crate is not historical proof | Pass | No change. |
| ASSET-011 and HIST-008 (animal-drawn vehicle) | Note says "NOT cargo handcart evidence" | Pass | No change. |
| T-task links | The packet calls task IDs design proposals and the CSV links them to T01 to T15 | Pass | No change. The PR does not claim the tasks are evidence-driven. |
| GREF-R05 "stamps" as a "container silhouette" | The note says "useful for ... historical marking vocabulary, not a modern cargo destination label" | Pass | No change. |
| Global parallels filling local gaps | The SEA report says global parallels cannot fill a local provenance gap; the global report says Venice and Nagasaki lack period-local proof | Pass | No change. |
| Period-local claims from global parallels | Searched the two reports and the CSV notes for dated period-local claims built from Met, UNESCO or Nagasaki items | Pass | No dated local claim found beyond the candidate pack. |

## 4. Gaps: what the PR states versus what it delivers

| Statement in PR | Delivered | Verdict | Note |
| --- | --- | --- | --- |
| Global report: 12 to 18 case studies and about 40 evidence records | Four profiles, 17 candidate matrix rows, 13 GREF-R reference rows, 5 example labels | Pass (disclosed) | The PR discloses that the 40-item ledger and the populated CSV/JSON are missing. No implication otherwise. |
| "29 reference rows" | CSV: HIST-001 to HIST-016 (16) plus GREF-R01 to R13 (13) = 29 | Pass | Verified by count. |
| "50 asset rows" | CSV: ASSET-001 to ASSET-018 (18) plus GPROP-001 to GPROP-032 (32) = 50 | Pass | Verified by count. |
| "No new image pixel inspection, exact IIIF manifests or downloads" | iiif_url blank; image_inspected "no" on every row | Pass | Consistent. |
| "No new global source IDs in main catalog" | Registry says so | Pass | Not checked against the catalogue. |
| "Six official heritage records, two examined Met records, five indexed leads" | GREF-R01 to R04, R07, R08 (six); R05, R06 (two); R09 to R13 (five) | Pass | Matches the CSV. |
| Main at bdaf3ab: protocol 16, 104 tests | Not checked | Cannot verify | Outside this packet. |
| "Persistent URL did not open directly" (HIST-001) | It opened | Fix | See section 1. |
| HIST-003, HIST-005, HIST-007 "open failed" | Record pages for HIST-005 and HIST-006 opened as JSON-LD | Fix (minor) | Update the failure notes; the record-level metadata can now be cross-checked. |

Nothing else in the PR implies completeness. The phrase "Suggested next review" and the "partial" status are consistent with the content.

## 5. Other observations (not blocking)

- The registry says HIST and ASSET IDs are retained from the SEA report and GREF-R IDs are report-local. That is clear.
- Commons and Rijksmuseum URLs were correct in the CSV. Two URLs use a `%5B` query; these work but are fragile. Consider storing the bare item URL.
- HIST-010 is a catalogue search URL. Keep it as a lead, not a record.
- Three Met objects in the global set are Greek, Byzantine and Hellenistic. The global report does not claim period-local use, which is correct.

## 6. Changes requested before merge (Partial)

1. HIST-001: add the "Period 1865 - 1890" field; correct the statement that the persistent URL did not open (in R-HIST-SEA and the CSV note).
2. HIST-006: use the catalogue title "Portret van een staande Indonesische vrouw met mand" and mark it as a posed portrait.
3. HIST-011: replace "free-file status reported" with "Commons category CC-BY-SA-3.0; confirm the file licence template; attribution and share-alike apply".
4. HIST-005 and ASSET-005: state that the record shows a porter with fruit, not a carrying pole. Move ASSET-005 out of hero priority until the pole is seen.
5. ASSET-008: remove HIST-001 and HIST-005 as support for produce and fish bundles, or qualify them.
6. GPROP-013: cite Kilwa only for ceramic trade, not amphorae.
7. GREF-R02: cite a section for "reconstructed storehouses", or drop it.
8. GREF-R05 and R06: mark the stamp and measure-set descriptions as unverified in the CSV notes until a readable catalogue text is cited.

None of these needs a new source, a download or a rights decision.

## 7. Not done

- No image pixel inspection; no IIIF manifests; no downloads.
- Rights policy documents were not read in full.
- The 40-item global ledger is not in the PR, so it could not be reviewed.
- Repo claims (protocol 16, 104 passing tests) were not rerun.
- Met object-page catalogue text was not accessible in static HTML.
- Liverpool R07: "delisted 2021" confirmed from the UNESCO page; the R07 caveat on slavery context was not checked beyond the record.
- Nothing merged; PR #53 files untouched.
