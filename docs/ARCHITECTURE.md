# Runtime boundaries

The main portfolio and this game have independent hosts, builds and repositories. Both rely on Admin for public portfolio data. The game has no database connection, service credentials or direct RAG endpoint.

## Code ownership

| Owner | Interface and lifetime |
| --- | --- |
| `src/pages`, `src/layouts/Portfolio.astro` | Build one semantic shell per catalog path. The layout owns the head, initial content and persistent controls. Local templates supply its HTML. Visitor content uses DOM text nodes. |
| `src/components` | Navigation, CityGuide, FirstVisit, Welcome, ControlGuide, PilotPicker, TravelHUD, Radio and AssistantShortcut expose semantic buttons consumed by the client. World accepts home and poster. Reader accepts path and local HTML. Neither creates a renderer. |
| `src/client` | One document owns History, keyboard focus, responsive controls and the audio player. Each route receives an AbortSignal. Closing the reader restores its scene. Navigating Home resets to the studio. |
| `src/shared` | The catalog provides labels, metadata, posters and indexability. Paths own stable stop indices and spans. The pilot roster maps stable IDs to names, worlds, skills, colors and sound cues. Assets provide origin-relative URLs. Browser and Worker share the analytics allowlist. |
| `src/game/world.js` | The lazy Three.js owner composes the camera, lighting, renderer, input, pilot, peers, environment and effect passes. Hidden pages, open readers and idle shots stop active rendering. Cleanup disposes GPU resources and event listeners. |
| `src/game/controls` | Time-stepped movement, edge constraints, buffered jumps, momentum slides and route planning. Gap crossings require a supported trajectory. Ordinary movement and slides keep the pilot on walkable surfaces. |
| `src/game/peers` | The existing Presence protocol carries normalized x/z plus a bounded pose in room `nauatdev-city`. Unrecognized or stale poses are discarded. Peers are visual and cannot authorize actions. |
| `src/features` | Portfolio, Play, onboarding, guestbook, assistant, booking, forms, social and audio own their views and state. Updates enter the game as display rows. Animations never fetch CMS data. |
| `src/services/api.js` | Same-origin JSON transport, timeouts, cancellation, session configuration and explicit Turnstile execution. Audio and texture files load independently. |
| `src/server` | The Pages Worker owns route authorization, proxy headers, legacy redirects, live project metadata, content negotiation, rate limits and error redaction. `packages/http` is a local snapshot of shared helpers. |

## Data map

In development Astro registers `/api/[...path]` as an on-demand endpoint in `src/server/dev.ts`. It forwards the original request to the same Worker with writes off. Static page middleware would strip query parameters before validation. The endpoint is excluded from production builds, where Pages passes the request straight to the Worker.

An API path below is relative to `/api/` on this host and `/api/v1/public/` on Admin, unless marked local.

| Experience | Data | Unavailable or preview state |
| --- | --- | --- |
| About and CV | GET about, GET cv?page=N | The profile uses the published biography, timeline, skills and logos with a snapshot fallback. The Worker removes the signed résumé URL. Admin returns one image and accessible text from the current private PDF. The HUD reader handles paging, zoom, keyboard focus and retry. |
| Portfolio | GET about, projects, achievements and blogs | The overview reuses the published project carousel, first work entry, newest award and latest article. A successful empty feed hides its highlight. |
| Studio arcade | GET games/{rush,echo,circuit,sprint}, POST games/start and games/turn | Practice is local. Ranked play requires a name, a fresh Turnstile proof and a short-lived HttpOnly run cookie on the live host. Admin owns the board, timing, score and moderation. A lost response can be retried with the same moves. |
| Services | Local descriptions, inline SVG and GET about for the hologram | Four service descriptions share their titles and illustrations with the rooftop. The selected topic opens in place. Contact and booking use their own readers. |
| Work, details and hologram | GET projects and projects/{slug} | 25 local covers and summaries. A verified 404, 410 or hidden project overrides the saved detail. New published slugs receive a server-rendered title, canonical, preview and one-use reader data. |
| Achievements and publications | GET achievements and blogs | Dated results sort newest first, preserving source order for ties. Admin supplies up to 50 articles for the reader, projections, HTML, RSS and Markdown. Only local illustrations are used for article covers. An unavailable feed falls back to the reviewed snapshot. A successful empty feed stays empty. |
| Guestbook | GET guestbook | Admin selects visible entries. The Worker allows only ID, message, creation date, display name and an approved portrait. The wall and hologram share the feed. Initials replace missing portraits. Production distinguishes an empty wall from a failed read. Fictional pilot notes are for offline demos. |
| Guestbook sign-in | Local GET auth/guestbook-start, auth/callback and guestbook/session, POST auth/guestbook-logout. Admin GET and POST auth/3d and POST auth/sync | The Worker binds a 90-second code to state and an S256 verifier, then stores the signed session in a secure HttpOnly host cookie. Admin resolves the subject. Only the display name and allowed portrait reach the composer. |
| Guestbook posting | POST guestbook | The client supplies a note, challenge and local time zone. The Worker accepts a same-origin submission on the live host, attaches the signed cookie value server-side and returns only a success or redacted error. The reader and projection reload after success. |
| Contact and meeting | POST contact, GET bookings/available?days=21, POST bookings | Only an available slot can be requested. Conflicts refresh availability. Business days use Asia/Jakarta, submissions retain visitor time zones. |
| Assistant | POST rag/chat and rag/chat/confirm | JSON responses, safe Markdown and explicitly confirmed tool actions. A guestbook write proposal becomes links to the wall and Contact without exposing the action ID. Restoring a session cannot restore authorization to execute a pending action. |
| Links and anonymous notes | GET links and about, POST messages | Local profile icons and links. Anonymous submissions remain inside the reader. Preview never delivers a message. |
| Analytics | POST analytics | The Worker sets the source app to `3d-astro` so Admin can distinguish game traffic from Public. A closed vocabulary limits each event to normalized page names and actions. No free text, full URLs, query values or tokens. Browser privacy signals are respected. |
| Runtime | Local GET session | Session returns capabilities only. Legacy credential links redirect to a clean guestbook without authenticating. A preview can never enable a write. |
| Presence | Admin /presence/health and /presence/ws | Same-browser BroadcastChannel when no socket is configured, solo play after a failed connection. |

## Interaction rules

`src/game/controls/mouse-look.js` manages desktop camera input. Starting play enables mouse look. A map, dialog, reader or tab switch borrows the pointer and clears held keys. Escape, Tab and L let the player release it deliberately. If a browser denies pointer lock, sends empty events in a loop or jumps back to the screen origin, movement over the canvas still turns the camera. A manual camera turn ends automatic framing for the current walk. Touch keeps its own drag, pinch and joystick controls.

`src/game/controls/controls.js` records the coordinates of a tap or a reticle selection. Only the matching canvas click opens a reader. Opening on pointer release would let the browser send the same click to a link under the finger in the new reader.

`src/client/display.js` keeps three FullscreenButton instances in sync with the document. A user click requests fullscreen on the root element so the HUD, native dialogs and reader share one display. A browser exit resets each label. Failed requests leave the previous view usable. The tour and welcome share RotationHint on portrait phones and tablets. They never lock the device orientation. The manifest uses standalone display and allows either orientation. No service worker caches personal requests.

Rotating the viewport clears movement input and allows the existing canvas resize observer to reframe the scene. The arcade pauses on an orientation or fullscreen change, keeps the current round and scrolls its board into view. Ordinary address-bar resizes do not interrupt a game.

A new home visitor sees a skippable three-step tour with music controls. Reopen it in How to play. Astro renders six pilot choices, Explore city and Computer. Direct reader loads use static art and a short interruptible pilot transition. The city loads on demand. A failed WebGL start leaves regular links and an accessible reader.

Pilot IDs index the portrait strip, movement rules and the Presence protocol. Keep them stable. The HUD sends an ID to the world. The world looks up that record once and calls `setRole(pilot)` on its themed objects. A remote pilot cannot supply geometry, colors or URLs.

The six pilots share the same world coordinates. Each has a distinct outfit, power, palette, terrain and travel animation. The active studio swaps one batched mesh of props. The selected pilot determines movement and sound for every destination. The studio selector announces an Earth code and location. On narrow phones the code briefly replaces the location label. A new selection clears the previous pilot’s hint, sound and power effect. Flight locks the selector until landing.

`src/shared/paths.js` keeps physical stop indices separate from the guided order used by the map, signage and next-stop control. The first three physical stops are About, Services and Guestbook. Achievements has its own display. A slide can lead into a jump. The studio uses a batched exterior at distance and reveals its furnished interior on approach. Only the intervening walls are cut away for the follow camera.

Play opens inside the studio computer. Packet Rush, Echo Grid, Circuit Flip and Skyline Sprint share a lobby. The session loads on demand and owns challenge, score, retry and interruption state. A hidden tab or overlay pauses play. The city sleeps while a reader is open. The two lane games share timing and input handling. Sprint adds jump and slide gestures, with original Canvas artwork. The contract defines eight finite courses that return through the middle between side changes. Only practice offers Replay and Undo.

`src/features/portfolio/screens.js` adapts the public responses into short projection rows. `src/game/environment/displays.js` draws the current selection and two interactive previews without fetching. Choose with [ or ] and press Enter on the canvas, use Open on the HUD, or touch a projected item. A selected entry stays in memory until the corresponding reader is ready. The reader matches against the refreshed data. It never writes the selection to the URL or analytics. A projected meeting time is checked against fresh availability and requires visitor confirmation.

`src/game/environment/visitor-wall.js` paints up to six entries on a folded projection the width of the island. The middle column keeps three entries in the phone camera. The slide uses two pages in one texture. A timer advances every 8.2 seconds when the wall is visible and motion is enabled. The arrows remain available with reduced motion. Switching stops releases portrait references. Only an offline preview uses the six labelled pilot notes.

`src/features/audio` owns a single streaming radio and one on-demand Web Audio context. A trusted game gesture starts effects and retries a blocked menu track. Save-Data skips the initial playback attempt. An explicit pause survives navigation. The selected voice lowers the music mix during calls. The active clip on each channel supersedes any pending decode and the cache holds at most 16 clips. On a hidden tab, calls stop and music pauses. The existing world tick supplies movement and landing events. Passing a roof during a ride or a guided walk does not trigger a call.

`src/game/controls/journey.js` handles route shots and the ride camera. The camera changes its angle and distance around the pilot independently. This keeps the pilot in view when the destination is behind the starting position. The studio hides its upper doorway when it would obstruct takeoff from the first bridge.

Route transitions yield to keyboard navigation, cancellation and the Skip control. If no frame is available, the journey timer commits the destination before releasing input. A hidden or zero-sized canvas does not need a draw to finish a trip. Reader visits avoid loading the city. Save-Data keeps the poster until the visitor opts in. The controls offer Auto, Saver, Balanced and High with a separate frame rate cap. Auto reduces resolution and disables expensive passes under sustained load. If movement still runs below about 15 FPS on the lowest setting, a one-time hint points to Browse in 2D. Saved 2D mode releases the renderer until the visitor enables 3D. Reduced motion suppresses camera travel and impact styling while retaining controls.
