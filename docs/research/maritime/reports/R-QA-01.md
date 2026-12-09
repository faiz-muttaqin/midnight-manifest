# R-QA-01: independent review of R-BENCH, R-LEARN, R-OPS-01 and R-SYS-task-interactions

Status: review submitted. None of the four reports is accepted as submitted.
Reviewer role: independent research reviewer (AI agent, Claude Haiku 5.5). Not an author of any reviewed report.
Date: 2026-12-09
Review base: branch `fix/research-r-qa-01-1c33ae` at 0421b07, with the reports as merged.
Scope: four reports. 27 sources (26 opened, 1 attempted through a search summary), plus one repository file. Docs only.

## Overall verdict

All four reports are **accept with corrections**. Most load-bearing facts hold. Three problems matter for gameplay work now in progress:

1. **R-BENCH's first recommendation is superseded.** Demand waves (G0b) come first in its executive decision. The G0 simulation results recorded in the integrated plan show waves alone raise the median to about 170 s with about 94% of seat time idle. R-BENCH predates that evidence and does not say so.
2. **"Bounded bot share" is presented as evidence it does not have.** The integrated plan lists it as evidence-based. No source read here supports a bounded share. It is a proposal (R-LEARN H3, T4 cap).
3. **R-OPS-01's P1, ranked first, has three unlocated bases.** Two figures and one before-state description are not at the cited locators. Fix these before lot-tag work (R-INT step 1f) starts.

R-LEARN's 4% argument is the strongest part of the packet. Its provenance and the 85% rule check out, and the compounding table recomputes correctly.

## Method and access

- Sources were fetched directly with `curl` and reduced to plain text. Each cited phrase or figure was then searched in the extracted text. This is not the summarising route the authors used.
- PDFs were converted with `pdftotext`. HTML was stripped of tags.
- Verdict words: **Supports**, **Partly supports**, **Does not support** (the phrase or figure is not at the cited locator in the text I could read), **Could not access**. "Not located" in a note means the search found no match in the extract. It does not prove the source lacks the claim, so each such row asks for a locator.
- Limits: HTML extracts can truncate or split content. Abstract pages were read as abstracts. One publisher page returned a bot challenge. One shell read was refused by a hook, so that file was read with the Read tool.
- Budget: 27 sources against about 20 to 25 planned. The extras were needed for R-BENCH FA-01 and FA-03 (postmortem) and for the R-OPS-01 P1 and P3 bases.

## Source checks: R-BENCH

| Claim | Locator | Verdict | Note |
| --- | --- | --- | --- |
| FA-01: designer added disruptions that force rethinking and communication | A1, "Disruptions" | Supports | Located. |
| FA-01: timed delays (pots) force "wait or start the next order" | A1, pot paragraph | Partly supports | Pot trade-off located. The "delay" framing is the report's. |
| FA-01 and FA-03: "more tasks than players"; players settle into fixed roles | A1 and A3 ("Too many cooks") | Does not support | Neither phrase is in either text. This is the first evidence named for the executive decision. Locate or delete. |
| FA-02: three lives replaced by a timed round with a minor deduction | A1 "Scoring"; A3 "Too many cooks" | Supports | Both sources say so. A3 gives the reason: players "got a bit bogged down". |
| FA-02: "Convention feedback drove this" | A1 "Scoring" | Does not support | The stated reason is a general sense from players of constantly failing. Conventions appear in a later paragraph about new levels. |
| FA-10: hamster wheel cut because one player running in place was boring | A9, "Finding the fun" | Supports | Located. |
| FA-10: "over 200" external sessions; the "communicate more" test | A9 | Supports | Both located. |
| FA-10: "stayed in one area"; levels greyboxed before art | A9 | Partly supports | "Stayed in one area" is not confirmed. Greyboxing not checked. |
| FB-01: ship always in crisis, "too stressful", little time for detective work | B3, iteration answer | Supports | Located. |
| FB-01: began as a Mafia-style house game | B3 | Supports | Located. The reason for added tasks ("avoid aimless wandering") is not located. |
| FB-02: discussion lock default 15 s, range 0 to 120 s | B4, "Discussion Timer" (2018-10-10) | Supports | Located. |
| FB-02: 45 s kill cooldown and task counts | B9 (community protocol docs) | Could not access | Not opened. Version unknown, as the report says. |
| FB-05: impostors won 57.69% (press-relayed) | B10 (2020-12-05) | Supports | Located. The report correctly labels this as press-relayed. |
| FB-05: "roughly 1,000" game log; 133 wins in 207 impostor games | B10 | Partly supports | 207 games and 133 wins are one user's record. "Roughly 1,000" is not located. |
| FB-13: no elimination; each round every player votes; 15 to 30 minutes | B21, infobox and "Differences from similar games" | Supports | Located. "Every seat decides every round" is the report's gloss. |
| FA-20 and A24: Overcooked-derived testbed; self-play agents coordinate worse with humans | arXiv 1910.05789 abstract | Supports (abstract) | Full paper not read. |

R-BENCH: 14 rows checked, covering FA-01, FA-02, FA-03, FA-10, FB-01, FB-02, FB-05, FB-13 and A24.

## Source checks: R-LEARN

| Claim | Locator | Verdict | Note |
| --- | --- | --- | --- |
| 4% first appears in a 2014 Kotler interview; his team tested it | S01, Fortune, 2014-03-17 | Supports | Located: challenge "4% greater than the skills"; "tried to test it". |
| "almost arbitrarily", "totally arbitrary"; Csikszentmihalyi with a Google mathematician | S02, podcast transcript, 2018-07-25 | Supports | Located. The "they" refers to the pair named in the same sentence. |
| Flow Genome Project worked mainly with athletes | S02 | Supports | Located. |
| 85% rule: optimal training error about 15.87% (Gaussian), 0.18 (Laplacian), 0.25 (Cauchy) | S04, Nat Commun 10:4646 | Supports | The abstract gives 15.87%. The full text gives accuracies of 85%, 82% and 75%, which are errors of 15%, 18% and 25%. |
| Compounding table: 1.04^119 = 106.4; 1.04^120 = 110.7; 1.08^79 = 437 | Section 1 table | Supports | Recomputed; all match to rounding. The linear column also matches. |
| Easier versions drew more play; no inverted U; the most engaging design learned slowest | S09, Lomas et al. | Supports | Abstract says "10K and 70K subjects". The exact counts 10,478 and 69,642 are not in the extract. |
| Tutorials raise play time by up to 29% in the most complex game; no effect in two simpler games | S40, Andersen et al. (project page) | Supports | Located, with 45,000 players. |
| Tutorials give "75% more progress" (Foldit); just-in-time help beats upfront text | S40 | Does not support (abstract) | Neither claim is in the page text. Locate in the full CHI 2012 paper, or delete. |
| 54% lie-detection accuracy; 47% of lies caught; 206 documents; 24,483 judges | S32, Bond and DePaulo 2006 | Could not access | The PubMed page returned a bot challenge. A search summary of the PubMed record gives the same figures. That is discovery-level support only. |
| Considerate agents are preferred and performance is not lost | S27, Mayer et al., arXiv v2 | Supports (abstract) | Located. Preprint. |
| "74% in Experiment 2": agent that skipped the human's targets was preferred | S27, Experiment 2 section | Does not support (not located) | The Experiment 2 text covers questionnaire order and fixed pay. No 74% figure. Needs a figure or table locator. |
| Self-play agents coordinate worse with humans | S26, arXiv 1910.05789 abstract | Supports (abstract) | Ledger L-10 says "Examined". Only the abstract was read. |

R-LEARN: 12 rows checked, covering the 4% decision and the bot-yield evidence S26 and S27.

## Source checks: R-OPS-01

| Claim | Locator | Verdict | Note |
| --- | --- | --- | --- |
| F01: landing sequence "wash, sort, weigh, chill, sell on auction tables" | S01 ch3, "s3.7.4.9" | Does not support | Ch3 section 3.6 lists "receiving, sorting, weighing, washing, chilling, storage". The 3.7.4.9 locator is not in the extract (3.7.1 and 3.7.2 are). No auction-table step in the cited text. |
| F02: berths should work at all states of tide | S01 ch3, 3.7.1 | Supports | Located. |
| F03: at low tide the water recedes 200 to 300 m; catch carried on push carts | S01 ch5, 5.2.2 (Otaheite, Trinidad) | Supports | Located. Trinidad, 1980s. Not SEA. |
| F03: strong surf often makes landing difficult | S01 ch6, 6.3.1 (Kayar, Senegal) | Supports | Located. Senegal, not SEA. |
| F06: 992 booths, 942 occupied by 390 registered users | S02, JICA 2011, wholesale market section | Supports | Located. |
| F06: access road floods at high tide (January 2006) | S02 | Partly supports | Inundation on 28 to 29 January 2006 located. The "8 m" road width not checked. |
| F07: about 90% of fish frozen and sorted in cold storage; 10% fresh; no auction since 2000 | S02, market section | Supports | Located. |
| F07: fresh tuna split into three grades; top grade chilled for air freight | S02 | Does not support (not located) | "Air freight" and tuna grading are not in the text. Locate or delete. |
| F08: landing complete by 04:00; weighing and catalogue by 05:00 | S23, clause 5 (landing cut-off), Peterhead rules 7 April 2026 | Supports | Located. |
| F08: removal by noon or GBP 5.00 per box per day; private sale 6 hours and GBP 1.00 | S23, removal clause | Partly supports | A GBP 1.00 per box per day charge is located, tied to a time limit. The GBP 5.00 and noon figures are not in the extract. Check the PDF. |
| F09: species-by-species sale with buyers picking the freshest boxes, then pre-graded lots and central ticketing | S24, e-auction FAQ (October 2025) | Partly supports | Lots, a clock module and ticketing printers located. The before-state and "pre-graded" wording are not. The before-state needs a source, or the claim should be downgraded. |
| F11: pinisi may anchor up to 5 days while cargo is loaded; ankle-deep mud; tidal seepage | S06, Indonesia Business Post, 15 June 2024 | Supports | Located. The anchoring applies to charter ships returning to Sunda Kelapa. |
| F12: 20 to 50 cm flooding in June 2023; the pier could be submerged (projection) | S10, Humaini and Saputro, Indonesian abstract | Supports | Located. The pier warning is framed as a possibility. |
| F14: up to 12 sacks lifted per rope sling; hooks damage sacks | S12, Phady et al. (Paotere) | Supports | Located: 12 sacks lifted together with a knotted rope; J-hook use causes work failures. Re-sewing and crowding not checked. |
| F19: auction charge 1 to 5%; INR 8 to 10 per basket for washing, weighing, icing and loading | S28, Aswathy et al. (Kerala) | Supports | Located. |
| F24: PSMA inspections check documents, sample catch, report to the master, avoid undue delay | S33, PSMA text, Article 13 and Annex B | Partly supports | Article 13 (Annex B as the minimum standard) and master-related text located. "Undue delay" and the signed report are not in the extract. Annex B may be on another page. |
| F31: no queue or dwell time at a shared scale | none | Could not access (absence) | Labelled U by the report, which is correct. Accept as stated. |

R-OPS-01: 16 rows checked, covering P1 (F07, F08, F09), P3 (F01, F07, F19, F24) and P6 (F03, F06, F11, F12).

## Source checks: R-SYS-task-interactions

| Claim | Locator | Verdict | Note |
| --- | --- | --- | --- |
| TL-E03: main protocol VERSION 9; six interactions take, weigh, stamp, load, drop, prep | Repo `src/shared/protocol.ts` at a91aa43 | Supports | `VERSION = 9`; the six names match. HEAD is VERSION 10, which matches the report's note about #33. Carry-expiry and hold numbers not checked. |
| TL-E06: Overcooked developer account lists simple controls, competing work, concurrent activities, changing circumstances | A1 | Does not support as worded | None of the four phrases is in the text. Disruption and concurrency material is present (R-BENCH FA-01), so the paraphrase may be close. The report must quote or locate it. |
| TL-E07: FAO small-scale landing guidance, chapter 3, sections 3.2 to 3.3 and 3.6 to 3.7 | S01 ch3 | Supports (headings); label wrong | Headings exist. "Modern planning guidance" is wrong: FAO Technical Paper 291 dates from 1988, as R-OPS-01 F01 says. |
| TL-E08: simple alternatives to repeated input and precise timing | Game Accessibility Guidelines, full list | Supports | Located: "Avoid repeated inputs"; "Do not make precise timing essential to gameplay". |
| TL-E09: 4% difficulty step and literature leads | Not reopened | Not checked | The report labels these as leads. |
| TL-E04 and TL-E05: branch-reported simulation counts | Repo PR reports | Not checked | Outside this packet. Needs verification by the G0 and E2 owners. |

R-SYS: four external claims and one repo file checked. The report's external claims are mostly leads, and TL-E04 and TL-E05 are outside this packet.

## Reasoning check

**R-BENCH**
- "The strongest transferable pattern ... is the one Overcooked's designer documents" rests on one developer account and one postmortem. Say "best documented", and name the source count.
- The executive decision reads as settled, but its first step is contradicted by G0 data (see consistency). The report predates that evidence and does not mark step 1 as superseded.
- C.3 arithmetic checks: 2 minutes times 4 seats times 60% is 288 seat-seconds, about 7 times the 40 seat-second baseline. The baseline comes from the repo and was not checked.
- "The page gives no designer statement on why" (FB-13): the page has an editorial section on design differences. Say "no designer quote".

**R-LEARN**
- Executive 3 says "Evidence says" bots that avoid the human's targets are preferred with no team score loss. That rests on one preprint and one lab game. Downgrade to "one preprint suggests".
- Executive 5 ("groups under-suspect without a trigger") is an inference from truth-default theory (E12), not a finding. Label it I.
- L-16 ("a competence and autonomy failure, not only a pacing issue") is an inference from one owner session. The ledger labels it I, but the executive states it as fact.
- Minor: five players find a 30% problem with probability 1 - 0.7^5 = 0.83, not 0.84.

**R-OPS-01**
- Executive 1 calls P1 the "best evidence". Its bases are large regulated markets (Peterhead, Toyosu, Jakarta), which the report's own caveats admit.
- P3 is said to have "good" evidence for the check types. Those come from regulation and large-port practice. Queue evidence is absent (F31). Downgrade the check-type evidence to moderate.
- P6 is ranked "H (SEA)". Its SEA evidence is Sunda Kelapa flooding (2006; 2023 to 2025) and Iquitos. F03 is Trinidad and Senegal in the 1980s. Say "one SEA case plus non-SEA analogues".
- P1's rule accepts wrong-pier loads and flags them. R-SYS warns against adopting wrong-load acceptance, and R-OPS-01 does not discuss the existing seal and win condition.

**R-SYS**
- TL-E06 is labelled "Reopened in this review", but its quoted phrases are not in the text. Re-check the label.
- TL-E07's "modern" label is wrong (1988).
- "Put complexity in decisions, not controls" is opinion. Acceptable as a proposal.

## Cross-report consistency

**Agree**
- 4% is not a global ladder rule (R-LEARN; DEC-010; tracker DEC-004).
- No elimination, and constant crisis is rejected (R-BENCH FB-01; R-OPS P6; R-LEARN E15, E19).
- Work content over duration (R-BENCH; R-SYS; R-INT DP1).
- Test one factor at a time (R-LEARN H1 to H4; R-OPS experiment sketches; R-SYS).
- Anachronism caveats are stated (R-OPS-01; R-SYS).

**Conflict or unreconciled**
1. **Waves first versus waves rejected (largest).** R-BENCH executive step 1 (demand waves, G0b) against DEC-012 and R-SYS, which do not promote waves. R-BENCH does not mark step 1 as superseded.
2. **Station capacity order.** R-BENCH puts O3 (soft station capacity) last, because queueing is the easiest way to create waiting. R-OPS-01 P3 (O3 with O6) ranks second, and R-INT step 1d places the shared scale second. R-OPS-01 admits queue evidence is missing (F31). R-INT adopts R-OPS's order without addressing R-BENCH's reason.
3. **Wrong-pier loads.** R-OPS-01 P1 accepts wrong loads and flags them. R-SYS says not to adopt wrong-load acceptance or let the Crew win on invalid cargo. R-INT 1f inherits R-OPS-01. Unreconciled.
4. **FAO date.** R-OPS-01 says 1988 design advice. R-SYS says modern planning guidance. R-SYS is wrong.
5. **Bounded share.** R-INT DP2 says bots "take a bounded share" and cites R-LEARN 6.2. R-LEARN 6.2 labels this P, and its rule 2 has no source. The 10% pre-emption cap (T4) is H. R-INT overstates the evidence.
6. **Diagnosis strength.** R-INT rates "work content" as Strong, based on simulation with a scripted proxy. R-BENCH rates its own recommendation medium. No human data exists yet. Downgrade to medium.

## Does the shared conclusion hold?

Shared conclusion (R-INT): change the work content, not the duration; bots yield to humans and take a bounded share; one warned disruption, not constant crisis; test one factor at a time.

- **Work content, not duration:** holds as a direction. Supported by developer accounts (A1, A3, A9), R-OPS-01's contemporary workflows and the G0 screening. Not yet tested with humans.
- **Bots yield to humans:** holds as a hypothesis. S27 supports yielding in one preprint. The effect in this game is not measured.
- **Bounded share:** not supported by any source read. Keep as a proposal (T4 cap, H3). Remove it from evidence lists.
- **One warned disruption, not constant crisis:** "not constant crisis" is supported (B3). "One warned" is a design choice. Sources support disruptions in general and access problems at SEA ports, not a warning mechanism. Hypothesis, to be tested (Q4).
- **One factor at a time:** holds.

Result: the conclusion holds in direction. Bounded share is unsupported, and waves-first ordering is superseded.

## Verdict per report

States follow [tracker.md](../tracker.md).

### R-BENCH: accept with corrections

State after review: Reviewed (accepted with corrections; executive ordering superseded).

1. Add a supersession note to the executive decision: demand waves alone failed G0 screening (waves-only median 170 s, about 94% idle). Do not treat step 1 as the first change.
2. FA-01 and FA-03: locate "more tasks than players" and "fixed roles", or delete them.
3. FA-02: replace "Convention feedback drove this" with the source's own reason (general sense from players).
4. FB-05: delete "roughly 1,000"; state "one user's record: 133 wins in 207 impostor games".
5. FA-10: remove "stayed in one area", or quote it. Mark greyboxing as unchecked.
6. Describe the Overcooked evidence as one developer account plus one postmortem. Replace "strongest" with "best documented".
7. Record the O3 ordering conflict with R-OPS-01 P3 as an open question.

### R-LEARN: accept with corrections

State after review: Reviewed (accepted with corrections).

1. Executive 3: downgrade "Evidence says" (bot yield) to one preprint.
2. S27 "74%": locate a figure or table, or delete.
3. S40 "75% more progress" and "just-in-time beats upfront text": locate in the full paper, or delete.
4. Ledger: S26 and S27 are abstract-level, and S32 is snippet-level. Change the "Examined" labels (L-09, L-10, L-11).
5. S09: quote "10K and 70K subjects" from the abstract, not the exact counts, which are not in the text.
6. Executive 5 and L-16: label the "under-suspect" and "competence failure" statements as I.
7. 30% coverage figure: 83%, not 84%.

### R-OPS-01: accept with corrections (P1 bases need evidence before lot-tag work)

State after review: Reviewed (accepted with corrections).

1. F01: replace the sequence with the one the text gives. Remove "3.7.4.9" or locate it. Remove "sell on auction tables" unless sourced.
2. F08: confirm GBP 5.00 and noon against the PDF. The GBP 1.00 clause is located.
3. F09: source the before-state, or downgrade the claim.
4. F07: locate "three grades" and "air freight", or remove them.
5. F24: locate PSMA Annex B "undue delay" and the signed report, or mark as partly supported.
6. Executive 1 and P3: downgrade "best evidence" and "good" to match the regulatory and large-port basis.
7. P6 ranking: change "H (SEA)" to "one SEA case plus non-SEA analogues".
8. P1 rule: resolve wrong-pier acceptance against the seal and win-condition contract before R-INT 1f.

### R-SYS-task-interactions: accept with corrections

State after review: Reviewed (accepted with corrections; proposal status unchanged).

1. TL-E06: replace the four quoted phrases with the article's wording or a locator. Re-check the "Reopened" label.
2. TL-E07: change "modern planning guidance" to "FAO 1988 technical paper".
3. State that TL-E04 and TL-E05 are not verified here.
4. Status line: record that the TL-E03 protocol check passed (VERSION 9 at a91aa43).

## Actions for the orchestrator (not done by this packet)

- Add the R-BENCH supersession note and the O3 ordering question to R-INT, before further G0b work relies on R-BENCH step 1.
- Change R-INT DP2 ("bounded share") and the Strong label on the diagnosis.
- Resolve R-OPS-01 P1 against R-SYS on wrong-pier loads before R-INT 1f.
- Once authors revise, move the four tracker rows to "Reviewed; accepted with corrections", then to Accepted when the corrections land.
- Under the integrated plan's rule for rejected load-bearing claims: none is rejected outright. Three items are unverified and should be treated as such until corrected: the R-LEARN S27 74% figure (bot-yield evidence), R-OPS-01 F09 before-state, and R-OPS-01 F07 and F08 figures.

## Not done

- Repo-level claims in R-BENCH (simulation-baseline medians and seat-second baseline) and R-SYS (PR #33 and #34 simulation counts, carry-expiry and hold values) were not verified.
- Not opened: B9 (Among Us defaults), full texts of S24, S25, S31, S28, S40, S26 and S32, and the full Duncan paper.
- Nothing was downloaded beyond text extracts in the scratchpad. No rights review was performed.
- No runtime, tracker or matrix edits. Only this file was written.
