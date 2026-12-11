# RouteReel

Turn your travel routes into an animated map video for TikTok / Reels.

## Features
- Satellite globe (Sentinel-2 cloudless by EOX) or light / dark / colorful vector maps (OpenFreeMap), 3D globe projection
- Place search (Photon), road routes for car / bus / bike / walk (OSRM demo server, straight-line fallback)
- Plane (great-circle arc), train (curved, optional railway ticks), boat (curved) legs
- Smooth animation: the line draws itself, the vehicle rides on its tip, the camera follows and
  zooms out on long flights, place labels with flags, photo cards, km / country counter,
  final zoom-out with a title card and total kilometers
- Deterministic frame-by-frame export to MP4 (H.264 via WebCodecs + mp4-muxer), WebM fallback;
  1080×1920, 1920×1080 or 1080×1080 at 30 / 60 fps
- Everything runs in the browser; projects are saved in localStorage

## Architecture
- `src/engine/timeline.ts` – builds the timeline (leg timings, camera zooms, labels) from the project
- `src/engine/renderState.ts` – pure `renderStateAt(timeline, t)`: camera, vehicle, line progress, labels…
- `src/engine/draw.ts` – draws a frame state onto a 2D canvas (lines, pins, labels, vehicle, HUD)
- `src/engine/stage.ts` – owns the MapLibre map + overlay canvas, renders preview and export frames
- `src/engine/exporter.ts` – frame-by-frame video encoding
- The composition is always laid out at a fixed design size (e.g. 540×960) and scaled with CSS for
  the preview; the export renders the same layout at 2×, so preview and video match exactly.

```bash
npm install
npm run dev
```

Flags: [flag-icons](https://github.com/lipis/flag-icons) (MIT). Country shapes: Natural Earth (public domain).
