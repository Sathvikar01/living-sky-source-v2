# Living Sky

The portfolio of Sathvik A R. The page is an oil painting of the sky above the visitor. It follows the
real sun, moon and weather, and it is painted with real brush strokes in WebGL2.

## Build

```sh
npm install
npm run build   # writes index.html
npm run check   # fails when index.html is out of date
```

Serve this folder with any static server, for example `npx serve .`. The built `index.html` and `fonts/`
are committed, so a deployment needs no build step.

## Files

- `src/data.js`: all content. Change text here.
- `src/shell.html`: the document head, the top bar and the sky panel.
- `src/sky.js`: sun, moon, weather and colours. No DOM.
- `src/gl.js`: the painter.
- `src/app.js`: page behaviour and live data.
- `src/icons.js`: the drawn project marks.
- `src/style.css`: styles.
- `build.mjs`: renders the content to HTML and puts CSS and JavaScript in the page.

## How the painting works

1. Three small reference images (sky, bank with trees, meadow) are drawn from the current sky.
2. Brush strokes are instanced quads. Each stroke reads one colour from a reference, follows its edges,
   and is drawn once into a texture that keeps the paint.
3. Each frame is one composite pass over those textures. It adds the lake, wind, stars, rain and pointer.
4. A few new strokes land on the sky all the time, so the clouds move. When the light or the weather
   changes, new strokes cover the old picture.

Behind text, the picture turns into broad calm strokes. Each one takes its colour from a small blurred copy of
the scene, so every section has the colours of the live sky. There are no coloured panels.

The name is a fourth texture between the sky and the trees. The `h1` stays in the page for search engines,
screen readers and browsers without WebGL2.

Live data: approximate location from GeoJS and weather from Open-Meteo. The page asks for the exact
location only when the visitor presses "Use exact location". Without a network it shows Bengaluru.
