# Release verification · 29 December 2026 WIB

[Playable portfolio](https://3d.naufalrf.net) · [Measured camera build](https://github.com/naufalrf4/portfolio-3d/commit/456888ec7a2c91f40bca9d2b8fc16586ea62f73d) · [Architecture](ARCHITECTURE.md) · [Release procedure](OPERATIONS.md)

This build runs as a standalone Astro site and Cloudflare Pages Worker. The public portfolio retains its own deployment. All captures below use local portfolio snapshots, labelled demo notes, synthetic sign-in fixtures and a synthetic two-page document.

## Walkthrough

| View | Verified behavior |
| --- | --- |
| [Tour](review/tour-390.png) and [pilot selection](review/home-1440.png) | Three steps, Next, Back, Skip and replay. View work stays available if the visitor prefers 2D. |
| [Phone](review/home-390.png), [welcome](review/welcome-390.png) and [landscape](review/landscape.png) | All six pilots have distinct studio props, outfits, powers, voice lines and world names. Rotating is optional. Fullscreen includes the HUD, dialogs and current reader. |
| [Settings](review/graphics-390.png), [map](review/map-390.png) and [radio](review/radio-390.png) | Auto, Saver, Balanced and High, a separate frame cap and an FPS counter. Sixteen paths connect thirteen stops. The radio keeps its playback position between visits. |
| [Work projection](review/work-390.png) and [project grid](review/grid-1440.png) | A main item and two selectable previews share the same feed. Touching the third project opened its case study. Keyboard users can page with the brackets, open an item with Enter and open the section with E. |
| [Guestbook on desktop](review/hologram-1440.png) and [phone](review/hologram-390.png) | Up to six notes on one animated surface. The central three stay in the narrow camera. The wall shuffles visitors, supports manual paging and opens the picked note. |
| [Sign-in](review/anonymous-568.png) and [composer](review/composer-390.png) | Posting requires a verified guestbook identity and a fresh Turnstile response. The anonymous form is separate. Its public counter omits the network-details notice. Collection and verification behavior are unchanged. |
| [Computer](review/computer-390.png), [lobby](review/playground-390.png), [Packet Rush](review/rush-go-390.png), [Echo Grid](review/echo-390.png) and [Circuit Flip](review/circuit-390.png) | Practice and ranked entry are separate. An orientation change or an overlay pauses play. Moving the browser bar alone does not pause it. |
| [About](review/about-390.png), [experience](review/journey-390.png), [awards](review/awards-390.png), [services](review/services-390.png) and [CV](review/cv-390.png) | The profile uses the existing portrait. The reader requests individual rendered pages and selectable text. No original PDF or private storage link reaches the 3D client. Visible content can still be captured. |

## Checks

Run the [verification commands](../README.md#verify) from the app repository. The browser tests require the offline preview on loopback. Production is excluded from the automated write tests.

- Node 22.23.4 and Bun 1.4.5 each passed 227 unit tests. Prettier passed. Astro reported zero errors and zero warnings. The build emitted 43 HTML routes. Six edge and development checks passed.
- The isolated Worker journeys covered 16 visits and 22 privacy checkpoints per viewport at 1280 × 800 and 390 × 844. Fixtures exercised the single-use guestbook callback, moderation and retry, verification failures, a conflicting time slot, chat confirmations, anonymous messages and ranked turns.
- Both arcade journeys held the leaderboard response until the Ranked challenge appeared. The board finished loading during verification. A rejected proof left it intact and the next attempt started a run.
- Chromium 159 passed 6,230 interaction assertions across 1440 × 900, 1280 × 800, 768 × 1024, 390 × 844, 360 × 800, 844 × 390 and 320 × 640. Additional tests covered 34 direct route cases and seven fallback cases. Direct reading routes kept Three.js unloaded. All five retired paths led to their current archives.
- The display tests opened the second profile, award, publication, link and guestbook entry, then the third project. The booking test required a new slot ID for the same time and returned to the calendar after that time was withdrawn. Repeating with the first resumed frame delayed 375 ms also passed.
- The camera completed a computer transition even when a hidden tab withheld every render frame. The keyboard and two-finger crossings from Work to Contact cleared the four-metre span without a power. Running into the next open edge kept the pilot on the roof. The slide retained momentum and ended inside the supported surface.
- Camera tests sampled 141,960 frames across all ordered stop pairs, five ride types and both orientations. Two line-of-sight checks from the studio to the bridge kept the pilot’s goggles and torso visible during lift-off. The phone recording also covered the slide, the return ride and the Achievements reader.
- A 270 px form, a 300 px form and a small phone held sideways exercised the shared Turnstile size selection. Every flow still requires its own fresh proof.
- All 114 voice and effect clips decoded. The radio persisted between views. Two local contexts joined the same roof, waved, used a power and detected a departure.
- Eight fullscreen scenarios covered native entry and exit, rotation, reader navigation, denied requests and missing APIs. The smallest portrait screen kept Start visible. The synthetic CV reader passed at eight sizes, including interrupted requests, text mode, failed images and retry. The arcade tests paused a run on rotation and fullscreen changes, resumed it through a focused control and kept browser toolbar resizes from interrupting play.
- A separate pre-fullscreen pass on Firefox 151 and WebKitGTK 2.54.3 covered 4,228 checks in 84 cases, including scene fallback, practice games and synthetic CV pages. Firefox used emulated touch. WebKitGTK used a desktop pointer with media disabled. These checks do not cover physical phones or iOS Safari.
- Axe-core 4.14.1 reported zero violations across 57 screens and interaction states on phone and desktop. The two deliberate visits to the missing-page route returned 404 as expected.

## Performance

[Cold loads](review/measure.json) include five fresh loads per page and viewport, with 4× CPU slowdown, 150 ms latency and 200,000 bytes/s download on Chromium 159. Values are medians. The scene figure includes lazy renderer assets. Save-Data skipped those assets.

| Page | Viewport | LCP | CLS | Initial bytes | Deferred scene bytes |
| --- | --- | ---: | ---: | ---: | ---: |
| `/` | 390 × 844 | 1,272 ms | 0 | 220,614 | 488,386 |
| `/projects/monevhub` | 390 × 844 | 1,508 ms | 0 | 281,642 | 0 |
| `/` | 1440 × 900 | 1,432 ms | 0.0003 | 296,706 | 612,767 |
| `/projects/monevhub` | 1440 × 900 | 1,520 ms | 0.0003 | 281,618 | 0 |

After the leaderboard fix, the static budget check counted 59,827 bytes of initial compressed JavaScript against 153,600 on Home and 102,400 on readers. The estimated Home transfer was 264,895 of 1,048,576 bytes. The separate scene budget used 534,324 of 2,097,152 bytes. Vite flags the lazy Three.js chunk by its uncompressed size.

[Five movement runs per size](review/trips.json) used the AMD Ryzen 5 5600U laptop’s integrated Radeon GPU without CPU throttling. The test counted rendered frames during travel, six seconds of walking and jumping, and a simulated hidden interval. The phone-sized viewport used the same laptop GPU. The reported series contains ten uninterrupted runs. All measurements used the same static output as the final camera tests.

| Viewport | First trip, median FPS | Active FPS, median | Median p95 frame time | Draws while hidden |
| --- | ---: | ---: | ---: | ---: |
| 1440 × 900 | 59 | 60.0 | 17.3 ms | 0 |
| 390 × 844 | 59.6 | 60.0 | 17.2 ms | 0 |

The median uses completed draws while the pilot is moving. The target is 30 to 60 FPS. FPS depends on the GPU, other workloads, driver and cooling. Software WebGL under load fell well below the target. The game lowers detail under pressure, offers a 2D option and stops drawing while idle. A deliberately chosen 2D view also persists after refresh.

## Release boundaries

[Admin](https://github.com/naufalrf4/portfolio-admin/commit/c5c2c0d89bdadebbe10634ef41d9229684f792db) owns migration 0019, verified arcade turns, score calculation, moderation and the CV renderer. The [image promotion](https://github.com/naufalrf4/portfolio-deploy/commit/8057698aa35f397b6eac2e7e9b3a4f8e9747284e) deployed the matching Admin and migrator. Isolated PostgreSQL tests exercised single-use redemption and concurrent turns. Ranked names are visitor-selected. Server validation does not establish real-world identity or prevent all automation.

Only the canonical 3D site accepts live submissions. The Pages preview cannot write. Tests do not sign into a real Google account, publish notes or scores, reserve meetings, send messages or execute live assistant actions. The integration repository records deployment checks in [PROGRESS.md](https://github.com/naufalrf4/portfolio-nopal/blob/feat/3d-portfolio/PROGRESS.md).
