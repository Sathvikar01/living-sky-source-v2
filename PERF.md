# Performance

Measured on 22 December 2026. Chromium, Windows 11, Intel Iris Xe (ANGLE D3D11), Core i7-1355U.
The computer was busy with other work, so load times vary between runs. Read them as a range.

## Before and after

"Before" is commit `29c2ec2`, the last build with the eight-pass renderer.

| Measurement | Before | After | Method |
|---|---:|---:|---|
| GPU work per frame at 1280 × 720 | 27.45 ms | 1.3 to 1.6 ms in the hero, 1.0 to 1.7 ms behind text | Before: the earlier edition of this file. After: `__painter.bench(40)`, five runs each |
| Passes per frame | 8 | 1 in the hero; 1 large and 3 small behind text; plus a few new strokes | Source |
| Page ready (DOMContentLoaded), local server | 24 s and 43 s | 0.2 to 1.6 s in six runs, 5.5 s in one | Before: two cold runs. After: seven runs |
| Frame interval, median and p95, 1366 × 768 | about 67 ms median | 17 and 17 to 18 ms | `requestAnimationFrame` |
| `index.html` | 176,977 B (57.3 kB gzip) | 117,879 B (40.8 kB gzip) | File size |
| Web fonts | 3 families from Google | 2 files from this site, 62,972 B | File size |
| `backdrop-filter` glass panes | 42 | 0 | Source |

The two GPU values use different scripts on the same GPU. The after value is the composite only, and it leaves
out the first reading after a resize (63 ms, when the broad strokes are planned again). The
times before "ready" include the browser start, which was 5 to 13 s in those two runs.

Other values after the change: 5.6 to 7.4 MB of JavaScript heap (22 MB in one run before garbage collection), 16.5 MB of textures at 1366 × 768, about
650 DOM nodes.

## Why it is faster

- **Paint stays.** A brush stroke is drawn once into a texture. The old renderer filtered the whole
  picture again for each frame.
- **Shaders link in parallel.** The page uses `KHR_parallel_shader_compile` and shows a CSS sky until the
  painter is ready. Linking takes 2 to 2.7 s on this computer, but it does not block the page.
- **It simplifies.** Behind text, broad strokes replace the detailed picture. Their positions are drawn once;
  each frame only looks up colours from a small blurred copy of the scene, at about 15 frames per second at rest.
- **It stops.** No frame is drawn when the tab is hidden.
- **It rests.** The painting runs at 30 frames per second when nothing moves, and at full rate when the
  visitor scrolls or paints. If frames are late, it lowers the canvas resolution.
- **HTML is prerendered.** The content is in the page. JavaScript adds only the sky and the live data.

## Known limits

- One long task remains at the start, when the strokes are planned and uploaded. It took 70 to 400 ms in most
  runs and 800 ms in the slowest run of the final stroke planner.
- With reduced motion, the painting is a still picture. It changes only when the weather, the time or the
  scroll position changes.
- Without WebGL2, the page shows the CSS sky and the name as text.

## Repeat the measurement

Open the page and run this in the console:

```js
__painter.info()     // size, strokes, texture memory, GL error, start times in ms
__painter.bench(40)  // milliseconds for each composite, with a GPU sync
```
