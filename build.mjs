/* Builds index.html: content from src/data.js is rendered to HTML here, so the page is
   complete before any script runs. `--check` fails when the committed file is out of date. */
import { readFileSync as read, writeFileSync as write } from "node:fs";
import { gzipSync } from "node:zlib";
import { build, transform } from "esbuild";
import { esc, emblem, skyGlyph } from "./src/icons.js";

const text = (f) => read(new URL(f, import.meta.url), "utf8").replace(/\r\n/g, "\n");
const { PERSON, LANDING_LINKS, CONTACT_LINES, ABOUT, EXPERIENCE, METRICS, PIPELINE, PROJECTS } =
  new Function(text("src/data.js") + "\nreturn { PERSON, LANDING_LINKS, CONTACT_LINES, ABOUT, EXPERIENCE, METRICS, PIPELINE, PROJECTS };")();

const ext = (l) => (l.external ? ' target="_blank" rel="noopener noreferrer"' : "");
const say = (t) => esc(t).replace(/&#39;/g, "\u2019");
// A name with a hyphen in it stays on one line.
const whole = (html) => html.replace(/BGE-M3/g, `<span class="nb">$&</span>`);
const list = (a) => (a.length < 2 ? a.join("") : a.slice(0, -1).join(", ") + " and " + a.at(-1));
const sentence = (t) => t.split(" ").map((w, i) => (/\d|FAISS/.test(w) ? w : i ? w.toLowerCase() : w[0] + w.slice(1).toLowerCase())).join(" ");
const out = (href, label, name) => `<a href="${esc(href)}" target="_blank" rel="noopener noreferrer" aria-label="${esc(name)}">${label}</a>`;

const kit = PROJECTS.find((p) => p.id === "toolkit"), shown = PROJECTS.filter((p) => p !== kit);
const [title, subtitle] = EXPERIENCE.name.split(": "), tell = EXPERIENCE.narrative, study = ABOUT.education[0];

/* the ranks hang in the sky: a better rank is higher and larger */
const top = Math.log(27), low = Math.log(281), depth = (n) => (Math.log(n) - top) / (low - top);

/* a gust of wind with the six steps of the pipeline on it; it ends in a curl */
const gustY = (x) => 132 + 34 * Math.sin(x / 178 + 0.5) - x * 0.022;
const gust = "M" + Array.from({ length: 53 }, (_, i) => `${i * 20} ${gustY(i * 20).toFixed(1)}`).join("L") + "C1092 118 1160 136 1174 92C1182 58 1136 44 1122 72C1114 92 1140 102 1148 86";
const steps = PIPELINE.map((t, i) => { const x = 74 + i * 178, a = Math.atan((gustY(x + 30) - gustY(x - 30)) / 60) * 57.3; return `<li style="--x:${(x / 12).toFixed(2)}%;--y:${(gustY(x) / 2).toFixed(1)}%;--a:${a.toFixed(1)}deg">${esc(sentence(t))}</li>`; }).join("");

const tag = (p) => p.status.map((x) => (x.kind === "live" ? "live demo" : x.label.split(" ").map((w) => (w === "HACKERRANK" ? "HackerRank" : w[0] + w.slice(1).toLowerCase())).join(" "))).join("");
const work = (p, i) => {
  const size = p.tier === "featured-1" ? "one" : p.tier === "featured-2" ? "two" : "three";
  return `<article class="work ${size}" id="p-${esc(p.id)}"><h3${size === "three" ? "" : ' class="paint"'}>${say(p.name)}</h3><div class="w-text"><span class="emblem">${emblem(p)}</span><p>${say(p.summary)}</p>
<p class="w-links"><span>${esc(p.year)}${tag(p) ? ", " + esc(tag(p)) : ""}</span>${p.demo ? out(p.demo, "Open it", `Open ${p.name}`) : ""}${p.repo ? out(p.repo, "Code", `Code of ${p.name}`) : ""}</p>
<details><summary>How it works</summary><div><ul>${p.points.map((x) => `<li>${say(x)}</li>`).join("")}</ul><p>Built with ${esc(list(p.stack))}.</p></div></details></div></article>`;
};
const tier = (t) => shown.filter((p) => p.tier === t).map(work).join("");
const mail = CONTACT_LINES.find((l) => l.copy), NAV = [["about", "About"], ["anvaya", "Anvaya"], ["projects", "Projects"], ["toolkit", "Toolkit"], ["contact", "Contact"]];

const main = `
<section id="hero" aria-label="Introduction">
<p class="hello"><span id="greet">Hello.</span><span id="hint" hidden></span></p>
<h1 id="name" class="paint behind">${esc(PERSON.name)}</h1><div id="orb" aria-hidden="true" hidden></div>
<div class="ground"><p class="say">${esc(ABOUT.statement)}</p><p class="who">CS undergrad in Bengaluru.</p>
<p class="links">${[LANDING_LINKS.find((l) => l.label === "Email"), ...LANDING_LINKS.filter((l) => l.label !== "Email")].map((l) => `<a href="${esc(l.href)}"${ext(l)}>${esc(l.label)}</a>`).join("")}</p></div>
</section>
<section id="about" aria-labelledby="h-about"><h2 id="h-about" class="paint">${say(ABOUT.paragraphs[0])}</h2>
<div class="life"><p>${esc(study.stage.replace(" · ", ", "))}, ${esc(study.years)}. Courses in ${esc(list(study.coursework))}.</p>
${ABOUT.highlights.filter((h) => !/^Global/.test(h.lead)).map((h) => `<p><strong>${esc(h.lead)}.</strong> ${esc(h.detail.replace(" · ", ", ").replace(/\.?$/, "."))}</p>`).join("")}</div>
<div class="ranks"><div class="r-cap"><h3>HackerRank Orchestrate, 2026</h3><p>My global rank in each contest. The higher it hangs, the better it is.</p></div>
<ol>${ABOUT.ranks.map((r) => `<li style="--r:${r.rank};--d:${depth(r.rank).toFixed(3)};--s:${((27 / r.rank) ** 0.55).toFixed(3)}"><b class="paint">#${r.rank}</b><span>${esc(r.when)}${r.note ? `, ${esc(r.note)}` : ""}</span></li>`).join("")}</ol></div>
<p class="closing paint">${esc(ABOUT.closing)}</p></section>
<section id="anvaya" aria-labelledby="h-anvaya"><h2 id="h-anvaya" class="paint">${esc(title)}</h2>
<div class="a-top"><p class="big">${say(tell[0])}</p><p class="a-meta">${esc(subtitle)}. ${esc(EXPERIENCE.org)}, ${esc(EXPERIENCE.year)}.<br>${out(EXPERIENCE.repo, "Read the code", `Code of ${title}`)}</p></div>
<div class="wind"><svg viewBox="0 0 1200 200" aria-hidden="true"><path d="${gust}"/></svg><ol>${steps}</ol></div>
<div class="a-text"><p>${whole(esc(tell[1]))}</p><p>${esc(tell[2])}</p><p>${esc(tell[3])} ${esc(tell[4])} Built with ${whole(esc(list(EXPERIENCE.stack)))}.</p></div></section>
<section id="projects" aria-labelledby="h-projects"><h2 id="h-projects">Projects</h2>
<div class="ones">${tier("featured-1")}</div><div class="twos">${tier("featured-2")}</div><div class="threes">${tier("secondary")}</div></section>
<section id="toolkit" aria-labelledby="h-toolkit"><h2 id="h-toolkit">${esc(kit.name)}</h2>
<dl>${kit.points.map((pt) => { const [h, items] = pt.split(" — "); return `<div><dt>${esc(h)}</dt><dd>${esc(items.replace(/\.$/, ""))}</dd></div>`; }).join("")}</dl></section>
<section id="contact" aria-labelledby="h-contact"><h2 id="h-contact" class="paint behind">Contact</h2>
<div class="ground"><p class="mail"><a href="${esc(mail.href)}">${esc(mail.value)}</a><button type="button" data-copy="${esc(mail.copy)}">Copy</button></p>
<ul class="links">${CONTACT_LINES.filter((l) => !l.copy).map((l) => `<li><span>${esc(l.label)}</span> <a href="${esc(l.href)}"${ext(l)}>${esc(l.value)}</a></li>`).join("")}</ul>
<footer>© ${esc(ABOUT.since)} ${esc(PERSON.name)}. Weather by Open-Meteo. The sun and the moon are computed in your browser.</footer></div></section>`;

const person = { "@context": "https://schema.org", "@type": "Person", name: PERSON.name, url: "https://sathvikar.dev/", jobTitle: "Computer science student", affiliation: { "@type": "CollegeOrUniversity", name: "PES University" }, address: { "@type": "PostalAddress", addressLocality: "Bengaluru", addressCountry: "IN" }, sameAs: [PERSON.github, PERSON.linkedin, PERSON.x] };

const glslMin = (s) => s.replace(/\/\/[^\n]*/g, "").replace(/\/\*[\s\S]*?\*\//g, "").split("\n").map((l) => l.trim()).filter(Boolean).map((l) => (l[0] === "#" ? `\n${l}\n` : l)).join(" ").replace(/ *\n */g, "\n").replace(/[ \t]*([=+\-*/,;(){}<>?:])[ \t]*/g, "$1").replace(/^\n(?=#version)/, "");
const shaders = { name: "glsl", setup(b) { b.onLoad({ filter: /[\\/]gl\.js$/ }, (a) => ({ contents: read(a.path, "utf8").replace(/\r\n/g, "\n").replace(/glsl`([^`]*)`/g, (_, s) => "glsl`" + (s.startsWith("\n") ? "\n" : "") + glslMin(s) + "\n`"), loader: "js" })); } };
const js = (await build({ entryPoints: ["src/app.js"], bundle: true, minify: true, write: false, format: "iife", target: "es2022", plugins: [shaders], legalComments: "none" })).outputFiles[0].text.trim();
const css = (await transform(text("src/style.css"), { loader: "css", minify: true, target: "chrome111" })).code.trim();

const fill = { CSS: css, MAIN: main, NAV: NAV.map(([id, t]) => `<a href="#${id}">${t}</a>`).join(""), JS: js.replace(/<\/script/g, "<\\/script"), GLYPH: skyGlyph("night", "clear"), PERSON: JSON.stringify(person) };
const html = text("src/shell.html").replace(/\{\{(\w+)\}\}/g, (_, k) => fill[k]);
if (/—/.test(html.replace(/<script>[\s\S]*?<\/script>/g, ""))) throw new Error("The page text has an em dash.");
if (process.argv.includes("--check")) {
  if (text("index.html") !== html) { console.error("index.html is out of date. Run: npm run build"); process.exit(1); }
  console.log("index.html is up to date");
} else write(new URL("index.html", import.meta.url), html);
console.log(`html ${Buffer.byteLength(html)} B, gzip ${gzipSync(html).length} B (js ${js.length}, css ${css.length})`);
