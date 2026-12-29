# Release verification · 29 December 2026 WIB

The [tested source](https://github.com/naufalrf4/portfolio-3d/commit/da9ed159b8244922b8e0fe94fbbc222aac5481ee) runs as a standalone Astro and Cloudflare Pages application. See the [runtime and data map](ARCHITECTURE.md), [asset sources](ASSETS.md) and [release and rollback procedure](OPERATIONS.md). The main site keeps its original Public pin at `eb9e9c6`. The separate prototype passed 133 Bun tests and 3,971 Chromium assertions before the standalone build. No production files import that prototype.

## Walkthrough

| Surface | What to verify |
| --- | --- |
| [Studio on desktop](review/home-1440.png) and [phone](review/home-390.png) | Pilot selection changes the Earth number, environment, role, outfit, voice and power. The exterior stays visible when returning from About. |
| [First visit](review/welcome-390.png) and [map](review/map-390.png) | The first bridge leads to About. Services, Guestbook, Work, Contact, Meeting and Assistant follow. The map connects all thirteen stops over fourteen spans. |
| [Visitor wall on desktop](review/hologram-1440.png) and [phone](review/hologram-390.png) | The 3D projection displays six notes with public portraits or initials. Three stay in the centre of the phone camera. Pages advance every 8.2 seconds. Reduced motion, pause and the arrow controls allow reading at a chosen pace. |
| [Radio and operator](review/radio-390.png) | Overpass FM starts in the menu when permitted. Tested the first game gesture after autoplay denial, manual pause, mute, level changes, page transitions and music ducking during speech. Chromium decoded 90 voice clips and 23 effects. Every pilot has an English greeting, a call for each stop and a computer call. |
| [Computer](review/computer-390.png) and [Ink Knot](review/playground-390.png) | Touching the terminals opens the knot, publications or assistant. Leaving the reader returns to the same scene. |
| [Experience](review/journey-390.png), [CV](review/cv-390.png), [services](review/services-390.png) and [projects](review/grid-1440.png) | About uses grouped experience and organization marks. The résumé has a separate print view. Services use original SVG illustrations. The grid uses published covers. |

Screenshots use the offline portfolio snapshot and six labelled pilot notes. No visitor names, portraits, messages or private résumé files are stored in this evidence.

## Regression coverage

Run the [local verification commands](../README.md#verify) with Node 22.23.4 and Bun 1.4.5. The offline preview keeps Admin access, writes and production WebSockets off.

- `bun run verify` passed formatting, Astro checks with zero diagnostics, 164 Bun tests, the build of 47 pages, four Worker tests, one Astro development routing check and the transfer limits. The same 164 unit tests passed with Node.
- `bun run test:journeys` passed 12 visits and 14 privacy checkpoints per viewport at 1280 × 800 and 390 × 844. A local Admin and Turnstile fixture exercised session outages, filtering of guestbook fields, contact, booking conflicts, NGL, RAG confirmations and rejection of guestbook writes.
- `bun run test:browser` passed 6,169 interaction assertions in Chromium 159 across 1440 × 900, 1280 × 800, 768 × 1024, 390 × 844, 360 × 800, 844 × 390 and 320 × 640. Coverage includes keyboard, touch, map travel, two simultaneous players, missing scripts, WebGL denial, loss of the GPU context and delayed loading. Two jumps per input method cleared the Work gap. Failed jumps triggered impact at street level 13 metres below the decks before respawn.
- The catalog test checks the content revision for all 15 fallback posters. An earlier deployment served 14 older images under unversioned paths on the custom domain. The 42 direct visits skipped the city and music. Only Play and Ink Knot loaded the standalone Three.js experiment. Guestbook and both legacy sign-in pages passed five additional viewport checks for overflow and removal of sign-in and posting controls.
- Firefox 151 and WebKitGTK 2.54.3 on Linux passed 736 checks across 32 visits with WebGL on and off. WebKitGTK used pointer input with media playback disabled. Chromium covered audio and two-finger input.
- An axe-core 4.14.1 scan across 59 states reported no automated violations. The intentional missing-page checks returned 404. Image contrast and accessible names also need visual review. These tests use simulated viewports. A formal accessibility audit and physical-device measurements remain open.

## Performance

`bun run measure` recorded [five cold visits per page and size](review/measure.json) using local Pages, Chromium 159 and an AMD Ryzen 5 5600U. The cold-load profile uses a 4× CPU slowdown, 1.6 Mbps down and 150 ms latency. The medians met the targets of 2.5 seconds for LCP and 0.1 for CLS.

| Page | Viewport | LCP | CLS | Initial bytes | Deferred scene bytes |
| --- | --- | ---: | ---: | ---: | ---: |
| Home | 390 × 844 | 1,140 ms | 0 | 195,894 | 511,012 |
| MonevHub | 390 × 844 | 1,356 ms | 0 | 229,405 | 0 |
| Home | 1440 × 900 | 1,236 ms | 0 | 298,064 | 635,187 |
| MonevHub | 1440 × 900 | 1,368 ms | 0 | 229,405 | 0 |

The build budget uses gzip level 9 or raw size when smaller. Initial JavaScript used 53,094 bytes against a 150 KiB Home limit and a 100 KiB reader limit. Home used 267,934 bytes against 1 MiB. Deferred scene files used 539,560 bytes against 2 MiB. Save-Data made zero initial scene requests. The 1,153,193-byte radio track streams separately when playback is permitted. Speech and effects decode on demand.

The phone viewport responded in 25 ms for menu opening, 134 ms for navigation and 50 ms for filtering. Desktop navigation took 147 ms and filtering 51 ms. These scripted timings do not measure field p75 INP.

The first unthrottled journey to About ran at 52.9 FPS on the desktop viewport and 59.0 FPS on the phone viewport. The [five additional trips per size](review/trips.json) alternated between desktop and phone using the same frame sampler. Desktop had a median of 54.7 FPS (47.7–55.5). The phone viewport had a median of 60.3 FPS (59.4–60.6). All twelve trips reached About and recorded zero extra frames while hidden. The motion suite also recorded zero frames during idle checks in the studio and on a roof. Both sizes used the same laptop GPU.

## Release boundary

The owner chose read-only access to the 3D guestbook. The existing Admin callback can expose credentials and profile data in the redirect. The game never initiates login, sets a guestbook session or accepts an assistant request to publish. The Worker returns 405 and `Allow: GET` for other guestbook methods. Private anonymous messages retain a separate Turnstile-protected endpoint. Tests did not submit production forms, sign in to an identity provider, reserve a meeting or invoke a live assistant.
