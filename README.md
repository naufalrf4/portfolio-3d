# ~/nau · 3D portfolio

Naufal Rizqullah Firdaus’s playable portfolio for [3d.naufalrf.net](https://3d.naufalrf.net/). Choose a pilot, walk out of the studio or step inside the computer. Thirteen stops connect the studio and rooftop displays. [The main portfolio](https://naufalrf.net/) keeps its own deployment.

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
| Choose a pilot | Left or right before Explore, Q or 1–6 while exploring | Portraits, arrows or pilot name |
| Walk and sprint | WASD, hold Shift | Move the stick past the outer ring |
| Slide | C or left Ctrl while moving | Keep the stick moving and tap Slide |
| Look and zoom | Mouse, arrows, wheel or +/− | Drag or pinch |
| Clear a gap | Sprint and press Space on the jump cue | Hold the stick and tap ↑ with another finger |
| Open a display | E or click, [ and ] change item | Tap the hologram or its arrows |
| Travel | M to choose Walk or Ride, F for the next stop | Map, destination or ride button |
| Power and wave | R and V | Lightning and hand buttons |
| Browse directly | G opens the guide, Escape releases the cursor | Guide icon, navigation and reader links |

The first visit includes a three-step studio tour. Skip it or replay it from How to play. Choose **Explore city** for About, then follow the walkways to Services, Guestbook, Work, Contact, Meeting and Assistant. Continue to Achievements, Publications, CV, Links and NGL. The map lets you walk or ride to another stop. Move to take over from automatic walking. A fall ends at street level and returns you to the studio.

Choose **Enter computer** in the studio. The center terminal launches **Packet Rush**. Collect twelve cubes, change lanes to dodge gates and keep a streak for extra points. Focus the track and press Space to start or pause a run. Use arrow keys, touch controls or tap either half of the track to steer. The other terminals open Publications and the AI assistant. Play also has a direct link for visitors who prefer the reader. CV opens the current PDF in its own tab.

Multiverse Radio plays Overpass FM from the menu if your browser allows it. Otherwise the first game interaction starts the track. Pause, mute or change the volume on the radio. Each pilot has a voice and introduces the places you visit. Switch off **Voice & effects** in the welcome screen or controls to keep the captions without the calls.

The [guestbook](https://3d.naufalrf.net/guestbook) displays public notes and portraits without a login. Walk up to the projection to see the messages rotate. Use the arrows to choose a message, pause the rotation, or open the reader for the full list. To leave a public note on the live site, sign in with Google from the wall, check the visible profile and post up to 500 characters. The assistant links to the composer. Previews allow reading only. To send Naufal a private message, open Contact or Anonymous Notes.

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
