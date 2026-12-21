/* Builds index.html: content from src/data.js is rendered to HTML here, so the page is
   complete before any script runs. `--check` fails when the committed file is out of date. */
import { readFileSync as read, writeFileSync as write } from "node:fs";
import { gzipSync } from "node:zlib";
import { build, transform } from "esbuild";
import { esc, emblem, ICON, skyGlyph } from "./src/icons.js";

const text = (f) => read(new URL(f, import.meta.url), "utf8").replace(/\r\n/g, "\n");
const { PERSON, LANDING_LINKS, CONTACT_LINES, ABOUT, EXPERIENCE, METRICS, PIPELINE, PROJECTS } =
  new Function(text("src/data.js") + "\nreturn { PERSON, LANDING_LINKS, CONTACT_LINES, ABOUT, EXPERIENCE, METRICS, PIPELINE, PROJECTS };")();

const ext = (l) => (l.external ? ' target="_blank" rel="noopener noreferrer"' : "");
const list = (a) => (a.length < 2 ? a.join("") : a.slice(0, -1).join(", ") + " and " + a.at(-1));
const sentence = (s) => s.split(" ").map((w, i) => (/\d|FAISS/.test(w) ? w : i ? w.toLowerCase() : w[0] + w.slice(1).toLowerCase())).join(" ");

/* the edge of a wide brush, once, reused by every sheet */
function edge() {
  let s = 7; const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  let d = "M0 60V30", y = 30;
  for (let x = 0; x <= 1440; x += 24) { y += (30 + Math.sin(x / 210) * 7 - y) * 0.35 + (r() - 0.5) * 7; d += `L${x} ${y.toFixed(1)}`; }
  d += "V60Z";
  for (let i = 0; i < 34; i++) { const x = r() * 1440, w = 60 + r() * 240, h = 0.7 + r() * 2.2, t = 27 + Math.sin(x / 210) * 7 - r() * r() * 22; d += `M${x.toFixed(0)} ${t.toFixed(1)}q${(w / 2).toFixed(0)} ${(-h).toFixed(1)} ${w.toFixed(0)} ${(r() * 2 - 1).toFixed(1)}q${(-w / 2).toFixed(0)} ${(h * 2).toFixed(1)} ${(-w).toFixed(0)} 0Z`; }
  return d;
}
const brush = (cls) => `<svg class="edge ${cls}" viewBox="0 0 1440 60" preserveAspectRatio="none" aria-hidden="true"><use href="#edge"/></svg>`;

const ranks = ABOUT.ranks, top = Math.log(20), low = Math.log(330);
const rankY = (n) => (Math.log(n) - top) / (low - top);
const kit = PROJECTS.find((p) => p.id === "toolkit"), shown = PROJECTS.filter((p) => p !== kit);
const [title, subtitle] = EXPERIENCE.name.split(": ");

const link = (l, i) => `<a class="btn${i === 0 ? " main" : ""}" href="${esc(l.href)}"${ext(l)}>${ICON[l.label] || ""}<span>${esc(l.label)}</span></a>`;
const work = (p) => `<li class="work" id="p-${esc(p.id)}">
<details><summary><span class="emblem">${emblem(p)}</span><span class="w-head"><span class="w-name">${esc(p.name)}</span><span class="w-sum">${esc(p.summary)}</span></span></summary>
<div class="w-body"><ul>${p.points.map((x) => `<li>${esc(x)}</li>`).join("")}</ul><p class="w-stack">Built with ${esc(list(p.stack))}.</p></div></details>
<div class="w-side"><span class="w-year">${esc(p.year)}</span>${p.status.map((s) => `<span class="w-tag">${s.kind === "live" ? "Live demo" : esc(s.label.split(" ").map((w) => (w === "HACKERRANK" ? "HackerRank" : w[0] + w.slice(1).toLowerCase())).join(" "))}</span>`).join("")}${p.demo ? `<a href="${esc(p.demo)}" target="_blank" rel="noopener noreferrer" aria-label="Open ${esc(p.name)}">Open it</a>` : ""}${p.repo ? `<a href="${esc(p.repo)}" target="_blank" rel="noopener noreferrer" aria-label="Code of ${esc(p.name)}">Code</a>` : ""}</div></li>`;

const main = `
<section id="hero" class="open" aria-label="Introduction">
<h1 id="name">${esc(PERSON.name)}</h1>
<div class="hero-foot"><div class="intro"><p class="statement">${esc(ABOUT.statement)}</p><p class="who">CS undergrad in Bengaluru</p>
<div class="btns">${[LANDING_LINKS.find((l) => l.label === "Email"), ...LANDING_LINKS.filter((l) => l.label !== "Email")].map(link).join("")}</div></div>
<div class="aside"><p id="greet">Hello.</p><p id="hint" hidden></p></div></div>
</section>
<section id="about" class="band" aria-labelledby="h-about">${brush("up")}<div class="wrap">
<div class="about"><div class="me"><h2 id="h-about">About</h2>${ABOUT.paragraphs.map((p) => `<p class="lead">${esc(p)}</p>`).join("")}
<ul class="facts">${ABOUT.highlights.filter((h) => !/^Global/.test(h.lead)).map((h) => `<li><strong>${esc(h.lead)}</strong> ${esc(h.detail.replace(" · ", ", "))}</li>`).join("")}</ul></div>
${ABOUT.education.map((e) => `<div class="edu"><h3>${esc(e.place)}</h3><p>${esc(e.stage.replace(" · ", ", "))}<br>${esc(e.years)}, ${esc(e.location)}</p><p class="courses">${esc(list(e.coursework))}</p></div>`).join("")}</div>
<figure class="ranks"><figcaption><h3>HackerRank Orchestrate, 2026</h3><p>Global rank in each contest. Higher is better.</p></figcaption>
<div class="chart"><svg viewBox="0 0 400 100" preserveAspectRatio="none" aria-hidden="true"><path d="M${ranks.map((r, i) => `${50 + i * 100} ${(rankY(r.rank) * 100).toFixed(1)}`).join("L")}"/></svg>
<ol>${ranks.map((r) => `<li style="--y:${rankY(r.rank).toFixed(3)}"${r.note ? ' class="best"' : ""}><i></i><b>#${r.rank}</b><span>${esc(r.when)}</span>${r.note ? `<small>${esc(r.note)}</small>` : ""}</li>`).join("")}</ol></div></figure>
<p class="closing">${esc(ABOUT.closing)}</p>
</div>${brush("down")}</section>
<section id="anvaya" class="open" aria-labelledby="h-anvaya"><article class="plate">${brush("up")}<div class="plate-in">
<header><h2 id="h-anvaya">${esc(title)}</h2><p class="sub">${esc(subtitle)}. ${esc(EXPERIENCE.org)}, ${esc(EXPERIENCE.year)}.</p></header>
<p class="lead">${esc(EXPERIENCE.narrative[0])}</p>
<div class="flow"><svg viewBox="0 0 1200 40" preserveAspectRatio="none" aria-hidden="true"><path d="M-20 24C90 6 170 34 300 22S520 8 640 22 860 32 960 18 1140 14 1230 24"/></svg><ol>${PIPELINE.map((s) => `<li><i></i>${esc(sentence(s))}</li>`).join("")}</ol></div>
<dl class="metrics">${METRICS.map((m) => `<div><dt>${esc(m.label)}</dt><dd>${esc(m.value)}${m.unit ? `<small> ${esc(m.unit)}</small>` : ""}</dd></div>`).join("")}</dl>
<div class="narr">${[1, 2, 4].map((i) => `<p>${esc(EXPERIENCE.narrative[i])}</p>`).join("")}</div>
<div class="plate-foot"><p>Built with ${esc(list(EXPERIENCE.stack))}.</p><a class="btn" href="${esc(EXPERIENCE.repo)}" target="_blank" rel="noopener noreferrer">${ICON.GitHub}Repository</a></div>
</div>${brush("down")}</article></section>
<section id="projects" class="band" aria-labelledby="h-projects">${brush("up")}<div class="wrap"><h2 id="h-projects">Projects</h2><ul class="works">${shown.map(work).join("")}</ul></div>${brush("down")}</section>
<section id="toolkit" class="open" aria-labelledby="h-toolkit"><div class="wrap"><h2 id="h-toolkit">${esc(kit.name)}</h2><p class="lead">${esc(kit.summary)}</p>
<div class="stones">${kit.points.map((pt) => { const [h, items] = pt.split(" — "); return `<div class="stone"><h3>${esc(h)}</h3><ul class="chips">${items.replace(/\.$/, "").split(", ").map((x) => `<li>${esc(x)}</li>`).join("")}</ul></div>`; }).join("")}</div>
<p class="kitstatus">${esc(sentence(kit.status[0].label))}</p></div></section>
<section id="contact" class="open" aria-labelledby="h-contact"><div class="wrap"><h2 id="h-contact">Contact</h2>
<ul class="lines">${CONTACT_LINES.map((l) => `<li><span>${esc(l.label)}</span><a href="${esc(l.href)}"${ext(l)}>${esc(l.value)}</a>${l.copy ? `<button type="button" class="chip" data-copy="${esc(l.copy)}">Copy</button>` : ""}</li>`).join("")}</ul>
<footer><span>© ${esc(ABOUT.since)} ${esc(PERSON.name)}</span><span>Weather by Open-Meteo. The sun and the moon are computed in your browser.</span></footer></div></section>`;

const person = { "@context": "https://schema.org", "@type": "Person", name: PERSON.name, url: "https://sathvikar.dev/", jobTitle: "Computer science student", affiliation: { "@type": "CollegeOrUniversity", name: "PES University" }, address: { "@type": "PostalAddress", addressLocality: "Bengaluru", addressCountry: "IN" }, sameAs: [PERSON.github, PERSON.linkedin, PERSON.x] };

const glslMin = (s) => s.replace(/\/\/[^\n]*/g, "").replace(/\/\*[\s\S]*?\*\//g, "").split("\n").map((l) => l.trim()).filter(Boolean).map((l) => (l[0] === "#" ? `\n${l}\n` : l)).join(" ").replace(/ *\n */g, "\n").replace(/[ \t]*([=+\-*/,;(){}<>?:])[ \t]*/g, "$1").replace(/^\n(?=#version)/, "");
const shaders = { name: "glsl", setup(b) { b.onLoad({ filter: /[\\/]gl\.js$/ }, (a) => ({ contents: read(a.path, "utf8").replace(/\r\n/g, "\n").replace(/glsl`([^`]*)`/g, (_, s) => "glsl`" + (s.startsWith("\n") ? "\n" : "") + glslMin(s) + "\n`"), loader: "js" })); } };
const js = (await build({ entryPoints: ["src/app.js"], bundle: true, minify: true, write: false, format: "iife", target: "es2022", plugins: [shaders], legalComments: "none" })).outputFiles[0].text.trim();
const css = (await transform(text("src/style.css"), { loader: "css", minify: true, target: "chrome111" })).code.trim();

const fill = { CSS: css, MAIN: main, JS: js.replace(/<\/script/g, "<\\/script"), EDGE: edge(), GLYPH: skyGlyph("night", "clear"), PERSON: JSON.stringify(person) };
const html = text("src/shell.html").replace(/\{\{(\w+)\}\}/g, (_, k) => fill[k]);
if (/—/.test(html.replace(/<script>[\s\S]*?<\/script>/g, ""))) throw new Error("The page text has an em dash.");
if (process.argv.includes("--check")) {
  if (text("index.html") !== html) { console.error("index.html is out of date. Run: npm run build"); process.exit(1); }
  console.log("index.html is up to date");
} else write(new URL("index.html", import.meta.url), html);
console.log(`html ${Buffer.byteLength(html)} B, gzip ${gzipSync(html).length} B (js ${js.length}, css ${css.length})`);
