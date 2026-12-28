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
| `src/server` | The Pages Worker owns route authorization, proxy headers, session cookies, live project metadata, content negotiation, rate limits and error redaction. `packages/http` is a local snapshot of shared helpers. |

## Data map

In development Astro registers `/api/[...path]` as an on-demand endpoint in `src/server/dev.ts`. It forwards the original request to the same Worker with writes off. Static page middleware would strip query parameters before validation. The endpoint is excluded from production builds, where Pages passes the request straight to the Worker.

An API path below is relative to `/api/` on this host and `/api/v1/public/` on Admin, unless marked local.

| Experience | Data | Unavailable or preview state |
| --- | --- | --- |
| About, services and CV | GET about | Published experience and education. The live signed CV link stays ephemeral. Offline download is a labelled text résumé. |
| Work, details and hologram | GET projects and projects/{slug} | 25 local covers and summaries. A verified 404, 410 or hidden project overrides the saved detail. New published slugs receive a server-rendered title, canonical, preview and one-use reader data. |
| Achievements and publications | GET achievements and blogs | Six recognitions and five reviewed external items, plus the local knot article. |
| Guestbook | GET guestbook, POST guestbook, auth/sync | Only visible public entries. Portraits have initials as a fallback. Demo notes identify fictional pilots. A missing secure login leaves the live wall readable. |
| Contact and meeting | POST contact, GET bookings/available?days=21, POST bookings | Only an available slot can be requested. Conflicts refresh availability. Business days use Asia/Jakarta, submissions retain visitor time zones. |
| Assistant | POST rag/chat and rag/chat/confirm | JSON responses, safe Markdown and explicitly confirmed tool actions. Restoring a session cannot restore authorization to execute a pending action. |
| Links and anonymous notes | GET links and about, POST messages | Local profile icons and links. Anonymous submissions remain inside the reader. Preview never delivers a message. |
| Analytics | POST analytics | Closed vocabulary with normalized page names and actions. No free text, full URLs, query values or tokens. Browser privacy signals are respected. |
| Runtime | GET session, auth/guestbook-start, auth/callback and POST auth/logout are local | Production uses the exact site origin. The preview cannot write to Admin. |
| Presence | Admin /presence/health and /presence/ws | Same-browser BroadcastChannel when no socket is configured, solo play after a failed connection. |

## Interaction rules

Astro renders the six choices and the Play control with the page. Play opens guidance during the initial download. Start becomes available after the first rendered frame. If the renderer fails, the guide still offers standard portfolio links. A visitor can open a reader at any point. Direct reader loads use static art until a visitor returns to the studio.

Pilot IDs index the portrait strip, movement rules and the Presence protocol. Keep them stable. The HUD sends an ID to the world. The world looks up that record once and calls `setRole(pilot)` on its themed objects. A remote pilot cannot supply geometry, colors or URLs.

The six pilot selections share the same world coordinates and keep independent outfits, powers, color palettes, terrain and vehicles. The studio selector announces a stable Earth code and location. A second selection cancels the previous transition. Flight and fall states lock the selector until a safe landing.

Route transitions yield to keyboard navigation, cancellation and the Skip control. Ordinary articles avoid loading the city. Save-Data keeps the poster until the visitor opts in. The render budget lowers resolution and bypasses expensive passes under sustained load. Reduced motion suppresses camera travel and impact styling. Playable input and explicit controls remain available.
