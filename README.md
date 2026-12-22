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
- `src/shell.html`: the document head, the navigation and the sky panel.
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

The visitor stands on the bank of a lake. Scrolling lifts the view into the open sky, and all sections are
written on that sky. The last section comes back down to the grass. The painter keeps the open sky light by day
(dark text) and dark by night (pale text). `write()` in `gl.js` and `pageColours()` in `sky.js` hold the same rule.

Large headings are painted with strokes too. The real text stays in the page for search engines, screen readers
and browsers without WebGL2.

## What the visitor can do

- Move the pointer: the sky, the lettering, the lake and the grass smear like wet paint. The trees and the
  hills stay still. The grass gives off petals by day and fireflies by night.
- Drag on the sky: this paints on it.
- Drag the sun: this changes the time of day for the whole page.
- Open the sky panel: choose a time and a weather, or save the painting.

Type: Rakkas (headings) and Alegreya Sans (text). Both have the SIL Open Font License.

Live data: approximate location from GeoJS and weather from Open-Meteo. The page asks for the exact
location only when the visitor presses "Use exact location". Without a network it shows Bengaluru.
