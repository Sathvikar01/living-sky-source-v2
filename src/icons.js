/* Drawn marks. Used at build time for the page and at run time for the sky button. */
export const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
/* ================= icons & emblems ================= */
/* One stroke system for every drawn mark: 1.6 units on a 48 grid (0.8 on 24), round caps and joins,
   ink in currentColor, the domain colour as a watercolour wash plus botanical accents. Strokes marked
   .dr draw themselves on when their card is revealed; small parts loop gently (sway, breathe, spin). */
export const ICON = {
  GitHub: '<svg class="ico" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 .5a11.5 11.5 0 0 0-3.64 22.41c.58.1.79-.25.79-.56v-2c-3.2.7-3.88-1.37-3.88-1.37-.52-1.33-1.28-1.69-1.28-1.69-1.05-.71.08-.7.08-.7 1.16.08 1.77 1.19 1.77 1.19 1.03 1.77 2.7 1.26 3.36.96.1-.75.4-1.26.73-1.55-2.55-.29-5.24-1.28-5.24-5.68 0-1.26.45-2.28 1.19-3.09-.12-.29-.52-1.46.11-3.05 0 0 .97-.31 3.17 1.18a11 11 0 0 1 5.77 0c2.2-1.49 3.17-1.18 3.17-1.18.63 1.59.23 2.76.11 3.05.74.81 1.19 1.83 1.19 3.09 0 4.41-2.7 5.38-5.26 5.67.41.36.78 1.06.78 2.14v3.17c0 .31.21.67.8.56A11.5 11.5 0 0 0 12 .5Z"/></svg>',
  LinkedIn: '<svg class="ico" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M4.98 3.5a2.5 2.5 0 1 1 0 5 2.5 2.5 0 0 1 0-5ZM3 9.75h4v11H3v-11Zm6.5 0h3.83v1.5h.06c.53-1 1.84-2.05 3.79-2.05 4.05 0 4.8 2.67 4.8 6.13v5.42h-4v-4.8c0-1.15-.02-2.62-1.6-2.62-1.6 0-1.84 1.25-1.84 2.54v4.88h-4v-11Z"/></svg>',
  Email: '<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4.6 5.4h14.8a2.1 2.1 0 0 1 2.1 2.1v9a2.1 2.1 0 0 1-2.1 2.1H4.6a2.1 2.1 0 0 1-2.1-2.1v-9a2.1 2.1 0 0 1 2.1-2.1Z"/><path d="m3.3 6.7 7.3 5.8a2.3 2.3 0 0 0 2.8 0l7.3-5.8"/><path d="M16.2 16.9c.1-1.7 1.3-2.8 3.1-2.9-.1 1.7-1.3 2.8-3.1 2.9Z" fill="currentColor" stroke="none" opacity=".75"/></svg>',
  X: '<svg class="ico" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M17.75 3h3.07l-6.7 7.66L22 21h-6.17l-4.83-6.32L5.47 21H2.4l7.17-8.2L2 3h6.33l4.37 5.78L17.75 3Zm-1.08 16.2h1.7L7.4 4.73H5.58L16.67 19.2Z"/></svg>',
  Close: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M6.4 6.9c3.7 3.2 7.4 6.9 11.1 10.5"/><path d="M17.5 6.5c-3.5 3.7-7.2 7.4-11 10.9"/></svg>',
};
export const DOMAIN_COLOR = { ai: "#7fd1ae", product: "#f0b44c", systems: "#6fa8c7", xr: "#b996ea", graphics: "#ec7f62", toolkit: "#6FA8C7", simulation: "#ef5b3a" };
const f1 = (v) => (Math.round(v * 10) / 10).toString();
/* a soft irregular watercolour blob (deterministic) */
function blob(cx, cy, r, seed, n = 7) {
  let s = seed * 9301 + 49297; const rnd = () => ((s = (s * 9301 + 49297) % 233280) / 233280);
  const P = []; for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2 + rnd() * 0.4, rr = r * (0.82 + rnd() * 0.3); P.push([cx + Math.cos(a) * rr, cy + Math.sin(a) * rr * 0.92]); }
  let d = `M${f1(P[0][0])} ${f1(P[0][1])}`;
  for (let i = 0; i < n; i++) {
    const p0 = P[(i - 1 + n) % n], p1 = P[i], p2 = P[(i + 1) % n], p3 = P[(i + 2) % n];
    d += `C${f1(p1[0] + (p2[0] - p0[0]) / 6)} ${f1(p1[1] + (p2[1] - p0[1]) / 6)} ${f1(p2[0] - (p3[0] - p1[0]) / 6)} ${f1(p2[1] - (p3[1] - p1[1]) / 6)} ${f1(p2[0])} ${f1(p2[1])}`;
  }
  return d + "Z";
}
const dr = (d, i = 0, extra = "") => `<path class="dr" pathLength="1" style="--i:${i}" d="${d}" ${extra}/>`;
/* a leaf with a midrib, base at (x,y), pointing along angle (deg, 0 = up), swaying from its base */
const leafP = (len, w) => `M0 0C${f1(w)} ${f1(-len * 0.28)} ${f1(w * 0.85)} ${f1(-len * 0.8)} 0 ${f1(-len)}C${f1(-w * 0.85)} ${f1(-len * 0.8)} ${f1(-w)} ${f1(-len * 0.28)} 0 0Z`;
const leaf = (x, y, len, ang, a, delay = 0, op = 0.9) => `<g transform="translate(${f1(x)} ${f1(y)}) rotate(${ang})"><g class="sway" style="--sd:${delay}s"><path d="${leafP(len, len * 0.36)}" fill="${a}" fill-opacity="${op}" stroke="none"/><path d="M0 -.6V${f1(-len * 0.78)}" stroke="#0d1410" stroke-opacity=".35" stroke-width=".7"/></g></g>`;
export function emblem(p) {
  const a = DOMAIN_COLOR[p.domain] || "#f3bf55";
  const seed = [...p.id].reduce((s, c) => s + c.charCodeAt(0), 0);
  const wash = (cx, cy, r) => `<g class="wash"><path d="${blob(cx, cy, r, seed)}" fill="${a}" fill-opacity=".2" stroke="none"/><path d="${blob(cx + 2.5, cy + 2, r * 0.62, seed + 7)}" fill="${a}" fill-opacity=".16" stroke="none"/></g>`;
  const S = (inner) => `<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${inner}</svg>`;
  switch (p.id) {
    case "triage": return S(wash(24, 25, 15) +
      dr("M24 6.5C29 9 33.8 9.7 38.5 9.9C38.8 22.2 34.4 34.6 24 41.5C13.6 34.6 9.2 22.2 9.5 9.9C14.2 9.7 19 9 24 6.5Z", 0) +
      dr("M24 36.5C24 31 24 27 24 22.5", 1) + dr("M24 27.5C21.6 24.6 18.8 22.6 15.8 20", 2) + dr("M24 27.5C26.4 24.6 29.2 22.6 32.2 20", 2) + dr("M24 22.5V16.8", 3) +
      leaf(15.8, 20, 6.2, -52, a, 0) + leaf(32.2, 20, 6.2, 52, a, -1.8) +
      `<circle class="breathe" cx="24" cy="14.6" r="2.3" fill="${a}" stroke="none"/>` + dr("M17.5 32.5h3.6M26.9 32.5h3.6", 4, `stroke-opacity=".55"`));
    case "evidence": return S(wash(22, 24, 14) +
      dr("M11 8.5h14.8l6.2 6.2V37a2 2 0 0 1-2 2H11a2 2 0 0 1-2-2V10.5a2 2 0 0 1 2-2Z", 0) + dr("M25.8 8.5v6.2H32", 1) +
      dr("M13.6 17.2h8.2M13.6 21.6h10.4M13.6 26h5.6", 2, `stroke-opacity=".6"`) +
      `<g class="bob"><path d="M37.2 30.6a7.6 7.6 0 1 1-15.2 0a7.6 7.6 0 1 1 15.2 0Z" fill="${a}" fill-opacity=".18" stroke="none"/>` +
      dr("M37.2 30.6a7.6 7.6 0 1 1-15.2 0a7.6 7.6 0 1 1 15.2 0Z", 3) + dr("M35.2 36.2 41.6 42.6", 4, `stroke-width="2.6"`) +
      dr("M25.4 34c2-3.6 5-5.6 8.6-6.3M28.2 32.1l-.7-2.5M30.8 30.1l-.3-2.3M28.9 31.5l2.3.5", 5, `stroke="${a}" stroke-width="1.2"`) +
      `<path d="M32.6 26.4a5 5 0 0 1 2.6 2.6" stroke="#fff" stroke-opacity=".6" stroke-width="1"/></g>`);
    case "cardsense": return S(wash(22, 29, 14) +
      `<g transform="rotate(-9 20 23)" opacity=".6">${dr("M8 15h22a3 3 0 0 1 3 3v11a3 3 0 0 1-3 3H8a3 3 0 0 1-3-3V18a3 3 0 0 1 3-3Z", 0)}</g>` +
      `<path d="M14 21.5h24a3 3 0 0 1 3 3v12a3 3 0 0 1-3 3H14a3 3 0 0 1-3-3v-12a3 3 0 0 1 3-3Z" fill="${a}" fill-opacity=".16" stroke="none"/>` +
      dr("M14 21.5h24a3 3 0 0 1 3 3v12a3 3 0 0 1-3 3H14a3 3 0 0 1-3-3v-12a3 3 0 0 1 3-3Z", 1) + dr("M11 27h30", 2, `stroke-opacity=".7"`) +
      dr("M15.6 31h5.2v4.2h-5.2Z", 3, `stroke-width="1.2"`) + dr("M24.5 34.6c2.4-.2 3.9-2.3 6.2-2.6", 3, `stroke="${a}" stroke-width="1.3"`) +
      dr("M34 21.5c-.2-4.2.6-7.8 2.8-10.8", 4, `stroke="${a}"`) + leaf(36.8, 10.7, 6.4, 38, a, 0) + leaf(34.3, 16.2, 5.2, -58, a, -2.2));
    case "sunroom": {
      let rays = ""; for (let i = 0; i < 8; i++) { const t = (i / 8) * Math.PI * 2; rays += `M${f1(24 + Math.cos(t) * 4.8)} ${f1(26 + Math.sin(t) * 4.8)}L${f1(24 + Math.cos(t) * 6.7)} ${f1(26 + Math.sin(t) * 6.7)}`; }
      return S(wash(24, 26, 15) +
        dr("M21.2 14.6C16.4 19 13.4 24 12.6 29.6", 1, `stroke-opacity=".75"`) + dr("M26.8 14.6C31.6 19 34.6 24 35.4 29.6", 1, `stroke-opacity=".75"`) + dr("M16.4 35C21.2 37.2 26.8 37.2 31.6 35", 2, `stroke-opacity=".75"`) +
        leaf(14.2, 23, 4.4, -70, a, -1) + leaf(33.8, 23, 4.4, 70, a, -3) + leaf(24, 36.6, 4.2, 180, a, -2) +
        [[24, 11], [12.6, 33.6], [35.4, 33.6]].map(([x, y], i) => `<circle cx="${x}" cy="${y}" r="4.2" fill="${a}" fill-opacity=".32" stroke="none"/>` + dr(`M${x + 4.2} ${y}a4.2 4.2 0 1 1-8.4 0a4.2 4.2 0 1 1 8.4 0Z`, 0)).join("") +
        `<circle class="breathe" cx="24" cy="11" r="6.6" stroke="${a}" stroke-opacity=".55" stroke-width="1"/>` +
        `<circle cx="24" cy="26" r="3" fill="${a}" stroke="none"/><path class="spin" d="${rays}" stroke="${a}" stroke-width="1.3"/>`);
    }
    case "singularity": {
      let pet = "", dots = "";
      for (let i = 0; i < 5; i++) {
        const t = -Math.PI / 2 + (i * 2 * Math.PI) / 5, c = Math.cos(t), s = Math.sin(t), nx = -s, ny = c;
        const tip = [24 + 16 * c, 24 + 16 * s], b1 = [24 + 5 * c + 4.2 * nx, 24 + 5 * s + 4.2 * ny], b2 = [24 + 5 * c - 4.2 * nx, 24 + 5 * s - 4.2 * ny];
        const q1 = [24 + 13 * c + 5.4 * nx, 24 + 13 * s + 5.4 * ny], q2 = [24 + 13 * c - 5.4 * nx, 24 + 13 * s - 5.4 * ny];
        const d = `M${f1(b1[0])} ${f1(b1[1])}C${f1(q1[0])} ${f1(q1[1])} ${f1(tip[0] + 1.5 * nx)} ${f1(tip[1] + 1.5 * ny)} ${f1(tip[0])} ${f1(tip[1])}C${f1(tip[0] - 1.5 * nx)} ${f1(tip[1] - 1.5 * ny)} ${f1(q2[0])} ${f1(q2[1])} ${f1(b2[0])} ${f1(b2[1])}`;
        pet += `<path d="${d}Z" fill="${a}" fill-opacity="${(0.14 + 0.06 * i).toFixed(2)}" stroke="none"/>` + dr(d, i);
        dots += `<circle class="breathe" style="--sd:${(-i * 0.7).toFixed(1)}s" cx="${f1(tip[0])}" cy="${f1(tip[1])}" r="1.9" fill="${a}" stroke="none"/>`;
      }
      return S(wash(24, 24, 15) + `<g class="spin" style="animation-duration:60s;transform-box:view-box;transform-origin:24px 24px">${pet}${dots}</g><circle class="breathe" cx="24" cy="24" r="4.4" fill="${a}" stroke="none"/><circle cx="24" cy="24" r="4.4"/>`);
    }
    case "eternal": return S(wash(24, 21, 14) +
      `<circle class="breathe" cx="24" cy="17" r="11" stroke="${a}" stroke-opacity=".5" stroke-width="1"/><circle cx="24" cy="17" r="8.6" fill="#10131c" fill-opacity=".6" stroke="none"/>` +
      dr("M32.6 17a8.6 8.6 0 1 1-17.2 0a8.6 8.6 0 1 1 17.2 0Z", 0, `stroke="${a}"`) + `<path d="M18.6 12.4a7 7 0 0 1 4.2-3" stroke="#fff" stroke-opacity=".55" stroke-width="1"/>` +
      dr("M11.5 42 32.6 20.6", 1) + dr("M36.5 42 15.4 20.6", 1) + dr("M14.4 35.6l4 4M33.6 35.6l-4 4", 2) +
      dr("M6 43.2h36", 3, `stroke-opacity=".55"`) + dr("M8.6 43.2c.4-2 1.3-3.2 2.6-3.8M10.6 43.2c.1-1.3.6-2.2 1.4-2.7M39.4 43.2c-.4-2-1.3-3.2-2.6-3.8M37.4 43.2c-.1-1.3-.6-2.2-1.4-2.7", 4, `stroke="${a}" stroke-width="1.2"`) +
      `<path class="breathe" d="M24 27.6l.9 2.1 2.1.9-2.1.9-.9 2.1-.9-2.1-2.1-.9 2.1-.9Z" fill="${a}" stroke="none"/>`);
    // a store of data that is almost gone, and the mark that says it is
    case "ghost": return S(wash(21, 24, 14) +
      `<g stroke-dasharray="2.4 3.4"><path d="M8 12C8 8.6 34 8.6 34 12C34 15.4 8 15.4 8 12ZM8 12V34C8 37.6 24 38.4 27 36.6M34 12V22M8 19.4C8 22.8 34 22.8 34 19.4M8 26.8C8 29.6 20 30.6 25 30"/></g>` +
      `<g class="breathe"><circle cx="34.5" cy="32.5" r="8" fill="${a}" fill-opacity=".45"/><path d="M30.8 32.8L33.5 35.6L38.6 29.4" stroke-width="2.2"/></g>`);
    case "ember": return S(wash(24, 27, 15) +
      `<g class="flick"><path d="M24 41c-6.6 0-10.4-4.6-9.6-10 .6-4 3.8-6.4 5-10.8 2.6 2.4 3.2 5 2.8 7.2 2.2-2.2 3.8-5.6 3.2-9.8 5 3.2 10.4 8.8 10 15.2-.3 4.6-4.6 8.2-11.4 8.2Z" fill="${a}" fill-opacity=".3" stroke="none"/></g>` +
      dr("M24 41c-6.6 0-10.4-4.6-9.6-10 .6-4 3.8-6.4 5-10.8 2.6 2.4 3.2 5 2.8 7.2 2.2-2.2 3.8-5.6 3.2-9.8 5 3.2 10.4 8.8 10 15.2-.3 4.6-4.6 8.2-11.4 8.2Z", 0) +
      `<circle class="breathe" cx="24" cy="33" r="2.6" fill="${a}" stroke="none"/>`);
    case "skills": {
      const L = [[16.6, 38.6, 6.4, -64], [18.6, 36.6, 6.2, 34], [19.6, 33.8, 6, -66], [21.4, 31.6, 5.8, 32], [21.8, 28.6, 5.4, -68], [23.2, 26.4, 5.2, 30], [23.4, 23.4, 4.6, -70], [24.4, 21.2, 4.4, 28], [24.6, 18.2, 3.8, -72], [25.6, 16, 3.6, 24]];
      return S(wash(24, 26, 15) +
        dr("M13.6 42.4C19.8 34.6 23 26.4 24.6 18.2C25.6 12.8 29.6 9.2 33.6 10.6C36.6 11.7 36.7 15.7 33.7 16.5C31.5 17.1 30.3 14.7 31.9 13.6", 0) +
        L.map(([x, y, l, ang], i) => leaf(x, y, l, ang, a, (-i * 0.45).toFixed(2), 0.55 + (i % 3) * 0.15)).join("") +
        [[36.5, 22], [38.4, 26.6], [35, 30.6], [39.6, 33], [31.2, 34.4], [36.2, 37.8], [40.4, 40.2], [30.4, 40.4], [34.4, 43]].map(([x, y], i) => `<circle class="breathe" style="--sd:${(-i * 0.4).toFixed(1)}s" cx="${x}" cy="${y}" r="1.25" fill="${a}" stroke="none" opacity=".85"/>`).join(""));
    }
    case "fire": return S(wash(24, 26, 15) +
      dr("M41 30.5V40H7V12h34v10.5", 0) + dr("M7 26.2h11.6M27.4 12v8", 1, `stroke-opacity=".55"`) +
      `<g class="flick"><path d="M17.2 38.4c-4.2 0-6.6-3-6.1-6.4.4-2.6 2.4-4.1 3.2-6.9 1.6 1.6 2 3.2 1.8 4.6 1.4-1.4 2.4-3.6 2-6.2 3.2 2 6.6 5.6 6.4 9.6-.2 3-3 5.3-7.3 5.3Z" fill="${a}" fill-opacity=".55" stroke="${a}" stroke-width="1.3"/><path d="M17.4 37.6c-1.7 0-2.6-1.2-2.3-2.6.2-1 1-1.7 1.3-2.8 1.6 1 2.9 2.4 2.8 3.8-.1 1-.8 1.6-1.8 1.6Z" fill="#fff3c4" fill-opacity=".8" stroke="none"/></g>` +
      `<path class="flow" pathLength="1" d="M24.6 33.4C28.6 33.4 30.6 29.6 33.4 27.4S38.4 26.3 44 26.3" stroke="${a}" stroke-width="1.6"/>` + dr("M41.2 23.6l3 2.7-3 2.7", 3, `stroke="${a}"`));
    default: return S(wash(24, 24, 14) + `<circle cx="24" cy="24" r="6" fill="${a}" stroke="none"/>`);
  }
}
/* small animated sky glyph for the readout pill */
export function skyGlyph(phase, cond) {
  const night = phase === "night" || phase === "blue" || phase === "dusk";
  const low = phase === "dawn" || phase === "sunset" || phase === "golden";
  let rays = ""; for (let i = 0; i < 8; i++) { const t = (i / 8) * Math.PI * 2; rays += `M${f1(10 + Math.cos(t) * 5.6)} ${f1(9 + Math.sin(t) * 5.6)}L${f1(10 + Math.cos(t) * 7.4)} ${f1(9 + Math.sin(t) * 7.4)}`; }
  let body = night
    ? `<path d="M13.6 12.6A6 6 0 1 1 8.2 3.4a4.8 4.8 0 0 0 5.4 9.2Z" fill="currentColor" stroke="none"/><path class="breathe" d="M15.6 3.2l.5 1.2 1.2.5-1.2.5-.5 1.2-.5-1.2-1.2-.5 1.2-.5Z" fill="currentColor" stroke="none"/>`
    : low
      ? `<clipPath id="skc"><rect x="0" y="-4" width="20" height="16"/></clipPath><g clip-path="url(#skc)"><circle cx="10" cy="12" r="4.4" fill="currentColor" stroke="none"/><path class="spin" style="transform-origin:10px 12px;transform-box:view-box" d="${rays.replace(/ 9/g, " 12")}" stroke="currentColor" stroke-width="1.4"/></g><path d="M2 12.6h16" stroke="currentColor" stroke-width="1.4"/>`
      : `<circle cx="10" cy="9" r="3.8" fill="currentColor" stroke="none"/><path class="spin" style="transform-origin:10px 9px;transform-box:view-box" d="${rays}" stroke="currentColor" stroke-width="1.4"/>`;
  const cloud = `<path d="M6.2 17.6h8.6a3.3 3.3 0 0 0 .3-6.6 4.6 4.6 0 0 0-8.8 1.4 2.6 2.6 0 0 0-.1 5.2Z" fill="var(--glass2)" stroke="var(--ink)" stroke-width="1.3"/>`;
  if (cond === "cloudy") body += cloud;
  else if (cond === "drizzle" || cond === "rain") body += cloud + `<path class="flow" pathLength="1" d="M7.4 19.6l-.8 2M10.6 19.6l-.8 2M13.8 19.6l-.8 2" stroke="var(--ink)" stroke-width="1.3"/>`;
  else if (cond === "storm") body += cloud + `<path class="breathe" d="M10.8 17.4l-2.2 3.4h2.4l-1.4 3" stroke="currentColor" stroke-width="1.4" fill="none"/>`;
  else if (cond === "fog") body += `<path d="M3 14.6h14M5 17.6h11M3.6 20.6h12" stroke="var(--ink)" stroke-width="1.3" stroke-opacity=".8"/>`;
  else if (cond === "snow") body += cloud + `<circle cx="7.6" cy="20.6" r=".9" fill="var(--ink)"/><circle cx="11" cy="21.6" r=".9" fill="var(--ink)"/><circle cx="14.2" cy="20.4" r=".9" fill="var(--ink)"/>`;
  return `<svg viewBox="0 0 20 22" fill="none" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`;
}

