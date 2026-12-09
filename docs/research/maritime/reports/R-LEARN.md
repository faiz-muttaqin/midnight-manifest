# R-LEARN: difficulty, flow, learning and player psychology

Status: submitted, needs independent review (R-QA)
Author role: difficulty and learning researcher (desk research, docs only)
Reviewer: unassigned
Date: 2026-12-09
Base commit: a91aa43 (main, through PR #29)
Decision question: which measurable difficulty, agency and onboarding targets, and which small tests, should govern (a) the current Midnight Shift deduction round and (b) a future campaign level ladder, given that the "4%" figure is only a hypothesis?
Scope: browser game, 4 to 8 seats with bots filling empty seats, about 6-minute shifts today, candidate campaign levels; desktop and mobile; small team with 4 to 6 person playtests.
Budget and exclusions: about 40 sources. No runtime, tracker or matrix edits. No exact optimal rate is claimed anywhere.

Method and honesty note. Searches were run for each question. Five sub-readers then opened sources and reported method, sample and limits. Where a page was read through a fetch-tool summary rather than raw text, or where only an abstract, snippet or catalogue record was seen, the ledger says so. Evidence states follow [research-guidelines](../research-guidelines.md): Examined (full text or full page read), Abstract (abstract or summary page only), Located (existence confirmed, content not read), Limited (read but weak or off-topic). Several requested sources could not be retrieved and are listed under "Not done".

## Executive decision

1. **Treat 4% as a hypothesis with no empirical basis found.** Its earliest dated source is a 2014 interview with Steven Kotler, who in 2018 called it "totally arbitrary" and gave no data. No peer-reviewed study found reports 4% or any fixed optimal gap. Do not use it as a global ladder rule. If kept, use it only as one arm (0%, 2%, 4%, 8%) in a within-chapter test on a single controllable quantity.
2. **Calibrate by measured outcomes, not a rate.** Define a difficulty vector (workload, slack, route options, handling, capacity, dependencies, disruption, coordination, uncertainty), change at most one dimension per level, and tune it against first-attempt success, error recovery, time to first action and voluntary retry.
3. **Fix agency before difficulty.** The G0d symptom (human never acts, 15-second finish) is, by my inference (I), a competence and autonomy failure first. Measure it directly with action share, pre-emption by bots and a short competence item set. One arXiv preprint (S27, abstract level) found that agents which skip the human's targets were preferred without losing team score; that is a single unreviewed study, so bot yield is a proposal to test, not an established rule.
4. **Adaptive help only where it is visible, optional or between attempts, and never in the deduction round.** Evidence on hidden versus disclosed adaptation is thin and mixed, but players preferred choosing difficulty, and disclosure did not hurt immersion.
5. **Deduction rests on evidence, not demeanour.** People detect lies at about 54%, and groups plausibly under-suspect without a trigger (I, from truth-default theory). A hidden role needs legitimate work and visible, checkable anomalies. The cost of a thin-agency hidden role is unmeasured in the literature and must be tested in our own playtests.

Confidence: high that 4% is unsupported; medium that the agency and bot recommendations are directionally right; low for specific numeric thresholds (all are hypotheses). Falsifiers are in section 7.

## 1. The 4% figure and compounding

**Provenance (F, medium-high).** Earliest dated appearance found: Fortune, 17 March 2014 (S01), where Kotler says flow needs a challenge about 4% above skill and that his team tested it themselves. In the Science of Success podcast, 25 July 2018 (S02), he says Csikszentmihalyi and "a Google mathematician" chose it "almost arbitrarily", that the Flow Genome Project explored it mostly with athletes and some artists, that it is "totally arbitrary" and varies by person and day. A Medium essay (S03, date unverified) repeats it with no study. No source opened gives data. Kotler's books (The Rise of Superman, 2014; The Art of Impossible, 2021) were not opened, so book-level wording is not verified. Attribution to Csikszentmihalyi himself is unsupported by anything read; his own writing was not checked for a numeric figure (absence not verified).

**What the empirical literature does support.**
- Challenge-skill balance is moderately associated with flow. A meta-analysis of 28 studies (Fong, Zaleski and Leach, S08) reports a moderate effect, alongside clear goals and sense of control as robust contributors. Read via search summary only.
- Perceived challenge can matter more than skill for enjoyment: in online chess, perceived challenge correlated with enjoyment more strongly than perceived skill (r about .68 vs .51; snippets only, S06), and experienced players enjoyed slightly advantaged games. Engeser and Rheinberg (S07) found the balance-flow link moderated by importance and achievement motive (snippets only).
- A 2020 Frontiers paper (S05, authors not verified) describes the challenge-enjoyment link as unstable across activity and person, and says flow is not always best at balance.
- The "85% rule" (Wilson et al. 2019, S04) is a simulation result: under Gaussian noise the optimal training error rate is about 15.87% for binary classification learned by gradient descent, 0.18 for Laplacian and 0.25 for Cauchy noise. It does not claim 4%, did not test humans or games, and treats flow links as future proposals. It is a different quantity (error rate in training) from a challenge-minus-skill gap.
- Large online experiments suggest difficulty is not the only lever. In Battleship Numberline (S09, full text), engagement (time and trials) rose as the game got easier, with no inverted U (the abstract reports "10K and 70K subjects"), but engagement is not enjoyment or learning, and easier targets slowed learning in the first 30 trials. Lomas 2017 (S10, abstract only) reports that moderate difficulty motivated most when chosen, easiest when assigned blindly, with moderate novelty and suspense also helping.
- Expertise moderates challenge: in Tetris (S14, N=20), experts were more immersed at level 6 and novices at level 1.

Conclusion: the direction "near or somewhat above current skill" is plausible. A specific 4% is not evidenced, and the best large-sample game data say the right level depends on who chose it, expertise and what outcome you value.

**Compounding (computed).** Draft index D(n)=D(1)*(1+r)^(n-1). The draft's 106.6x at level 120 should read 106.4x (1.04^119; 110.7x if the exponent is 120).

| Step r | Level 10 | Level 80 | Level 120 | Linear (1+r(n-1)) at 10 / 80 / 120 |
| --- | --- | --- | --- | --- |
| 1% | 1.09 | 2.19 | 3.27 | 1.09 / 1.79 / 2.19 |
| 2% | 1.20 | 4.78 | 10.55 | 1.18 / 2.58 / 3.38 |
| 4% | 1.42 | 22.16 | 106.41 | 1.36 / 4.16 / 5.76 |
| 8% | 2.00 | 437 | 9,494 | 1.72 / 7.32 / 10.52 |

Reading: over one 10-level chapter 4% compounds to about 1.42x on a single quantity, which is modest and defensible as a gentle within-chapter step. Over 80 or 120 levels it is not a usable global rule. Integer rounding dominates at small counts: 4 orders at 4% per level gives 4, 4, 4, 4, 5, 5, 5, 5, 5, 6 across ten levels, and 6 orders gives 6, 6, 6, 7, 7, 7, 8, 8, 8, 9. A time slack of 90 s shrinking 4% per level reaches 62 s by level 10. Practical test: if seed-to-seed variation in completion time or error count already exceeds 4% (likely, to be measured in the harness), a 4% step cannot be observed in 4 to 6 person tests.

## 2. Evidence summary with strength ratings

Strength: Strong = replicated or large and directly on point; Moderate = sound single studies or meta-analysis, partial fit; Weak = small, abstract-only, indirect or theory; None = nothing found.

| ID | Finding | Strength | Sources |
| --- | --- | --- | --- |
| E1 | Challenge-skill balance modestly predicts flow; effect varies by person and activity; no fixed optimal gap | Moderate (association), None (specific figure) | S05, S06, S07, S08 |
| E2 | Longer play does not mean more enjoyment or learning; easier versions were not less engaging in a large educational game | Moderate | S09, S10 |
| E3 | Perceived challenge is multi-dimensional (cognitive, emotional, performative, decision-making) and measurable post-session | Moderate | S13 |
| E4 | Expertise changes the best challenge level | Weak (N=20) | S14 |
| E5 | SDT needs (competence, autonomy, relatedness) relate to game enjoyment in the studies reviewed, mostly student and male samples | Moderate | S18, S21 |
| E6 | PXI and GEQ are validated for post-play measures; small groups need descriptive use only | Moderate | S19, S22, S20 |
| E7 | Adaptation (timer or level) raised immersion; believing the game adapts raised immersion without adaptation | Weak to moderate (N=42, 120, 60; short sessions; shooter and a small custom game) | S11, S12 |
| E8 | Players preferred choosing difficulty; automatic adjustment cost perceived autonomy more than enjoyment | Weak (N=40) | S25 |
| E9 | In a shared-task game an AI that avoided the human's targets was preferred and team score did not suffer | Weak (single preprint, abstract level) | S27 |
| E10 | Agents trained by self-play coordinate worse with humans than agents trained on human behaviour | Weak to moderate (abstract level; user study details not re-checked) | S26 |
| E11 | Detecting lies from demeanour is near chance (54%; 47% of lies caught) | Strong in the literature (meta-analysis; 206 documents and 24,483 judges per a search summary, full text not re-checked) | S32 |
| E12 | Truth-default: people presume honesty until triggered; contextual evidence helps more than demeanour | Moderate (theory with supporting literature) | S33 |
| E13 | Text-only play reduces the mystery of deception; voice made lying harder and more fun; enjoyment depends on group composition | Weak (diary study, 92 students, 6 coded in focus groups) | S34 |
| E14 | Silent players in text Mafia were mostly innocent | Weak (44 games, paid crowd) | S36 |
| E15 | Player elimination is conceptually a loss of agency and forced waiting | Weak (concept paper, no effect sizes) | S37 |
| E16 | Bots in a social deduction game were judged human-like and fun but made play more analytical, and most wanted mixed tables | Weak (N=30, no control) | S38 |
| E17 | Tutorials raised play time only in the most complex game (up to 29%); negligible effect in simpler ones| Moderate for the tested games (over 45,000 players per the project page), indirect for ours | S40 |
| E18 | Small usability rounds find most problems affecting many users; rare problems need more | Moderate (model, with critique) | S43, S44 |
| E19 | Evidence that a hidden role with little to do harms enjoyment | None found | n/a |
| E20 | Evidence on elimination boredom measured in hidden-role games | None found | n/a |
| E21 | Evidence on whether players detect hidden rubber-banding in social or shared-task games | None found | n/a |

## 3. Evidence ledger

| Finding ID | F/I/H/P/U | Claim | Source | Locator | State | Confidence and limits |
| --- | --- | --- | --- | --- | --- | --- |
| L-01 | F | 4% first appears in Kotler interview, 2014, with testing by his team as basis | S01 | Fortune 2014-03-17 | Examined (summary) | Medium-high; earliest found, not proven earliest |
| L-02 | F | Kotler: number chosen "almost arbitrarily", "totally arbitrary" | S02 | 2018-07-25 transcript | Examined (summary) | Medium-high |
| L-03 | F | 85% rule is a model-based result for binary tasks | S04 | Nat Commun 10:4646 | Examined | Medium-high; reads of full text via XML summariser |
| L-04 | F | Challenge-skill balance moderate predictor of flow | S08 | Search summary | Abstract | Medium; year 2014 online/2015 issue unverified |
| L-05 | F | Easier versions got more trials and time; no inverted U | S09 | Exps 1 and 2 | Examined | High for the claim, limited to one game and engagement metric |
| L-06 | F | Immersion higher with adaptive timer (F(1,40)=7.41, p=.010) | S11 | Results | Examined | Medium; N=42, 90 s session |
| L-07 | F | Information that the game adapts raised immersion with or without adaptation; no interaction | S12 | Studies 1 and 2 | Examined | Medium; sessions short |
| L-08 | F | Manual choice preferred; automatic cost autonomy | S25 | Studies 1 and 2 | Examined | Medium; study 2 N unclear |
| L-09 | F | Considerate AI (omit human's targets) preferred; no loss in team score | S27 | arXiv v2 abstract | Abstract | Low-medium; preprint, single lab game; no figure locator verified |
| L-10 | F | Self-play agents coordinate worse with humans | S26 | NeurIPS 2019 abstract | Abstract | Medium; reward only, not perception; body text not re-checked |
| L-11 | F | Lie detection 54% | S32 | Search summary of the PubMed record | Located | High in the literature; figures at discovery level only, full text not accessed by the reviewer |
| L-12 | F | Silent players mostly bystanders | S36 | Dataset section | Abstract | Low-medium; paid text games |
| L-13 | F | Bot seats plausible but game feels more puzzle-like | S38 | Results | Examined | Low; N=30, authors ran bots |
| L-14 | F | PXI 10 constructs, 30 items, 7-point scale; mastery maps to PENS competence | S19 | Table 11 | Examined | Medium-high; young male samples, one AVE below .5 |
| L-15 | F | Tutorials raised play time (up to 29%) only in the most complex game | S40 | Project page | Abstract | Medium; project page only, full paper figures not re-checked |
| L-16 | I | Inference: a shift ending before any human acts is a competence and autonomy failure, not only a pacing issue | G0d review, S18, S19 | OWNER-PLAY-001 | Examined | Medium; single owner session |
| L-17 | U | Cost of thin-agency hidden role or elimination boredom in hidden-role games | none | n/a | Not found | n/a |

## 4. Findings and competing evidence

### 4.1 Flow and challenge (question 1)

- Original model: flow arises when challenge and skill match, between boredom and anxiety (Csikszentmihalyi, 1975/1990; this lineage was confirmed through secondary summaries, original texts not opened). The model has since been refined; later work reports the link is unstable across people and activities (S05).
- In games, the most careful large-scale data (S09) refute a simple "harder is more engaging" and a simple inverted U, while S10 suggests choice, novelty and suspense interact with difficulty. S14 shows expertise reverses the preferred level. Therefore a single global target rate is not supported. Calibrate per player segment.
- Perceived challenge should be measured, not inferred from parameters: CORGIS (S13, 30 items, four factors, 7-point scale; EFA N=394, CFA N=987, preprint) separates cognitive, emotional, performative and decision-making challenge. At 4 to 6 players use it descriptively or only the decision-making and performative subscales.
- Failure framing: Juul (2009, S17, author site via summariser) reports that players rate a game higher when they attribute failure to their own mistakes, based on small samples (9 offline and 85 online). Weak, but consistent with the design principle that failures must be legible and recoverable.

### 4.2 Motivation, agency and measures (question 2)

- SDT-based measures (PENS, S18) were validated on students and an online MMO sample (Study 4, N=730 of whom 679 were male); subscales include in-game autonomy, competence, relatedness, presence and intuitive controls. A 110-paper review (S21) found PENS and IMI each in 40% of SDT-based game studies, with frequent undocumented item changes. Lesson: report exactly which items were used.
- PXI (S19): 30 items, 10 constructs, 3 items each, 7-point scale, 529 participants over several studies. Constructs relevant to our problem: mastery, autonomy, progress feedback, goals and rules, ease of control, challenge, meaning. A short form (miniPXI, S20, 11 items by my inference, single-item reliability .51 to .83) is reported but only seen at snippet level.
- GEQ (S22): core 33 items, in-game short module 14 items (2 per component, includes competence, challenge, tension), social presence module 17 items for co-players. Licence terms for commercial use not verified.
- For small playtests no instrument is adequate for inference (S19 limits; guideline in playtesting.md). Use 4 to 6 items for description, pair with behavioural logs and interviews.

Items that map to "a player who never gets to act":

| Need | Candidate item (adapted wording; document any change) | Origin |
| --- | --- | --- |
| Competence | "I felt capable while playing." (PXI mastery); GEQ "I felt skilful", "I felt successful" | S19, S22 |
| Autonomy | PXI autonomy: choices and control over what to do next (3 items; wording to be copied from the paper before use) | S19 |
| Progress feedback | "I could easily assess how I was performing." | S19 |
| Goals clarity | "The goals of the game were clear to me." | S19 |
| Agency (ours, not validated) | "There was something useful for me to do most of the time." "A teammate or bot did the job I was heading to." | Custom, flagged H |
| Relatedness | GEQ social presence subset, or one custom item on feeling part of a team | S22 |

### 4.3 Dynamic difficulty and bots that fill seats (question 3)

- DDA background: Hunicke and Chapman's Hamlet system adjusts supply and demand of items to hold a flow channel and notes it takes control from the designer (S28, abstract and opening only). A 2018 review (S29, metadata only) was not read. A 2013 study with 234 students (S30, snippets only) reports higher learning with adaptive difficulty and no motivation difference.
- Disclosure: telling players the game adapts did not hurt immersion and raised it (S12, N=120 and 60), but the adaptations were simple and sessions short. Whether players detect and resent rubber-banding in a shared-task or deduction game was not found (E21). A related multiplayer DDA study (Baldwin, Johnson and Wyeth 2016, "Crowd-Pleaser") was located but not read.
- Choice: players preferred picking difficulty; automatic adjustment cost autonomy (S25).
- Bots and teammates: the most relevant result is S27: an agent that ignores the human scored most for itself, gave the human the lowest score and was least preferred; an agent that skipped targets the human was heading for was preferred, with no team score loss (abstract level only; no figure or table locator was verified, so no percentage is quoted). This is one preprint. S26 shows human-modelled bots coordinate better. S31 (abstract page only) reports human-trained bots were preferred as opponents. No source tested "bot takes all tasks" directly. Social loafing next to a competent bot is plausible but not established for games.
- Rubber-banding in a deduction round also has a fairness problem: hidden adaptation changes outcomes between role-holders and is covertly competitive, which the guidelines already rule out.

### 4.4 Social deduction psychology (question 4)

- Deception: 54% accuracy (S32); truth-default (S33). Consequence (I): groups will plausibly under-accuse without triggers and over-trust, and cannot reliably read demeanour. Games should supply cheap, legitimate, checkable triggers (cargo or ledger anomalies, witnessed actions).
- Channel: text reduced the mystery of deceiving and detecting; voice made lying harder and more fun (S34, 92 students, 6 coded participants). Our current no-free-text design therefore pushes suspicion onto game evidence, which suits this point, but expect less table talk.
- Silence: in text Mafia, silent players were nearly all bystanders (S36). Do not make quiet play a suspicion signal; do not penalise it.
- Elimination: conceptual work frames it as loss of agency (S37). No measured boredom effect found (E20). Our no-elimination rule is supported by theory only.
- Bots: players accepted bot seats as plausible in Avalon but found play more puzzle-like and wanted mixed tables (S38). A scripted Smuggler bot should avoid telltale phrasing (S35 shows deceiver language is statistically separable; low relevance since we have no free text).
- Hidden-role fun versus frustration: no empirical source found on a hidden role that cannot act (E19). Haqq et al. relate enjoyment to group composition and motivation (S34). Treat the Smuggler's agency as an open risk for our own tests, not as an assumption.

### 4.5 Onboarding and curriculum (question 5)

- Tutorial value depends on complexity (S40, project page): over 45,000 players, up to 29% more play time in the most complex game, little effect on engagement in the two simpler games. Not verified here: progress gains and any comparison of just-in-time versus upfront help. Proposal (P, not evidence): teach by doing with short hints where a verb is novel, and avoid upfront text for verbs discoverable by use.
- Cognitive load: Sweller (1988) and Sweller, Ayres and Kalyuga (2011) were located only (snippet or catalogue), so no load claim is quantified here. Design rule (I, medium-low): introduce one new verb per level, keep prior verbs, cap simultaneous new symbols.
- Time to first meaningful action: no peer-reviewed threshold found. Keep the repo's existing target (median under 45 s, 80% within 1 minute) and propose tighter hypotheses below. Industry talks were not checked.
- Mobile readability: WCAG 2.2 SC 2.5.8 requires 24 by 24 CSS px at AA, SC 2.5.5 recommends 44 by 44 CSS px at AAA (both read); Google accessibility guidance cites 48 dp with 8 dp spacing (read); Apple 44 pt not verified at a primary source. The repo's 44 CSS px rule is consistent with SC 2.5.5.
- Small-sample discovery: Nielsen and Landauer's model (S43, via a Nielsen summary) uses L about 31% per participant: about 85% of problems affecting 31% of users appear with 5 participants. Faulkner 2003 (S44, snippet) reports 5-user groups ranged from about 55% to nearly 100% of problems. For problems affecting 15% of players, 5 participants find one with probability 0.56, 10 with 0.80, 15 with 0.91 (computed from 1-(1-p)^n).

## 5. Curves compared (campaign)

| Curve | Evidence | Risk | Verdict |
| --- | --- | --- | --- |
| Fixed monotone 4% compound | None for the rate; compounding implausible beyond a chapter | Walls, unobservable steps, rounding | Reject as global rule; keep as one test arm |
| Gentle linear ramp per chapter | Indirect (S09 easier not less engaging) | Boredom for experts (S14) | Candidate baseline |
| Sawtooth within chapter (teach, practice, volume, rest, combine, problem, recovery, coordination, synthesis, mastery) | Design heuristic; supported indirectly by novelty and suspense effects (S10) | Untested for this game | Preferred starting shape, to be tested |
| Chapter-reset (verbs persist, pressure resets, new verb at lower pressure) | Consistent with S40 on teaching new complex content | Verb-forgetting | Combine with sawtooth |
| Adaptive assist, transparent and optional | S12, S25 | Patronising if triggered silently; no social-game evidence | Offer after repeated failure, player decides |
| Silent adaptive difficulty | S11 undisclosed effect small and short | Detectability unknown; covert manipulation | Reject for campaign scoring and for deduction |

## 6. Translation into design

### 6.1 Difficulty vector

Parameters per level or round, each with a stated range:

- W workload: orders or crates per minute of active play and total orders.
- S time slack: seconds of spare time under a competent route (needs measured p50 travel time from the harness).
- R route options: number of distinct valid routes to dispatch.
- H handling complexity: number of steps per order and verbs required.
- C capacity: simultaneous users per station and pier slots.
- Dep dependencies: count of orders needing another order or player.
- X disruption: seeded events per level, with warning time.
- K coordination: tasks needing two players or a shared resource, always with a solo fallback.
- U uncertainty: share of order information hidden until inspection.

Rule: change at most one dimension and at most one new verb per level; record the vector in `level-matrix.csv` (orchestrator). Subjective challenge (CORGIS subset or one item) is a separate measure, never derived from the vector.

### 6.2 Bots that fill seats

Rules (P, medium confidence, based on S26 and S27, and AGENTS.md "same authorised information"):

1. **Yield to humans.** When a human is within a defined approach radius and moving toward a station or crate for at least 1 s (information a human observer also has), bots choose another task. This is the "omit the human's target" behaviour, not weakened skill.
2. **Bounded share.** A bot's rolling share of completed tasks while an eligible human exists should be capped (candidate cap below in T4) so a lone human always has useful work.
3. **Visible, human-timed action.** Keep the existing reaction-time difficulty. Do not slow bots after the fact or give them tells; do not give them information humans lack.
4. **No hidden compensation.** Do not change cargo, timers or other seats' tasks in response to a human's skill without disclosure. Adjust supply only before a level starts, and say so in the debrief.
5. **Human-modelled over optimal.** Prefer heuristics with human-like pacing and mistakes over a fixed optimal policy (S26). Cheating-free; deliberate incompetence is not allowed (G0d rule).

### 6.3 Mode recommendations

**Deduction shift (Midnight Shift).**
- Keep no elimination, existing timeouts and no free text until moderation gates are met (AGENTS.md).
- Make evidence the suspicion currency: witnessable anomalies and checkable claims (E11, E12). Avoid designs that need reading demeanour or treating silence as suspicious (E14).
- Guarantee each human at least two distinct meaningful action types per round (existing proposal) and measure it; guarantee the Smuggler multiple legitimate and disruptive opportunities before the end (measure, do not assume; E19).
- No adaptive difficulty during a round. Host-chosen bot difficulty stays explicit and visible.
- Solo and mostly-bot rooms are a different experience (E16): treat as practice or campaign-like and label it; do not use its results as deduction evidence.
- Floor on duration only through real work and decisions, not waiting (G0d).

**Campaign levels.**
- Sawtooth within chapter, verbs persisting across chapters, one new verb per level.
- Practice levels aim at high first-attempt success (hypothesis H-S1 below, informed by the 85% rule's logic only as an analogy, not as evidence); mastery levels can be lower.
- Optional, visible assists after repeated failure (player chooses); stars for mastery, never required.
- Proposal (P): short prompts for each new verb and no upfront text for verbs discoverable by use, tested in M-B; S40 supports only that tutorials matter more for complex games.
- Verification before expanding: 3 graybox levels, matched tests, then decide the ladder.

## 7. Measurable targets (all hypotheses; thresholds are screening aids)

Definitions extend [playtesting.md](../../../playtesting.md); telemetry stays privacy-minimal and server-side. "Active human" excludes spectators and disconnected seats. Bot actions are counted separately.

| ID | Metric | Definition | Provisional target | Source and note |
| --- | --- | --- | --- | --- |
| T1 | Time to first meaningful action (TFMA) | Seconds from shared shift start to first server-confirmed non-trivial job by that human | Keep median under 45 s and 80% within 60 s (existing). Campaign teaching level: median under 20 s (H) | Existing repo target; 20 s is a hypothesis, no external evidence |
| T2 | Active human action share | Per-human confirmed meaningful actions divided by team total, by job type; humans only vs bots | In rooms with k humans and n seats, each human share at least 0.5 of 1/n in at least 80% of rounds (H); report distribution not a pass mark | Detects "never gets to act" (G0d); avoid button-spam by counting job types |
| T3 | Distinct action types per active human | Number of different meaningful job types completed | At least 2 for 90% (existing gate) | playtesting.md |
| T4 | Bot pre-emption rate | Share of human-approach events (human within approach radius and closing for at least 1 s) where a bot completes the same target first | At most 10% (H); zero systematic repeats at the same station | S27 direction; needs harness instrumentation |
| T5 | Unengaged interval | Share of active-human minutes with no motion or action for 30 s or more, spectating classified separately | Under 10% (existing) | playtesting.md |
| T6 | Early finish | Share of rounds with last delivery before 30 s of shift time, plus p10, median, p90 | Report; screening goal under 10% of rounds for non-trivial configurations (H) | G0d; do not force waiting |
| T7 | First-attempt success by level type | Completed objective on first attempt, per level type and per novice/experienced segment | Teach 80 to 95%, practice 70 to 90%, combine 55 to 80%, mastery 30 to 60% (H, wide bands) | No evidence for exact values; bands are for screening, not optimisation |
| T8 | Error recovery | Share of recoverable errors (wrong dock, wrong stage) corrected without restart | At least 80% observed (H) | G0d recoverability |
| T9 | Voluntary retry | Retry started within 60 s after a failed level, among eligible, with denominator and intended retry from interview | Report; red flag if intended retry is under 50% of those who failed (H) | Avoid counting forced retries |
| T10 | Perceived competence and autonomy | 3 PXI mastery items, 3 PXI autonomy items (7-point), plus 2 custom agency items | Descriptive; flag any variant whose median competence or agency item is 4 or below on a 7-point scale in two or more groups (H) | S19; no inference at this N |
| T11 | Comprehension | Can state goal, own last useful action, why the round ended; deduction: cites an observation, evidence or claim contradiction | At least 80% (existing) | playtesting.md |
| T12 | Perceived challenge | One post-round item per CORGIS factor or the decision-making and performative subscales if time allows (preprint wording to be checked against the journal version) | Descriptive | S13 |
| T13 | Smuggler opportunity | Count of legitimate jobs and distinct disruptive opportunities available and taken per Smuggler per round, aggregated | At least 2 disruptive opportunities in at least 80% of rounds (H); plus Smuggler agency item | E19 risk |
| T14 | Touch accuracy | Rejected-touch rate and 44 CSS px target audit | Under 1 accidental action per player per round (existing); all targets at least 44 CSS px | playtesting.md; WCAG 2.5.5 |
| T15 | Seed variance floor | Coefficient of variation of completion time and errors across paired seeds in the harness | Report; any step smaller than the CV is not testable by human sessions | Informs whether 4% can be observed |

Falsifiers: if T2 or T4 show bots taking most of a human's tasks while T10 competence is high, agency may be less central than assumed; if T7 bands produce high abandonment (T9), the bands are wrong; if easier practice levels reduce T10 competence or T9 retry, the sawtooth practice shape is wrong; if 0%, 2% and 4% arms show no difference beyond T15, the step size is below what we can detect and should be dropped rather than tuned.

## 8. Test protocol

### 8.1 Harness (cheap, before humans)

Paired fixed seeds, one factor at a time (playtesting.md). Use scripted policies (idle, passive, novice, cooperator, suspicious, adversarial) as screening only; they are not human models.

| Test | Factor | Cells | Seeds | Output |
| --- | --- | --- | --- | --- |
| H1 | Seed variance floor (T15) | Current default, 4/6/8 seats, both layouts | 30 per cell | CV and p10/median/p90 shift time |
| H2 | Bot yield rule on/off (T4) | Yield vs current; novice and cooperator human proxies | 30 per cell | Pre-emption, action share, shift time, team win |
| H3 | Bot share cap | 3 cap levels vs none | 30 per cell | Action share, throughput; confirm no deadlock |
| H4 | Step-size arm (0%, 2%, 4%, 8%) on one dimension (W) with rounding rule recorded | 10-level chapter | 30 per level | Whether steps exceed T15; success curve under scripted proxies |

Stop rule for H: a variant that deadlocks, loses role secrecy, or produces rounds that fail determinism checks is stopped and fixed before any human exposure.

### 8.2 Human sessions (4 to 6 people)

Procedure per group, 45 to 60 minutes, consented, no raw voice or chat logs, aggregate telemetry only (playtesting.md). Split newcomers from familiar groups and desktop from phone.

1. Unaided join and first round, no coaching. Moderator records interventions.
2. A/B or B/A within group for one factor, order counterbalanced across groups, 2 to 3 rounds each.
3. After each round, 5 to 8 items: T10 items (competence, autonomy, progress feedback, goals) plus two agency items; after the session, T12 items and the standard questions in playtesting.md (goal, hardest choice, wait or lost moments, who and why, why the winner won, would you retry).
4. Observe silently with a stopwatch for T1, a tally for "someone else did my task" moments (bot or human), and any idle over 30 s.

### 8.3 Sample sizes and what they can show

| Purpose | Suggested size | What it supports | Limit |
| --- | --- | --- | --- |
| Discovery of usability or agency problems | 3 to 4 groups (12 to 20 players) per major condition | Problems affecting at least about 30% of players (computed: 5 players catch a problem affecting 30% of players about 83% of the time; for 15% problems, 10 players catch it 80%) | Not statistical proof; clustering within groups |
| Within-group A/B on a single factor | 6 groups (3 per order), about 24 to 30 players | Large paired effects only (a standard paired-test power approximation gives about 15 participants for a very large effect, d=0.8, and about 34 for d=0.5; real groups are clustered, so allow more) | Small effects invisible; do not claim them |
| Rare-event check (for example bot pre-empts a human twice in a row) | 10 to 30 rounds | If zero events in n trials, an approximate 95% upper bound on the rate is 3/n (0.30 at 10, 0.15 at 20, 0.10 at 30) | General statistics rule, not game-specific |
| Role balance | Exploratory only | Win rate band of 40 to 60% as a warning signal, not proof (existing) | Needs many rounds |

Report actual n, groups, segment and device; show per-group results rather than only pooled means.

### 8.4 Matched tests (priority order)

1. **M-A bot yield (T2, T4, T10, T13):** control vs yield rule, same seeds where possible, one human with bots then all-human groups.
2. **M-B first minute (T1, T11):** current onboarding vs one just-in-time hint for the first verb; test only if T1 median exceeds target.
3. **M-C practice shape (T7, T9, T10):** campaign graybox levels 01-01, 01-03, 01-05 against a smoother ramp; one new verb per level.
4. **M-D step size (T7, T15):** 0% vs 4% on workload within one chapter, only if H4 shows steps exceed seed variance; otherwise skip and use coarser steps.
5. **M-E assist visibility (T9, T10):** no assist, optional assist after two failures, always-on assist; levels only, never the deduction round.
6. **M-F Smuggler agency (T13, T10):** current opportunities vs one added legitimate job type and one added disruptive opportunity; measure Smuggler agency item and Crew comprehension.

### 8.5 Stop and escalation rules

- **Safety and comprehension stop:** if two groups in a row cannot state the goal after 90 s or hit a blocking bug, pause and fix before further sessions.
- **Agency stop:** if in 2 of the first 3 groups a human has zero meaningful actions in a round, or T4 pre-emption exceeds 25% in observation, pause the variant and review bot rules before collecting more.
- **Frustration stop:** if 2 of the first 4 players in a condition ask to quit or report negative affect on the interview before round three, stop that arm.
- **Futility stop:** if after 6 groups the arms are indistinguishable on T10, T7 and T9 and interviews show no difference, stop and keep the simpler variant; do not enlarge n by default.
- **No exposure rules:** minors only with appropriate permissions; no covert difficulty manipulation in competitive play; no persistent identifiers.

## 9. Candidate changes (proposals, not shipped)

| Candidate | Evidence | Problem | Mechanic and feedback | Fit | Effort and deps | Experiment |
| --- | --- | --- | --- | --- | --- | --- |
| C-1 bot yield to human approach | E9, E10 | Bots take human tasks (G0d) | Bots route elsewhere when a human is closing on a target; visible bot claim marker | Both | Small to medium; needs D1 bot nav | M-A |
| C-2 per-seat share instrumentation | E5, L-16 | Cannot see who acts | T2 and T4 server events, aggregate only | Both | Small; separate instrumentation PR | H2, M-A |
| C-3 sawtooth chapter graybox | E17, S10 | Ladder shape unknown | 3 levels, one verb each | Campaign | Needs R-LEVEL spec | M-C |
| C-4 optional assist after repeated failure | E7, E8 | Frustration spirals | Offer, never auto-apply; recorded in debrief | Campaign | Medium | M-E |
| C-5 evidence-first suspicion triggers | E11, E12 | Players cannot read demeanour | Checkable cargo or ledger anomalies | Deduction | Depends on E2 sabotage and C0 work | Existing deduction gate plus M-F |
| C-6 Smuggler legitimate-work audit | E19 | Thin hidden role | Add a job type and an opportunity | Deduction | Depends on G0d decisions | M-F |
| C-7 step-size test | E1, T15 | 4% unevidenced | 0/2/4% on one controllable quantity | Campaign | Harness only first | H4, M-D |

## 10. Limits, counterevidence and unknowns

- Most game studies are short sessions with students or online volunteers and several are male-skewed (S18, S19). Transfer to a cooperative, hidden-role, browser game with bots is untested.
- Several findings rest on small N (S11 N=42, S14 N=20, S25 N=40, S38 N=30). Weak evidence is labelled; do not promote it to a rule.
- The 85% rule result is about training noise in binary learners. Using it as a game target is an analogy.
- Lomas 2017 (S10) was read at abstract level only, so no effect sizes are quoted.
- Elimination, thin-agency hidden roles, rubber-banding detectability and a 6-minute hybrid logistics-deduction format have no direct evidence (E19 to E21). Our tests are the evidence.
- Engagement metrics (time, trials, rematch) do not equal enjoyment (S09). Rematch is reported, never targeted.
- The thresholds in section 7 are hypotheses for screening. They are not claims about an optimal rate.

## 11. Not done

- Original Csikszentmihalyi texts, Kotler's books, Juul's book, Sweller's 1988 paper and Sweller, Ayres and Kalyuga (2011) were not opened. Alexander et al. 2013 was not read (citation only) and Hamari et al. 2016 was seen as a summary page. Przybylski, Rigby and Ryan 2010 and Rheinberg et al. 2003 were not opened (the Flow Short Scale item count conflicts across secondary sources).
- Not retrieved: Hunicke 2005 (ACE), Baldwin et al. 2014 CHI EA, Hingston 2009, Livingstone 2006, Braverman et al. 2008. Crowd-Pleaser (Baldwin, Johnson and Wyeth 2016) was located but not read.
- No GDC or other industry talk was opened. Industry onboarding timings are therefore unreferenced here.
- Apple's 44 pt guidance was not verified at a primary source.
- No human sessions, simulations or telemetry were run. No code, tracker or matrix was changed.

## 12. Sources

Examined means read in full (or the relevant sections) by a reader, sometimes through a text extraction or a fetch-tool summary. Abstract means abstract or summary page. Located means existence confirmed only.

| ID | Source | State |
| --- | --- | --- |
| S01 | Fortune, 17 Mar 2014, Kotler interview. https://fortune.com/2014/03/17/the-science-behind-peak-human-performance/ | Examined (summary) |
| S02 | Science of Success podcast, 25 Jul 2018, Kotler. https://matt-bodnar.squarespace.com/show-notes/2018/7/25/when-the-impossible-becomes-possible-the-secrets-of-flow-revealed-with-steven-kotler | Examined (summary) |
| S03 | Lakhiani, "The 4% Rule to Get in Flow", Medium. https://medium.com/@Vishen/the-4-rule-to-get-in-flow-84258ededec2 | Examined (date unverified) |
| S04 | Wilson, Shenhav, Straccia, Cohen (2019), Nature Communications 10:4646, doi 10.1038/s41467-019-12552-4 | Examined |
| S05 | Frontiers in Psychology 2020, doi 10.3389/fpsyg.2020.00158 (authors not verified) | Limited |
| S06 | Abuhamdeh and Csikszentmihalyi (2012), Pers Soc Psychol Bull 38(3):317-330, doi 10.1177/0146167211427147 | Located (snippets) |
| S07 | Engeser and Rheinberg (2008), Motivation and Emotion 32(3):158-172, doi 10.1007/s11031-008-9102-4 | Located (snippets) |
| S08 | Fong, Zaleski, Leach, challenge-skill balance meta-analysis, J Positive Psychology (2014 online, 2015 issue; unverified) | Abstract (summary) |
| S09 | Lomas et al. (2013), "Optimizing Challenge in an Educational Game Using Large-Scale Design Experiments", CHI. https://www.stat.cmu.edu/~brian/463-663/project-part-one/Optimizing%20Challenge.pdf | Examined |
| S10 | Lomas et al. (2017), "Is Difficulty Overrated?", CHI, doi 10.1145/3025453.3025638 | Abstract |
| S11 | Denisova and Cairns (2015), CHI PLAY, doi 10.1145/2793107.2793141. https://www-users.york.ac.uk/~pc530/pubs/Denisova_CHIPLAY15.pdf | Examined |
| S12 | Denisova and Cairns (2019), Entertainment Computing 29:56-68. https://www-users.york.ac.uk/~pc530/pubs/Denisova_EntCom19.pdf | Examined |
| S13 | Denisova, Cairns, Guckelsberger, Zendle (2020), CORGIS, IJHCS (preprint read). https://www-users.york.ac.uk/~pc530/pubs/Denisova_IJHCS_20.pdf | Examined (preprint) |
| S14 | Cox, Cairns, Shah, Carroll (2012), CHI. https://www-users.york.ac.uk/~pc530/pubs/Cox_CHI2012.pdf | Examined |
| S15 | Alexander, Sear, Oikonomou (2013), Entertainment Computing 4(1):53-62, doi 10.1016/j.entcom.2012.09.001 | Located |
| S16 | Hamari et al. (2016), Computers in Human Behavior 54:170-179 (TERC summary page) | Abstract |
| S17 | Juul (2009), "Fear of Failing?". https://jesperjuul.net/text/fearoffailing/ | Examined (summary) |
| S18 | Ryan, Rigby, Przybylski (2006), Motivation and Emotion 30:347-363, doi 10.1007/s11031-006-9051-8 | Examined |
| S19 | Vanden Abeele et al. (2020), PXI, IJHCS 135:102370, doi 10.1016/j.ijhcs.2019.102370 | Examined |
| S20 | Haider et al. (2022), miniPXI, Proc. ACM HCI (CHI PLAY) 6, article 244 | Located (snippet) |
| S21 | Tyack and Mekler (2020), CHI, doi 10.1145/3313831.3376723 | Examined |
| S22 | IJsselsteijn, de Kort, Poels (2013), Game Experience Questionnaire manual, TU/e | Examined |
| S23 | Intrinsic Motivation Inventory, selfdeterminationtheory.org (45 items, 7 subscales; academic use permitted) | Examined |
| S24 | Rheinberg, Vollmeyer, Engeser (2003), Flow Short Scale | Located |
| S25 | Smeddinck et al. (2016), "How to present game difficulty choices?", CHI. https://www.cs.mcgill.ca/~jeromew/data/COMP766/CHI2016/p5595-smeddinck.pdf | Examined |
| S26 | Carroll et al. (2019), NeurIPS. https://arxiv.org/pdf/1910.05789 | Abstract |
| S27 | Mayer et al. (2025), "Human-AI collaboration: trade-offs between performance and preferences", arXiv preprint. https://arxiv.org/html/2503.00248v2 | Abstract (preprint) |
| S28 | Hunicke and Chapman, "AI for dynamic difficulty adjustment in games". https://users.cs.northwestern.edu/~hunicke/pubs/Hamlet.pdf | Abstract |
| S29 | Zohaib (2018), Advances in HCI, doi 10.1155/2018/5681652 | Located (metadata) |
| S30 | Sampayo-Vargas et al. (2013), Computers and Education 69:452-462 | Located (snippets) |
| S31 | Soni and Hingston (2008), IJCNN. https://ro.ecu.edu.au/ecuworks/733 | Abstract |
| S32 | Bond and DePaulo (2006), Pers Soc Psychol Rev 10(3) | Located (search summary) |
| S33 | Levine (2014), Truth-Default Theory, J Lang Soc Psychol 33(4):378-392 | Examined |
| S34 | Haqq, Saaty et al. (2021), CHI PLAY extended abstract, doi 10.1145/3450337.3483469 | Examined |
| S35 | Girlea, Girju, Amir (2016), NAACL. https://aclanthology.org/N16-1047.pdf | Abstract and dataset |
| S36 | Ibraheem, Zhou, DeNero (2022), NAACL, "Putting the Con in Context". https://arxiv.org/pdf/2207.02253 | Abstract and dataset |
| S37 | Rogerson, Gibbs, Carter, Allison (2018), DiGRA, player elimination as permadeath. https://dl.digra.org/index.php/dl/article/download/1003/1003 | Examined (concept paper) |
| S38 | West and Fendt (2025), DiGRA, Avalon NLP bots. https://dl.digra.org/index.php/dl/article/download/2423/2416/2452 | Examined |
| S39 | Serrino et al. (2019), DeepRole, NeurIPS. https://arxiv.org/abs/1906.02330 | Abstract |
| S40 | Andersen et al. (2012), "The impact of tutorials on games of varying complexity", CHI. https://grail.cs.washington.edu/projects/game-abtesting/chi2012/ | Abstract (project page) |
| S41 | W3C WCAG 2.2 SC 2.5.8 and 2.5.5. https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum.html | Examined |
| S42 | Google accessibility help, touch target size. https://support.google.com/accessibility/android/answer/7101858 | Examined |
| S43 | Nielsen and Landauer (1993) via NN/g summary. https://www.nngroup.com/articles/why-you-only-need-to-test-with-5-users/ | Examined (summary of the paper) |
| S44 | Virzi (1992); Faulkner (2003); Spool and Schroeder (2001) | Located (snippets) |
| S45 | Sweller (1988); Sweller, Ayres, Kalyuga (2011) | Located |
| S46 | Chittaranjan and Hung (2010), ICASSP | Located (snippet) |

Repository inputs: [playtesting](../../../playtesting.md), [OWNER-PLAY-001 / G0d](../../../review-owner-gameplay-2026-12-09.md), [game-design-draft](../game-design-draft.md).

## 13. Review and next steps

- Accept: reject 4% as a global rule; keep it only as a test arm; adopt T1 to T15 as screening metrics; adopt bot yield and share instrumentation as the first experiments.
- Defer: all numeric thresholds in T7 and T10 until the harness variance floor (T15) and a first small human round exist; any assist design until R-LEVEL specifies levels.
- Open decisions for the owner: whether to commit to instrumentation first (C-2) before bot rule changes; whether solo plus bots is positioned as practice rather than deduction; whether to license or adapt PXI and GEQ items (check terms; PENS and IMI allow academic use, commercial use needs permission).
- Suggested next packets: R-QA review of source states; R-LEVEL for the three graybox levels using the difficulty vector; R-SYS for bot yield rules.
- No runtime edits are proposed in this PR. The orchestrator integrates into the tracker and level matrix.
