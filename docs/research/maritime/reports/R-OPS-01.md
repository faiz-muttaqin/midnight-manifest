# R-OPS-01: port workflows and problem cards (CH01 to CH02)

Status: revised 2026-12-10 after R-QA-01 (accepted with corrections; see the revision log at the end)
Author role: port operations researcher (docs only)
Reviewer: none yet
Date: 2026-12-09 (revised 2026-12-10)
Base commit: a91aa43 (main after PR #29)
Decision question: which real small-port and market problems should shape the next G0d experiments (O1 to O6), so a 4 to 8 player shift of about 5 minutes has more meaningful decisions and more Smuggler opportunity without padding?
Scope: CH01 to CH02 themes (fish landing, local markets, inter-island and coastal small ports). Southeast Asia first (Indonesia, Mekong Delta, Kalimantan), contrast from Scotland, Catalonia, Japan, Kerala, East and West Africa, Peru, Barbados and Trinidad. Contemporary observation unless stated. Game version: main at a91aa43 (3 crates, Warehouse, Weighhouse, East and West Pier, seals, pier log, audit).
Budget and exclusions: 37 sources catalogued below; no history of older eras, no benchmark games, no assets, no code. Currency amounts are quoted in the source currency.

## Method and limits

- Four delegated research agents opened sources through a fetch tool that returns model-made summaries of pages and PDFs. I (the report author) did not open the pages myself. Figures and locators are as those agents reported them and should be spot-checked before anyone quotes them publicly.
- Several sources were read at abstract level only (S03, S08, S09, S10). They are marked "A" in the evidence state column. "E" means the relevant text was read. "L" means limited or weak (headline, promotional, secondary or tourism).
- Revision check (2026-12-10): F01, F06 (road width), F07, F08, F09 and F24 were re-checked by the author against the downloaded source files (Peterhead rules and FAQ PDFs, JICA PDF, FAO chapter 3 HTML, PSMA HTML), read as text. The files were kept in a scratch folder and are not stored in the repository.
- Not opened or failed: BRIN Sunda Kelapa paper (404), core.ac.uk 291465025 (403), ITS and jalurrempah Kalimas pages (DNS failure), the official PM 152/2016 PDF (scanned, unreadable), Peterhead rules of 23 July 2026 (404; the 7 April 2026 version was read), Can Tho government page, several 403 or timeout pages. No academic source on Kalimas (Surabaya) pinisi handling was found.
- Labels: F documented fact, I inference, H hypothesis, P proposal, U unknown. Confidence high, medium or low.
- Anachronism: every source observes 1980s to 2026 practice. Nothing here is evidence for pre-modern practice. Use it as a contemporary analogue for a fictional lantern-lit market, not as period history.

## Executive decision

Recommendation (P, confidence medium): run these three as separate, seeded, one-factor lobby experiments, in this order, with the default rules unchanged.

1. **P1 Mixed shipment becomes graded lots with a destination** (O1 + O2). Best supported of the three, but moderate, not strong: its bases are large regulated markets (Peterhead, Toyosu, Jakarta), and no small-landing source was found for lots with destinations. It uses the existing seal and pier log and gives every crate a "which pier" decision. A wrong pier is rejected locally and the destination cannot be rewritten by a stamp (see P1 and the R-SYS task library).
2. **P3 One shared scale: quick check or full check** (O3 + O6). Serialises the three parallel chains through one station and makes inspection effort a visible, witnessable choice. Evidence for the check types is moderate (regulation and large-port practice: Peterhead, Jakarta, PSMA); evidence for queues at a scale is missing (U, F31), so this card carries the most design risk. R-BENCH ranks soft station capacity last because queueing creates waiting; that disagreement is open.
3. **P6 Tide or surf access window** (O5). The disruption with the best documented Southeast Asian cases, though all of them are in Jakarta (Sunda Kelapa flooding 2023 to 2025, Jakarta Fishing Port road flooding in 2006), with non-SEA analogues from Trinidad, Senegal and Iquitos. Forewarned, bounded and cheap, because the audit already closes a pier for 20 seconds.

Add **P5 perishable priority** as an attribute of P1 lots, not a separate experiment. Leave **P4 narrow lanes** to E1A geometry work. Defer P2, P7 and P8.

Alternatives considered: tide first (cheapest, but a disruption on top of three parallel chains does not remove the parallelism that causes 15-second rounds); lanes first (documented congestion, but padding risk and a geometry change). Falsifiers: if P1 sessions show players picking the nearest pier regardless of tag, or if P3 produces idle queues without alternative work, the card fails. Both are testable in graybox.

One cautionary finding (F11): real inter-island vessels may wait days at anchor for cargo. Waiting is realistic and a poor game mechanic. None of the cards uses idle waiting as difficulty.

## Workflow: arrival to dispatch

Composite from the sources. "G" is guidance or regulation, "O" is observed practice.

| Step | What happens | Actors | Evidence |
| --- | --- | --- | --- |
| 1 Notice | Agent or vessel announces arrival and expected cargo. Peterhead: book by 16:00 the day before a 07:00 sale (G). Pelindo IV Pare-Pare: form 1A at least 24 h ahead plus an advance payment (G, as described by researchers) | Vessel, agent, port operator | S23, S13 |
| 2 Berth or beach | Berth assigned by operations, or boats beach or anchor. Tide, surf and road flooding set the pace (O) | Master, beach or berth controller | S01 ch5 to 6, S06, S10 |
| 3 Unload | Baskets, boxes, sacks, slings. At Paotere up to 12 sacks per rope sling, hand hooks tear bags (O). Sunda Kelapa work is described as predominantly manual (O) | Crew, TKBM gangs, porters, often women at landing sites | S12, S08, S01 ch1 |
| 4 Sort and grade | Wash, sort by species and size, grade into lots. Toyosu: wholesalers grade on arrival after midnight (O). Peterhead: port staff grade, a lot is one grade, not one vessel (G) | Port staff, wholesalers, inspectors | S01 3.7.4.9, S26, S23, S02 |
| 5 Weigh | Platform or hanging scale. Peterhead uses sample weighing (G). Jakarta weighs mostly at origin and wholesalers spot-check (O). Lake Victoria stations employ recorders (O) | Scale staff, cooperative, recorders | S23, S02, S01 ch6 |
| 6 Mark | Tickets applied per box before buyers may add their own labels (G). Codex asks for container marks identifying producer and lot (G) | Port staff | S23, S31 |
| 7 Match buyer | Open auction, descending clock, hand signals, negotiated sale, pole samples at floating markets, verbal haggling | Auctioneer, agent, buyers, middlemen | S25, S26, S02, S17, S16 |
| 8 Hold | Ice, chill room, overnight holding, handling room with salt water and ice | Ice workers, buyers | S01 ch3 and ch5, S25 |
| 9 Handover | Sold lots must be moved off the floor: Toyosu before the next lot, Peterhead by noon or a per-box charge (G). Trucks or vans take goods, often at night (O) | Buyer staff, drivers | S26, S23, S02 |
| 10 Settle and record | Commission, deposits, deferred payment, receipts and weighing records (G). Records often missing in practice (O) | Cooperative, agent, lender | S28, S15, S01 ch3 and ch6 |

Indonesian specifics (observed): inter-island vessels carry bulk charter cargo such as cement (S06); stevedoring, cargodoring and receiving or delivery are separate legal activity types (S14, mirror only); TKBM is a labour category with measured standard times of 7 to 9 minutes for some commodities, unit of work not stated in the abstract (S09).

## Evidence ledger

| ID | Type | Claim | Source and locator | State | Confidence and limits |
| --- | --- | --- | --- | --- | --- |
| F01 | F | Landing guidance sequence: fish is unloaded, tipped into market containers, washed and sorted by species and size, weighed into containers and chilled for local marketing or storage. The planning flow diagram lists receiving, sorting, weighing, washing, chilling and storage, ending at retail outlets. Auction tables appear only as equipment (figures 14 and 15) | S01 ch3 s3.7.4.9 (ii) Washing and sorting tables; s3.6 Basic design concepts | E | High for guidance; 1988 design advice, not practice. Corrected after R-QA-01: the sequence is not wash, sort, weigh, chill, sell, and no sale step is stated |
| F02 | F | Berths should work at all states of tide | S01 ch3 s3.7.1 | E | Guidance |
| F03 | F | At Otaheite, Trinidad, tide recedes 200 to 300 m and catch goes by push cart; at Kayar, Senegal strong surf often makes landing difficult | S01 ch5 (Otaheite, undated), ch6 (Kayar 1983) | E | Medium; 1980s |
| F04 | F | At Oistins, Barbados an agent sells the whole catch by open bargaining; jetty serves 5 vessels at once, about 70 over 4 to 5 hours | S01 ch5 s5.1 | E | Medium; 1983 |
| F05 | F | Lake Victoria stations have recorders; Kayar reported no data on shipments, volumes or prices | S01 ch6 | E | Medium; shows record gaps |
| F06 | F | Jakarta wholesale market: 992 booths, 942 occupied by 390 registered users; passages 1 m wide and half occupied by containers; "always congested"; single 8 m access road floods at high tide (record cited Jan 2006) | S02 s2.2 to 2.3; road width in the executive summary (Jl. Muara Baru) | E | High for Jakarta 2009; large port, not a small landing |
| F07 | F | Jakarta: about 90% of fish is frozen and sorted in cold storage, about 10% fresh and weighed; auction not practised since 2000; weighing mostly at origin so wholesalers do random quality checks. Fresh tuna landed at the East Pier is brought to sorting yards, examined for quality and appearance and separated into three grades; the high grade is chilled and packed in polystyrene boxes for transport by air | S02 s2.3.3 to 2.3.4; tuna grades and air freight at s2.3.3.1 (Fresh tuna and other related species landed at the East Pier) | E | Medium; 2009, a large port. R-QA-01 could not locate the tuna grades or air freight in its extract; they were located in the full PDF text on 2026-12-10 |
| F08 | F | Peterhead rules: book in by 16:00 the day before a 07:00 sale (b); landing complete by 04:00 so weighing, grading and the catalogue finish by 05:00 (c); each lot is a batch of one grade, not one vessel's landing (d)(iv); port staff weigh under Marine Directorate sample weighing rules and grade by sensory assessment (e); the catalogue is verified by selling agents at 05:00 and cannot be amended after approval (f); tickets are printed and applied to each box before buyers label (i); fish sold at auction must be removed by 12 noon or incur GBP 5.00 per box per day, charged to the buyer (j)(iv); fish for private sale must be removed within 6 hours of landing or by 06:00 or incur GBP 1.00 per box per day, charged to the vessel owner or agent (j)(iii) | S23 clauses (b) to (j), checked against the PDF text on 2026-12-10 | E | High as regulation; 2026; large port; 23 July version not read. Consequences of missing the landing cut-off were not located in the clauses read |
| F09 | F | Peterhead's own account (October 2025) of the practice before e-auction: ticketing was done live by the buyer as a bid was accepted; no pre-grading or freshness assessment was carried out, so a vessel's fish were typically sold species by species regardless of quality, which led to "picking" of the freshest boxes, even from catches landed over several days. The e-auction model lays out and catalogues fish by quality and freshness grade, with tickets generated and placed centrally and no picking after purchase | S24, Q "Who will put tickets (tallies) on fish sold?" and Q "After purchase, will I be allowed to pick my boxes?" | E | Medium; the port describes its own change, with no outcome data; go-live date not verified. Before-state located after R-QA-01 |
| F10 | F | Toyosu: wholesalers grade on arrival, call lot numbers, buyers bid by hand signal, buyer staff clear each lot before the next. Vilanova: descending-price clock, buyer stops it and has one minute to accept, auction ended 08:23 | S26, S25 | E | Medium; year of S26 unstated; S25 one morning, counts inconsistent |
| F11 | F | Pinisi at Sunda Kelapa may anchor up to 5 days while cargo is loaded; tidal seepage floods the dock road; ankle-deep mud blocks porters | S06 | E | Medium; one afternoon visit, June 2024 |
| F12 | F | June 2023 high tides overtopped the sea wall and flooded roads to warehouses by 20 to 50 cm; authors warn the pier could be submerged | S10 abstract; S11 headlines | A, L | Medium; the warning is a projection, not an observed halt |
| F13 | F | Sunda Kelapa general cargo fell 54% in September 2025, linked by authors to inadequate pier, yard and warehouse | S08 abstract | A | Low to medium; abstract only |
| F14 | F | Paotere: up to 12 sacks per sling, hooks tear bags, workers re-sew with needle and twine, owner bears losses, crowded quay, proposed floor markings | S12 | E | Medium; motorised vessels with deck cranes; issue date unreconciled (2020 or 2021) |
| F15 | F | Mekong fruit: lump-sum garden price after a quick count, deposit up to 30%, about 32% of deals paid late, about 10% written contracts | S15 pp 5 to 8 | E | Medium; pomelo only, 2005 to 2006 |
| F16 | F | Cai Rang: samples hung on a pole (historic practice, secondary source), minimum sale 10 kg, trade over by about 8am, loss of piers after flood walls | S19, S17, S18 | L | Low to medium; trade press and journalism |
| F17 | F | Lok Baintan: jukung are both transport and selling platform; deals use set verbal formulas | S16 pp 558 to 562 | E | Medium; linguistics study, four episodes |
| F18 | F | Iquitos Belen: daily river level correlates with trade volume by species | S21 | E | Medium; wildlife trade, not produce |
| F19 | F | Kerala harbours: auction charge 1% to 5%, depending on lender credit; workers who wash, weigh, ice, pack and load paid INR 8 to 10 per basket | S28 pp 98 to 99 | E | Medium; 2011 data |
| F20 | F | Uganda: agents emerged as middlemen because producers distrusted direct dealing; landing early enough to avoid spoilage reduced rejects | S29 ES items 19 to 26 | E | Medium; 2002 |
| F21 | F | Tanzania: large insulated containers with little ice linked to higher spoilage and rejection; Ghana ice boxes at 1:1 ice, quality held 48 or 72 h (source inconsistent) | S30 | E | Low to medium; do not use the hour figure |
| F22 | F | Codex: chill as soon as possible, handle with minimum delay, monitor time and temperature; containers marked with producer and lot; no fixed hours limit | S31 s4.1, 3.6, 3.7 | E | High for guidance |
| F23 | F | 11.8% of 587 Australian seafood products mislabelled; verbal vendor identification wrong 45.3% of the time; cannot show where in the chain error occurs | S32 | E | High for the sample; consumer end only |
| F24 | F | PSMA: inspectors make all possible efforts to avoid unduly delaying the vessel (Art 13(2)(f)); Annex B inspections verify vessel documents, examine catch documents, examine the fish including by sampling to determine quantity and composition, and give the master a report signed by the inspector and master (the master's signature only acknowledges receipt) | S33 Art 13(2)(f); Annex B (g) and (i) | E | High for regulation text; entry-into-force date not verified. Locators added after R-QA-01 |
| F25 | F | Port facilities were 0.4% (102 of over 24,500) of incidents in one cargo-theft database | S34 abstract | A | Low; one database, authors say unverified |
| F26 | F | Dock code of practice: signaller at hatch directs winch drivers; pedestrian routes marked and separated from vehicles; adequate lighting | S35 s1.7, 1.9, 2.6.1 | E | Medium; 1977 edition, OCR rough; 2016 code not opened |
| F27 | F | UK dockers were hired per job until WWII; tides and weather made arrivals uneven | S36 | E | Medium; Britain, not SEA |
| F28 | F | Thames: published tide data, lift requests 24 h ahead, grid use limited to small flat-bottomed craft with a tide board | S37 | E | Medium; modern regulated river |
| F29 | F | Pelindo IV (Pare-Pare): form 1A 24 h before arrival with full advance, berth assigned by operations, outbound form 4 h before departure | S13 | E | Medium; Pare-Pare, 2022 data, procedure dated 2007 |
| F30 | U | Tally clerks, cargo marks, delivery orders and sorting by destination at Sunda Kelapa, Paotere or Kalimas | none found | not found | Do not claim; tally definitions not obtainable from an authoritative source |
| F31 | U | Queue or dwell times at a shared scale, berth or landing quay | none found (S01, S02 give capacities and congestion, not waits) | not found | P3 queue behaviour is inference; test in graybox |

## Constraints and disruptions

| Disruption | Cause to effect | Who notices | Recovery | Evidence |
| --- | --- | --- | --- | --- |
| Tide, surf, road flooding | Low tide strands landings (F03); high water floods access roads and warehouses (F06, F11, F12) | Crews, porters, traders | Carts, sheltered landing, raising roads and sea walls (infrastructure, slow) | S01, S02, S06, S10 |
| Landing cut-off missed | A strict cut-off exists so weighing, grading and cataloguing can finish before sale (F08); the consequence of missing it is not stated in the clauses read (U) | Market staff, agents | Not documented in the clauses read; private sale outside the e-auction is a separate route (F08 (d)(ii)) | S23 |
| Mixed quality in one lot | Buyers pick the freshest boxes and leave the rest (F09) | Sales office, later buyers | Pre-graded lots, central tickets, downgrade below price floor | S24, S23 |
| Spoilage | Late icing or oversized container with little ice causes rejection (F21); early landing reduces rejects (F20) | Buyer at inspection | Ice earlier, land early, sell fast, dry or smoke surplus | S30, S29, S01 ch6 |
| Congested passages and quay | Narrow lanes half full of containers (F06); crowded cargo jetty with workers (F14) | Operators, researchers | Floor markings and zones proposed, not shown to work | S02, S12, S35 |
| Peak-time glut | Gluts in peak season; about 90% smoke-dried at Lekki (S01 ch6) | Sellers | Overnight chilled holding (Oistins), drying | S01 |
| Handover left on the floor | Sold lots not removed incur per-box charges and are moved aside (F08); buyers clear each Toyosu lot before the next (F10) | Floor staff | Charge or prompt removal | S23, S26 |
| Weight or quality dispute | Weighing at origin, random checks later (F07); 16.6% of Mekong farmer complaints (S15 p 10) | Wholesalers, farmers | Withhold future business (weak, 73% switched buyer) | S02, S15 |
| Damage in handling | Hooks and overloaded slings tear sacks (F14) | Workers, cargo owner | Re-sew, propose nets | S12 |
| Missing records | No data on shipments or prices (F05) | Managers, researchers | Recorders and logs recommended | S01 |
| Label mismatch | Vague or wrong labels (F23); unauthorised vessel or undocumented catch (F24) | Inspectors, customers | Signed inspection report, lot marking, service denial | S32, S33 |
| Theft or tampering | Not documented for small landings; one database shows low port share (F25) | n/a | n/a | S34 (limited) |

## Counterevidence, gaps and cautions

- Large-port rules are not small-landing practice. Peterhead (S23, S24), Jakarta (S02), Toyosu (S26) are big, regulated or planned systems. Use them for the lot, ticket and sample-check ideas, not for claims about village landings.
- No source gives queue times at a scale, a berth, or a landing quay (F31). P3 therefore rests on inference.
- Tally, delivery orders, cargo marks and sorting by destination are not evidenced for Indonesian traditional ports. Do not present them as fact.
- Floating-market sources are mostly tourism, trade press or journalism. The pole sample practice is historic but its original dictionary was not opened. Spoilage, credit, theft and mislabelling are not documented for floating markets.
- Fish-specific time limits come from facility guidance and one inconsistent Ghana trial. Any hour limit in a game would be invented; use fictional seconds.
- Sunda Kelapa flooding is a 2023 to 2025 problem the authors tie to sea level and subsidence. Do not use it to imply a historical constant.
- Credit, deposits and informal lending (F15, F19, F20) are real and common, but a 5 minute shift cannot carry them. Rejected for this packet.
- Responsible representation: casual hiring and uncertain earnings (F27) and informal labour are context, not rewards. No card turns exploitation or unsafe handling into a mechanic.

## Problem cards

Format per card: real basis, simplified rule (all rules are P, proposals, default unchanged), choice, feedback and recovery, Smuggler fairness, accessibility, metric, cost, caveat. Rules use game seconds and fictional lot classes.

### P1 Mixed shipment becomes graded lots with a destination (O1, O2)

- Basis: before e-auction, Peterhead sold a vessel's fish species by species with no pre-grading, and buyers "picked" the freshest boxes; the e-auction model lays fish out by grade, so each lot is one grade and tickets are placed centrally (F09, F08). Toyosu wholesalers grade on arrival and call lot numbers (F10). Jakarta separates East Pier tuna into three grades and sends the top grade by air (F07). Effect when lots are mixed or wrongly marked: lower price, picking of the best boxes, or the wrong buyer receives the goods. Dates: Peterhead October 2025 and April 2026, Toyosu undated page, Jakarta 2009. All three are large regulated markets, so this is moderate evidence for the lot idea, not for destination routing at small landings.
- Rule (reconciled with R-SYS T02 and T05): each crate has a public, immutable destination (East Pier or West Pier) shown as a symbol, a short label and an arrow, readable on approach, in hand and at the pier. It is separate from the seal and cannot be overwritten by a stamp. Weighhouse verification stays as in the current game. An attempt to load at the wrong pier is rejected locally with a clear message and the crate stays in hand. Only in a separate T05 variant may a crate be placed in a staging slot at the wrong pier: it stays present, is never counted as loaded, and can be retrieved and moved. There is no incorrect final dispatch and no change to the win condition.
- Choice: which crate to inspect first, which pier to serve first, and how to split three or more crates across two piers.
- Feedback and recovery: the tag is shown on the crate, the held chip and each pier board; a rejection is local feedback and recorded in the round story without naming a role; carry expiry (24 s) and pickup hold (12 s) need explicit recovery tests so a mistaken attempt never traps cargo.
- Smuggler: the existing seal swaps stay as they are and the destination cannot be changed by them, so P1 does not by itself add a Smuggler action. Opportunity comes from timing and routing: delaying a crate, serving the wrong pier first, or leaving a staged crate where it blocks. Each looks the same as an honest mistake, and Crew can use the pier log and shared evidence. A rule where a swapped tag sends a crate the wrong way, or where wrong loads are accepted, is a separate hypothesis that needs a reviewed scoring and verification contract (R-SYS, R-QA-01) and is not part of P1. Bots read only the exposed tags and use the same legal actions.
- Accessibility: symbol, text and arrow, never colour alone; solo play works because tags are visible without a partner; no forced pairing.
- Metric: share of crates loaded at the matching pier on the first attempt; wrong-pier rejections and recovery time; crates where both piers were reasonable first choices; time from first inspection to first load.
- Cost: medium. Tag in cargo state and `RoomView`, board display, bot rule, tests, and a decision on protocol compatibility. The merged manifest-order option already covers part of this; pair with G0b waves only through the integrator.
- Caveat: lot classes and piers are fictional; Peterhead's grade-based lots are a modern auction rule, not evidence for older small landings.

### P2 Dispatch window and cut-off (O1)

- Basis: Peterhead booking and 04:00 landing cut-off with fees for late removal (F08); Pelindo IV 24 h notice and 4 h outbound notice at Pare-Pare (F29). Effect when late: not stated in the clauses read; late removal of sold fish is charged (F08 (j)).
- Rule: a pier "boards" at set times; crates arriving after cut-off wait for the next boarding.
- Choice: rush a half load or wait for a full one.
- Feedback and recovery: visible boarding timers; a missed boarding delays, not fails.
- Smuggler: could delay a crate near cut-off; looks like an honest delay.
- Accessibility: clear countdown; solo fine.
- Metric: crates that missed a boarding; choice of rush versus wait.
- Cost: medium. Overlaps the existing departure clock, so players may see one more timer, not one more decision.
- Caveat: regulatory cut-offs are large-port; fictional timings.

### P3 One shared scale: quick check or full check (O3, O6)

- Basis: guidance puts weighing before chilling and sale (F01); Peterhead weighs by sample (F08); Jakarta weighs at origin and wholesalers spot-check (F07); PSMA inspections sample catch and report (F24); Kerala workers wash, weigh and ice per basket (F19). Queueing at a scale is not documented (F31), so that part is inference.
- Rule: the Weighhouse serves one crate at a time. A quick check (1 s) reads the lot tag only. A full check (3 s) also verifies the seal. Automatic release after 6 s so no one can camp on the station.
- Choice: queue, do other work (for example B2 pier prep), carry to the other chain, or skip the full check.
- Feedback and recovery: occupancy ring and queue count on the station; the log records quick or full check per crate; a missed mismatch can be corrected by a later full check at a cost.
- Smuggler: gains opportunity when crews skip full checks, which is a visible Crew choice. Cannot lock the station. Counterplay: the check log shows which crates only had a quick check.
- Accessibility: no partner lock; solo alternates between work; bots follow the same rule and information.
- Metric: station utilisation, queue wait p50 and p90, share of full checks, mismatches missed and later caught, idle time while queued.
- Cost: low to medium if station occupancy already exists in room state (unverified); add a check mode and log entry.
- Caveat: sample and full check split is modelled on modern inspection regimes; durations fictional.

### P4 Narrow lanes and floor clutter (O4)

- Basis: Jakarta passages 1 m wide and half full of containers (F06); Paotere crowded jetty with workers and vehicles (F14); dock codes call for marked pedestrian routes (F26).
- Rule: crates set down in a lane block half its width for a few seconds.
- Choice: short congested route or longer clear route.
- Feedback and recovery: visible clutter; items auto-clear.
- Smuggler: could set down a crate to block; Crew can do it by accident, so this is not a tell.
- Accessibility: reachable alternate path always; keep 44 px targets and reduced-motion rules.
- Metric: share of trips taking the longer route; walking-only time.
- Cost: medium to high (geometry, colliders, nav fields). Belongs with E1A.
- Caveat: padding risk, so no extra distance added just to lengthen the round.

### P5 Perishable priority (attribute of P1)

- Basis: chill as soon as possible, minimum delay (F22); early landing reduced rejects (F20); oversized container with little ice spoiled (F21); no ice aboard at Otaheite (S01 ch5).
- Rule: a "fresh" lot has a visible clock and downgrades if not loaded in time; one optional ice step extends it once.
- Choice: which lot first when two piers and one scale are busy.
- Feedback and recovery: countdown on crate; downgrade lowers score but does not fail the shift.
- Smuggler: a delayed fresh crate is a natural sabotage target; honest delay looks identical.
- Accessibility: icon plus text plus number.
- Metric: fresh lots downgraded; priority order chosen.
- Cost: low to medium once P1 exists.
- Caveat: no real hour limits; seconds are fictional.

### P6 Tide or surf access window (O5)

- Basis: Sunda Kelapa high tides flood roads to warehouses by 20 to 50 cm (F12) and mud blocks porters (F11); Otaheite low tide recedes 200 to 300 m (F03); Kayar surf (F03); Jakarta access road floods (F06); Iquitos river level changes trade (F18). SEA cases are all in Jakarta (Sunda Kelapa, Jakarta Fishing Port); Trinidad, Senegal and Iquitos are non-SEA analogues. Effect: access closes for a while, work reroutes or waits. Recovery today is mostly infrastructure.
- Rule: one seeded event per shift. A tide gauge in the HUD warns about 20 s ahead. One pier (or its walkway) is closed for about 15 s. Crates in hand stay valid. Reuse the 20 s audit pier closure state.
- Choice: load now at the other pier, hold and wait, or restage.
- Feedback and recovery: public timer and event in the round story; automatic reopening; never unavoidable failure.
- Smuggler: cannot trigger it. It can give cover for delay, which is why the event is public and logged with a timestamp. Same seed for all seats.
- Accessibility: warning by text, icon and sound or vibration option; solo fine.
- Metric: decisions during closure (reroute versus wait); closures that coincided with seal changes; time lost.
- Cost: low to medium.
- Caveat: present as a contemporary harbour problem, not a historical constant; no era claim in game text.

### P7 Staging overflow and removal (O3)

- Basis: Peterhead per-box charges for lots left on the floor (F08); Toyosu clears each lot before the next (F10).
- Rule: each pier stages a fixed number of crates; extra crates left beside it block the load point until moved.
- Choice: clear now or take a later trip.
- Feedback and recovery: visible crate count; auto-tidy after a timeout.
- Smuggler: could over-stage; same visibility.
- Accessibility: simple counts.
- Metric: overflow events; clears.
- Cost: medium; overlaps P3 and B2.
- Caveat: fee schedule is modern regulation, not a general practice.

### P8 Job call-on (O6)

- Basis: casual hiring per job in Britain until WWII (F27); per-basket pay in Kerala (F19); TKBM gangs exist as a labour category in Indonesia, with no workflow detail (S09, F30).
- Rule: a job board offers short tasks; first come, first served.
- Choice: which job to take, who covers the rest.
- Feedback and recovery: unclaimed jobs flash; anyone can take them.
- Smuggler: can take jobs and underperform; visible in job log.
- Accessibility: reading load; solo fallback required.
- Metric: jobs claimed per seat, abandoned jobs.
- Cost: medium to high (new UI).
- Caveat: weak evidence for a game loop and risk of turning labour precarity into play. Defer.

## Ranking for G0d

Scores: decisions per shift, Smuggler opportunity, evidence strength (E), cost (C, lower is better), padding or tedium risk (R). H high, M medium, L low.

| Rank | Card | O | Decisions | Smuggler | E | C | R | Why |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | P1 graded lots with destination | O1, O2 | H | M | M (large regulated markets) | M | L | Removes interchangeable loads; builds on seals and log; wrong pier rejected, not accepted |
| 2 | P3 shared scale and check mode | O3, O6 | H | H | M (guidance and large ports; queue gap) | L to M | M | Breaks the three-parallel-chains pattern; Smuggler exploits skipped checks; R-BENCH disagrees on O3 order |
| 3 | P6 tide or surf window | O5 | M | M | M (one SEA locale, Jakarta, plus non-SEA analogues) | L to M | M | Bounded, forewarned, reuses pier closure; risk of random-failure feel |
| 4 | P5 perishable priority | O1, O2 | M | M | M | L (after P1) | L | Cheap layer on P1 |
| 5 | P4 narrow lanes | O4 | M | M | H | H | H | Geometry work, E1A |
| 6 | P2 dispatch window | O1 | M | L | M | M | M | One more timer |
| 7 | P7 staging overflow | O3 | L to M | L | M | M | M | Overlaps P3 and B2 |
| 8 | P8 job call-on | O6 | L to M | M | L | H | H | Weak evidence, UI cost |

Why these three: P1 gives each crate a reason to go to one pier; P3 gives the three chains one place to meet; P6 gives the shift one visible change to adapt to. Together they address O1, O2, O3, O5 and O6, and O4 stays with E1A. Do not ship them together: each needs its own seeded comparison. Evidence grades are moderate throughout because the bases are contemporary, large-port or single-locale cases.

## Experiment sketches (P, not approved)

| Card | One variable | Control | Acceptance (screening hypotheses, not fun proof) |
| --- | --- | --- | --- |
| P1 | Lot tags and pier match (destination public and immutable, wrong pier rejected locally) | Current default, same seed and layout | At least 2 pier-choice decisions per crate seen in logs; round p50 not shortened by tag confusion; wrong-pier attempts recover without trapped cargo; Crew can read the tag on approach and at the pier |
| P3 | Quick or full check at one scale | P1 profile without check mode | Queue p90 wait below 8 s; players take other work while queued; full check share between 30% and 90%; no deadlock |
| P6 | One seeded pier closure | P1 + P3 profile without event | Reroute or hold decisions in most rounds; zero unavoidable losses; Crew can explain the event in the debrief |

Run each against human Crew, human Smuggler, bots, and mixed seats at 4, 6 and 8, with denominators and role-separated results, as G0d already requires.

## Not done and next steps

- Not done: no human or bot test, no code, no tracker edit, no asset records. No Singapore lighterage, Billingsgate, Peruvian, Chilean or Kalimas sources. ILO 2016 code and an authoritative definition of tally were not obtained.
- Suggested follow-ups: read the full text of S09; obtain a readable PM 152/2016; one primary source on Indonesian tally and delivery orders; one study of landing-site queues; a Dantokpa or Belen produce-logistics source.
- Orchestrator: log F30 as an evidence gap; P1 now overlaps the merged manifest orders (TL-X1a), so treat P1 as validation and extension of that option, not a second implementation; check overlap with G0b cargo waves and B2 before assigning.

## Sources

| ID | Source | URL | State |
| --- | --- | --- | --- |
| S01 | FAO Fisheries Technical Paper 291, Small-scale fish landing and marketing facilities (Medina Pizzali, 1988), ch1, 3, 4, 5, 6 | https://www.fao.org/4/T0388E/T0388E00.htm | E |
| S02 | JICA and MMAF, distribution reform and wholesale market study, Final Report, Dec 2011 | https://openjicareport.jica.go.jp/pdf/12047122_01.pdf | E |
| S03 | FAO TP 550, Post-harvest losses in small-scale fisheries in five sub-Saharan countries (2010), abstract | https://www.fao.org/4/i1798e/i1798e00.htm | A |
| S05 | Pelindo, Sunda Kelapa port page (operator, promotional) | https://pelindo.id/port/pelabuhan-sunda-kelapa | L |
| S06 | Indonesia Business Post, Sunda Kelapa port, 15 Jun 2024 | https://indonesiabusinesspost.com/2134/Politics/sunda-kelapa-port-survives-centuries-of-seafaring-tradition | E |
| S07 | Merah Putih photo story, 31 May 2024 (not used for claims) | https://www.merahputih.com/post/read/mengintip-aktivitas-bongkar-muat-barang-di-pelabuhan-sunda-kelapa | L |
| S08 | Maulani et al., Port facilities at Sunda Kelapa, IJMEIR 10(4), Dec 2025 | https://journal.its.ac.id/index.php/ijmeir/article/view/9009 | A |
| S09 | Marpaung et al., TKBM working time standards, Sunda Kelapa, Jan 2025 | https://greenpub.org/JIM/article/view/2101 | A |
| S10 | Humaini and Saputro, sea level rise and Sunda Kelapa pier elevation, Oct 2024 | https://e-journal.trisakti.ac.id/index.php/rekaLTB/article/view/19429 | A |
| S11 | Antara photo index (headlines only) | https://en.antaranews.com/photo/4387370/homepage-v2.html | L |
| S12 | Phady et al., worker safety in Paotere unloading, Zona Laut | https://journal.unhas.ac.id/index.php/zonalaut/article/download/12012/6137 | E |
| S13 | Syam and Poerwanto, Pelra performance at Pare-Pare, Zona Laut 4(2), 2023 | https://journal.unhas.ac.id/index.php/zonalaut/article/download/27047/10091/90943 | E |
| S14 | Mirror of Permenhub PM 152/2016 (unofficial, not reviewed) | https://pasal.id/peraturan/permen/permenhub-no-pm152-tahun-2016 | L |
| S15 | UNDP Policy Dialogue Paper 2008/1, Credit and trust: fruit markets in the Mekong Delta | https://files.acquia.undp.org/public/migration/vn/10987_0807_credit_e.pdf | E |
| S16 | Akhbaryah et al., Talk, objects, and boats (Lok Baintan), Mimbar 43(2), Oct 2026 | https://journal.uinjkt.ac.id/index.php/mimbar/article/view/54743 | E |
| S17 | FreshPlaza, floating wholesale markets in the Mekong Delta, 11 Jul 2023 | https://www.freshplaza.com/asia/article/9544841/floating-wholesale-markets-in-mekong-delta-in-vietnam/ | L |
| S18 | Al Jazeera, Vietnam's floating markets, 28 Feb 2025 | https://www.aljazeera.com/features/2025/2/28/vietnams-floating-markets-face-uncertain-future-as-life-moves-onshore | L |
| S19 | Wikipedia, Cai Rang Floating Market (secondary; pole practice only) | https://en.wikipedia.org/wiki/C%C3%A1i_R%C4%83ng_Floating_Market | L |
| S20 | Greater Kashmir, Dal Lake floating market, 4 Feb 2026 (not used for claims) | https://www.greaterkashmir.com/article/dal-lakes-floating-market-continues-to-power-local-trade/476012 | L |
| S21 | D'Cruze et al., wildlife trade at Belen and Modelo, Frontiers in Conservation Science, Oct 2024 | https://www.frontiersin.org/journals/conservation-science/articles/10.3389/fcosc.2024.1464332/pdf | E |
| S23 | Peterhead Port Authority, Fish Market Rules (7 Apr 2026) | https://www.peterheadport.co.uk/site/assets/files/1107/peterhead_port_authority_-_fish_market_rules_070426.pdf | E |
| S24 | Peterhead e-auction FAQs, Oct 2025 | https://www.peterheadport.co.uk/site/assets/files/1107/e-auction_updated_faqs_october_27_2025.pdf | E |
| S25 | Ara, Vilanova i la Geltru fish auction, 5 Aug 2025 | https://en.ara.cat/food/the-vilanova-geltru-fish-auction-standing-mobile-and-fast_1_5463782.amp.html | E |
| S26 | MLIT multilingual database, Toyosu wholesale auctions | https://www.mlit.go.jp/tagengo-db/en/R3-00555.html | E |
| S27 | Nippon.com, Toyosu tuna auctions, 21 Feb 2020 (not used for claims) | https://www.nippon.com/en/guide-to-japan/gu900134/ | E |
| S28 | Aswathy et al., CMFRI, marine fish marketing in Kerala, Indian J. Fish. 61(2), 2014 | https://epubs.icar.org.in/index.php/IJF/article/download/33993/18675/494195 | E |
| S29 | Odongkara et al., Lake Victoria landing sites, 2002 | https://assets.publishing.service.gov.uk/media/57a08d33ed915d3cfd00189e/R8112l.pdf | E |
| S30 | FAO Expert Consultation on Fish Technology in Africa, Saly-Mbour, 2001 | https://www.fao.org/4/y9155b/y9155b06.htm | E |
| S31 | Codex Code of Practice for Fish and Fishery Products, CAC/RCP 52-2003 (2009 ed.) | http://www.fao.org/4/a1553e/a1553e00.pdf | E |
| S32 | Cundy et al., seafood label quality and mislabelling, Sci Rep, Aug 2023 | https://pmc.ncbi.nlm.nih.gov/articles/PMC10400555 | E |
| S33 | FAO Agreement on Port State Measures, text | http://www.fao.org/4/K6302E/K6302E0E.htm | E |
| S34 | Ekwall and Lantz, theft of goods in ports, TAPA EMEA IIS review, 2018 | https://research.chalmers.se/en/publication/503463 | A |
| S35 | ILO, Safety and health in dock work, 2nd ed., 1977 | https://www.ilo.org/media/266506/download | E |
| S36 | Phillips, A Karachi stowage, History in Focus Issue 9, 2005 | https://archives.history.ac.uk/history-in-focus/Sea/articles/phillips.html | E |
| S37 | Port of London Authority, Port Information Guide, Apr 2024 | https://pla.co.uk/sites/default/files/2024-04/PLA-%20Port-Information-Guide-2024.pdf | E |

IDs S04 and S22 are unused (dropped as weak or off-topic). Rights: all sources are linked, none copied. No images or files were downloaded.


## Revision log (2026-12-10, after R-QA-01)

1. F01: sequence replaced with the s3.7.4.9 (ii) and s3.6 wording; the "sell on auction tables" step and the wrong locator removed.
2. F08: GBP 5.00 and 12 noon (charged to the buyer) and GBP 1.00 and 6 hours or 06:00 (private sale) confirmed in clause (j) of the 7 April 2026 PDF; other clause letters added. The "worse slot" consequence of a missed cut-off was not located and is removed.
3. F09: before-state located in the S24 ticketing answer (no pre-grading, species by species, picking, buyer ticketing); wording tightened to the port's own account.
4. F07: tuna three grades and air freight located in S02 s2.3.3.1; locator added. Road width (8 m) located in the S02 executive summary.
5. F24: Art 13(2)(f) (avoid unduly delaying the vessel) and Annex B (g) and (i) (sampling, report signed by inspector and master) located.
6. Executive 1 and P3 downgraded to moderate evidence with the regulatory and large-port basis stated; R-BENCH's disagreement on O3 order noted.
7. P6 ranking changed from "H (SEA)" to one SEA locale (Jakarta) plus non-SEA analogues, evidence grade M.
8. P1 rule reconciled with R-SYS T02 and T05: public immutable destination, wrong pier rejected locally, no incorrect final dispatch, win condition unchanged; wrong-load acceptance and tag swapping moved to a separate hypothesis; Smuggler rating lowered to M.