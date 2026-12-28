# ~/nau · 3D portfolio

Naufal Rizqullah Firdaus’s playable portfolio for [3d.naufalrf.net](https://3d.naufalrf.net/). Choose a pilot, walk out of the studio or step inside the computer. Each of thirteen stops opens a part of the portfolio. [The main portfolio](https://naufalrf.net/) keeps its own deployment.

## Run locally

Use Node 22.23.4 or later and Bun 1.4.5. Install inside this checkout.

```sh
bun install --frozen-lockfile
bun run dev
```

Open http://127.0.0.1:3007. Development uses local public snapshots, demo forms and same-browser multiplayer. To use a local Admin and Presence server, set `ADMIN_API_URL=http://127.0.0.1:3001` and `PUBLIC_CURSOR_WS_URL=ws://127.0.0.1:3006/ws`. Presence must allow this exact origin. The integration repository sets both for its dev stack.

## Explore

| Action | Keyboard and mouse | Touch |
| --- | --- | --- |
| Choose a pilot | Left or right before Play, Q or 1–6 while exploring | Portraits, arrows or pilot name |
| Walk and sprint | WASD, hold Shift | Move the stick past the outer ring |
| Look and zoom | Mouse, arrows, wheel or +/− | Drag or pinch |
| Clear a gap | Sprint and press Space on the jump cue | Hold the stick and tap ↑ with another finger |
| Open a display | E or click, [ and ] change item | Tap the hologram or its arrows |
| Travel | M to choose Walk or Ride, F for the next stop | Map, destination or ride button |
| Power and wave | R and V | Lightning and hand buttons |
| Browse directly | G opens the guide, Escape releases the cursor | Guide icon, navigation and reader links |

The map can walk a route for you. Manual input takes over. A fall ends at the bottom of the city and returns you to the studio. The radio and spoken guidance have independent opt-in controls. They remain available across in-app navigation.

Low-power devices start with reduced effects. The gear menu includes Light graphics and Reduced motion. Save-Data waits for an explicit 3D request. Direct links open a readable page with a lightweight scene still. Play also has an interactive knot with an SVG fallback. Disabling JavaScript leaves regular links and static content.

## Verify

```sh
bun run verify
bunx --no-install playwright-core install chromium --only-shell
bun run test:journeys
bun run preview:offline
```

The first command formats nothing. It checks source style, Astro diagnostics, unit tests, the built edge Worker and asset budgets. The journey tests use a local browser harness with synthetic identities, messages, slots, actions and Turnstile results.

With the offline preview running on port 3007, use a second terminal for `bun run test:browser` and `bun run measure`. Use `USE_NATIVE_GL=1` with an available X11 GPU for representative motion timing. Set `CHROMIUM_EXECUTABLE_PATH` to run an existing Chromium binary. Browser fixtures require a loopback origin. `bun run preview` is the separate read-only preview for live public content.

- [Runtime boundaries and data sources](docs/ARCHITECTURE.md)
- [Release evidence and known limits](docs/VERIFICATION.md)
- [Pages settings, release checks and rollback](docs/OPERATIONS.md)
- [Media sources and licenses](docs/ASSETS.md)
- [Integration repository](https://github.com/naufalrf4/portfolio-nopal)
