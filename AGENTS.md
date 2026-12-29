# 3D portfolio

This repository is the independent 3d.naufalrf.net site, pinned by portfolio-nopal. Use its own Bun lockfile. Keep builds standalone. Preserve user changes. Do not commit or push without a request.

## Ownership

- Astro pages own metadata, routes and semantic content. Components under src/components own persistent HTML. Keep WebGL out of Astro frontmatter.
- src/client owns navigation, focus and the reader lifetime. src/game owns the renderer, camera, input, movement, character, scene and graphics budgets. Keep a single animation clock. Dispose on abandonment and pause during hidden or inactive states.
- src/features owns the user experience for each domain. Keep validation by the data it protects. src/services is the sole browser API transport. src/server owns secrets, allowed endpoints, callback handling and Admin forwarding. Keep the server-set source app header `3d-astro` separate from Public. Keep the app API-only. Never connect to PostgreSQL.
- Keep local media under public/assets and record provenance. Use original characters and licensed media. Only the initial game menu may attempt to start music. Respect autoplay denial, Save-Data and manual pause. Load pilot speech and sound effects on demand after a game interaction.
- Prefer native ESM, semantic HTML, CSS, SVG and the installed libraries. Split by responsibility. Route modules compose features. Event handlers should carry intent, not manage network protocol or graphics resources. Format with Prettier.
- Treat untrusted CMS and visitor data as text. Public guestbook reads use GET /api/guestbook. Only the dedicated composer on the canonical live site can post with a fresh Turnstile challenge and the Admin-signed subject. Keep the one-time S256 exchange and the HttpOnly session in the Worker. Never accept a browser-supplied identity, forward a guestbook action from the assistant or reuse Public's legacy callback. Preserve Turnstile for contact, bookings and anonymous messages. Keep personal data, callback URLs, tokens and message text out of logs and analytics. Use only synthetic identities in tests.
- Use Asia/Jakarta for business times, visitor-local time zones for submissions. Preserve the published API routes and presence protocol.
- Verify changed behavior with focused tests. Before a release run type checks, the production build, privacy and interaction tests, screen sizes including two-finger controls, an offline or WebGL-free path, and transfer budgets. Keep writes disabled outside the canonical production origin.
- Only Admin scores ranked rounds. Mirror the contract in the root and Admin when rules change. Keep Practice local and explicit ranked starts behind the `arcade` Turnstile action. Never put the run credential into client-readable state.
- The 3D CV is a same-origin HTML reader backed by rendered pages. Do not expose the PDF, direct storage URLs or signed query strings.
- Keep lower settings available on slow devices and test the 2D to 3D transition. The graphics cap is a target. Measure actual active frames separately from idle time and hidden tabs.
