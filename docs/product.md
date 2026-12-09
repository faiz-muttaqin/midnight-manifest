# Product and gameplay

## Audience

The first audience is friends and coworkers across Southeast Asia who can spare a short break. The invite link opens the game directly in a browser. Use simple English across the UI, with text that leaves room for future translations. Include groups in at least two ASEAN markets in early playtests. Once the private-room flow is understood, test it with families and school groups on their usual devices and connections. Treat those audiences as separate recruitment groups and learn what each understands unaided. [GSMA Mobile Economy Asia Pacific](https://www.gsma.com/solutions-and-impact/connectivity-for-good/mobile-economy/asiapacific/)

## Round rules

| Stage | Rule |
| --- | --- |
| Invite | Hosts create a private room and share a link or a six-character code. Players pick preset names and mark themselves ready. The default room holds 4–8 players. |
| Roles | The server assigns one **Smuggler** and makes everyone else **Crew**. Each player sees their own role. |
| Cargo | Crew needs to deliver three verified crates. Fetch a crate at the Warehouse, inspect it at the Weighhouse, and load it at either open pier. Each player can hold one crate. The six-minute departure clock includes audit time. |
| Sabotage | The Smuggler can carry crates to a stamp table at either pier and change two seals per round. Each change enters the server's pier log. Carrying time is limited and an overdue crate returns to the Warehouse. |
| Evidence | The first inspection of a mismatched crate records a private clue. The player can share the clue and inspect again to replace the seal. Any player may call one audit once evidence is shared. |
| Audit | Players have up to 25 seconds to vote for East or West Pier. A majority of votes between the two choices opens that pier's server log and closes the pier for 20 seconds. A tie or no votes leaves both piers open. The departure clock keeps running. |
| Results | Crew wins if the three crates are aboard before departure. The Smuggler wins when time runs out earlier. Results show the winner, cargo delivered, the revealed Smuggler, and the viewer's recorded contributions. The host can start a rematch. |

The server validates proximity, crate ownership, phase, and the current role before applying an action. A disconnected player can reclaim their seat within 30 seconds. When a player leaves for good during a shift, their held crate returns to the Warehouse. A lobby host can leave and the remaining players can continue with the new host.

## Screens and onboarding

| Screen | Player sees | Player does |
| --- | --- | --- |
| Landing | The market, the length of a round, and what is at stake | Creates or joins a room, or starts solo practice |
| Lobby | Room code, share link, ready list, and start conditions | Shares the link, marks ready, and starts when the crew is ready |
| Practice | A single crate and a clear next step | Moves to the crate, carries it to the Weighhouse, and inspects its seal |
| Shift | Private role, departure time, cargo progress, and a contextual action | Moves, handles cargo, shares a finding, or calls the audit |
| Audit | Shared evidence and a choice between two piers | Votes and waits for the result |
| Results | Winner, cause, actual contributions, and the Smuggler reveal | Plays again with the same group or leaves |

Practice teaches the first action through interaction. The in-round objective stays visible at the map. Keep control prompts contextual and available in both keyboard and touch layouts. If a device loses connectivity, use a clear reconnection state and restore the player's server state once it returns. The [storyboard](../storyboard/index.html) separately explores a shape-matching onboarding prompt and two scripted result branches. [Onboarding for Games](https://developer.apple.com/app-store/onboarding-for-games/)

## Visual direction and recognition

Lantern Market uses deep teal water, warm timber and amber lamps. Stations have distinct positions, names and shapes. Seals use text and shapes. Crew results use jade and gold. Smuggler results use plum and gold. Both outcomes name the winner and explain why. Personal recognition comes from contributions the server recorded, such as crates loaded or findings shared. Result motion respects the browser's reduced motion preference.

Keep the important controls at least 44 × 44 CSS pixels, show clear focus states, and test low-light and color-vision use. Core actions and results work without audio. [WCAG target size](https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum.html) · [Reduced motion](https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/At-rules/@media/prefers-reduced-motion)

## Playtest

Run groups through an unaided join, first inspection, full round, and rematch. Test mobile touch and desktop keyboard controls on Wi-Fi and mobile data. Compare solo practice with prompts encountered directly in a live game. Ask players to explain their objective, a seal mismatch, and why the winning side won.

Initial iteration targets are 80% of new players completing an inspection within one minute of getting control, and 80% explaining the result in one sentence. Record time to ready, reports of confusing controls, whether anyone left before results, and whether the group chose a rematch. Start with private invites, preset names and structured evidence sharing. Evaluate moderation needs before introducing broader social features.

## Next iteration proposals

See [gameplay design](gameplay-design.md), [UI/UX](game-ui-ux.md), [level design](level-design.md) and [playtesting](playtesting.md) for research-driven experiments. These do not replace the current round rules until validated and implemented. Preserve no elimination, private invites and optional voice while testing participation and deduction.
