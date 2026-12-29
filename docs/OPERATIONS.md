# Cloudflare Pages

Use project `naufalrf-3d`, branch `main`, repository root, build command `bun install --frozen-lockfile && bun run build`, output `dist`. The build produces static Astro routes and bundles one advanced-mode `_worker.js`. Only static assets and the favicon bypass the Worker. Production entry is https://3d.naufalrf.net. Keep the Public project, root domain and private R2 bucket unchanged.

## Configuration

- `wrangler.toml` owns versions, site URL, Admin origin, Presence socket and write flag. Both the Worker and client require the canonical HTTPS origin for submission. Preview domains have no write capability.
- Configure `PUBLIC_TURNSTILE_SITE_KEY` on Pages using the existing authorized public widget. Its verification secret stays with Admin. Keep the five actions guestbook, contact, booking, ngl-message and arcade consistent with Admin.
- Allow the exact new HTTPS origin in Admin and Presence. Include the host without scheme in Admin's Turnstile hostname list. Preserve existing entries. Health checks must keep the /presence prefix.
- Release the Admin single-use code endpoint before enabling the live 3D composer. The Pages Worker needs no signing key. Use only `/api/v1/public/auth/3d` for this handoff. Legacy credential URLs are scrubbed. The original Public site keeps its own login flow.
- Test the return path, state, cookies, failed verification and logout with synthetic identities. Never record sign-in URLs, headers, signed URLs or the contents of notes. In production check the signed-out session, canonical redirect host and Guestbook read path without creating content.
- Check the verification area on a narrow phone. The [Turnstile layout options](https://developers.cloudflare.com/turnstile/get-started/client-side-rendering/widget-configurations/) require 300 px for flexible width. The shared form handler uses compact mode below that width and on small phones in either orientation. Use synthetic proofs only in the isolated test harness.
- The production domain accepts only matching-origin JSON submissions. Keep rate limits, Turnstile challenges and Admin moderation. Anonymous messages use `POST /api/messages` separately from the public wall.
- Keep the Worker's `Cache-Control: no-transform` on HTML. Check a deployed reader with the browser console open. Unexpected edge scripts can conflict with the content security policy and bypass the first-party analytics exclusions.

## API prerequisites

Publish Admin and its matching migrator, promote both image tags and confirm migration 0019 before enabling the new arcade client. The existing game column accepts Sprint. No extra migration is needed. Check all four leaderboard reads and the first CV page. Log only status, page count and size. Admin owns the private resume, database and Turnstile verification. Never put those credentials in the Pages project.

Release matching game rules close together. A ranked session started with an earlier set of rules may need a refresh and a fresh start. Keep historical completed rounds and scores. Never rescore an old run from a browser payload.

If the game is rolled back, leave the additive table and Admin endpoints in place. Roll forward with a correction for any server issue. Coordinate a server rollback with the earlier Pages version so ranked submissions and preview requests are not sent to an unsupported API.

## Release and rollback

1. Run the checks in the README and review the game on desktop and touch layouts. Keep CI green. Publish the immutable app revision before updating the integration repository's submodule.
   On desktop, turn the camera during the walk to About, open and close the map, open a reader and return, then switch tabs for more than five seconds. Each return must allow mouse movement without another click. Check that Escape releases the cursor and L resumes mouse look.
2. Verify the Pages deployment and the custom hostname, then check a direct project, the guestbook read path, meeting availability, the Presence health endpoint and two simultaneous players. Exercise submissions in the fixture harness. Avoid live test reservations, messages and guestbook posts.
3. Test a missing path for HTTP 404 and /publications with Accept set to text/markdown. Confirm route metadata, robots.txt, llms.txt, sitemap.xml and rss.xml. Check that disabling WebGL leaves the portfolio accessible.
4. Open the custom hostname in a fresh browser. Confirm the entry module and its imported assets return 200 with the expected MIME types on both hostnames. A successful Pages build can precede asset propagation. If the recovery menu stays on screen after a retry, check the HTML’s script hash against the deployed assets before updating the integration pin.
   Compare poster bytes using the complete URLs from the released HTML. The custom domain caches each image for a day. When changing the artwork, use the revision reported by the catalog test in `src/shared/assets.js`. Desktop, mobile, reader and Open Graph images share this revision.
5. Select a pilot, confirm that the corresponding greeting plays, walk to About and ride to Guestbook. Verify the projected portraits, manual paging and the radio’s pause control. Test denied autoplay, a direct reader load, the HTML reader at /cv and rendered page navigation without a PDF response. Check a clip under `/assets/audio/voice/` and the music track for the correct MIME type.
6. Enter fullscreen from the tour on a touch device, rotate both ways, open Work and return to the same roof. Check native exit. A refused request must leave Start usable. Verify the manifest and both PNG sizes at their public asset URLs.
7. For a regression, roll back this Pages project to its last verified deployment and align the integration pin. For a first-release withdrawal, detach only the 3D custom domain and its own DNS record. If removing the integration, remove only the added origin and hostname from the service lists. Keep the existing main portfolio, service images, data store and other hostnames intact.
