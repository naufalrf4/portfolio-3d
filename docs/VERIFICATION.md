# Release verification · 29 December 2026 WIB

Application revision [d1d0e00](https://github.com/naufalrf4/portfolio-3d/commit/d1d0e00). The game runs at [3d.naufalrf.net](https://3d.naufalrf.net/). It uses independent Pages configuration, a separate asset bundle and the existing public Admin APIs. The main portfolio keeps its own release.

## What was exercised

| Phase | Scope and acceptance | Evidence |
| --- | --- | --- |
| P0–P1 | Preserve the main website and validate the playable direction in isolation. | The local prototype passed 133 Bun checks and 3,971 Chromium assertions. The production app imports no prototype files. The original Public pin remains `eb9e9c6`. |
| P2–P3 | Responsive layout, role changes, keyboard and touch controls, first-load guidance and opt-in sound. | [Desktop](review/home-1440.png), [phone](review/home-390.png) and [map](review/map-390.png). Play opens during scene loading. Start waits for a usable frame. |
| P4–P5 | Six original pilots, distinct environments, fourteen spans connecting thirteen stops and three separate terminals. | [Computer](review/computer-390.png) and [hologram](review/hologram-390.png). Two sprint jumps per input mode cleared a gap. Missed jumps triggered impact at street level, 13 metres below the decks, then returned to the studio. |
| P6–P7 | Home, portfolio readers, project archive, contact, lab and supporting routes. | [Project grid](review/grid-1440.png) and [interactive knot](review/playground-390.png). All 25 saved covers are distinct. The 42 direct visits avoided loading the city. Only Play and Ink Knot requested the separate Three.js demonstration. |
| P8 | Live public data and Presence. Protect credentials, drafts and writes. | [Data map](ARCHITECTURE.md). Two production browser contexts joined a room and met at Guestbook. The isolated Worker journeys verified sign-in, signed identity, portrait loading, sign-out, challenge expiry, contact, booking conflicts, NGL and RAG confirmation. |
| P9 | Performance, recovery, deployment and regression checks. | [Operations and rollback](OPERATIONS.md). Live guestbook sign-in remains gated. Physical mobile and field measurements are outstanding. |

The captures use the offline build with the owner's portfolio snapshot. Guestbook players in these images are demo entries. Test interactions never publish notes, reserve a real time, submit a contact form or invoke a paid assistant.

## Repeatable checks

Follow the [verification commands](../README.md#verify) using Node 22.23.4 and Bun 1.4.5. Browser tests use local Pages with writes, Admin access and the production socket disabled.

- `bun run verify` passed formatting, Astro diagnostics, 142 unit tests, the 47-page production build, three workerd checks and the transfer limits. The same 142 unit tests passed with `node --test tests/unit/*.test.mjs`. The Bun audit reported no known vulnerabilities in the 400 packages checked.
- The scripts in `bun run test:browser` cover reader deep links, keyboard and touch input, movement, multiplayer, GPU loss, WebGL denial, no JavaScript, Save-Data and delayed shell, scene and lighting downloads. The interactive suite recorded 4,888 assertions at 1440 × 900, 1280 × 800, 768 × 1024, 390 × 844, 360 × 800, 844 × 390 and 320 × 640. Separate touch targets opened Ink Knot, Publications and AI Assistant from the same circuit. Audio stayed off until activation. All twelve voice and effect files decoded, and the radio continued across in-app navigation.
- `bun run test:journeys` passed on desktop and mobile with synthetic Admin, OAuth and Turnstile responses. It also checks analytics, stale confirmations, lost sessions and error recovery. Provider credentials and live writes are outside this test.

## Additional review

Firefox 151 and WebKitGTK 2.54.3 on Linux passed 728 checks across 32 visits with WebGL available and disabled. Both engines were tested at desktop and phone widths. WebKitGTK used pointer input and no media playback. Chromium 159 covered audio and two-finger interaction.

An axe-core 4.14.1 scan across 59 states reported zero violations after the label and landmark corrections. Contrast and label checks over image backgrounds also required visual inspection. A separate width sweep across 46 pages and 16 widths from 320 to 1920 px found no horizontal overflow. The review covers simulated viewports. A formal WCAG audit and testing on physical phones remain open.

## Performance

Run `bun run measure` against the offline production build. These are medians of five cold loads per page in Chromium 159 on a Ryzen 5 5600U with 4× CPU slowdown, 1.6 Mbps down and 150 ms latency. See the [individual samples](review/measure.json) for resource breakdowns. The target is LCP at most 2.5 seconds and CLS at most 0.1.

| Surface | Viewport | LCP | CLS | Initial bytes | Deferred scene bytes |
| --- | --- | ---: | ---: | ---: | ---: |
| Home | 390 × 844 | 1,116 ms | 0 | 192,441 | 507,895 |
| MonevHub | 390 × 844 | 1,280 ms | 0 | 232,227 | 0 |
| Home | 1440 × 900 | 1,152 ms | 0 | 301,229 | 631,230 |
| MonevHub | 1440 × 900 | 1,296 ms | 0 | 232,298 | 0 |

The build budget uses gzip level 9 or the uncompressed file, whichever is smaller. Initial JavaScript measured 46,684 bytes against 150 KiB on Home and 100 KiB on readers. Home measured 274,595 bytes against 1 MiB and deferred scene files measured 536,314 bytes against 2 MiB. Save-Data made zero scene requests. Optional sound, music and reader images load separately.

Scripted median responses on the phone viewport were 27 ms for the menu, 117 ms for navigation and 34 ms for filtering. On desktop, navigation took 128 ms and filtering took 50 ms. Field p75 INP requires visitor data. The goal is 200 ms or less.

Separate unthrottled trips on the same AMD graphics device reached Work at 55.2 FPS in Full mode at 1440 × 900 and 59.3 FPS in Lite mode at 390 × 844. Both reported zero frames during simulated page hiding. The motion suite observed zero extra frames during the 500 ms idle windows in the studio and on the roof. Hardware, network, CMS latency and thermal conditions can change these results.

## Release boundary

Guestbook reads and public portraits are enabled. The Admin completion handler still puts a reusable credential and profile values in a redirect URL. Guestbook sign-in and posting on this host remain unavailable pending a safe upstream handoff. The Worker gates the feature separately from contact, meetings and anonymous messages. See [operations](OPERATIONS.md) before enabling it. No provider login or live form transaction was part of the checks.
