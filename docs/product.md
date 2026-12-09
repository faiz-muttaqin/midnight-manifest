# Product and gameplay

## Audience

The first audience is friends and coworkers across Southeast Asia who can spare a short break. The invite link opens the game directly in a browser. Use simple English across the UI, with text that leaves room for future translations. Include groups in at least two ASEAN markets in early playtests. Once the private-room flow is understood, test it with families and school groups on their usual devices and connections. Treat those audiences as separate recruitment groups and learn what each understands unaided. [GSMA Mobile Economy Asia Pacific](https://www.gsma.com/solutions-and-impact/connectivity-for-good/mobile-economy/asiapacific/)

## Round rules

| Stage | Rule |
| --- | --- |
| Invite | Hosts create a private room and share a link or a six-character code. Players type a display name and mark themselves ready. The host's **Start shift** counts as their own Ready. A shift needs at least four occupied seats by default, up to eight. Bots fill empty seats for a solo host by default. When another human joins, automatic fill turns off unless the host has chosen a setting. |
| Roles | The server assigns one **Smuggler** and makes everyone else **Crew**. Each player sees their own role during a shared 3-second intro. Nobody can move or act during the intro, and the departure clock and bots start for every seat when it ends. Skip only hides the role card. |
| Cargo | Crew needs to deliver three verified crates. Fetch a crate at the Warehouse, inspect it at the Weighhouse, and load it at either open pier. Each player can hold one crate for 24 seconds. A crate that runs out of carry time returns to the Warehouse. A player who sets a crate down, or whose crate ran out of time, waits 12 seconds before taking that same crate again. The six-minute departure clock includes audit time. |
| Sabotage | The Smuggler can carry crates to a stamp table at either pier and change two seals per round. Each change enters the server's pier log. Carrying time is limited and an overdue crate returns to the Warehouse. The lobby also offers a station jam experiment, described below. |
| Evidence | The first inspection of a mismatched crate records a private clue. The player can share the clue and inspect again to replace the seal. Any player may call one audit once evidence is shared. |
| Audit | Players have up to 25 seconds to vote for East or West Pier. A majority of votes between the two choices opens that pier's server log and closes the pier for 20 seconds. A tie or no votes leaves both piers open. The departure clock keeps running. |
| Results | Crew wins if the three crates are aboard before departure. The Smuggler wins when time runs out earlier. Results show the winner, cargo delivered, the revealed Smuggler, the viewer's recorded contributions, and a timed story of the round: seal swaps, findings, shared evidence, audits, loads and carry timeouts. The story stays on the server until results. The host can start a rematch. |

The server validates proximity, crate ownership, phase, and the current role before applying an action. A disconnected player can reclaim their seat within 30 seconds. When a player leaves for good during a shift, their held crate returns to the Warehouse. A lobby host can leave and the remaining players can continue with the new host.

Names allow 2–20 characters, including letters and marks from supported writing systems, numbers, spaces, and simple punctuation. Duplicate names get a numeric suffix. The seat's shirt and name tag use the same color and the seat has its own portrait and headwear. Bot seats are labelled in the lobby and on the map. A bot Smuggler is labelled on the results screen.

A room starts with **Canal market**, which has a bigger footprint, two crossings around a canal, and cargo stations further apart. The host can choose **Compact market** in the lobby for comparison. Changing layout resets human ready states. The layout stays fixed during an active shift. Both layouts share the same cargo, sabotage, audit and time limits.

The host can choose the **Cargo** profile in the lobby. **Standard** (the default) needs three crates. **Scaled** is an experiment that needs one crate per seat, at least three and at most eight. Its extra crates wait in a second row at the Warehouse. Seal shapes repeat, so crates are told apart by number. The HUD, role card and results show the actual count. Changing the profile resets human ready states, and it stays fixed through the shift and rematch.

The host can choose the **Jobs** in the lobby. With **Standard** (the default), crates load at a pier straight away. **Pier prep** is an experiment in one optional dependency:

- Loading at an unprepared pier takes 3 seconds at the pier.
- Any player with empty hands, in either role, can spend 3 seconds preparing an open pier. That pier then loads instantly for 40 seconds.
- Leaving the pier, losing the crate, or the pier closing stops a timed job.
- An audit or meeting cancels running jobs.
- A paused meeting (M2) also pauses the preparation time.
- No action requires a second player.
- Bots with nothing to carry prepare the nearest open pier. When carrying, they pick the pier with the lower expected walk-plus-load time.

The HUD shows prepared piers with a countdown, and the round story records each preparation.

The host can choose **Cargo arrival** and **Orders** in the lobby, two independent experiments from the [G0 pacing report](g0-pacing-report.md). **All at start** and **Any pier** are the defaults. With **Waves**, the shift's crates reach the Warehouse in three waves, at 0:00, 1:20 and 2:40 after the intro. The HUD shows a countdown to the next wave and everyone gets a notice on arrival. A crate that has not arrived cannot be taken, and the Crew win needs every crate loaded. A paused meeting (M2) pauses the countdown. With **Manifest orders**, each crate is ordered to West or East Pier, shown as an arrow and text on the held crate, on the crate and in the objective. The other pier refuses it and says why. Both settings reset human ready states and stay fixed through the shift and rematch. Bots follow orders, ignore cargo that has not arrived, and leave a free crate to a human who is nearer and walking towards it.

The host can choose **Harbour events** in the lobby, the P6 experiment from [R-OPS-01](research/maritime/reports/R-OPS-01.md). **None** is the default. With **Tide window**, the server picks one pier and one start time per shift, between 0:30 and 2:00 after the intro, and the choice stays hidden until the warning. A tide gauge banner warns 20 seconds ahead with an icon, the pier name and a countdown, everyone gets a notice (and a short vibration where the browser supports it, unless motion is reduced), and a faint water sheet with wave lines marks the pier on the map. Then that pier closes for 15 seconds through the same closure state as the pier audit: loading and preparing there are refused, timed jobs there stop, and the banner counts down to the automatic reopening. The pier takes crates as normal during the warning. Crates in hand stay valid, and carry time stands still while the tide holds the pier shut, so the closure never costs a crate. The closure waits for any audit closure to end, and an audit that closes a pier meanwhile ends the tide window early. A paused meeting (M2) holds the schedule. The event is public and server-owned: no seat can trigger, delay or cancel it, and both roles see the same warning. The round story logs "The tide closed a pier" and "reopened" with timestamps, with no seat credited. Bots use the same view and the same closed-pier handling as before: an unordered crate goes to the open pier, a crate ordered to the closed pier waits for it. The setting resets human ready states and stays fixed through the shift and rematch. Protocol version is 14.

The host can also choose the **Weighhouse**. **Standard** (the default) inspects a crate instantly, and any number of seats can inspect at once. **Shared scale** is an experiment from the [G0 pacing report](g0-pacing-report.md): the scale serves one crate at a time and an inspection takes 2 seconds. The HUD shows who is using the scale, the time left and how many seats wait. Seats wait for a free scale and the scale frees itself when the inspection ends or the seat leaves, disconnects or is caught in an audit or meeting. Inspection results, findings and evidence are exactly as before, and nothing changes about what can be loaded or how anyone wins. Bots wait beside a busy scale. A third **Weighhouse** value, **Shared scale, quick or full check** (experiment B2), adds two kinds of check at the scale. A quick check takes 1 second and lets the crate load without verifying its seal. A full check takes 3 seconds and verifies it as the Standard inspection does. A public log shows each check and who made it. A swapped crate loaded after only a quick check is smuggled aboard: the Crew cannot win while one is aboard, and the Smuggler wins if the ship leaves with one. A quick-checked crate aboard is grounds to call an audit or meeting without shared evidence, and when the closed pier's seal log shows the swap, the smuggled crate is recalled to the Warehouse to be checked and loaded again. This changes how the Smuggler can win and needs the owner's decision before any default change; the contract is in the [G0 pacing report](g0-pacing-report.md#pr-b2-quick-or-full-check-with-a-consequence-rule-experiment-card-p3-step-2-owner-decision-required). Changing the setting resets human ready states and it stays fixed through the shift and rematch.

The host can choose the **Sabotage** in the lobby. **Seal swaps** (the default) is the rule in the table above. **Swaps and station jam** is an experiment (E2) with one alternate sabotage. The Smuggler has a budget of 4 points: a swap costs 2 and a jam costs 1, so two swaps is still possible. Changing the option resets human ready states, and it stays fixed through the shift and rematch.

- A jam is a 2-second job at the Weighhouse scale or at either pier, with empty hands. The station then refuses its action (weighing, loading or preparing) for 20 seconds. A load in progress at a jammed pier stops. Stamp tables cannot be jammed.
- Any player, in either role and with or without a crate in hand, can repair a jammed station in 3 seconds. Repairing clears the jam at once. Leaving the station stops the repair.
- After each jam the Smuggler waits 25 seconds before the next one. A station that is already jammed, or a pier that an audit closed, cannot be jammed. Together with the budget this means a station cannot be held for the whole shift.
- A jam is public. The world shows a cross at the station, the station label says "jammed", and the HUD shows text, a wrench symbol and a countdown. Nothing says who did it. Jam and repair are the same kind of private timed job, and there is no new animation.
- An audit or meeting that closes a pier also reads the station log: the jam windows at that pier and at the Weighhouse, for example "jammed 1:10 to 1:30", never who. The other pier's log stays hidden. The results story names the seat.
- A paused meeting (M2) also pauses jam time and the cooldown.
- Bots: the Smuggler bot jams the nearest station when no other seat is within 6 units of it, and gives up on a watched station after 6 seconds. Crew bots repair a jammed station that blocks them, or the nearest jam when they have nothing else to do. Reaction times are unchanged.
- With **Pier prep**, an unprepared pier offers Prepare to an empty-handed player, so a Smuggler cannot jam that pier until it is prepared. This combination is not an evaluated profile.

Protocol version 13 adds `sabotage`, `jammedMs`, `me.jamCooldownMs`, the `jam` and `repair` interactions, and `station` on `me.job` and on the round story.

Protocol version 14 adds `harbour` and `tide` to the room view and the `tide` and `reopened` story kinds (P6).

The host can choose the **Shift**. **Standard** (the default) ends the shift the moment the last crate is loaded. **Port shift** is an experiment, a preset from the [G0 pacing report](g0-pacing-report.md#step-1g-the-port-shift-profile-experiment-owner-decision-required): choosing it sets manifest orders, the shared scale with quick or full checks and a Harbor Meeting with the clock paused, and choosing Standard puts every option back to its default. In a Port shift the round runs to the six-minute departure. Orders keep arriving at the Warehouse (each is ordered to one pier), a loaded order is replaced by the next, and the Crew needs a quota of verified orders by departure, shown in the HUD as "Orders served / quota". A smuggled crate aboard counts for nothing and costs three more orders, so the Smuggler wins by getting smuggled crates aboard or by making the Crew miss the quota. One meeting per round may be called once a quick-checked order is aboard; the audit recalls every smuggled crate aboard whatever the vote decided. Crew bots call that meeting in the last 90 seconds. The Weighhouse runs two checks at once in a Port shift, a crate's carry time stands still while its carrier waits at or is being checked at the scale, and the Orders counter shows pace against the quota as a symbol and text. This changes how both roles win and needs the owner's decision before any default change.

The host can choose the **Investigation** in the lobby. **Pier audit** (M0, the default) is the 25-second vote above. **Harbor Meeting** is an experiment. Once evidence is shared, any seat can call one meeting per round instead of the audit. Everyone stops for a 45-second discussion, then a 15-second East or West vote, then a 2-second result. Voting ends early once every connected seat has voted. Disconnected seats abstain. Only the number of ballots is shown until the result. Ties and no votes keep both piers open. The winning pier's log opens and the pier closes for 20 seconds when work resumes from the same positions. With **clock keeps running** (M1), the departure clock runs and the meeting must fit before departure. With **clock paused** (M2), departure, carry time and pickup holds all pause and resume once. During discussion and voting, players can send **quick claims** picked from menus. The claims are: I was at a place, I saw a player near a place, a crate looked wrong, need a witness at a place, and I suspect a player. They name only seats, static places and this shift's crates. The server sets the author and checks the shape, never the truth. Claims are labelled as unverified and kept apart from shared evidence. Each seat gets a burst of 3, then one every 1.25 seconds, up to 20 per meeting. The meeting shows the last 50 claims and clears them when work resumes. Any player can mute another seat's claims on their own device. Free text is not available. Bots do not send claims. Changing the setting resets human ready states, and it stays fixed through the shift and rematch.

The host can set bot difficulty to Easy, Normal or Hard in the lobby. Difficulty changes how long bots wait before actions and votes. It applies equally to both roles. Changing it resets human ready states and the selected level stays fixed through the shift and rematch.

## Screens and onboarding

| Screen | Player sees | Player does |
| --- | --- | --- |
| Landing | The market, the length of a round, and what is at stake | Creates or joins a room, or starts solo practice |
| Lobby | Room code, share link, map layout, colored roster and start conditions | Shares the link, marks ready, and starts when the crew is ready. The host can change layout and bot fill. |
| Practice | A single crate and a clear next step | Moves to the crate, carries it to the Weighhouse, and inspects its seal |
| Shift | Private role, departure time, cargo progress, and a contextual action | Moves, handles cargo, shares a finding, or calls the audit |
| Audit | Shared evidence and a choice between two piers | Votes and waits for the result |
| Results | Winner, cause, actual contributions, and the Smuggler reveal | Plays again with the same group or leaves |

Practice teaches the first action through interaction. The in-round objective stays visible at the map. Keep control prompts contextual and available in both keyboard and touch layouts. If a device loses connectivity, use a clear reconnection state and restore the player's server state once it returns. The [storyboard](../storyboard/index.html) separately explores a shape-matching onboarding prompt and two scripted result branches. [Onboarding for Games](https://developer.apple.com/app-store/onboarding-for-games/)

## Controls and display

| Input | Behaviour |
| --- | --- |
| Keyboard | WASD or arrow keys move, **E** uses the highlighted action. Always active on every device. Key hints show on desktop, and on touch devices once a key has been pressed. |
| Touch | Drag anywhere in the lower-left area for a floating joystick (eight directions), or pick a D-pad in Settings. The large action button sits on the right with the Evidence button. |
| Touch and keyboard together | Both work at the same time, for example an Android tablet with a keyboard or a touchscreen laptop. Touch controls show whenever the device has touch input or after the first touch. |
| Full screen and landscape | On phones and tablets, tapping **Ready**, **Start shift** or **Try solo practice** switches to full screen and locks landscape where the browser allows it (Android Chrome). Browsers only allow this after a tap, so it never happens on page load. A HUD button toggles full screen, and leaving a room or practice exits it. |
| iPhone | iPhone browsers do not allow full screen or orientation lock for web pages, so the game stays playable in portrait and shows a dismissible hint to turn the phone sideways. Confirm on a real device before relying on this. |

The map fills the screen and the HUD sits on top of it. A station out of view keeps its label at the screen edge with an arrow. On short landscape screens with buttons over the map, the camera zooms in and follows the player so the player stays clear of the top bar and the buttons. In portrait, the controls tray sits under the map. In landscape, it overlays the bottom edge with movement on the left and actions on the right. Narrow screens zoom in and follow the player sideways so crates and seals stay readable.

Settings are saved on the device: Motion (match device, reduce, full), Touch controls (joystick or D-pad), Text size (default or large), and Full screen when playing (on or off).

## Visual direction and recognition

Lantern Market uses deep teal water, warm timber and amber lamps. Stations have distinct positions, names and shapes. Each seat has its own shirt colour, skin tone and headwear shape (straw hat, headscarf, cap, hair bun, bucket hat, headband, beanie or sun hat), shown on the 3D character and the lobby portrait, so players are told apart without relying on colour. Looks depend only on the seat and never reveal a role. Seals use text and shapes. Crew results use jade and gold. Smuggler results use plum and gold. Both outcomes name the winner and explain why. Personal recognition comes from contributions the server recorded, such as crates loaded or findings shared. Result motion respects the browser's reduced motion preference.

Keep the important controls at least 44 × 44 CSS pixels, show clear focus states, and test low-light and color-vision use. Core actions and results work without audio. [WCAG target size](https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum.html) · [Reduced motion](https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/At-rules/@media/prefers-reduced-motion)

## Playtest

Run groups through an unaided join, first inspection, full round, and rematch. Test mobile touch and desktop keyboard controls on Wi-Fi and mobile data. Compare solo practice with prompts encountered directly in a live game. Ask players to explain their objective, a seal mismatch, and why the winning side won.

Initial iteration targets are 80% of new players completing an inspection within one minute of getting control, and 80% explaining the result in one sentence. Record time to ready, reports of confusing controls, whether anyone left before results, and whether the group chose a rematch. Compare both layouts and track bot-assisted sessions separately. Evaluate moderation needs before introducing broader social features.

## Next iteration proposals

See [gameplay design](gameplay-design.md), [UI/UX](game-ui-ux.md), [level design](level-design.md) and [playtesting](playtesting.md) for research-driven experiments. These do not replace the current round rules until validated and implemented. Preserve no elimination, private invites and optional voice while testing participation and deduction.

The [stage-three meeting and camera proposal](meeting-camera-research.md) adds an experimental Harbor Meeting, optional private-room text, bounded follow camera and server-authorized visibility to the roadmap. Of these, only the Harbor Meeting phase (C0a) is playable, as a lobby option described under [Round rules](#round-rules). The default remains the pier audit. Keep current playable controls and no elimination until an implementation PR updates this contract.
