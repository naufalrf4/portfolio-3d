# Cloudflare Pages

Use project `naufalrf-3d`, branch `main`, repository root, build command `bun install --frozen-lockfile && bun run build`, output `dist`. The build produces static Astro routes and bundles one advanced-mode `_worker.js`. Only static assets and the favicon bypass the Worker. Production entry is https://3d.naufalrf.net. Keep the Public project, root domain and private R2 bucket unchanged.

## Configuration

- `wrangler.toml` owns versions, site URL, Admin origin, Presence socket and write flag. Both the Worker and client require the canonical HTTPS origin for submission. Preview domains have no write capability.
- Configure `PUBLIC_TURNSTILE_SITE_KEY` on Pages using the existing authorized public widget. Its verification secret stays with Admin. Keep the four actions contact, booking, guestbook and ngl-message consistent with Admin.
- Allow the exact new HTTPS origin in Admin and Presence. Include the host without scheme in Admin's Turnstile hostname list. Preserve existing entries. Health checks must keep the /presence prefix.
- Guestbook login requires a separate, high-entropy `GUESTBOOK_SESSION_KEY` binding. Leave it unset while Admin's legacy completion still includes a seven-day bearer and identity in a redirect query. An immediate edge redirect limits subsequent exposure but cannot remove the initial request URL. Upgrade that handoff before enabling live login. Never reuse the Admin signing key or Turnstile verification secret.
- The production domain accepts only matching-origin JSON submissions. Keep server-verified identity, rate limits, Turnstile challenges and guestbook moderation. Preview identity and confirmation tests use synthetic data.
- Keep the Worker's `Cache-Control: no-transform` on HTML. Check a deployed reader with the browser console open. Unexpected edge scripts can conflict with the content security policy and bypass the first-party analytics exclusions.

## Release and rollback

1. Run the checks in the README and review the game on desktop and touch layouts. Keep CI green. Publish the immutable app revision before updating the integration repository's submodule.
2. Verify the Pages deployment and the custom hostname, then check a direct project, the guestbook read path, meeting availability, the Presence health endpoint and two simultaneous players. Exercise submissions in the fixture harness. Avoid live test reservations, messages and guestbook posts.
3. Test a missing path for HTTP 404 and an article with Accept set to text/markdown. Confirm route metadata, robots.txt, llms.txt, sitemap.xml and rss.xml. Check that disabling WebGL leaves the portfolio accessible.
4. Open the custom hostname in a fresh browser. Confirm the entry module and its imported assets return 200 with the expected MIME types on both hostnames. A successful Pages build can precede asset propagation. If the recovery menu stays on screen after a retry, check the HTML’s script hash against the deployed assets before updating the integration pin.
5. For a regression, roll back this Pages project to its last verified deployment and align the integration pin. For a first-release withdrawal, detach only the 3D custom domain and its own DNS record. If removing the integration, remove only the added origin and hostname from the service lists. Keep the existing main portfolio, service images, data store and other hostnames intact.
