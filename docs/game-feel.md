# Game feel, input and feedback

Status: experimental values, not validated or implemented. Baseline in [world.ts](../src/shared/world.ts): 3.7 units/s, normalized directional mask, axis-separated collision, interaction range 1.55; 50 ms server tick, 100 ms snapshots. Client prediction and smoothing already exist. Keep server authority and shared simulation.

## Tuning matrix

| Parameter | Proposed test |
| --- | --- |
| Max speed | 3.7–4.2 units/s |
| Acceleration | 20–28 units/s² |
| Deceleration | 28–40 units/s² |
| Interaction enter | 1.25–1.5 units |
| Exit hysteresis | +0.15 units (UI only; server still validates) |
| Optional pickup hold | 120–250 ms; compare instant |
| Camera follow lag | 0–80 ms; compare fixed camera |
| Remote interpolation buffer | 80–120 ms; profile network |
| Correction | smooth small errors, snap large errors; tune by trace |

For example, enter at 1.40 and exit at 1.55 to stay within the existing server radius. Do not allow a stale prompt to grant an invalid server interaction. If acceleration is added, shared deterministic step must include velocity and client replay/reconciliation must account for it; keep baseline variant until validated. No physics engine required.

## Controls

Compare fixed D-pad with a floating stick on mobile. Start with 8–12% radial dead zone, capture pointer and normalize drag. Existing wire protocol encodes four digital directions; map stick to 8 directions initially, with angular hysteresis, or explicitly version protocol for analog values only after demonstrating benefit. Keyboard and touch must have equivalent speed and action opportunity. Release on pointerup, pointercancel, lost capture, blur, hidden tab, reconnect and audit. Separate movement and action touches. Retain D-pad mode, keyboard, clear prompts; no accidental page scrolling or global prevention outside play area.

## Feedback

| Action | Immediate local feedback | Server-confirmed outcome |
| --- | --- | --- |
| Pickup | button press / reach pose | crate attaches, small scale overshoot, wood clack |
| Inspect | needle animates / pending | seal icon and short confirmation; mismatch cue neutral to others |
| Load | press / brief prepare pose | crate moves into boat 250–400 ms, cargo count changes once |
| Sabotage | private pending cue | private success plus authorized world trace only |
| Audit | pending request | lantern/bell and explicit text, voting or world audit state |
| Reject | brief non-punitive feedback | reason, restore actionable state |

Do not predict successful cargo delivery, evidence, secret information, votes or results. Use temporary presentation feedback and reconcile with server response; deduplicate events. Avoid disclosing Smuggler by different visible animation. Audio opt-in/unlock via user gesture, volume/mute; optional haptic feature detection and fallback; never depend on vibration or sound. Reduced motion replaces zoom/shake with outlines or opacity; avoid flashing. Use shared character rig with idle/walk/carry/interact animations, consistent foot contact and blend; profile on low-end hardware.

## Verification

Compare time to move, accidental input, interaction rejects, player-reported comfort, correction magnitude, dropped frames and latency under real touch + keyboard, background transitions, jitter/loss and reconnect. Latency literature supports responsiveness in general, not these numerical settings for this game ([sources](research-sources.md)). Implement UI-only polish before changing simulation; add deterministic movement parity tests if shared step changes.

## Task interaction feedback

[Task design review](research/maritime/reports/R-SYS-task-interactions.md) applies local anticipation/reach feedback, server confirmation and non-punitive rejection to new work. Prefer world-first tasks; a compact verification panel must leave world cues visible, be cancellable and offer untimed keyboard/touch alternatives. Never equate more buttons, longer hold or mandatory waiting with more depth. Preserve 44 CSS px, text/shape cues, reduced motion and no client-predicted secret outcome.
