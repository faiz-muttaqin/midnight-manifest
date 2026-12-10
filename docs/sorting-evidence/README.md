# Sorting stall experiment

The host selects **Jobs → Sorting stall** in the lobby. An empty-handed player can open **Sort orders** near the west stamp table and choose a tray matching the shipping label. The server validates the destination, current task ID, position, phase and pier state. A successful match prepares that pier for 40 seconds. Loading there is instant during that window. Players and bots can still prepare piers directly.

This first experiment matches destination labels. Its orders are independent of the physical crates on the dock. The wider plan for receiving, moving and sorting real cargo is in [harbor task variety](../harbor-task-variety.md).

| Fixture | Screen |
| --- | --- |
| Compact · four seats · 1280 × 800 | [Sorting panel](sort-compact-1280.jpg) |
| Canal · eight seats · 740 × 360 | [Sorting panel](sort-canals-740.jpg) |

Captures use the live browser against an isolated loopback server. Desktop uses keyboard and mouse. The emulated phone uses touch for the wrong tray and keyboard for the correct tray. The snapshots were captured in headless Chromium 158 with the Standard camera, reduced motion and fullscreen off. Artwork is the existing scene and original HTML/CSS in this change. The mobile screenshot is captured at CSS size. [SHA-256 checksums](SHA256SUMS) cover the images.

The server test covers a wrong label, range, empty hands, unavailable pier, stale task and another seat's duplicate submission. Normal gameplay and the bot parity suite use the unchanged default mode. The sorting panel uses two 68 px minimum-height buttons and a text label as well as arrows. Real phone testing and human playtests remain open.

An earlier V0 sample on this machine, with the panel closed and eight human seats in Canal, recorded 191 peak draw calls and 18,946 peak triangles over 55 frames. The four-seat Compact run recorded 167 calls and 13,810 triangles over 47 frames. These are short software-rendered samples under server-test load, with different map and player configurations. They describe the captured scenes and do not establish a performance delta or physical-device frame rate. The sorting UI is HTML/CSS and adds no 3D geometry.

Four-seat Compact and eight-seat Canal browser runs completed the wrong-tray retry and a valid server-accepted selection. A second seat reconnected and received the current sorting task in each room. Server tests passed 120 cases, 12 related client tests passed, and the existing 5,184-round parity suite returned `b8c6de4f`.
