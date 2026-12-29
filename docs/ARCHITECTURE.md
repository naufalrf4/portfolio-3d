# Runtime boundaries

The main portfolio and this game have independent hosts, builds and repositories. Both rely on Admin for public portfolio data. The game has no database connection, service credentials or direct RAG endpoint.

## Code ownership

| Owner | Interface and lifetime |
| --- | --- |
| `src/pages`, `src/layouts/Portfolio.astro` | Build one semantic shell per catalog path. The layout owns the head, initial content and persistent controls. Local templates supply its HTML. Visitor content uses DOM text nodes. |
| `src/components` | Navigation, CityGuide, Welcome, ControlGuide, PilotPicker, TravelHUD, Radio and AssistantShortcut expose semantic buttons consumed by the client. World accepts home and poster. Reader accepts path and local HTML. Neither creates a renderer. |
| `src/client` | One document owns History, keyboard focus, responsive controls and the audio player. Each route receives an AbortSignal. Closing the reader restores its scene. Navigating Home resets to the studio. |
| `src/shared` | The catalog provides labels, metadata, posters and indexability. Paths own stable stop indices and spans. The pilot roster maps stable IDs to names, worlds, skills, colors and sound cues. Assets provide origin-relative URLs. Browser and Worker share the analytics allowlist. |
| `src/game/world.js` | The lazy Three.js owner composes the camera, lighting, renderer, input, pilot, peers, environment and effect passes. Hidden pages, open readers and idle shots stop active rendering. Cleanup disposes GPU resources and event listeners. |
| `src/game/controls` | Time-stepped movement, support tests, buffered jumps, route planning, descent and impact. A missed landing can enter free fall. Ragdoll starts on bottom impact. |
| `src/game/peers` | The existing Presence protocol carries normalized x/z plus a bounded pose in room `nauatdev-city`. Unrecognized or stale poses are discarded. Peers are visual and cannot authorize actions. |
| `src/features` | Portfolio, Play, onboarding, guestbook, assistant, booking, forms, social and audio own their views and state. Updates enter the game as display rows. Animations never fetch CMS data. |
| `src/services/api.js` | Same-origin JSON transport, timeouts, cancellation, session configuration and explicit Turnstile execution. Audio and texture files load independently. |
| `src/server` | The Pages Worker owns route authorization, proxy headers, legacy redirects, live project metadata, content negotiation, rate limits and error redaction. `packages/http` is a local snapshot of shared helpers. |

## Data map

In development Astro registers `/api/[...path]` as an on-demand endpoint in `src/server/dev.ts`. It forwards the original request to the same Worker with writes off. Static page middleware would strip query parameters before validation. The endpoint is excluded from production builds, where Pages passes the request straight to the Worker.

An API path below is relative to `/api/` on this host and `/api/v1/public/` on Admin, unless marked local.

| Experience | Data | Unavailable or preview state |
| --- | --- | --- |
| About and CV | GET about | A public snapshot supplies the initial biography, experience, education, community work, certifications, skill groups and organization marks. The live response updates the timeline and printable résumé. Signed CV links stay in memory. A text download and print view work without a document URL. |
| Services | Local editorial copy and inline SVG | Three illustrations link to published case studies. No screenshot or extra image request is required. |
| Work, details and hologram | GET projects and projects/{slug} | 25 local covers and summaries. A verified 404, 410 or hidden project overrides the saved detail. New published slugs receive a server-rendered title, canonical, preview and one-use reader data. |
| Achievements and publications | GET achievements and blogs | Six recognitions and five reviewed external items, plus the local knot article. |
| Guestbook | GET guestbook | Admin selects visible entries. The Worker allows only ID, message, creation date, display name and an approved portrait. The wall and hologram share the feed. Initials replace missing portraits. Production distinguishes an empty wall from a failed read. Fictional pilot notes are for offline demos. |
| Contact and meeting | POST contact, GET bookings/available?days=21, POST bookings | Only an available slot can be requested. Conflicts refresh availability. Business days use Asia/Jakarta, submissions retain visitor time zones. |
| Assistant | POST rag/chat and rag/chat/confirm | JSON responses, safe Markdown and explicitly confirmed tool actions. A guestbook write proposal becomes links to the wall and Contact without exposing the action ID. Restoring a session cannot restore authorization to execute a pending action. |
| Links and anonymous notes | GET links and about, POST messages | Local profile icons and links. Anonymous submissions remain inside the reader. Preview never delivers a message. |
| Analytics | POST analytics | Closed vocabulary with normalized page names and actions. No free text, full URLs, query values or tokens. Browser privacy signals are respected. |
| Runtime | GET session and legacy GET auth/guestbook-start and auth/callback are local | Session returns capabilities only. Legacy guestbook links redirect to a clean `/guestbook` without setting a cookie or calling Admin. The preview cannot write to Admin. |
| Presence | Admin /presence/health and /presence/ws | Same-browser BroadcastChannel when no socket is configured, solo play after a failed connection. |

## Interaction rules

Astro renders the six choices and the Play control with the page. Play opens guidance during the initial download. Start becomes available after the first rendered frame. If the renderer fails, the guide still offers standard portfolio links. A visitor can open a reader at any point. Direct reader loads use static art until a visitor returns to the studio.

Pilot IDs index the portrait strip, movement rules and the Presence protocol. Keep them stable. The HUD sends an ID to the world. The world looks up that record once and calls `setRole(pilot)` on its themed objects. A remote pilot cannot supply geometry, colors or URLs.

The six pilot selections share the same world coordinates and keep independent outfits, powers, color palettes, terrain and vehicles. The studio selector announces a stable Earth code and location. A second selection cancels the previous transition. Flight and fall states lock the selector until a safe landing.

`src/shared/paths.js` keeps physical stop indices separate from the guided order used by the map, signage and next-stop control. The first bridge reaches About. The studio uses a batched exterior at distance and reveals the furnished interior on approach. Only the intervening walls are cut away for the follow camera.

`src/game/environment/visitor-wall.js` paints up to six entries on a folded projection the width of the island. The middle column keeps three entries in the phone camera. The slide uses two pages in one texture. A timer advances every 8.2 seconds when the wall is visible and motion is enabled. The arrows remain available with reduced motion. Switching stops releases portrait references. Only an offline preview uses the six labelled pilot notes.

`src/features/audio` owns a single streaming radio and one on-demand Web Audio context. A trusted game gesture starts effects and retries a blocked menu track. Save-Data skips the initial playback attempt. An explicit pause survives navigation. The selected voice lowers the music mix during calls. The active clip on each channel supersedes any pending decode and the cache holds at most 16 clips. On a hidden tab, calls stop and music pauses. The existing world tick supplies movement and landing events. Passing a roof during a ride or a guided walk does not trigger a call.

Route transitions yield to keyboard navigation, cancellation and the Skip control. Ordinary articles avoid loading the city. Save-Data keeps the poster until the visitor opts in. The render budget lowers resolution and bypasses expensive passes under sustained load. Reduced motion suppresses camera travel and impact styling. Playable input and explicit controls remain available.
