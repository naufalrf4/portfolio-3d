# Media sources

The [article covers](../src/features/portfolio/article-art.js), [service illustrations](../src/features/portfolio/reader-art.js) and [Skyline Sprint course](../src/features/play/sprint-paint.js) are original SVG and Canvas drawings. The sign-in button reuses the Google identity mark from the Admin sign-in view. The game loads no third-party illustration or icon scripts.

| Media in public/assets | Source and use |
|---|---|
| app-192.png and app-512.png | Home Screen icons rendered from the original [~/nau mark](../public/favicon.svg). The web app manifest allows either orientation. |
| avatar.webp and face.webp | Naufal’s existing nauatdev avatar and the pilot face texture. The game loads the face texture. The earlier avatar remains available at its published URL. |
| portrait.webp | Naufal’s existing public About portrait, optimized for the profile, Links, studio computer and rooftop display. A new approved CMS portrait takes priority for About. |
| work/*.webp | Published covers from [Naufal’s projects](https://naufalrf.net/projects), optimized to WebP. [Source list](project-sources.tsv). |
| profile/*.webp | Nine organization logos from Naufal’s published [About](https://naufalrf.net/about) experience records. The [profile snapshot](../src/features/portfolio/portfolio-snapshot.js) pairs each file with its original public asset URL. Logos identify the corresponding organizations. |
| awards/*.webp | Six competition photos from the public Admin achievements feed, resized to WebP. [The award adapter](../src/features/portfolio/achievements.js) pairs each local cover with its published original and prefers a newer upload. |
| pilots.webp, studio*.webp and views/*.webp | Original rendered pilots and stills captured from the same 3D world. Lightweight fallbacks for direct links, reduced data or devices without WebGL. |
| rooftop.hdr | [Rooftop Night by Greg Zaal](https://polyhaven.com/a/rooftop_night), CC0, reduced to 256 × 128 for reflections and light. |
| asphalt*.webp | [Clean Asphalt by Dimitrios Savva](https://polyhaven.com/a/clean_asphalt), CC0, 512 px base color, OpenGL normal and roughness. |
| display.woff2 | Barlow Condensed Black Italic. [SIL Open Font License](../public/assets/OFL.txt). |
| audio/overpass-fm.mp3 | Overpass FM, an original instrumental made with ElevenLabs Music v2.5. The 72-second loop has a beat-matched crossfade at 120 BPM. Stereo MP3 at 128 kbit/s. |
| audio/fx/*.mp3 | 24 ElevenLabs Text to Sound v3 clips for controls, movement, powers, slides, transit and landings. Stereo MP3 at 112 kbit/s. |
| audio/voice/*/*.mp3 | 90 original English lines made with ElevenLabs v4 voices. Each pilot has a greeting, 13 location calls and a computer call. Mono MP3 at 64 kbit/s. The six CV and computer introductions match the embedded reader and arcade. [Captions and clip IDs](../src/features/audio/lines.js). |

Nau uses Liam, Byte uses Will, Fuse uses Charlie, Relay uses George, Echo uses River and Prism uses Matilda. The audio is served locally. The browser never sends visitor data to a voice or music provider.

Three.js and its example modules use the [MIT license](../public/assets/THREE-LICENSE.txt). Geometry, rigging, outfits, lighting, ships, projections, animations, textures drawn in code and the service illustrations belong to this project. This repository includes no movie character, film recording, real guestbook identity, credential or raw résumé.
