import { skyGlyph } from "./icons.js";
import { COND_NAME, PHASE_NAME, clamp, css, luminance, mix3, pageColours, skyAt, solar, wmo } from "./sky.js";
import { createPainter } from "./gl.js";

const D = document, root = D.documentElement, $ = (id) => D.getElementById(id);
const mq = (q) => matchMedia(q).matches;
const STILL = mq("(prefers-reduced-motion: reduce)"), FINE = mq("(hover: hover) and (pointer: fine)"), SMALL = mq("(max-width: 720px)");
const put = (id, t) => { const n = $(id); if (n.textContent !== t) n.textContent = t; };

/* ---------- state ---------- */
const S = { lat: 12.97, lon: 77.59, city: "Bengaluru", country: "India", offset: 19800, wx: null, rise: null, set: null, minute: null, cond: null };
const pad = (n) => String(n).padStart(2, "0");
const clock = (ms) => { const d = new Date(ms + S.offset * 1000); return `${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}`; };
const midnight = () => { const t = Date.now() + S.offset * 1000; return t - (t % 86400000) - S.offset * 1000; };
const moment = () => (S.minute == null ? Date.now() : midnight() + S.minute * 60000);
const now = () => skyAt({ ms: moment(), lat: S.lat, lon: S.lon, wx: S.wx, cond: S.cond });
let sky = now(), painter = null, colours = null;

/* ---------- colours ---------- */
function tint() {
  colours = pageColours(sky);
  const set = (k, c) => root.style.setProperty(k, css(c));
  set("--sheet", colours.sheet); set("--raised", colours.raised); set("--light", colours.light); set("--name", colours.name);
  set("--zen", sky.zen); set("--hor", sky.hor); set("--land", [0.13, 0.2, 0.1].map((v, i) => v * (0.35 + 0.65 * sky.amb[i])));
  D.querySelector('meta[name="theme-color"]').content = css(colours.sheet);
}
tint();

/* ---------- the name, painted in the sky ---------- */
const h1 = $("name");
function letterSpec() {
  const r = h1.getBoundingClientRect(), cs = getComputedStyle(h1), size = parseFloat(cs.fontSize), px = size * 0.12, py = size * 0.06;
  const pale = luminance(colours.name) > 0.4, a = colours.name;
  return {
    x: r.left - px, y: r.top + scrollY - py, w: r.width + px * 2, h: r.height + py * 2,
    inkA: a, inkB: pale ? mix3(a, sky.night > 0.6 ? [1, 0.72, 0.34] : [1, 0.86, 0.6], 0.5) : mix3(a, [0.42, 0.1, 0.2], 0.4),
    draw(g) {
      g.font = `400 ${size}px ${cs.fontFamily}`; g.textBaseline = "alphabetic"; g.fontKerning = "normal";
      const m = g.measureText(h1.textContent), up = m.fontBoundingBoxAscent, dn = m.fontBoundingBoxDescent;
      g.fillText(h1.textContent, px, py + (r.height - up - dn) / 2 + up);
    },
  };
}
const letter = () => painter && painter.name(letterSpec());

/* ---------- readout ---------- */
const greeting = (h) => (h >= 5 && h < 12 ? "Good morning" : h >= 12 && h < 17 ? "Good afternoon" : h >= 17 && h < 22 ? "Good evening" : "Still up?");
const CLAUSE = { clear: "clear skies where you are", cloudy: "it's cloudy where you are", drizzle: "it's drizzling where you are", rain: "it's raining where you are", storm: "there's a storm where you are", fog: "it's foggy where you are", snow: "it's snowing where you are" };
const FAREWELL = { night: "Good night, sleep well.", blue: "Enjoy the blue hour.", dawn: "Enjoy the dawn.", morning: "Have a good morning.", midday: "Have a good day.", afternoon: "Enjoy the afternoon.", golden: "Enjoy the golden hour.", sunset: "Enjoy the sunset.", dusk: "Have a good evening." };
const range = $("t-range");
function sunTimes() {
  if (S.rise) return [S.rise, S.set];
  const t0 = midnight(); let a = solar(t0, S.lat, S.lon).el + 0.833, rise = "-", set = "-";
  for (let m = 5; m <= 1440; m += 5) { const t = t0 + m * 60000, b = solar(t, S.lat, S.lon).el + 0.833; if (a < 0 && b >= 0) rise = clock(t); if (a >= 0 && b < 0) set = clock(t); a = b; }
  return [rise, set];
}
let glyph = "";
function readout() {
  const c = S.wx, ok = (v) => typeof v === "number" && isFinite(v), chosen = S.minute != null || S.cond != null, live = clock(Date.now());
  put("r-city", S.city || "Your sky"); put("r-time", clock(moment())); put("r-temp", c && ok(c.temperature_2m) ? `${Math.round(c.temperature_2m)}°` : "");
  put("p-city", [S.city, S.country].filter(Boolean).join(", ") || "Your sky");
  put("p-now", `${live}${c ? `, ${wmo(c.weather_code)[1].toLowerCase()}, ${Math.round(c.temperature_2m)} °C` : ""}`);
  put("p-feels", c && ok(c.apparent_temperature) ? `${Math.round(c.apparent_temperature)} °C` : "-");
  put("p-wind", c && ok(c.wind_speed_10m) ? `${Math.round(c.wind_speed_10m)} km/h` : "-");
  put("p-hum", c && ok(c.relative_humidity_2m) ? `${Math.round(c.relative_humidity_2m)}%` : "-");
  const [a, b] = sunTimes(); put("p-rise", a); put("p-set", b);
  put("t-out", `${clock(moment())}, ${PHASE_NAME[sky.phase].toLowerCase()}`); range.setAttribute("aria-valuetext", $("t-out").textContent);
  if (S.minute == null) { const d = new Date(Date.now() + S.offset * 1000); range.value = d.getUTCHours() * 60 + d.getUTCMinutes(); }
  $("p-live").disabled = !chosen;
  const h = +live.slice(0, 2), w = c ? CLAUSE[wmo(c.weather_code)[0]] : "", hi = greeting(h);
  put("greet", chosen ? "You picked this sky." : w ? (hi.endsWith("?") ? `${hi} ${w[0].toUpperCase()}${w.slice(1)}.` : `${hi}, ${w}.`) : hi.endsWith("?") ? hi : hi + ".");
  put("h-contact", FAREWELL[sky.phase]);
  const k = sky.phase + sky.condKey; if (k !== glyph) { glyph = k; $("r-sky").innerHTML = skyGlyph(sky.phase, sky.condKey); }
}
/* the track of the time slider is the sky of this day, hour by hour */
function dayTrack() {
  const t0 = midnight(), stops = [];
  for (let h = 0; h <= 24; h++) { const s = skyAt({ ms: t0 + h * 3600000, lat: S.lat, lon: S.lon, wx: S.wx, cond: S.cond }); stops.push(css(mix3(s.zen, s.hor, 0.6))); }
  range.style.setProperty("--day", `linear-gradient(90deg,${stops.join()})`);
}

/* A new sky. New strokes cover the old picture only when the light has really changed. */
let paintedSky = sky;
function change(force) {
  sky = now();
  const far = Math.abs(sky.el - paintedSky.el) > 0.8 || ["cloud", "rain", "fog", "snow", "storm"].some((k) => Math.abs(sky[k] - paintedSky[k]) > 0.08);
  if (force || far) {
    paintedSky = sky; const before = colours.name; tint();
    if (painter) { painter.sky(sky, "paint"); if (Math.abs(luminance(before) - luminance(colours.name)) > 0.2) letter(); }
  } else if (painter) painter.sky(sky, "keep");
  readout();
}

/* ---------- sky panel ---------- */
$("p-cond").innerHTML = Object.entries(COND_NAME).map(([k, v]) => `<label><input type="radio" name="cond" value="${k}">${v}</label>`).join("");
let soon = 0;
range.addEventListener("input", () => { S.minute = +range.value; sky = now(); readout(); if (!soon) soon = setTimeout(() => { soon = 0; change(true); }, 140); });
$("p-cond").addEventListener("change", (e) => { S.cond = e.target.value; change(true); dayTrack(); });
$("p-live").addEventListener("click", () => { S.minute = S.cond = null; D.querySelectorAll("#p-cond input").forEach((i) => (i.checked = false)); change(true); dayTrack(); });
$("p-loc").addEventListener("click", () => {
  if (!navigator.geolocation) return say("This browser does not share a location.");
  navigator.geolocation.getCurrentPosition(async (p) => {
    const near = Math.hypot(p.coords.latitude - S.lat, p.coords.longitude - S.lon) < 1.3;
    Object.assign(S, { lat: p.coords.latitude, lon: p.coords.longitude, rise: null }); if (!near) { S.city = null; S.country = null; }
    await weather(); change(true); dayTrack(); say("The sky now uses your exact location.");
  }, () => say("Location is blocked. Allow it in the browser settings, then try again."), { timeout: 8000, maximumAge: 600000 });
});
$("p-save").addEventListener("click", async () => {
  if (!painter) return say("This browser cannot paint, so there is no picture to save.");
  const blob = await painter.snapshot(); if (!blob) return say("The picture was not saved. Try again.");
  const a = D.createElement("a"); a.href = URL.createObjectURL(blob); a.download = `sky-${clock(moment()).replace(":", "")}.png`; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000); say("Painting saved");
});

/* ---------- live data ---------- */
async function json(url, ms) { const r = await fetch(url, { signal: AbortSignal.timeout(ms), cache: "no-store" }); if (!r.ok) throw new Error("HTTP " + r.status); return r.json(); }
async function place() {
  const g = await json("https://get.geojs.io/v1/ip/geo.json", 6000), lat = parseFloat(g.latitude), lon = parseFloat(g.longitude);
  if (!isFinite(lat) || !isFinite(lon)) return;
  Object.assign(S, { lat, lon, city: g.city || null, country: g.country || null, offset: -new Date().getTimezoneOffset() * 60 });
}
async function weather() {
  try {
    const j = await json(`https://api.open-meteo.com/v1/forecast?latitude=${S.lat.toFixed(3)}&longitude=${S.lon.toFixed(3)}&current=temperature_2m,apparent_temperature,relative_humidity_2m,precipitation,weather_code,cloud_cover,wind_speed_10m,wind_direction_10m,visibility&daily=sunrise,sunset&timezone=auto`, 9000);
    if (!j.current) return;
    S.wx = j.current; if (typeof j.utc_offset_seconds === "number") S.offset = j.utc_offset_seconds;
    if (j.daily?.sunrise?.[0]) { S.rise = j.daily.sunrise[0].slice(11, 16); S.set = j.daily.sunset[0].slice(11, 16); }
  } catch { /* the sun and the moon need no network; the last weather stays */ }
}
const located = place().catch(() => {}).then(weather).then(() => { change(false); dayTrack(); });
setInterval(() => { if (!D.hidden) weather().then(() => change(false)); }, 600000);
setInterval(() => { if (!D.hidden) change(false); }, 20000);
D.addEventListener("visibilitychange", () => { if (!D.hidden) change(false); });
readout(); dayTrack();

/* ---------- scrolling ---------- */
const open = new Set(); let queued = false;
function scrolled() {
  queued = false; if (!painter) return;
  const y = scrollY, vh = innerHeight, max = Math.max(1, root.scrollHeight - vh), out = clamp(y / (vh * 0.8), 0, 1);
  // past the hero the painting steps back, so the headings on it stay readable
  painter.scroll(y, clamp(y / max, 0, 1), { dim: 1 - 0.46 * out, ground: 0.34 + 0.4 * out });
}
addEventListener("scroll", () => { if (!queued) { queued = true; requestAnimationFrame(scrolled); } }, { passive: true });
const eye = new IntersectionObserver((es) => { es.forEach((e) => (e.isIntersecting ? open.add(e.target) : open.delete(e.target))); if (painter) painter.run(open.size > 0); }, { rootMargin: "-2px 0px" }); // edges that only touch do not count
D.querySelectorAll(".open").forEach((n) => eye.observe(n));
const links = [...D.querySelectorAll("#nav a")];
const spy = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) links.forEach((a) => (a.hash === "#" + e.target.id ? a.setAttribute("aria-current", "true") : a.removeAttribute("aria-current"))); }), { rootMargin: "-45% 0px -54% 0px" });
D.querySelectorAll("main>section").forEach((n) => spy.observe(n));

/* ---------- painting by hand ---------- */
const free = (t) => t instanceof Element && t.closest(".open") && !t.closest("a,button,p,h2,h3,ul,ol,dl,.plate-in,.stone,#panel");
let brush = null, colour = 0;
const pigments = () => [[0.93, 0.29, 0.13], colours.light, mix3(sky.hor, [1, 1, 1], 0.35), [0.98, 0.73, 0.22], mix3(sky.zen, [0.35, 0.75, 0.85], 0.5), [0.99, 0.96, 0.9]];
const vary = (c) => c.map((v) => clamp(v * (0.86 + Math.random() * 0.28), 0, 1));
let px = 0, py = 0, seen = false;
addEventListener("pointermove", (e) => {
  if (!painter || e.pointerType === "touch") return;
  const dx = seen ? e.clientX - px : 0, dy = seen ? e.clientY - py : 0; px = e.clientX; py = e.clientY; seen = true;
  if (open.size) painter.point(px, py, dx, dy);
  if (!brush) return;
  brush.gone += Math.hypot(dx, dy);
  while (brush.gone > 9) {
    brush.gone -= 9; const a = Math.random() - 0.5, n = Math.hypot(dx, dy) || 1;
    painter.dab(px - (dy / n) * a * 30, py + (dx / n) * a * 30, dx, dy, vary(brush.c), 0.8 + Math.random() * 0.6);
  }
}, { passive: true });
addEventListener("pointerdown", (e) => {
  if (!painter || e.button || !free(e.target)) return;
  const c = pigments()[colour++ % 6];
  if (e.pointerType === "touch") return;
  brush = { c, gone: 0 }; root.classList.add("painting"); painter.dab(e.clientX, e.clientY, 1, -0.3, vary(c), 1.2);
});
const lift = () => { if (brush) { brush = null; root.classList.remove("painting"); } };
addEventListener("pointerup", lift); addEventListener("pointercancel", lift); addEventListener("blur", lift);
addEventListener("click", (e) => {
  if (!painter || FINE || !free(e.target)) return;
  const c = pigments()[colour % 6];
  for (let i = 0; i < 9; i++) { const a = (i / 9) * 6.283 + Math.random(); painter.dab(e.clientX + Math.cos(a) * 26, e.clientY + Math.sin(a) * 26, -Math.sin(a), Math.cos(a), vary(c), 1); }
});
root.addEventListener("pointerleave", () => painter && painter.leave());

/* ---------- small things ---------- */
let toastT = 0;
function say(t) { const n = $("toast"); n.textContent = t; n.classList.add("on"); clearTimeout(toastT); toastT = setTimeout(() => n.classList.remove("on"), 2600); }
D.addEventListener("click", async (e) => {
  const b = e.target.closest?.("[data-copy]"); if (!b) return;
  try { await navigator.clipboard.writeText(b.dataset.copy); say("Email address copied"); } catch { say("The browser blocked the copy. Select the address to copy it."); }
});

/* ---------- start ---------- */
(async () => {
  try {
    const p = createPainter($("sky"), { still: STILL, small: SMALL, onLost(gone) { root.classList.toggle("gl", !gone); root.classList.toggle("lettered", !gone); if (!gone) letter(); } });
    if (!p) return;
    // The weather decides the first picture. Wait for it, but not for long.
    await Promise.all([p.ready(sky), Promise.race([Promise.all([D.fonts.load("100px Rozha"), located]), new Promise((r) => setTimeout(r, 700))])]);
    painter = p; p.onResize = () => { painter.name(letterSpec()); };
    if (paintedSky !== sky) paintedSky = sky;
    p.sky(sky, "paint"); root.classList.add("gl");
    D.fonts.load("100px Rozha").then(() => { letter(); root.classList.add("lettered"); });
    p.run(open.size > 0 || scrollY < innerHeight); scrolled();
    const hint = $("hint"); hint.textContent = FINE ? "Drag across the sky to paint on it." : "Tap the sky to paint on it."; hint.hidden = false;
    window.__painter = p;
  } catch (err) { console.warn("The sky is not painted:", err.message); }
})();
