# R-BENCH: co-op logistics and deduction pacing

Status: reviewed, accepted with corrections by [R-QA-01](R-QA-01.md); corrections applied 2026-12-10 (see "Corrections after R-QA-01")
Author role: game design researcher / benchmark analyst (AI agent, Claude Sonnet 5.5)
Reviewer: R-QA-01
Date: 2026-12-09
Base commit: a91aa43 (main after PR #29)
Decision question: which pacing and interdependence principles from co-op logistics and social deduction games should fix the current choice-free 15 to 30 second round, and which should wait for the campaign mode?
Scope: Overcooked 1 and 2, Moving Out 2, Unrailed 2, Docked, Sailwind, Anno 1800 Docklands, Port Royale 4; Among Us, Goose Goose Duck, Project Winter, Town of Salem, Super Sus, Mafia/Werewolf, The Resistance and Avalon, One Night Werewolf. Midnight Manifest current rules in [product](../../../product.md) and [simulation baseline](../../../simulation-baseline.md).
Budget and exclusions: 45 pages read (23 Part A, 22 Part B; roughly half are store copy, publisher news or encyclopaedia entries), 11 more attempted and blocked. No purchases, no downloads, no code. No GDC Vault talks were found for these titles.

## Method and honesty statement

- Searches: web searches for developer talks, postmortems and interviews per title, then page reads of the best hits plus the seed links in [source-catalog](../source-catalog.md) and [research-sources](../../../research-sources.md).
- **Page reads were done by delegated web-fetch readers that returned paraphrased findings with section locators. I did not open the raw pages myself.** Evidence state "E" below means "page text read through that route". Every claim is paraphrased; nothing is a long quote.
- **No gameplay footage was watched and no game was played first-hand.** Part A comparisons rest on developer text, store copy and encyclopaedia entries, not observed play. The brief's "same loading job in a casual co-op and a simulator" comparison is therefore not done (see gaps).
- Evidence states: E = examined (text read), L = located only (search snippet, not read), X = inaccessible. Tags F/I/H/P/U follow [research-guidelines](../research-guidelines.md).
- Store pages and publisher news are advertised copy, not developer evidence. Wikipedia is secondary. Dates are publication dates shown on the page.

## Corrections after R-QA-01

Applied from the independent review in [R-QA-01](R-QA-01.md), "R-BENCH: accept with corrections". Evidence checks for items 2 to 5 were repeated by a second delegated page read on 2026-12-10, not by opening the raw pages myself.

1. **Executive step 1 is superseded.** Demand waves alone failed G0 screening: median about 170 s, with seats about 93 to 95% idle, and the end set by the schedule rather than by play ([G0 pacing report](../../../g0-pacing-report.md), [integrated plan](../integrated-plan.md)). Waves add waiting, not decisions. This report predates those results. Do not treat step 1 as the first change.
2. **FA-01 and FA-03 now carry locators and short quotes.** R-QA-01 did not find the phrases; the repeat read found them, under "WHY: Make players work as an actual team" (A1) and "TOO MANY COOKS" (A3). The claims are re-worded to track the sources.
3. **FA-02 reason corrected** to the source's own reason (see row).
4. **FB-05:** "roughly 1,000" removed.
5. **FA-10:** "stayed in one area" is now quoted; greyboxing is limited to what the page says.
6. **Evidence weight.** The Overcooked material is one developer account (A1) plus one postmortem (A3), with an interview (A2) for score bands. The Overcooked pattern is the best documented in this packet, not "the strongest" evidence for a fix. No human data exists for our game yet.
7. **Open question, O3 order.** R-BENCH put soft station capacity (O3) last because queues are the easiest way to create waiting. [R-OPS-01](R-OPS-01.md) P3 ranks O3 (with O6) second, and the integrated plan places the shared scale second. R-OPS-01 admits queue evidence is missing. This disagreement is unresolved: Q5 should run before any O3 default or ordering is fixed.

## Executive decision

**Recommendation (P, medium confidence).** The short round is a work-content problem, not a duration problem. Three independent crate chains give each seat roughly 12 to 25 seconds of serial work (I, derived from the simulation baseline medians of 15.2 to 24.4 s with 2.1 to 2.7 seats loading). The best documented transferable pattern across the benchmarks is the one Overcooked's designer describes (one developer account plus one postmortem, no human data for our game): **more concurrent work than hands, delays that force a choice, and a mid-round disruption that breaks routine** (A1, A3). None of the three exists in the current Standard rules. Pier prep (B2) adds a small optional delay but no scarcity.

So the order proposed at the time of writing was the following. **Step 1 is superseded (see correction 1); steps 2 to 4 stand as proposals, and step 4 is disputed (correction 7).**

1. ~~**Demand over hands in waves** (G0b plus O1): orders arrive over the shift so that open jobs briefly exceed idle seats, with explicit quiet windows (see Q1, Q2).~~ Superseded: waves alone lengthen the round without adding decisions.
2. **Destination orders** (O2): crates differ in where they must go, so the pier is a decision, not a default.
3. **One seeded, warned, recoverable natural disruption** (O5), tested separately from the Smuggler's station jam.
4. **Soft station capacity** (O3) last, because queueing is the easiest way to manufacture waiting. Open question against R-OPS-01 P3, which ranks it second.

**What would falsify this.** If paired-seed harness runs with a human-like proxy show that adding concurrent demand raises duration but not distinct decisions per seat per minute, or if playtesters report the extra load as chores, the work-content thesis is wrong and the problem is elsewhere (for example no credible Smuggler window).

**Counter-evidence to "make rounds longer".** Short rounds can be dense. One Night Werewolf is a single-night format that reviewers cited on its page prefer to Werewolf because nobody is eliminated early (B22), and The Resistance lists 15 to 30 minutes in which every seat decides every round (B21). Duration is an outcome to watch, not a target.

## Evidence ledger (sources)

| ID | Source and exact URL | Date, type | State | Used for |
| --- | --- | --- | --- | --- |
| A1 | [Duncan, "Building truly cooperative play in Overcooked"](https://www.gamedeveloper.com/design/game-design-deep-dive-building-truly-cooperative-play-in-i-overcooked-i-) | 2016-08-26, developer article | E | interdependence, timers, disruptions, readability |
| A2 | [Road to the IGF: Overcooked](https://www.gamedeveloper.com/design/road-to-the-igf-ghost-town-games-i-overcooked-i-) | 2017-02-10, developer interview | E | score bands per player count, influences, playtest method |
| A3 | [Develop post-mortem: Overcooked](https://mcvuk.com/development-news/the-develop-post-mortem-overcooked/) | 2017-06-26, postmortem | E | lives to timer, routine breaking, small action set |
| A4 | [Wikipedia: Overcooked](https://en.wikipedia.org/wiki/Overcooked) | secondary | E | order queue, solo two-chef play |
| A5 | [Wikipedia: Overcooked 2](https://en.wikipedia.org/wiki/Overcooked_2) | secondary | E | throwing, online, new hazards |
| A6 | [Team17: Overcooked 2](https://www.team17.com/games/overcooked-2) | publisher copy | E | features only |
| A7 | [Ludo.guide scoring page](https://www.ludo.guide/guide/overcooked-all-you-can-eat/tips-secrets/maximizing-score-combos/scoring-mechanics) | 2026, third-party, All You Can Eat edition | E | order bar, combo, expiry cost |
| A8 | Search snippets on Overcooked 2 Kevin unlocks (Destructoid, Gamepur) | 2018, third-party | L | per-player-count thresholds, sources disagree |
| A9 | [Lockman, PlayStation Blog](https://blog.playstation.com/2023/08/14/designing-moving-out-2-to-be-more-fun-diverse-and-inclusive/) | 2023-08-14, developer article | E | cut mechanics, playtests, assist mode |
| A10 | [GamingBolt interview](https://gamingbolt.com/moving-out-2-interview-characters-locations-accessibility-and-more) | 2023-08-10, interview | E | cut mechanics, per-level assist, length |
| A11 | [AU Review, Lockman](https://www.theaureview.com/games/interview-dave-lockman-talks-moving-out-2s-newest-features/) | 2023-08-24, interview | E | late difficulty, non-linear progression, score-attack breaks |
| A12 | [Stevivor interview](https://stevivor.com/features/interviews/moving-out-2-has-swapped-boss-battles-for-more-levels) | 2023-08-09, interview | E (partial) | scope trade-off only |
| A13 | [Wikipedia: Moving Out 2](https://en.wikipedia.org/wiki/Moving_Out_2) | secondary | E | modes, reception |
| A14 | [Team17 FAQ: Moving Out 2](https://support.team17.com/en/articles/317003-moving-out-2-faqs) | 2025-06-04, publisher support | E | difficulty scales with team size |
| A15 | [MP1st: Indoor Studios on Unrailed 2](https://mp1st.com/interviews/indoor-studios-talks-unrailed-2-back-on-track-their-roguelike-train-track-building-sequel) | 2024-12-20, interview | E | station choices, view readability, early access |
| A16 | [Steam: Unrailed 2](https://store.steampowered.com/app/2211170/Unrailed_2/) | store copy | E | loop, modes |
| A17 | [Wikipedia: Unrailed!](https://en.wikipedia.org/wiki/Unrailed!) | secondary | E | release history, obstacles |
| A18 | [Steam: Docked](https://store.steampowered.com/app/2487300/Docked) | 2026-03-05, store copy | E | machines, modes, single-player |
| A19 | [Saber: Docked](https://saber.games/docked/) | 2026, publisher copy | E | contracts, deadlines |
| A20 | [Xbox Wire: Docked machines](https://news.xbox.com/en-us/2026/03/05/docked-machines/) | 2026-03-05, developer-authored tips | E | handling detail |
| A21 | [Steam: Sailwind](https://store.steampowered.com/app/1764530/Sailwind/) | store copy | E | cargo size, weather, pace |
| A22 | [Ubisoft: Anno 1800 Docklands](https://www.ubisoft.com/en-gb/game/anno/1800/news-updates/4ZPqXFQ6lJn2tLhIjtpp4S/the-docklands-dlc-is-now-available) | 2021-05-24, publisher news | E | warehouse and contract names only |
| A23 | [Steam: Port Royale 4](https://store.steampowered.com/app/1024650/) | store copy | E | routes, production chains |
| A24 | [Carroll et al., arXiv 1910.05789](https://arxiv.org/abs/1910.05789) | 2019, abstract only | E | Overcooked-derived coordination testbed |
| B1 | [From Mafia to Among Us](https://www.gamedeveloper.com/design/from-mafia-to-among-us-can-social-deduction-evolve-as-online-multiplayer-) | 2021-08-12, opinion by a developer of another game | E (first 39,900 of 54,900 chars) | short discussion, describable events |
| B2 | [Among Us VR](https://www.gamedeveloper.com/marketing/bringing-sus-vibes-to-a-new-perspective-with-among-us-vr) | 2023-03-21, article | E | ghost communication, "people-play" pillar |
| B3 | [Nintendo Everything: Willard interview](https://nintendoeverything.com/innersloth-reveals-how-among-us-changed-during-development-and-more/) | 2021-01-09, relayed interview | E | early design, tasks, "too stressful" |
| B4 | [Innersloth 2018-10-10](https://www.innersloth.com/hats-in-my-version-2018-10-10/) | developer post | E | discussion lock |
| B5 | [Innersloth 2018-10-16](https://www.innersloth.com/gamebreaking-fixes-in-among-us-2018-10-16/) | developer post | E | optional voting timer |
| B6 | [Innersloth 2019-07-04](https://www.innersloth.com/bug-fixes-for-among-us-2019-7-4/) | developer post | E | emergency cooldown setting |
| B7 | [Innersloth: Among Us](https://www.innersloth.com/games/among-us/) | publisher copy | E | impostor cover verbs |
| B8 | [Wikipedia: Among Us](https://en.wikipedia.org/wiki/Among_Us) | secondary, partial | E (first 39,950 chars) | rules, meeting triggers, roles added |
| B9 | [Among Us protocol docs, GameOptionsData](https://github.com/roobscoob/among-us-protocol/blob/master/07_miscellaneous/01_the_structure_of_the_gameoptionsdata_object.md) | community reverse engineering, version unstated | E | default option values |
| B10 | [Gamepressure: impostor win rate](https://gamepressure.com/newsroom/among-us-devs-impostors-wins-more-often/z52991) | 2020-12-05, press relaying a tweet not opened | E | 57.69% impostor wins, sample unstated |
| B11 | [Project Winter Q&A](https://www.gamedeveloper.com/design/q-a-designing-for-deception-in-werewolf-inspired-i-project-winter-i-) | 2019-07-17, developer interview | E | objectives, traitor curve, exile, navigation |
| B12 | [Project Winter about](https://projectwinter.co/about.html) | publisher copy | E | roles |
| B13 | [Wikipedia: Project Winter](https://en.wikipedia.org/wiki/Project_Winter) | secondary | E | 30 minute limit |
| B14 | [Inven: Gaggle CEO](https://www.invenglobal.com/cve/articles/18100/gaggle-ceo-shawn-fischtein-the-main-core-value-was-fun-and-if-it-wasnt-fun-we-didnt-put-it-in) | 2022-11-26, interview | E | role cadence, design values |
| B15 | [80.lv: Staying lean](https://80.lv/articles/staying-lean-how-we-built-the-world-s-biggest-social-deduction-game) | 2026-07-24, founder article | E | update cadence, retention |
| B16 | [Steam: Goose Goose Duck](https://store.steampowered.com/app/1568590/Goose_Goose_Duck/) | store copy | E | features |
| B17 | [Wikipedia: Goose Goose Duck](https://en.wikipedia.org/wiki/Goose_Goose_Duck) | secondary, stub | E | scale, comparisons |
| B18 | [Steam: Super Sus](https://store.steampowered.com/app/2920270/Super_Sus/) | store copy | E | modes |
| B19 | [Town of Salem gameplay](https://www.blankmediagames.com/gameplay/) | publisher page | E | night actions, trial vote |
| B20 | [Wikipedia: Mafia (party game)](https://en.wikipedia.org/wiki/Mafia_(party_game)) | secondary | E | elimination, day/night, live-play outcomes |
| B21 | [Wikipedia: The Resistance (incl. Avalon)](https://en.wikipedia.org/wiki/The_Resistance_(game)) | secondary, tagged for citations | E | missions, no elimination |
| B22 | [Wikipedia: Ultimate Werewolf, One Night section](https://en.wikipedia.org/wiki/Ultimate_Werewolf) | secondary | E | single-night format |

**Attempted and blocked (X):** CHI PLAY 2021 Among Us paper (ACM 403), Fandom wikis (402), Co-optimus Unrailed 2 interview (403), PC Gamer Overcooked and Unrailed 2 features (no article text returned), Push Square and BAFTA Overcooked interviews (403), Red Bull (empty), Saber launch post (404), BoardGameGeek pages (403), TV Tropes (402). Do not resend these URLs from the same route.

## Part A: co-op logistics

### A.1 Findings

| ID | T | Finding | Source and locator | State, confidence |
| --- | --- | --- | --- | --- |
| FA-01 | F | The designer says players could fall into familiar roles and finish a level by performing the same action on repeat (A1: "the same action on repeat"). His team's responses: generally keeping more actions available than players (A1: "more actions to perform than players available"), so players split their time; adding delays on pots and plates, with a choice between staying at the pot and starting the next order at the risk of a fire (the "delay" framing is mine); and disruptions (sliding counters, an earthquake separating players, rats, floating counters, moving ice floes). A3 adds that players sometimes solved a level then repeated one task. | A1, "WHY: Make players work as an actual team", bullets and "Disruptions:"; A3, "TOO MANY COOKS" | E, high |
| FA-02 | F | The original design gave players three lives, one lost per missed order (wording corrected per R-QA-03). It became a time limit to serve as many orders as possible, with a minor deduction for misses. A1's stated reason: a general sense from players that they were constantly failing. A3 separately says people got bogged down with lives and that the timer won out from lessons at conventions and expos. | A1, "Scoring:" lead-in; A3, "TOO MANY COOKS" | E, high |
| FA-03 | F | Duncan describes the design goal as having too many tasks for the number of players, with many timers so "the whole thing can unravel fairly quickly". | A3, "TOO MANY COOKS" | E, high |
| FA-04 | F | Orders arrive as a queue of several at once, each with a short window; wrongly served orders earn nothing. Queue length limit and timer values are not stated in any readable source. | A4, Gameplay | E, medium (secondary) |
| FA-05 | F | A third-party guide to the All You Can Eat edition says a fuller order bar gives a bigger bonus, an expired order costs a significant deduction and combos break on expiry. No numbers given. Search snippets (not read) say Overcooked 2 unlock thresholds differ for solo and co-op but disagree on values. | A7; A8 | E (A7), L (A8), low | 
| FA-06 | F | Each of 30+ levels had separate score boundaries for 1, 2, 3 and 4 players. Small changes to movement or chopping speed forced recalibration, repeated in the final weeks. | A2, level design answer | E, high |
| FA-07 | F | Solo play: one player controls two chefs and can switch. Overcooked 2 adds throwing, online play and new hazards; Wikipedia says throwing was added to reduce idle time and speed co-op, but this is not a developer quote. | A4, Gameplay; A5, Gameplay and Development | E, medium |
| FA-08 | F | Readability: hidden pot contents caused "what's in this one" arguments. The fix was icons, capped items per pot, blocked unprepared ingredients and icon-only UI. Layouts stay compact so the camera does not pull back. | A1, "Freedom and restriction"; A3, "Kitchen nightmares" | E, high |
| FA-09 | F | Levels are designed backwards from the intended experience, with mechanics and levels developed together; a mechanic change sometimes scrapped a level. Documented influences named by the designer: Space Team, Storage Inc and Lovers in a Dangerous Spacetime. | A1 "Level design"; A2 | E, high |
| FA-10 | F | Moving Out 2 cut a hamster-wheel mechanic: one player running in place was boring and "they'd stay in that area most of the level". New mechanics must pass a test: do players communicate more. The team says it playtested over 200 times with external players. Greyboxes are playtested internally and externally before art, but the page says levels usually go straight into the engine and only sometimes get sketches, so "every level is greyboxed" is not claimed. | A9, "Finding the fun while making it accessible" | E, high |
| FA-11 | F | Moving Out 2 reuses one grab input for new objects so new experiences do not need new controls. A shared drone lets one player steer while another carries. | A9, paragraphs 5 and 6 | E, high |
| FA-12 | F | Difficulty: scales with team size per the publisher FAQ; assist mode can be toggled on and off at any time without losing progress; per-level assist items. The lead designer says raising challenge too late "was a bit of a turn off", so progression was rebuilt to be less linear. Short score-attack levels act as breaks. | A14 (Cross-play); A9 paragraph 12; A10; A11 Q2 and Q3 | E, high for statements, medium for effect |
| FA-13 | F | Moving Out 2 reception: IGN found co-op "challenging and charming" but single-player less fun; Push Square found it a little repetitive. Reviewer anecdotes, not representative. | A13, Reception | E, low |
| FA-14 | F | Unrailed 2: the train never stops while players build track station to station. At each station the team chooses the next path, each with different challenges and rewards. Stations upgrade the train or players. Permanent unlocks survive a derailment. Six biomes, each ending in a boss. | A15 first answer; A16 "Choose your track" | E, high |
| FA-15 | F | A first-person Unrailed 2 prototype was dropped because limited view made teammates hard to see and reduced team interaction. The stated goal is a core loop that is engaging and a little chaotic, so the team must work together. | A15 | E, high |
| FA-16 | L | A search snippet attributed to a Co-optimus interview says the team shares axes and pickaxes, so not everyone can gather the same resource at once. I could not read the interview. | search snippet only (Co-optimus page blocked) | L, treat as lead |
| FA-17 | F | Docked is single-player per the Steam feature list. Campaign contracts, high-priority runs, wear and repairs. Free Play unloads ships and trains from a cargo plan tablet. Handling detail (spreader swing, twistlock funnels, trailer legs) comes from developer-authored tips. How realism is abstracted is not discussed on any page. No developer statement on pacing or vessel schedules. | A18; A19; A20 | E, high for features, U for abstraction |
| FA-18 | F | Sailwind: goods differ in size and weight so loads need planning; prices follow local supply and demand; weather is a hazard; ocean crossings take many real-time hours. Store copy only. | A21 | E, medium |
| FA-19 | F | Anno 1800 Docklands and Port Royale 4 pages give names (modular warehouse, import/export contracts, production chains over islands, route planning around cliffs and storms) but no mechanics or developer commentary. Port Royale 4 convoys are not discussed. | A22; A23 | E, high that they say little |
| FA-20 | F | The Overcooked-derived testbed in the NeurIPS 2019 paper is called a simple environment that requires challenging coordination; agents trained only with themselves did worse with a model of human play. Abstract only. | A24 | E, medium |

### A.2 How each game makes work interdependent and creates pressure

| Game | Interdependence mechanism | Pressure mechanism | Solo and scaling | Failure and recovery |
| --- | --- | --- | --- | --- |
| Overcooked 1/2 | More tasks than chefs, shared stations, delay steps, separated kitchens, moving hazards (FA-01) | Order queue with per-order timers, round timer, score bands (FA-02, FA-04) | Two chefs solo; bands per 1 to 4 players (FA-06, FA-07) | Missed order costs score, no lives; no mid-level elimination |
| Moving Out 2 | Grab-and-move with shared carry and shared vehicles; mechanics kept only if they raise communication (FA-10, FA-11) | Level-specific hazards, time-limited passages; late difficulty rise was rejected (FA-12) | Difficulty scales with team size; assist toggle | Assist mode, skip-after-fail |
| Unrailed 2 | Team builds track while the train runs; resources and tools (shared tools unconfirmed, FA-16) | A train that does not stop; route choice per station (FA-14) | Single-player listed; mechanism not found | Derailment ends the run, unlocks persist |
| Docked | Machine chain (crane, tractor, stacker) per advertised copy | "Strict deadlines" in copy; no detail | Single-player only | Not discussed |
| Sailwind, Anno, PR4 | Not relevant to short co-op shifts; economy and route layers | Weather, supply and demand | Single-player | Not discussed |

### A.3 Interpretation (I)

- The Overcooked designer's three fixes (FA-01) map directly onto our diagnosis: our Standard loop has three independent chains, no delay beyond walking, and no disruption. The loop is a delivery race that the fastest seats finish together.
- The same designer found that lives made players feel they were always failing and replaced them with a timer plus score (FA-02). Our no-elimination, clock-based design already follows that, so we do not need attrition to create pressure.
- Moving Out 2's cut rule (FA-10) is a ready acceptance test for any O3 station-capacity variant: if one seat can be left running in place or queueing, cut it.
- Unrailed 2's view-readability finding (FA-15) supports keeping our natural elevated follow camera: seeing teammates is part of the cooperative signal and, for us, part of the evidence signal.
- Port and simulator games (Docked, Sailwind, Anno, Port Royale 4) offered little usable design evidence from advertised copy. Deprioritise them for R-BENCH; revisit only with watched footage and developer talks.

## Part B: social deduction pacing

### B.1 Findings

| ID | T | Finding | Source and locator | State, confidence |
| --- | --- | --- | --- | --- |
| FB-01 | F | Among Us began as a Mafia-style house game. The team moved to a space setting and added tasks to avoid aimless wandering. An early version kept the ship always in crisis with impostors doing tasks wrongly; the team judged it too stressful and left little time for detective work, and changed it. | B3, opening and iterations answer | E, high |
| FB-02 | F | Default options per community protocol docs (version unstated, not official): 1 common, 1 long and 2 short tasks, kill cooldown 45 s, 1 emergency meeting with a 15 s emergency cooldown, discussion 15 s, voting 120 s, 1 impostor, 10 players. A 2018 developer post states a discussion lock default of 15 s, range 0 to 120. | B9 table rows; B4 "Discussion timer" | E, medium (defaults changed over versions) |
| FB-03 | F | Meetings start by reporting a body or pressing an emergency button; the number of emergency meetings is a host setting. Impostors have fake tasks, vents, sabotage and door closing as cover. Crew win by completing all tasks or ejecting all impostors; impostors win by parity or an unresolved critical sabotage. | B8 Gameplay; B7 How to play | E, high |
| FB-04 | F | A discussion lock was added because public lobbies went to discussion and voted immediately; an optional 1 to 5 minute voting timer was added to reduce AFK and stubborn lobbies; an emergency-meeting cooldown setting followed. | B4; B5; B6 | E, high |
| FB-05 | F | Innersloth is reported to have said impostors won 57.69% of games and crew 42.31% (December 2020). Sample, rule sets and explanation are not stated in the article and I did not open the tweet. One fan's record: 133 wins in 207 impostor games (not comparable with the official figure). | B10 | E (secondary), low |
| FB-06 | F | Dead players keep a role: ghosts can still do tasks or sabotage (Wikipedia), and in VR ghosts got limited one-way communication so the dead are not idle. | B8 Gameplay; B2 "What VR gave Among Us" | E, medium |
| FB-07 | F | A developer of a different game argues Among Us works because action is long and discussion short, giving toxic players fewer chances to ruin a round, and that events must be easy to describe afterwards. Opinion, not a study. | B1 "What Among Us got right", "Oddity of meta-gameplay" | E, low |
| FB-08 | F | Project Winter: survivors repair two objectives then call rescue, and Wikipedia gives a 30 minute limit. The developer says good traitors hold a slight advantage "once the mid-game point arrives" and that an exile vote was added mid-development to limit traitor reach. Early prototype with only survivors produced little conflict. | B13 Gameplay; B11 traitor curve, exile and early design answers | E, medium |
| FB-09 | F | Project Winter playtesting found that getting lost was dull, so sparse signs and a micromap were added to a map that is otherwise randomised each play. Objective locations are randomised, types are not. | B11 map answer | E, high |
| FB-10 | F | Goose Goose Duck: up to 16 players, proximity voice built in, roles keep entering at a cadence of roughly 48 to 72 hours after selection, some roles kept because they create chaos rather than strategy. Round length, task counts and cooldowns are not in any readable source. | B14; B16 | E, high that data is absent |
| FB-11 | F | Town of Salem: most roles act at night; a majority vote starts a trial, then guilty, innocent or abstain votes decide. No phase timers on the page. | B19 | E, high |
| FB-12 | F | Mafia eliminates one player per day by majority vote and eliminated players do not influence the game; days run longer than nights. In live play innocents win more than a simple model predicts; a 2023 no-communication lab study found 43 of 80 mafia wins (53.8%), not significantly different from prediction. Round length is listed as 15 to 90 minutes. | B20 Gameplay, infobox, "Results in live play" | E, medium |
| FB-13 | F | The Resistance: no player is eliminated and everyone plays every round. Each of 3 to 5 missions has a public team vote by all players and mission cards from the team; five rejected proposals give the spies the win. Listed 15 to 30 minutes, with the lead saying upwards of half an hour. Avalon adds hidden-information roles (Merlin, Percival and others). The page gives no designer statement on why. | B21 Gameplay and "Differences from similar games" | E, medium |
| FB-14 | F | One Night Werewolf plays one night with one discussion and one vote, with a phone app as moderator; reviewers cited on the page say it addresses early elimination. No length figure on the page. | B22 One Night section, Reception | E, medium |
| FB-15 | U | **Task-bots, idle crew, task-completion without engagement and ghost-task problems are not documented in any source I could read.** Impostor dominance is documented only by FB-05 (press) and FB-08 (traitor mid-game edge). | all | U |

### B.2 Pacing table (what each game gives each role per round)

| Game | Round length | Task pacing | Cover and windows | Meeting trigger | Dead or sidelined players |
| --- | --- | --- | --- | --- | --- |
| Among Us | not found in any readable source | few tasks (1+1+2 default per B9), host tunable | fake tasks, vents, sabotage, doors; 45 s kill cooldown default | body report or limited emergency button | ghosts keep tasks |
| Project Winter | up to 30 min (Wikipedia) | two fixed objectives, random places | traitor crates, sabotage, proximity voice | exile vote | not discussed |
| Goose Goose Duck | not found | not found | not found | body report | not found |
| Town of Salem | not found | no tasks | night role actions | majority vote to trial | not discussed |
| Mafia | 15 to 90 min | no tasks | night kill | accusation plus majority | idle by design (FB-12), mitigated by variants |
| Resistance, Avalon | 15 to 30 min | 3 to 5 missions | spies hidden, fail card choice | every round has a vote | nobody is eliminated |
| One Night Werewolf | minutes (no figure) | none | single night role action | one vote | nobody idles |

### B.3 Interpretation (I)

- **Cover is a shared verb.** Among Us impostors hide inside the same verb as the crew (do tasks, walk the map). Our Smuggler's cover is normal logistics, which is good, but cover only matters if the round is long enough and busy enough to hide in. A 15 second round has no room for a witness, a claim or a bluff (see G0d).
- **Constant crisis is a documented failure mode.** The Among Us team dropped an always-in-crisis version because it left no room for detective work (FB-01). Overcooked wants the opposite, a kitchen that "unravels fast" (FA-03). Our hybrid must alternate: pressure windows for logistics, quiet windows for observation. This tension is the key design risk of importing Overcooked pressure into a deduction game.
- **Every player decides every round** in The Resistance, by construction (team vote plus mission card), and nobody is eliminated (FB-13). That is the structural precedent for our "no elimination, work for everyone" rule, and a reason to give every seat a witnessable decision per leg instead of a forced meeting quota.
- **Event pacing in deduction games is chunked**: tasks or missions, then a meeting or vote. Our shift is one continuous 6-minute clock. Dividing it into legs (waves) with a checkpoint gives a natural place for evidence, claims and bluffs. This is a proposal (P-02 below), not documented practice in any single source.
- **Dominance data is thin.** The only quantitative balance evidence is a press-relayed 57.69% (FB-05) with unknown sample, plus the Project Winter developer's admission of a mid-game traitor edge (FB-08). Do not tune Smuggler strength from these numbers.

## Part C: transfer matrix

Decision keys: **Adopt** (use almost as is), **Adapt** (change to fit), **Reject**. Mode keys: SD = social deduction now, CAMP = cooperative campaign later.

| ID | Principle | Evidence | Verdict | Fit to candidates | Mode | Risk and test |
| --- | --- | --- | --- | --- | --- | --- |
| P-01 | More concurrent jobs than idle hands, for short windows | FA-01, FA-03 | **Adapt**: scarcity in waves, never as constant overload; keep quiet windows | O1, O3, G0b | SD, CAMP | Overload hides evidence. Q1, Q2 |
| P-02 | Cut the shift into legs with a checkpoint (Resistance rounds, Among Us task then meeting rhythm) | FB-13, FB-03 | **Adapt** (proposal) | O1, O6, G0b | SD | Checkpoint padding. Q2 |
| P-03 | Delay steps that force "wait or start the next job" | FA-01 | **Adapt**: delay only if another useful job exists | O3, existing B2 | SD, CAMP | Empty waiting. Q5 |
| P-04 | A mid-round disruption that breaks routine | FA-01, FA-09 | **Adapt**: one seeded, warned, recoverable event; natural problem tested apart from sabotage | O5 | SD, CAMP | Random loss, role tells. Q4 |
| P-05 | Timer plus score instead of lives or elimination | FA-02 | **Adopt** (already our design) | all | SD, CAMP | none new |
| P-06 | Demand and thresholds calibrated per player count | FA-06, FA-12 | **Adopt**: demand per seat table for 4 to 8 seats | O1 | SD, CAMP | Recalibration cost; keep few parameters. Q1 |
| P-07 | Destination or recipe variety so the same trip is not always right | FA-01, FA-08 | **Adapt**: crates carry a destination symbol and text, wrong staging is recoverable | O2 | SD, CAMP | Unclear labels, role tells via assigned jobs. Q3 |
| P-08 | Cut any mechanic that leaves one player idle or running in place | FA-10 | **Adopt** as an acceptance rule | O3 | SD, CAMP | Queue deadlock. Q5 |
| P-09 | Readability: icons, caps on state, greybox first, no colour-only cues | FA-08, FA-10 | **Adopt** (matches AGENTS.md) | all | SD, CAMP | none new |
| P-10 | Route choice between exposed and safe paths, visible state | FA-14 | **Adapt**: within a shift as a pier or lane choice (O4); between shifts as a campaign leg choice | O4 | SD (light), CAMP (strong) | Maze filler; separate E1A |
| P-11 | A clock that does not stop (train) | FA-14 | **Adapt**: our departure clock plus a visible vessel schedule | O1 | SD, CAMP | Do not add timer panic that blocks meetings |
| P-12 | Keep the dead and sidelined useful | FB-06, FB-13 | **Adopt** (no elimination) | O6 | SD | none new |
| P-13 | Cover is a shared verb; give the hidden role several plausible windows, not a fixed swap quota | FB-03, FB-01 | **Adapt** | O6, E2 | SD | Unfair windows. Q4, Q5 |
| P-14 | Do not run constant crisis; protect detective time | FB-01 | **Adopt** as a pacing constraint | O5, O6 | SD | Needs idle and quiet-window metrics |
| P-15 | Short discussion, long action; events easy to describe | FB-07, FB-04 | **Adapt**: keep meeting short (C0 45/15/2 candidate), make events nameable with static places and crate numbers | O6, C0 | SD | Opinion source only |
| P-16 | Assist toggles, non-linear progression, no late difficulty spike | FA-12 | **Adopt** for campaign | none | CAMP | Needs R-LEARN |
| P-17 | Score bands per player count and a solo fallback | FA-06, FA-07 | **Adapt**: solo means bot partners without a lock | none | CAMP | Calibration cost |
| P-18 | Simulator machine handling | FA-17 | **Reject for now**: advertised copy only, single-player | none | CAMP chapters 6 to 8 later | Needs footage and R-OPS-01 |
| P-19 | Economy layers (prices, convoys, demand) | FA-18, FA-19 | **Reject for SD**; revisit for campaign chapters 3 and 4 with real evidence | none | CAMP | Scope creep |
| P-20 | Randomised map per play | FB-09 | **Reject**: fixed layouts keep witnessable places; keep sparse signage lesson | none | SD | none |

### C.1 Mapping to owner candidates

| Candidate | Best-supported transfer | Evidence strength | Main hazard | First prototype |
| --- | --- | --- | --- | --- |
| O1 inbound/outbound workflow | P-01, P-02, P-06, P-11 (waves with quiet windows, per-seat demand) | medium: Overcooked designer plus Resistance structure | empty waits between waves | Q1, Q2 |
| O2 cargo/destination matching | P-07 | medium-low: inferred from recipe variety | repetitive clicks, role tell | Q3 |
| O3 station capacity | P-03, P-08 | medium-low: Moving Out 2 cut rule is the only direct evidence | queueing, deadlock | Q5 |
| O4 route topology | P-10 | low: Unrailed 2 route choice is between levels, not within | maze filler | defer; E1A |
| O5 operational disruption | P-04, P-14 | medium: documented in Overcooked, constant crisis rejected in Among Us | random loss, ambiguity with sabotage | Q4 |
| O6 role agency | P-12, P-13, P-14 | medium-low: no source quantifies actions per role | Crew auto-win or Smuggler dominance | metric in every test |

### C.2 Anti-patterns to avoid (each one backed or labelled)

1. **Padding.** More crates with the same chain only multiplies parallel trips; our own baseline says Scaled cargo kept rounds under 45 s and the Crew won every round (simulation-baseline, F). Overcooked added varied constraints, not more repetitions (FA-01).
2. **Waiting without an alternative.** A delay is only a choice if another useful job exists (FA-01). A single shared scale with a queue is the cheapest way to create idle time (this is analysis, not a sourced finding).
3. **Busywork and chores.** Moving Out 2 cut a mechanic where one player ran in place (FA-10).
4. **Forced partner dependence.** Our rules say no action requires a second player; the Moving Out 2 cut rule supports this.
5. **Constant crisis.** Among Us dropped it (FB-01).
6. **Late difficulty spikes.** Reported as off-putting in Moving Out 2 (FA-12).
7. **Role tells through jobs.** If order assignments differ by role the Smuggler is revealed. All jobs must be role-neutral (existing rule).
8. **Bot-solved loops.** Bots with the same information are fine, but a loop that bots solve in 15 seconds is a design failure, not a bot problem (G0d, simulation-baseline).
9. **Elimination and idling.** Mafia-style attrition leaves players waiting (FB-12 and B21 contrast); we have no elimination.
10. **Slowing everyone.** Banned by owner direction in G0d; none of the benchmark games does it either.

### C.3 Back-of-envelope sizing (H, arithmetic, no source)

Current workload: about 40 seat-seconds per shift (3 chains at 12 to 15 s each, from simulation-baseline). A target of 2 active minutes with 4 seats at 60% utilisation is about 290 seat-seconds, roughly 7 times more. **Do not close that gap with 7 times the crates (anti-pattern 1).** Close it with: arrival waves (items are not all available at once), destination matching (some trips cannot be combined), one optional timed job (B2) and one disruption. Treat the numbers as an order of magnitude to sanity check designs, not a target.

## Five prototype questions

| ID | Question | Variable (one at a time) | Harness and playtest design | Metric and falsifier |
| --- | --- | --- | --- | --- |
| Q1 | At what number of concurrently open jobs per seat (for example 0.75, 1.0, 1.5) does the cooperative human proxy keep a quiet window? | Open jobs per seat via G0b waves | Paired seeds, 4/6/8 seats, both layouts, human proxy plus bots; then 3 small human groups | Median duration, count under 30 s, seat idle fraction, seconds with at least one idle seat. Falsified if duration rises but distinct jobs chosen per seat per minute does not |
| Q2 | Do 3 to 4 waves with a checkpoint beat one front-loaded batch for Smuggler windows and evidence timing? | Wave count and gap | G0b profile versus Standard | Smuggler plausible-cover windows per round, first shared evidence time, time with empty queue. Falsified if idle between waves exceeds a pre-agreed budget |
| Q3 | Does a destination label (2 or 3 destinations per crate) create real choices or just extra clicks? | Destination variety on or off | Harness: distribution of pier choices and wrong-staging recoveries; playtest: ask players to explain why they chose a pier | Routing entropy, recovery count, "could you choose between useful jobs" answers. Falsified if players report a forced route |
| Q4 | Does one seeded, warned natural disruption increase cooperation without masking the Smuggler or feeling like random loss? | Disruption on or off, kept separate from the station-jam sabotage | Same seeds; humans in both roles | Time to recover, who responded, audit and claim quality, comprehension of cause. Falsified if Crew cannot tell nature from sabotage and says it felt unfair |
| Q5 | Does soft station capacity (for example two scales and one shared stamp) create choice or just queues? | Capacity at one station | Harness queue time; playtest watching for idling and for a seat running in place | Queue seconds per seat, deadlock count. Falsified by any seat with no useful alternative job (Moving Out 2 cut rule) |

Across all five, record Smuggler and Crew meaningful actions per seat per minute and the share of Smuggler wins, but treat these as screening numbers, not fun evidence.

## What was not done and limits

- No footage was watched and no game was played; no timestamps exist. Part A comparisons rely on developer text and copy.
- The brief's comparison of a casual co-op and a simulator treating the same loading job is not complete: Overcooked has no loading job, Docked is single-player and its pages give no developer statement on abstraction (FA-17). Needs watched footage and R-OPS-01.
- Overcooked order queue length, timer values and star thresholds, Among Us round length and task tuning rationale, and Goose Goose Duck pacing are not established by any source I could read.
- The Among Us defaults (B9) are community documentation of unknown version.
- Task-bots, idle crew and ghost-task problems are not documented in readable sources (FB-15). Community forums and videos may hold evidence; treat them as leads, not facts.
- Lineage statements are limited to what developers state (A2 influences, B3 origin). Resemblance between games is not claimed as influence.
- Wikipedia and store pages are used for facts they state; none establishes fun or causal effect.

## Suggested next steps (no runtime edits by this packet)

1. Orchestrator: feed FA-01 to FA-03, FB-01 and P-01 to P-04 into the G0b/G0d work; keep one-factor-at-a-time.
2. Add sources A1 to A3, A9, A11, B3, B11 to the source registry as Examined; log the blocked URLs as X.
3. Assign a footage packet for Overcooked 2 and Among Us (sampled early, mid, late ranges) and a Docked watch with R-OPS-01, with timestamps recorded.
4. Obtain the CHI PLAY 2021 Among Us paper through a library route if the owner wants a peer-reviewed communication source.
5. Decide whether the Resistance-style legs idea (P-02) goes into the G0b specification or into a later C-track experiment.
