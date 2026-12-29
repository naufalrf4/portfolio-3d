# Playable portfolio verification · 29 December 2026 WIB

[Portfolio](https://3d.naufalrf.net) · [Performance baseline](https://github.com/naufalrf4/portfolio-3d/commit/9ee12cb2d658f97a4bdf056cd9a0197091cf9624) · [Architecture](ARCHITECTURE.md) · [Operations](OPERATIONS.md)

The 3D app runs on its own Astro build and Pages Worker. The main portfolio keeps its own deployment. The screenshots use the local game, public content from read-only Admin responses and the offline snapshot. Visitor notes, accounts and CV pages are test fixtures. The literal HTML in the test note checks that messages render as plain text.

## Walkthrough

| Area | What to check |
| --- | --- |
| [Tour](review/tour-390.png), [desktop](review/home-1440.png) and [phone](review/home-390.png) | Start with any pilot, replay the tour or skip straight to the room. |
| [Welcome](review/welcome-390.png), [pilot selection](review/hud-390.png) and [landscape](review/landscape.png) | The pilot selects the route animation. The universe label stays clear of the controls, including after a previous pilot waves or uses a skill. Portrait stays available. |
| [Graphics](review/graphics-390.png), [map](review/map-390.png) and [radio](review/radio-390.png) | Change quality, choose a destination, or adjust the audio without leaving the scene. |
| [Portfolio](review/overview-390.png) and [highlights](review/highlights-390.png) | The overview uses the same featured projects, latest experience, awards and articles as the full readers. |
| [About](review/about-390.png), [journey](review/journey-390.png), [expertise](review/expertise-390.png) and [tools](review/tools-390.png) | Open each workflow, browse tool groups and scroll to the separate [Work with me](review/with-me-390.png) section. |
| [Services](review/services-390.png), [speaking and mentoring](review/mentoring-390.png) and [contact choices](review/cta-390.png) | Read the scope of each service. Send a brief opens Contact and Book a call opens the calendar. |
| [Work](review/work-390.png) and [archive](review/grid-1440.png) | Browse projects only. [Achievements](review/awards-390.png) and [articles](review/publications-390.png) list the newest dated entries first. |
| [Guestbook on desktop](review/hologram-1440.png) and [phone](review/hologram-390.png) | Read the rotating wall, pause, select a note or open the full list. |
| [Google sign-in](review/signin-390.png), [small landscape](review/anonymous-568.png) and [composer](review/composer-390.png) | Public posting requires a verified identity and a fresh challenge. [Anonymous Message](review/anon-390.png) stays private and separate. |
| [CV](review/cv-390.png) | Read, fit, zoom, pan and turn pages. Screen readers get a page description. The viewer has no separate text mode or raw PDF link. |
| [Computer](review/computer-390.png) and [arcade](review/playground-390.png) | Choose [Packet Rush](review/rush-go-390.png), [Echo Grid](review/echo-390.png), [Circuit Flip](review/circuit-390.png) or [Skyline Sprint](review/sprint-390.png). Practice stays local. Each run ends after eight rounds or three lost lives. |

## Automated and manual checks

Use the [verification commands](../README.md#verify) from the 3D repository. The browser suites target a read-only loopback preview. The Worker journeys intercept the network and supply synthetic identities and challenge responses.

- Node 22.23.4 and Bun 1.4.5 each passed 243 unit tests. Formatting, six edge checks and all transfer budgets passed. Astro generated 43 HTML routes. Astro check reported zero errors, zero warnings and one async conversion hint.
- [Mouse look](review/mouse-look.png) works on entry, during the walk to About and after closing a reader, map or guide. Chromium turned the camera without a click after a tab change that outlasted user activation and when the browser denied pointer lock. Escape and Tab kept the [cursor free](review/free-cursor.png) until the player chose L.
- On four of 14 starts in headless Chromium, the browser alternated a large displacement with its inverse and the camera returned to its starting angle. A regression replays that event sequence. After the fix, mouse movement changed the heading on all 32 starts across Chrome and its headless shell. Eight starts used 4× CPU slowdown and eight denied pointer lock.
- On touch, 12 of 12 taps on the computer's Publications screen sent the subsequent click to a different element before the fix. All 12 clicks now stayed on the canvas. The three terminals opened Publications, Playground and Chat without an extra navigation.
- The isolated Worker journeys cover 17 visits and 22 privacy checks per viewport at 1280 × 800 and 390 × 844. They exercise Google callback exchange, guestbook, sign-out, contact, booking conflict recovery, chat confirmation, private messages, ranked play and an article with a summary. Each run tests an in-flight scoreboard, a rejected proof, eight ranked Circuit rounds with a lost response and a ranked Sprint round.
- A live article summary exposed a 3 px overrun inside the column. The offline archive used direct links and missed this case. The new fixture failed on the previous build. Chromium 149 and 159 checked the corrected chevron with the summary open and closed at eight sizes from 320 to 1440 px.
- Chromium 159 passed 6,263 interaction assertions at 1440 × 900, 1280 × 800, 768 × 1024, 390 × 844, 360 × 800, 844 × 390 and 320 × 640. Tests also covered 34 direct entries, seven fallback cases and eight fullscreen scenarios. Direct readers kept Three.js unloaded.
- The arcade passed dedicated checks at four viewports, with rotation and pause recovery on phones. At 360 px the result used to shift End run by 77 px and a fast tap could disappear. The reader now holds its height and the buttons keep their size when pressed. A regression checks the button position before the tap and the return to the lobby. A separate 390 × 844 run passed all 56 Sprint gates with swipes and earned 21,800 points. Circuit Flip finished with 6,600 points.
- The six pilot animations now follow the selected universe even on a direct route. Crossing tests covered running, jumping, landing and sliding at the roof edge. Two local clients checked joining, waving, powers and departure. All 114 voice and effect clips decoded, and navigation preserved radio playback.
- Firefox 151 and WebKitGTK 2.54.3 each passed 1,036 checks across 18 desktop and phone cases with the WebGL fallback. The WebKit harness disabled media. Axe-core reported zero violations in 59 states. Two intentional visits to the missing page returned 404. These checks supplement manual review and do not establish device-wide or accessibility certification.

## Performance

[Load measurements](review/measure.json) used Chromium 159, five fresh contexts per case, 4× CPU slowdown, 150 ms latency and 200,000 bytes/s download. Each row reports the median. Save-Data loaded zero scene bytes. The static transfer budget check uses gzip. The table uses the bytes reported by the browser.

| Route | Viewport | LCP | CLS | Initial bytes | Scene bytes |
| --- | --- | ---: | ---: | ---: | ---: |
| Home | 390 × 844 | 1,336 ms | 0 | 229,902 | 488,708 |
| Home | 1440 × 900 | 1,464 ms | 0.0003 | 305,458 | 612,775 |
| Monevhub | 390 × 844 | 1,584 ms | 0 | 290,329 | 0 |
| Monevhub | 1440 × 900 | 1,608 ms | 0.0003 | 290,232 | 0 |

[Movement measurements](review/trips.json) counted completed scene draws during travel and active movement. Five runs per viewport used the same Ryzen 5 5600U laptop with integrated Radeon graphics. The phone-sized viewport is emulation. Performance on a physical phone depends on its GPU, browser and thermal limits.

| Viewport | First trip, median FPS | Active FPS, median | Median p95 frame time | Draws while hidden |
| --- | ---: | ---: | ---: | ---: |
| 1440 × 900 | 58.8 | 60.0 | 17.2 ms | 0 |
| 390 × 844 | 59.9 | 60.0 | 17.1 ms | 0 |

## Release boundaries

[Admin](https://github.com/naufalrf4/portfolio-admin/commit/b9a50c4f8f79e69c314b57d2072673f2299288bb) owns the game records, scoring, moderation and CV renderer. [Image promotion](https://github.com/naufalrf4/portfolio-deploy/commit/3eca39e829e14750d1c6302293d84e14eff11090) pins the matching app and migrator. The existing migration 0019 already stores the game ID and round count. Historical scores retain their original rounds. Players who opened the old arcade before the release may need to refresh and start another run.

Only the canonical 3D site accepts submissions. Live checks avoid signing into Google, publishing notes or scores, reserving meetings, sending private messages and executing assistant actions. Read the [integration log](https://github.com/naufalrf4/portfolio-nopal/blob/feat/3d-portfolio/PROGRESS.md) for deployment checks and known limitations.
