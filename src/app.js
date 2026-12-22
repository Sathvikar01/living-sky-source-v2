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
  set("--sheet", colours.sheet); set("--light", colours.light); set("--read", colours.read);
  set("--zen", sky.zen); set("--hor", sky.hor); set("--land", [0.13, 0.2, 0.1].map((v, i) => v * (0.35 + 0.65 * sky.amb[i])));
  D.querySelector('meta[name="theme-color"]').content = css(colours.sheet);
}
tint();

/* ---------- lettering: the painter writes these words, the page keeps their text ---------- */
const lettered = [...D.querySelectorAll(FINE ? ".paint" : ".behind")];
/* the lines of a text as the browser has broken them: [text, left, top] */
function linesOf(el) {
  const out = [], range = D.createRange(), node = el.firstChild, t = node.data; let cur = null;
  for (const m of t.matchAll(/[^\s-]+-?|-/g)) {
    range.setStart(node, m.index); range.setEnd(node, m.index + m[0].length); const r = range.getClientRects()[0]; if (!r) continue;
    if (!cur || Math.abs(r.top - cur.top) > r.height * 0.4) out.push(cur = { from: m.index, to: 0, left: r.left, top: r.top });
    cur.to = m.index + m[0].length;
  }
  return out.map((l) => ({ ...l, text: t.slice(l.from, l.to) }));
}
function wordSpec(el, i) {
  const r = el.getBoundingClientRect(), cs = getComputedStyle(el), size = parseFloat(cs.fontSize), line = parseFloat(cs.lineHeight) || size, pad = size * 0.16, behind = el.classList.contains("behind");
  if (!r.width || !el.firstChild) return null;
  const a = colours.read, pale = luminance(a) > 0.4, lines = linesOf(el), left = r.left - pad, top = r.top - pad;
  const inkB = pale ? mix3(a, sky.night > 0.6 ? [1, 0.7, 0.32] : [1, 0.82, 0.5], 0.55) : mix3(a, [0.62, 0.08, 0.2], 0.5);
  return {
    key: el.id || "w" + i, text: el.textContent, behind, inkA: a, inkB, secs: behind ? 1.5 : 0.9, line,
    x: left, y: top + scrollY, w: r.width + pad * 2, h: r.height + pad * 2,
    draw(g) {
      g.font = `400 ${size}px ${cs.fontFamily}`; g.textBaseline = "alphabetic"; g.fontKerning = "normal";
      for (const l of lines) g.fillText(l.text, l.left - left, l.top - top + g.measureText(l.text).fontBoundingBoxAscent);
    },
  };
}
const letter = () => { if (painter) painter.words(lettered.map(wordSpec).filter(Boolean)); };
let again = 0; const relay = () => { if (!again) again = requestAnimationFrame(() => { again = 0; letter(); }); };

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
  if ($("h-contact").textContent !== FAREWELL[sky.phase]) { put("h-contact", FAREWELL[sky.phase]); letter(); }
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
    paintedSky = sky; const before = colours.read; tint(); setOrb();
    if (painter) { painter.sky(sky, "paint", grab ? 0.35 : 1); if (before !== colours.read && Math.abs(luminance(before) - luminance(colours.read)) > 0.2) letter(); }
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

/* ---------- scrolling: the view rises from the bank into the open sky, and lands again at Contact ---------- */
let queued = false; const last = $("contact"), swing = (v) => v * v * (3 - 2 * v);
function scrolled() {
  queued = false; const y = scrollY, vh = innerHeight, up = clamp(y / (vh * 0.72), 0, 1);
  const land = clamp((y + vh - last.offsetTop) / vh, 0, 1), rise = land > 0 ? 1 - land * (SMALL ? 1.3 : 1.05) : swing(up) * (0.9 + 0.1 * clamp(y / (vh * 6), 0, 1));
  root.classList.toggle("up", rise > 0.45);
  if (painter) painter.scroll(y, rise, 1 - 0.62 * clamp(1 - rise * 2.2, 0, 1));
}
addEventListener("scroll", () => { if (!queued) { queued = true; requestAnimationFrame(scrolled); } }, { passive: true });
const links = [...D.querySelectorAll("#nav a,.p-nav a")];
const spy = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) links.forEach((a) => (a.hash === "#" + e.target.id ? a.setAttribute("aria-current", "true") : a.removeAttribute("aria-current"))); }), { rootMargin: "-45% 0px -54% 0px" });
D.querySelectorAll("main>section").forEach((n) => spy.observe(n));
D.querySelector(".p-nav").addEventListener("click", (e) => { if (e.target.closest("a")) $("panel").hidePopover(); });

/* ---------- the sun can be dragged along its path: it sets the time of the whole page ---------- */
const orb = $("orb"); let grab = null, orbSoon = 0;
function setOrb() {
  const on = !!painter && sky.sunVis > 0.12 && sky.el > -1; orb.hidden = !on; put("hint", on ? "Drag the sun to change the time." : "The sky is wet paint. Drag to paint on it."); if (!on) return;
  const p = painter.sunAt(sky); orb.style.left = p.x + "px"; orb.style.top = p.y + "px";
}
orb.addEventListener("pointerdown", (e) => {
  if (!painter || e.button) return; e.preventDefault(); orb.setPointerCapture(e.pointerId);
  const t0 = midnight(); grab = [];
  for (let m = 0; m < 1440; m += 4) { const s = skyAt({ ms: t0 + m * 60000, lat: S.lat, lon: S.lon, wx: S.wx, cond: S.cond }); if (s.el > -1.2) grab.push({ m, ...painter.sunAt(s) }); }
});
orb.addEventListener("pointermove", (e) => {
  if (!grab || !grab.length) return;
  let best = grab[0]; for (const g of grab) if (Math.abs(g.x - e.clientX) < Math.abs(best.x - e.clientX)) best = g;
  // past the ends of its path the sun goes under, and the night comes
  const ends = [grab[0], grab.at(-1)].sort((a, b) => a.x - b.x), over = e.clientX - clamp(e.clientX, ends[0].x, ends[1].x);
  S.minute = clamp(Math.round(best.m + (over ? (best === grab[0] ? -1 : 1) * Math.min(180, Math.abs(over) * 1.4) : 0)), 0, 1439);
  sky = now(); const at = painter.sunAt(sky); painter.hold(at.x, at.y, true); readout();
  if (!orbSoon) orbSoon = setTimeout(() => { orbSoon = 0; change(true); }, 110);
});
const drop = () => { if (!grab) return; grab = null; painter.hold(0, 0, false); change(true); };
orb.addEventListener("pointerup", drop); orb.addEventListener("pointercancel", drop);

/* ---------- painting by hand ---------- */
const free = (t) => t instanceof Element && !t.closest("a,button,p,h2,h3,li,dt,dd,summary,#panel,#orb,#nav");
let brush = null, colour = 0;
const pigments = () => [[0.93, 0.29, 0.13], colours.light, mix3(sky.hor, [1, 1, 1], 0.35), [0.98, 0.73, 0.22], mix3(sky.zen, [0.35, 0.75, 0.85], 0.5), [0.99, 0.96, 0.9]];
const vary = (c) => c.map((v) => clamp(v * (0.86 + Math.random() * 0.28), 0, 1));
let px = 0, py = 0, seen = false;
addEventListener("pointermove", (e) => {
  if (!painter) return;
  const dx = seen ? e.clientX - px : 0, dy = seen ? e.clientY - py : 0; px = e.clientX; py = e.clientY; seen = true;
  painter.point(px, py, dx, dy);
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
  if (!painter || FINE || !free(e.target) || !e.target.closest("#hero,#contact")) return;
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
    const p = createPainter($("sky"), { still: STILL, small: SMALL, onLost(gone) { root.classList.toggle("gl", !gone); root.classList.toggle("wet", !gone); } });
    if (!p) return;
    // The weather decides the first picture. Wait for it, but not for long.
    const face = D.fonts.load("100px Rakkas");
    await Promise.all([p.ready(sky), Promise.race([Promise.all([face, located]), new Promise((r) => setTimeout(r, 700))])]);
    painter = p; p.onResize = () => { letter(); setOrb(); };
    if (paintedSky !== sky) paintedSky = sky;
    p.sky(sky, "paint"); root.classList.add("gl"); if (FINE) root.classList.add("fine");
    face.then(() => { letter(); root.classList.add("wet"); new ResizeObserver(relay).observe(D.querySelector("main")); });
    p.run(true); scrolled(); setOrb();
    $("hint").hidden = false;
    window.__painter = p;
  } catch (err) { console.warn("The sky is not painted:", err.message); }
})();
