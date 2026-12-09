# Game UI/UX — world first

Status: largely implemented in the December 2026 alpha (world-first HUD, role reveal, evidence and audit sheets, reconnect overlay, settings, joystick, full screen and landscape on phones). Current behaviour is in [product.md](product.md#controls-and-display). The [December review](review-2026-12-09.md) added the round story on results, edge labels for stations out of view, a follow camera for short landscape phones, and a one-tap Start for the host. Still proposals: remappable controls, sound settings, quick claims and client-side telemetry. Keep world visible while reducing attention shifts.

## Screen flow and states

| Screen | Primary action | Required information / states |
| --- | --- | --- |
| Landing / invite | Join or create | Room code, name, round size, practice; connecting/error/expired |
| Lobby | Ready / start (host) | Seats, ready/offline state, share link, host, map loading progress if applicable |
| Practice | Move, pick up, inspect, load | One step at a time, keyboard/touch hint, retry, exit |
| Role reveal | Begin | Private role icon, one sentence goal, two verbs; dismissible and reopenable |
| Shift | Contextual use | Clock, cargo, next objective, role access, evidence count, connection |
| Evidence | Share / inspect | Private clue vs player claim vs verified record, source/time, empty state |
| Audit | Vote / inspect | Evidence, cost, remaining time, vote acknowledgement and result |
| Results | Rematch or leave | Winning reason, Smuggler reveal, recorded contributions, no fabricated awards |
| Reconnect | Resume or return | Last state dimmed, input blocked, retry/expiry; fresh authoritative state on recovery |
| Settings | Apply | Input scheme, sound, motion, legibility, privacy; accessible keyboard navigation |

Role reveal experiment: 2–3 seconds, skippable; don't expose private information through public markers. Keep role accessible throughout. Newcomer hints fade once successful but can be reopened.

## Layout wireframes (schematic, not production visuals)

Desktop:
```text
+------------------------------------------------------+
| Cargo 2/3          03:41       Role  Settings  Link  |
|                                                      |
|                 PLAYABLE WORLD                       |
|  Crate △                          East Pier CLOSED  |
|                                    [Evidence 2]      |
|                                                      |
| Inspect next crate                  [E] INSPECT      |
+------------------------------------------------------+
```

Phone landscape:
```text
+------------------------------------------------------+
| Cargo ●●○    03:41                         Menu      |
|                   PLAYABLE WORLD                     |
|                                                      |
|  ( Move )                               ( USE )      |
|                                         ( Share )    |
|  Inspect crate                         Evidence 2    |
+------------------------------------------------------+
```

Phone portrait: experiment with world occupying roughly 65–75% of available height, bottom interaction tray in thumb reach, evidence/objectives/settings as sheets. Do not shrink gameplay to fit the desktop panel. Test orientation changes and notches; never require fullscreen or landscape to join. Reserve space for browser chrome; use dynamic viewport units with fallback and CSS env(safe-area-inset-*). Prefer large pointer targets (48–56 CSS px primary) and controls on opposite sides for simultaneous move/use. Preserve D-pad alternative and desktop WASD/arrows + E.

## Components and behavior

- HUD: persistent time/cargo and small private role affordance; actionable notifications limited to priority. Use tabular digits. No constant large text panel.
- ContextAction: icon + verb (Pick up, Inspect, Load, Drop, Swap seal for authorized Smuggler only). Use one prominent action; show an understandable unavailable reason where needed. Prevent repeated sends while pending. Pending/confirmed/rejected are distinct, with immediate local press feedback.
- EvidenceChip: distinguish private finding, shared player claim, verified system record by text and symbol/border. Timeline shows crate symbol, station and time window. Never present an unverified claim as fact.
- AuditSheet: clearly state cost before voting; buttons for available choices, selected/submitting/voted/closed state, accessible status message; restore focus on dismiss.
- ReconnectOverlay: dim last world render and suspend interactions, announce status without spamming, restore current server phase and role; expiry returns to lobby with reason.
- Settings: keyboard focus and remappable controls as feasible, touch modes, sound off, reduced motion, high-legibility options. Respect OS preference; no audio-only cues.
- Lobby/result: recognizable character icons, copy feedback, clear rematch and leave actions. No forced countdown into rematch.

## Engineering pattern

Use DOM/React for buttons, forms, sheets, evidence, text, focus, localization, settings. Use Three.js for world, props, avatar animation, spatial markers and effects. Keep per-frame transforms outside React state; only publish UI state at meaningful change or bounded rate. CSS handles simple transitions and press feedback; consider Motion for complex orchestration only if useful, with reduced-motion policy. Do not put semantic menu text into a canvas texture.

Example CSS (proposal):
```css
.game-hud {
  position: absolute;
  inset: 0;
  padding: max(12px, env(safe-area-inset-top))
    max(12px, env(safe-area-inset-right))
    max(12px, env(safe-area-inset-bottom))
    max(12px, env(safe-area-inset-left));
  pointer-events: none;
}
.game-hud button { pointer-events: auto; min-width: 48px; min-height: 48px; }
.game-hud button:focus-visible { outline: 3px solid var(--accent-amber); outline-offset: 3px; }
@media (prefers-reduced-motion: reduce) {
  .role-reveal, .result-reveal { animation: none; }
}
```

Use pointer capture on movement, independent pointer IDs for movement/action, cancel on blur/background/phase change. Test keyboard-only UI, focus restoration, safe areas, 320–430 CSS px portrait widths, landscape, tablet and desktop, text zoom and longer Indonesian/English labels. Check that overlay controls do not intercept unrelated world interaction. See [game feel](game-feel.md) and [playtesting](playtesting.md).

## Stage-two UX proposals

[Advanced gameplay plan](advanced-gameplay-plan.md) introduces a server-synchronized role_intro candidate: Skip dismisses art only; all clients and bots wait for shared start, countdown and controls reflect authoritative phase. Role remains reopenable. Dynamic cargo HUD and goal text must reflect actual target and distinct IDs in workload variants. Structured claim composer should use small menus of known players/places, author attribution, send confirmation, rate-limit feedback, mute and clear visual/text distinction from facts; never imply that accepted claims are verified. Harbor Office candidate needs an understandable progress/cancel state and partial log, with no forced global overlay. Preserve current UI baseline and test on real mobile screens, sound off, keyboard/touch and reduced motion.

## Stage-three meeting and camera UX

[Meeting spec](meeting-camera-research.md#ux-and-bot-participation): a full-screen discussion sheet while movement is frozen, evidence facts distinct from authored claims, roster, protected countdown, quick claim composer and optional private-room plain text above the virtual keyboard; separate voting with own confirmation and result. Desktop/landscape split facts and conversation; narrow portrait collapsible facts and sticky timer/composer. Test IME, visualViewport/dynamic height, safe areas, Android/iPhone actual keyboards, 44 CSS px, mute, accessible focus and reduced motion. Start with 45s protected discussion, 15s voting, 2s result; compare 30s and conditional 60s separately, including text on/off at matched duration. For camera use current wide/portrait/short-landscape behavior as controls; test fixed-orientation bounded follow, dead zone and static edge labels, no rotation or live hidden actor indicators. See [camera candidate](meeting-camera-research.md#camera-candidate). No visibility promises from rendering alone.

Owner visual direction: natural full-viewport elevated third-person 3/4 view, no drawn square vision boundary. Keep camera orientation stable; bounded follow and soft visibility transitions separate from server authorization. Compare mild perspective only after orthographic follow. F0 improves existing procedural 3D avatar front/side/back, yaw and held-crate pose at real play zoom, including reduced motion. See [natural viewpoint](meeting-camera-research.md#natural-viewpoint-and-directional-character-readability-owner-feedback).
