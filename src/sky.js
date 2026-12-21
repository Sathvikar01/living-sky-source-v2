/* The sky model: sun, moon, weather and palette. Pure functions, no DOM. */
export const RAD = Math.PI / 180, DEG = 180 / Math.PI;
export const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

/* ---------- astronomy (NOAA sun, SunCalc-style moon) ---------- */
export function solar(ms, lat, lon) {
  const jd = ms / 86400000 + 2440587.5, jc = (jd - 2451545) / 36525;
  const L0 = (280.46646 + jc * (36000.76983 + jc * 0.0003032)) % 360;
  const M = 357.52911 + jc * (35999.05029 - 0.0001537 * jc);
  const e = 0.016708634 - jc * (0.000042037 + 0.0000001267 * jc);
  const C = Math.sin(M * RAD) * (1.914602 - jc * (0.004817 + 0.000014 * jc)) + Math.sin(2 * M * RAD) * (0.019993 - 0.000101 * jc) + Math.sin(3 * M * RAD) * 0.000289;
  const om = 125.04 - 1934.136 * jc;
  const lam = L0 + C - 0.00569 - 0.00478 * Math.sin(om * RAD);
  const eps0 = 23 + (26 + (21.448 - jc * (46.815 + jc * (0.00059 - jc * 0.001813))) / 60) / 60;
  const eps = eps0 + 0.00256 * Math.cos(om * RAD);
  const dec = Math.asin(Math.sin(eps * RAD) * Math.sin(lam * RAD));
  const y = Math.tan((eps / 2) * RAD) ** 2;
  const eqt = 4 * DEG * (y * Math.sin(2 * L0 * RAD) - 2 * e * Math.sin(M * RAD) + 4 * e * y * Math.sin(M * RAD) * Math.cos(2 * L0 * RAD) - 0.5 * y * y * Math.sin(4 * L0 * RAD) - 1.25 * e * e * Math.sin(2 * M * RAD));
  const d = new Date(ms);
  const mins = d.getUTCHours() * 60 + d.getUTCMinutes() + d.getUTCSeconds() / 60;
  let tst = (mins + eqt + 4 * lon) % 1440; if (tst < 0) tst += 1440;
  const ha = tst / 4 - 180;
  const la = lat * RAD;
  const cz = clamp(Math.sin(la) * Math.sin(dec) + Math.cos(la) * Math.cos(dec) * Math.cos(ha * RAD), -1, 1);
  const zen = Math.acos(cz);
  let el = 90 - zen * DEG;
  if (el > -0.575 && el < 85) { const te = Math.tan(el * RAD); el += (el > 5 ? 58.1 / te - 0.07 / te ** 3 + 0.000086 / te ** 5 : 1735 + el * (-518.2 + el * (103.4 + el * (-12.79 + el * 0.711)))) / 3600; }
  else if (el <= -0.575) el += (-20.774 / Math.tan(el * RAD)) / 3600;
  let az;
  const den = Math.cos(la) * Math.sin(zen);
  if (Math.abs(den) > 1e-6) {
    const a = clamp((Math.sin(la) * Math.cos(zen) - Math.sin(dec)) / den, -1, 1);
    az = ha > 0 ? (Math.acos(a) * DEG + 180) % 360 : (540 - Math.acos(a) * DEG) % 360;
  } else az = lat > 0 ? 180 : 0;
  return { el, az, ha, solarHour: tst / 60 };
}
export function moon(ms, lat, lon) {
  const d = ms / 86400000 + 2440587.5 - 2451545, e = RAD * 23.4397;
  const L = RAD * (218.316 + 13.176396 * d), M = RAD * (134.963 + 13.064993 * d), F = RAD * (93.272 + 13.22935 * d);
  const l = L + RAD * 6.289 * Math.sin(M), b = RAD * 5.128 * Math.sin(F), dist = 385001 - 20905 * Math.cos(M);
  const ra = Math.atan2(Math.sin(l) * Math.cos(e) - Math.tan(b) * Math.sin(e), Math.cos(l));
  const dec = Math.asin(Math.sin(b) * Math.cos(e) + Math.cos(b) * Math.sin(e) * Math.sin(l));
  const lw = RAD * -lon, phi = RAD * lat;
  const H = RAD * (280.16 + 360.9856235 * d) - lw - ra;
  const h = Math.asin(Math.sin(phi) * Math.sin(dec) + Math.cos(phi) * Math.cos(dec) * Math.cos(H));
  const azS = Math.atan2(Math.sin(H), Math.cos(H) * Math.sin(phi) - Math.tan(dec) * Math.cos(phi));
  const Ms = RAD * (357.5291 + 0.98560028 * d);
  const Cs = RAD * (1.9148 * Math.sin(Ms) + 0.02 * Math.sin(2 * Ms) + 0.0003 * Math.sin(3 * Ms));
  const Ls = Ms + Cs + RAD * 102.9372 + Math.PI;
  const sdec = Math.asin(Math.sin(e) * Math.sin(Ls)), sra = Math.atan2(Math.sin(Ls) * Math.cos(e), Math.cos(Ls));
  const sdist = 149598000;
  const ph = Math.acos(clamp(Math.sin(sdec) * Math.sin(dec) + Math.cos(sdec) * Math.cos(dec) * Math.cos(sra - ra), -1, 1));
  const inc = Math.atan2(sdist * Math.sin(ph), dist - sdist * Math.cos(ph));
  const ang = Math.atan2(Math.cos(sdec) * Math.sin(sra - ra), Math.sin(sdec) * Math.cos(dec) - Math.cos(sdec) * Math.sin(dec) * Math.cos(sra - ra));
  return { el: h * DEG, az: (azS * DEG + 180 + 360) % 360, phase: 0.5 + (0.5 * inc * (ang < 0 ? -1 : 1)) / Math.PI, frac: (1 + Math.cos(inc)) / 2 };
}
export function phaseOf(el, rising, solarHour) {
  if (el < -12) return "night";
  if (el < -4) return "blue";
  if (rising) { if (el < 6) return "dawn"; return Math.abs(solarHour - 12) < 1.4 ? "midday" : "morning"; }
  if (el < -0.8) return "dusk";
  if (el < 2) return "sunset";
  if (el < 10) return "golden";
  return Math.abs(solarHour - 12) < 1.4 ? "midday" : "afternoon";
}
export const PHASE_NAME = { night: "Night", blue: "Blue hour", dawn: "Dawn", morning: "Morning", midday: "Midday", afternoon: "Afternoon", golden: "Golden hour", sunset: "Sunset", dusk: "Dusk" };

/* ---------- weather ---------- */
export const COND_NAME = { clear: "Clear", cloudy: "Cloudy", drizzle: "Drizzle", rain: "Rain", storm: "Storm", fog: "Fog", snow: "Snow" };
const COND_PRESET = {
  clear: { cloud: 0.12, rain: 0, wet: 0, fog: 0.02, storm: 0, snow: 0 },
  cloudy: { cloud: 0.82, rain: 0, wet: 0, fog: 0.08, storm: 0, snow: 0 },
  drizzle: { cloud: 0.8, rain: 0.28, wet: 0.5, fog: 0.18, storm: 0, snow: 0 },
  rain: { cloud: 0.92, rain: 0.72, wet: 0.85, fog: 0.22, storm: 0, snow: 0 },
  storm: { cloud: 1, rain: 1, wet: 1, fog: 0.25, storm: 1, snow: 0 },
  fog: { cloud: 0.45, rain: 0, wet: 0.2, fog: 0.88, storm: 0, snow: 0 },
  snow: { cloud: 0.85, rain: 0, wet: 0, fog: 0.3, storm: 0, snow: 0.85 },
};
export function wmo(code) {
  const c = code | 0;
  if (c === 0) return ["clear", "Clear"];
  if (c === 1) return ["clear", "Mainly clear"];
  if (c === 2) return ["cloudy", "Partly cloudy"];
  if (c === 3) return ["cloudy", "Overcast"];
  if (c === 45 || c === 48) return ["fog", "Fog"];
  if (c >= 51 && c <= 57) return ["drizzle", c >= 56 ? "Freezing drizzle" : "Drizzle"];
  if (c >= 61 && c <= 67) return ["rain", c >= 66 ? "Freezing rain" : c === 61 ? "Light rain" : c === 65 ? "Heavy rain" : "Rain"];
  if (c >= 71 && c <= 77) return ["snow", c === 77 ? "Snow grains" : "Snow"];
  if (c >= 80 && c <= 82) return ["rain", "Showers"];
  if (c === 85 || c === 86) return ["snow", "Snow showers"];
  if (c >= 95) return ["storm", "Thunderstorm"];
  return ["cloudy", "Cloudy"];
}
function weatherMix(wx, cond, viewAz) {
  if (cond) return { ...COND_PRESET[cond], wind: 0.35, windX: 0.8 };
  if (!wx) return { cloud: 0.28, rain: 0, snow: 0, fog: 0.04, storm: 0, wet: 0, wind: 0.2, windX: 0.6 };
  const [key] = wmo(wx.weather_code), code = wx.weather_code | 0;
  const rain = key === "drizzle" ? 0.28 : key === "storm" ? 0.95 : key === "rain" ? ({ 61: 0.42, 63: 0.68, 65: 0.95, 80: 0.5, 81: 0.75, 82: 1 }[code] || 0.6) : 0;
  const snow = key === "snow" ? ({ 71: 0.4, 73: 0.65, 75: 0.9, 77: 0.3, 85: 0.6, 86: 0.9 }[code] || 0.6) : 0;
  const vis = wx.visibility == null ? 20000 : wx.visibility;
  const fog = Math.max(key === "fog" ? 0.85 : 0, clamp((10000 - vis) / 9000, 0, 1) * 0.85, rain * 0.2);
  let cloud = clamp((wx.cloud_cover || 0) / 100, 0, 1);
  if (rain || snow) cloud = Math.max(cloud, 0.75);
  if (key === "storm") cloud = 1;
  const toAz = ((wx.wind_direction_10m || 0) + 180) % 360;
  return { cloud, rain, snow, fog, storm: key === "storm" ? 1 : 0, wet: rain > 0 ? 0.4 + rain * 0.6 : wx.precipitation > 0 ? 0.3 : 0,
    wind: clamp((wx.wind_speed_10m || 0) / 40, 0.05, 1), windX: Math.sin((toAz - viewAz) * RAD) || 0.3 };
}

/* ---------- palette ---------- */
const hex = (h) => [parseInt(h.slice(1, 3), 16) / 255, parseInt(h.slice(3, 5), 16) / 255, parseInt(h.slice(5, 7), 16) / 255];
const PAL = [ // sun elevation, zenith, horizon, sun, ambient (light on land)
  [-18, "#0a1540", "#263d78", "#000000", "#313f70"],
  [-12, "#0c1c50", "#2f4584", "#1a1430", "#354476"],
  [-7, "#16306f", "#56629d", "#5a3a6a", "#3f4d7e"],
  [-3, "#273f7f", "#c27a7e", "#ff6a3c", "#5e5577"],
  [0, "#35518f", "#f0854f", "#ff7a3a", "#8e6872"],
  [3, "#4568a8", "#ff9f58", "#ffa04a", "#c58c6c"],
  [8, "#4f84cc", "#ffc885", "#ffc77a", "#e2bc93"],
  [18, "#4080dc", "#b4d7f2", "#fff0d0", "#efe5cf"],
  [45, "#2f74d6", "#a0cff3", "#fffaee", "#fbf7ec"],
  [90, "#2a6dd2", "#9acbf2", "#ffffff", "#ffffff"],
].map((r) => [r[0], hex(r[1]), hex(r[2]), hex(r[3]), hex(r[4])]);
export const mix3 = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
export const luma = (c) => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
const lin = (v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
export const luminance = (c) => 0.2126 * lin(c[0]) + 0.7152 * lin(c[1]) + 0.0722 * lin(c[2]);
export const contrast = (a, b) => { const x = luminance(a), y = luminance(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
function palette(el, rising, w) {
  let i = 0; while (i < PAL.length - 2 && el > PAL[i + 1][0]) i++;
  const a = PAL[i], b = PAL[i + 1], t = clamp((el - a[0]) / (b[0] - a[0]), 0, 1);
  let zen = mix3(a[1], b[1], t), hor = mix3(a[2], b[2], t), amb = mix3(a[4], b[4], t);
  const sun = mix3(a[3], b[3], t);
  if (rising && el > -8 && el < 8) hor = mix3(hor, [0.96, 0.66, 0.7], 0.3 * (1 - Math.abs(el) / 8));
  const grey = (c, k, f) => { const L = luma(c); return mix3(c, [L * f, L * f * 1.02, L * f * 1.07], k); };
  const k = clamp(w.cloud * 0.5 + w.rain * 0.25 + w.storm * 0.3 + w.fog * 0.3, 0, 0.95);
  const dark = 1 - 0.12 * w.cloud - 0.22 * w.rain - 0.42 * w.storm;
  zen = grey(zen, k, 1.05).map((x) => x * dark); hor = grey(hor, k * 0.9, 1.1).map((x) => x * dark);
  amb = grey(amb, k * 0.6, 1).map((x) => x * (1 - 0.1 * w.cloud - 0.2 * w.rain - 0.35 * w.storm));
  if (w.snow > 0) zen = mix3(zen, [luma(zen) * 1.1 + 0.05, luma(zen) * 1.12 + 0.06, luma(zen) * 1.2 + 0.08], w.snow * 0.5);
  const fogc = mix3(hor, [luma(hor) + 0.08, luma(hor) + 0.09, luma(hor) + 0.12], 0.6);
  return { zen, hor, sun, amb, fogc };
}

/* ---------- everything the painter and the page need for one moment ---------- */
export function skyAt({ ms, lat, lon, wx = null, cond = null }) {
  const viewAz = lat >= 0 ? 180 : 0;
  const sun = solar(ms, lat, lon), mn = moon(ms, lat, lon), rising = sun.ha < 0, el = sun.el;
  const side = (az) => ((az - viewAz + 540) % 360) - 180;
  const w = weatherMix(wx, cond, viewAz);
  // Near the zenith the sun can pass behind the viewer. Keep it inside the picture.
  const sunSide = clamp(side(sun.az), -88, 88), moonSide = side(mn.az);
  const s = { ...palette(el, rising, w), ...w, el, phase: phaseOf(el, rising, sun.solarHour),
    condKey: cond || (wx ? wmo(wx.weather_code)[0] : null),
    sunX: sunSide / 110, sunY: el / 90, moonX: moonSide / 110, moonY: mn.el / 90, moonPhase: mn.phase,
    sunVis: smooth(-1.5, 1.5, el) * (1 - w.cloud * 0.8) * (1 - w.fog * 0.6),
    sunGlow: smooth(-9, 3, el) * (1 - w.cloud * 0.65) * (1 - w.storm * 0.8),
    night: 1 - smooth(-14, -4, el), day: smooth(2, 16, el),
    moonVis: smooth(-2, 3, mn.el) * (1 - 0.75 * smooth(0, 20, el)) * (1 - w.cloud * 0.75) };
  return s;
}

/* Colours of the page, mixed from the colours of the sky. Text stays light, so the
   sheet is scaled to one fixed, dark luminance: contrast does not depend on the weather. */
export function pageColours(s) {
  // indigo at night, cobalt by day, plum when the sun is low, slate under heavy cloud
  const low = smooth(-7, -1, s.el) * (1 - smooth(6, 15, s.el)), heavy = Math.max(s.cloud * 0.35, s.rain * 0.7, s.storm);
  const rich = mix3(mix3(s.zen, [0.36, 0.15, 0.33], low * 0.85), [0.2, 0.31, 0.42], heavy * 0.7);
  const toLum = (c, target) => { let lo = 0, hi = 6; for (let i = 0; i < 18; i++) { const m = (lo + hi) / 2; if (luminance(c.map((v) => clamp(v * m, 0, 1))) > target) hi = m; else lo = m; } return c.map((v) => clamp(v * lo, 0, 1)); };
  const sheet = toLum(rich, 0.0165), raised = toLum(rich, 0.032);
  const light = s.night > 0.6 ? [0.95, 0.87, 0.66] : mix3([1, 0.8, 0.45], s.sun, 0.25);
  // The name sits in the lower half of the sky.
  const behind = mix3(s.hor, s.zen, 0.5), pale = [1, 0.965, 0.88], ink = [0.075, 0.085, 0.27];
  return { sheet, raised, light, name: contrast(pale, behind) >= contrast(ink, behind) ? pale : ink };
}
export const css = (c) => `rgb(${c.map((v) => Math.round(clamp(v, 0, 1) * 255)).join(" ")})`;
