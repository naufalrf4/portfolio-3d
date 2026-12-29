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
| Look and zoom | Drag or use arrows, L toggles mouse look, wheel or +/− | Drag or pinch |
| Clear a gap | Sprint and press Space on the jump cue | Hold the stick and tap ↑ with another finger |
| Open a display | E opens the section. [ and ] change item, Enter opens it | Tap the hologram or its arrows |
| Travel | M to choose Walk or Ride, F for the next stop | Map, destination or ride button |
| Power and wave | R and V | Lightning and hand buttons |
| Browse directly | G opens the guide, Escape releases the cursor | Guide icon, navigation and reader links |

**Fullscreen** is in the tour, pilot welcome and top bar. Turn your phone sideways for more room around the pilot, or stay in portrait. You can rotate during a trip. Use the same button to exit. If Safari has no fullscreen control, use Share and Add to Home Screen, then launch the saved web app.

The first visit includes a three-step studio tour. Skip it or choose **How to play** and **Replay studio tour** to see it again. Choose **Explore city** for About, then follow the walkways to Services, Guestbook, Work, Contact, Meeting and Assistant. Continue to Achievements, Publications, CV, Links and NGL. The map lets you walk or ride to another stop. Move to take over from automatic walking. Roof edges stop a walk, sprint or slide. Use a jump cue to cross to another roof. Missed jumps return to a supported landing.

The active hologram shows the selected item and up to two other entries. Tap a preview to select it, then tap the main panel or Open. You can also open a note directly on the Guestbook wall. In Work this opens the selected project. Awards and Publications scroll to the selected record. The guide and the reader navigation are available without walking.

The center terminal in the studio computer opens the [arcade](https://3d.naufalrf.net/playground). The side terminals open Publications and the assistant.

- **Packet Rush** uses the arrows or touch controls to change lanes and collect packets.
- **Echo Grid** plays a pattern. Repeat it on the nine pads or with the number keys.
- **Circuit Flip** toggles a cell and its neighbors. Light the board in twelve taps or fewer.

Choose a player name. Enter starts local practice. **Play ranked** on the live site checks Turnstile and can publish the name and score. Use a nickname you are comfortable sharing. Opening settings, rotating the screen or toggling fullscreen pauses the current run. Select **Resume** when ready. All three games have four rounds and three lives. Ranked runs expire after ten minutes.

Open **CV** to read the current résumé inside the portfolio. Zoom, fit, drag and keyboard controls stay in the reader. The 3D app never receives the original PDF. A visible document can still be captured.

Multiverse Radio plays Overpass FM from the menu if your browser allows it. Otherwise the first game interaction starts the track. Pause, mute or change the volume on the radio. Each pilot has a voice and introduces the places you visit. Switch off **Voice & effects** in the welcome screen or controls to keep the captions without the calls.

The [guestbook](https://3d.naufalrf.net/guestbook) displays public notes and portraits without a login. Walk up to the projection to see the messages rotate. Use the arrows to choose a message, pause the rotation, or open the reader for the full list. To leave a public note on the live site, sign in with Google from the wall, check the visible profile and post up to 500 characters. The assistant links to the composer. Previews allow reading only. To send Naufal a private message, open Contact or Anonymous Notes.

Open **Controls and graphics** in the top bar. The **Settings** panel offers Auto, Saver, Balanced and High graphics, an Auto, 30 or 60 FPS cap, a live counter, reduced motion, sound and the controls guide. A preset is an upper limit. Auto starts from device hints and monitors actual frames. The counter reads Idle when the scene sleeps. If even the lowest setting struggles, use **Browse in 2D** in Settings. This frees the WebGL context and saves the choice. **Enable 3D** restores it. Save-Data starts in the lighter view. Direct links and the arcade also work without WebGL. Without JavaScript you can still browse the static content.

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
