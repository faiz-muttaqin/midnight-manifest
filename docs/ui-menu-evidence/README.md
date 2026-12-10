# Lobby and in-app menus

The lobby groups the frequently used shift, map and job controls above the additional rules. Its invitation card uses the existing original harbor illustration. Menus are rendered by the application in the lobby and meeting claims, with keyboard navigation, Escape, disabled states and touch-sized options. Server-owned choices and game rules are unchanged.

| View | Before | After |
| --- | --- | --- |
| Desktop 1280 × 800 | [Lobby](lobby-before-desktop.jpg) | [Lobby](lobby-after-desktop.jpg) |
| Portrait 390 × 844 | [Lobby](lobby-before-portrait.jpg) | [Lobby](lobby-after-portrait.jpg) |
| Landscape 740 × 360 | | [Open menu](menu-landscape.jpg) |

Captured from loopback rooms in Chromium with synthetic player names. Portrait and landscape were emulated. The existing [floating market illustration](../../storyboard/assets/floating-market.webp) is reused, with its provenance in the [art README](../../src/client/assets/art/README.md). Screenshots are JPEG evidence only, outside runtime assets. [SHA-256 checksums](SHA256SUMS) cover them.

Browser checks exercised all 11 lobby menus at each viewport, keyboard opening and selection, Escape, touch selection of Sorting stall, and starting a shift. A separate meeting component check exercised player, place and crate choices, claim submission and Escape inside a modal. Real screen-reader and physical-device checks remain open.
