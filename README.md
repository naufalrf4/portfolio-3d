# ~/nau · 3D portfolio

Naufal Rizqullah Firdaus’s playable portfolio at **3d.naufalrf.net**. Astro builds a static set of entry points. A shared browser scene powers the studio and twelve destinations. Cloudflare Pages handles same-origin requests to the existing Admin API.

Use Bun 1.4.5 and Node 22.23.4 or newer in this checkout.

```sh
bun install --frozen-lockfile
bun run dev
bun run check
bun run build
bun run preview
```

Development and Pages preview listen on loopback port 3007. Stop one before starting the other. The primary portfolio at [naufalrf.net](https://naufalrf.net) runs independently.
