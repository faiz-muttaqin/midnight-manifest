# Optional voice

The game works with structured evidence sharing and timed voting. Groups can keep a call open in Discord, WhatsApp, Zoom, or Google Meet. The game invite has no call-platform dependency.

## Independent trial

| Stage | Deliverable | Evidence to collect |
| --- | --- | --- |
| External calls | Playtest with the group's usual call app and again with only the game UI | Players can complete a shift and understand the audit in both runs |
| Audit audio experiment | Optional microphone, mute and speaking state. Use audio only and a separate media service. | Reliable browser permission handling and media shutdown at phase end |
| Limited rollout | Server flag enables the mic for selected rooms. Turn the flag off during a session to exercise recovery. | CPU cost, outgoing bandwidth, TURN use, game reconnect, and latency of neighboring services |
| Optional proximity audio | Server-enforced access to the active audio zone | Movement between zones and network changes correctly revoke old audio access |

Existing Pion conferencing architecture can inform WebRTC signaling and forwarding. Evaluate LiveKit as the self-hosted SFU alternative. Use short-lived room tokens and publish audio by opt-in. Keep entitlement and phase checks on the server. When disabled, hide mic controls, skip loading the media client, stop tracks, and revoke media access without interrupting the game room. [LiveKit self-hosting](https://docs.livekit.io/transport/self-hosting/) · [Track subscriptions](https://docs.livekit.io/transport/media/subscribe/)

With eight speakers at 24 kbps each and seven recipients per speaker, payload egress would be about 1.344 Mbps for one room before overhead. Run a dedicated load test with actual participant behavior and TURN ratios before any public trial. [LiveKit benchmarking](https://docs.livekit.io/transport/self-hosting/benchmark/)
