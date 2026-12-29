# Release verification · 29 December 2026 WIB

[Runtime source](https://github.com/naufalrf4/portfolio-3d/commit/7b13954186f5cfb792ab7af7b48ac39be8feef93) · [Architecture](ARCHITECTURE.md) · [Media](ASSETS.md) · [Release and rollback](OPERATIONS.md)

The game is a standalone Astro app and Cloudflare Pages Worker. The main portfolio keeps its own release. Build output contains no dependencies on the original prototype.

## Walkthrough

| Surface | What was checked |
| --- | --- |
| [First visit](review/tour-390.png) and [pilot selection](review/home-1440.png) | The three steps support Next, Back, Skip and replay. A fresh direct reader bypasses the tour. Visitors without WebGL get directions to Work, About and Play. Data saver visitors can opt into the city. |
| [Studio on mobile](review/home-390.png) and [pilot greeting](review/welcome-390.png) | All six choices have their own set dressing, outfit, voice, movement power, role and Earth ID. The furnished studio has a visible exterior on the return trip. |
| [Map](review/map-390.png) and [radio](review/radio-390.png) | Sixteen paths connect thirteen stops. The first bridge goes to About. Services, Guestbook, Work, Contact, Meeting and Assistant follow. Browser autoplay denial falls back to a gesture. An explicit pause survives route changes. |
| [Visitor wall on desktop](review/hologram-1440.png) and [phone](review/hologram-390.png) | The 3D projection shows six notes at a time with public portraits or initials. Three stay in the phone camera. The wall turns every 8.2 seconds, with pause, previous, next and reduced motion. |
| [Sign-in](review/anonymous-568.png) and [composer](review/composer-390.png) | The signed-out landscape view keeps the first entry and a touch target of at least 44 pixels visible. A verified visitor can review their display identity, post a note, retry a failure or sign out. |
| [Computer](review/computer-390.png), [Packet Rush](review/rush-go-390.png) and [Ink Knot](review/playground-390.png) | The central terminal opens Play. Left and right lead to Publications and the assistant. A full desktop run collected twelve cubes for 4,200 points. A touch run ended on the third impact. Both kept their high score on restart and paused when focus left the game. A blocked WebGL context leaves Packet Rush and an SVG knot accessible. |
| [Timeline](review/journey-390.png), [awards](review/awards-390.png), [services](review/services-390.png) and [projects](review/grid-1440.png) | Reader checks cover profile logos and timelines, six competition records, service illustrations, project covers, filters and a separate CV tab. |

Images use the public portfolio snapshot, labelled demo notes and synthetic sign-in fixtures. No real visitor data or private résumé files are included.

## Verification

Run the [local commands](../README.md#verify) with Node 22.23.4 and Bun 1.4.5. The preview runs on loopback with offline content and no external writes.

- `bun run verify` passed formatting, zero Astro diagnostics, 192 unit tests, the build of 48 static pages, five edge and development tests and transfer budgets. All 192 unit tests passed separately on Node.
- `bun run test:journeys` ran 15 visits and 22 privacy checks per viewport on 1280 × 800 and 390 × 844. A synthetic Admin and Turnstile exercised guestbook redirects, cookie binding, identity verification, form failures, rate limits, fresh verification, feed refresh, logout, replay, meetings, contact, anonymous notes and assistant confirmation.
- `bun run test:browser` passed 6,537 interaction assertions in Chromium 159 across 1440 × 900, 1280 × 800, 768 × 1024, 390 × 844, 360 × 800, 844 × 390 and 320 × 640. The signed-out guestbook also ran at 568 × 320. Checks cover tours, pilot selection, touch and keyboard, audio decoding, multiplayer, graphic fallback, context loss, missing scripts, camera control and the arcade.
- Direct entry tests covered 22 URLs at both desktop and mobile sizes. No direct reader loaded the city engine. Only the interactive knot needed Three.js. Keyboard and pointer input interrupt the entry effect. Reduced motion and data saver skip it.
- Work to Contact spans 4 metres. Keyboard and two-finger jumps landed without a power. The following fall triggered impact only at street level, 13 metres below the roof, then one respawn. Both input modes produced sustained ground slides.
- Firefox 151 and WebKitGTK 2.54.3 on Linux passed 736 checks across 32 visits with WebGL on and off. WebKitGTK used pointer input with media disabled. Chromium covered two-finger input and audio.
- Axe-core 4.14.1 reported zero violations in 61 states after correcting the Wave button name. Both deliberate missing-page requests returned 404. Automated checks and laptop viewport emulation do not establish physical device performance or replace an accessibility audit.

## Performance

[Cold samples](review/measure.json) cover five loads per page and size, including the first-visit tour. Chromium 159 ran on an AMD Ryzen 5 5600U with 4× CPU slowdown, 1.6 Mbps down and 150 ms latency. Median targets are 2.5 seconds for LCP and 0.1 for CLS.

| Page | Viewport | LCP | CLS | Initial bytes | Deferred scene bytes |
| --- | --- | ---: | ---: | ---: | ---: |
| Home | 390 × 844 | 1,244 ms | 0 | 210,896 | 517,494 |
| MonevHub | 390 × 844 | 1,484 ms | 0 | 271,910 | 0 |
| Home | 1440 × 900 | 1,372 ms | 0 | 317,383 | 641,354 |
| MonevHub | 1440 × 900 | 1,484 ms | 0 | 271,847 | 0 |

At gzip level 9, JavaScript starts at 56,865 bytes against limits of 153,600 on Home and 102,400 on a reader. The home shell uses 282,891 of 1,048,576 bytes and the scene uses 548,460 of 2,097,152 bytes. Network transfer above includes transport overhead and the preview server’s compression. Save-Data on a 390 px viewport transferred 210,948 bytes with no scene or sound downloads after declining the radio.

The first unthrottled trips to About ran at 46.7 FPS on desktop and 58.7 FPS in the phone viewport. [Five repeats per size](review/trips.json) had medians of 53.5 FPS on desktop and 60.1 FPS in the phone viewport. All twelve trips reached About and rendered no further frames after a simulated visibility change. Both sizes used the same Radeon laptop GPU. Idle checks also recorded zero frames in the studio and on a roof.

## Release boundary

The owner approved Admin login and posting from 3D. [Admin b81a711](https://github.com/naufalrf4/portfolio-admin/commit/b81a7111da74aea7ec057e76c7c00f1653de2f58) issued one grant across twelve concurrent attempts in an isolated PostgreSQL test. The local Worker and a production-mode Next server completed a synthetic sign-in. The tests rejected a reused code, a changed cookie and a callback without the original binding. The legacy Public return path remained available only to Public.

Only the live 3D host can exchange a code and post with the server-held session and a new Turnstile proof. Assistant proposals lead to the guestbook form. No test posted a live note, used a real Google account, sent a live contact or anonymous message, reserved a meeting or executed a live AI action.
