import { size } from "./lib/machines.js";
import { REFS, CHAPTER_REFS } from "./data/refs.js";
import { IDEAS } from "./data/ideas.js";
import { mountLesson2 } from "./lessons/ch2.js";

import { JOURNEYS } from "./lessons/journeys.js";
import { story, perm, formal } from "./lessons/story.js";
const LESSONS = { ch2: mountLesson2, ...JOURNEYS, story, perm, formal };
const JOURNEY_ONLY = new Set(["story", "perm", "formal"]);      // no playground behind these
import { mountCh1 } from "./chapters/ch1.js";
import { mountCh2 } from "./chapters/ch2.js";
import { mountCh3 } from "./chapters/ch3.js";
import { mountRotorChapter } from "./chapters/ch4.js";
import { mountCh6 } from "./chapters/ch6.js";
import { mountCh7 } from "./chapters/ch7.js";
import { mountCh8 } from "./chapters/ch8.js";
import { mountCh9 } from "./chapters/ch9.js";
import { mountCh10 } from "./chapters/ch10.js";
import { mountExplore } from "./chapters/explore.js";
import { mountNotebookPage } from "./chapters/notebook.js";

const mounts = {
  story: () => {}, perm: () => {}, formal: () => {}, math: mountExplore, nbk: mountNotebookPage,
  ch1: mountCh1, ch2: mountCh2, ch3: mountCh3,
  ch4: (el) => mountRotorChapter(el, { month: "sep" }),
  ch5: (el) => mountRotorChapter(el, { month: "oct" }),
  ch6: mountCh6, ch7: mountCh7, ch8: mountCh8, ch9: mountCh9, ch10: mountCh10,
};
const mounted = new Set();
const chapters = [...document.querySelectorAll(".chapter")];
const nav = document.getElementById("nav");
const home = document.getElementById("home");

// The four environments. Pages not built yet are marked planned: they open a short stub, never a fake tool.
const ENVS = [
  { n: "I", name: "Understand", pages: ["story", "perm", "ch1", "formal"],
    blurb: "The problem as a story, the permutation mathematics it needs, the machine as permutations, and the problem stated exactly." },
  { n: "II", name: "Reconstruct", pages: ["ch2", "ch3", "ch4", "ch5", "ch6", "ch7", "ch8", "ch9", "ch10"],
    blurb: "Recover the rotor wirings from doubled indicators, one proposition of the paper at a time. The day keys are known, and the worked case is the middle rotor fixed between the two months." },
  { n: "III", name: "Explore", pages: ["math", "nbk"],
    blurb: "A permutation lab, and a notebook that runs the whole recovery cell by cell, with the code of every cell." },
  { n: "IV", name: "Challenge", pages: ["challenge"], planned: true,
    blurb: "An unknown machine and its intercepts. The recovery is yours." },
];
const pageNum = (id) => { const i = chapters.findIndex((c) => c.id === id); return i < 0 ? "" : String(i + 1); };
const planned = new Set(ENVS.filter((e) => e.planned).flatMap((e) => e.pages));
for (const env of ENVS) {
  const head = document.createElement("div");
  head.className = "env-head"; head.innerHTML = `<i>${env.n}</i><span>${env.name}</span>`;
  nav.appendChild(head);
  const block = document.createElement("section");
  block.className = "env";
  block.innerHTML = `<span class="roman">${env.n}</span><div><h2>${env.name}${env.planned ? " <em>Planned</em>" : ""}</h2><p>${env.blurb}</p><div class="cards"></div></div>`;
  document.getElementById("envs").appendChild(block);
  for (const id of env.pages) {
    const sec = document.getElementById(id), num = pageNum(id);
    const a = document.createElement("a");
    a.href = "#" + id; a.title = sec.dataset.title;
    a.className = planned.has(id) ? "plan" : "";
    a.innerHTML = `<b>${num || "\u00b7"}</b><span>${sec.dataset.title}</span>${planned.has(id) ? "<em>Planned</em>" : ""}`;
    nav.appendChild(a);
    const c = document.createElement("a");
    c.className = "card"; c.href = "#" + id;
    c.innerHTML = `<span class="num">${num ? num.padStart(2, "0") : "\u00b7"}</span><b>${sec.dataset.title}</b><span class="blurb">${sec.dataset.blurb}</span>`;
    block.querySelector(".cards").appendChild(c);
  }
}

chapters.forEach((sec, i) => {
  // The idea in plain words, above the interactive.
  const ideaData = IDEAS[sec.id];
  if (ideaData) {
    const box = document.createElement("div");
    box.className = "idea";
    const flow = (ideaData.flow || []).map((t) => `<span class="tok">${t}</span>`).join('<span class="farr">&rarr;</span>');
    box.innerHTML = `<h4>The idea</h4><p>${ideaData.idea}</p><div class="flow ui">${flow}</div><details><summary>Nuances and caveats</summary>${ideaData.nuances}</details>`;
    sec.insertBefore(box, sec.querySelector(".mount"));
  }
  // Further reading for this chapter.
  const items = (CHAPTER_REFS[sec.id] || []).map(([k, why]) => {
    const r = REFS[k];
    const cite = r.url ? `<a href="${r.url}" target="_blank" rel="noopener">${r.cite}</a>` : r.cite;
    return `<li>${r.ours ? '<span class="tag">ours</span> ' : ""}${cite}<span class="why">${why}</span></li>`;
  }).join("");
  if (items) {
    const dlg = document.createElement("dialog");
    dlg.className = "refs-dlg";
    dlg.setAttribute("aria-label", "Read more");
    dlg.innerHTML = `<form method="dialog"><button class="x" aria-label="Close">&times;</button></form><h4>Read more</h4><ul class="reflist">${items}</ul>`;
    dlg.addEventListener("click", (e) => { if (e.target === dlg) dlg.close(); });   // click the backdrop to close
    const btn = document.createElement("button");
    btn.type = "button"; btn.className = "readmore"; btn.textContent = "Read more";
    btn.addEventListener("click", () => dlg.showModal());
    sec.querySelector(".ch-head").append(btn);
    sec.appendChild(dlg);
  }
  // Previous / next links.
  const pager = document.createElement("div");
  pager.className = "pager";
  const prev = chapters[i - 1], next = chapters[i + 1];
  pager.innerHTML = (prev ? `<a href="#${prev.id}"><small>Previous</small>&larr; ${prev.dataset.title}</a>` : `<a href="#"><small>Back to</small>&larr; Contents</a>`) +
    (next ? `<a href="#${next.id}" style="text-align:right"><small>Next</small>${next.dataset.title} &rarr;</a>` : `<a href="#" style="text-align:right"><small>Back to</small>Contents &rarr;</a>`);
  sec.appendChild(pager);
});

const all = document.getElementById("allrefs");
all.innerHTML = Object.values(REFS).map((r) => `<li>${r.ours ? '<span class="tag">ours</span> ' : ""}${r.url ? `<a href="${r.url}" target="_blank" rel="noopener">${r.cite}</a>` : r.cite}<span class="why">${r.note}</span></li>`).join("");

function paintProgress() {
  // The home button continues where the reader stopped.
  const todo = [...nav.querySelectorAll("a:not(.plan)")].find((a) => !a.classList.contains("done"));
  const cta = document.getElementById("cta");
  if (cta && todo) {
    const started = nav.querySelector("a.done");
    cta.href = todo.hash;
    cta.innerHTML = started ? `Continue: ${todo.querySelector("span")?.textContent || "next"} &rarr;` : "Begin with the problem &rarr;";
  }
  home.querySelectorAll(".card").forEach((c) => {
    const id = c.getAttribute("href").slice(1);
    const done = localStorage.getItem(`lesson-${id}-finished`) === "1";
    c.classList.toggle("finished", done);
    nav.querySelector(`a[href="#${id}"]`)?.classList.toggle("done", done);
  });
}

function route() {
  paintProgress();
  const id = location.hash.slice(1) || "home";
  const page = document.getElementById(id) || document.getElementById("home");
  document.querySelectorAll(".page").forEach((p) => p.classList.toggle("show", p === page));
  nav.querySelectorAll("a").forEach((a) => { const here = a.hash === "#" + page.id; a.classList.toggle("here", here); here ? a.setAttribute("aria-current", "page") : a.removeAttribute("aria-current"); });
  if (page.id in LESSONS && page.querySelector(".journey") && !mounted.has(page.id)) {
    mounted.add(page.id);
    LESSONS[page.id](page.querySelector(".journey"));
  } else if (page.id in mounts && !(page.id in LESSONS) && !mounted.has(page.id)) {
    mounted.add(page.id);
    mounts[page.id](page.querySelector(".mount"));
  }
  const links = [...nav.querySelectorAll("a:not(.plan)")];
  const k = links.findIndex((a) => a.hash === "#" + page.id);
  document.getElementById("where").textContent = k >= 0 ? `${k + 1} of ${links.length} \u00b7 ${links[k].querySelector("span")?.textContent || ""}` : "Contents";
  window.scrollTo(0, 0);
  document.title = (page.dataset.title ? page.dataset.title + " · " : "") + "Enigma Lab";
}
window.addEventListener("hashchange", route);

document.querySelectorAll(".switch button").forEach((b) => b.addEventListener("click", () => {
  document.querySelectorAll(".switch button").forEach((x) => x.classList.toggle("on", x === b));
  size.set(Number(b.dataset.n));
}));

route();

// Theme: auto / light / dark, remembered.
const themeBtn = document.getElementById("theme");
const THEMES = ["auto", "light", "dark"], LABEL = { auto: "Auto", light: "\u2600 Light", dark: "\u263E Dark" };
function applyTheme(t) {
  if (t === "auto") document.documentElement.removeAttribute("data-theme"); else document.documentElement.setAttribute("data-theme", t);
  themeBtn.textContent = LABEL[t];
}
let theme = localStorage.getItem("theme") || "auto";
applyTheme(theme);
themeBtn.addEventListener("click", () => { theme = THEMES[(THEMES.indexOf(theme) + 1) % 3]; localStorage.setItem("theme", theme); applyTheme(theme); });


// ---- Steps: each chapter's panels are shown one at a time, with a progress bar and Back / Next. ----
function setupSteps(sec) {
  const mount = sec.querySelector(".mount");
  const bar = document.createElement("div"); bar.className = "stepbar"; sec.insertBefore(bar, mount);
  const nav = document.createElement("div"); nav.className = "stepnav"; mount.after(nav);
  const idx = chapters.indexOf(sec), nextSec = chapters[idx + 1];
  let cur = 0, groups = [], animate = false;
  const title = (g) => { const h3 = g.els.map((e) => e.querySelector && e.querySelector("h3")).find(Boolean); const t = h3 ? h3.textContent.replace(/^Step \d+\.\s*/, "") : (sec.id === "ch1" ? "Type on it" : "Try it"); return t.length > 30 ? t.slice(0, 28) + "…" : t; };
  const empty = (e) => !e.childElementCount && !e.textContent.trim();
  function layout() {
    groups = [];
    [...mount.children].forEach((k) => {
      const last = groups[groups.length - 1];
      const hasH3 = !!(k.querySelector && k.querySelector("h3"));
      const joinPrev = last && (empty(k) || (k.classList.contains("panel") && !hasH3) || (!k.classList.contains("panel") && !last.panel));
      if (joinPrev) last.els.push(k);
      else groups.push({ panel: k.classList.contains("panel"), els: [k] });
    });
    if (cur >= groups.length) cur = Math.max(0, groups.length - 1);
    render();
  }
  function render() {
    const multi = groups.length > 1;
    groups.forEach((g, i) => g.els.forEach((e) => {
      e.classList.toggle("stephide", multi && i !== cur);
      e.classList.remove("stepin");
      if (animate && i === cur) { void e.offsetWidth; e.classList.add("stepin"); }
    }));
    animate = false;
    bar.style.display = nav.style.display = multi ? "" : "none";
    if (!multi) return;
    bar.innerHTML = "";
    groups.forEach((g, i) => {
      const b = document.createElement("button");
      b.className = "step" + (i === cur ? " on" : i < cur ? " done" : "");
      b.innerHTML = `<span class="sn">${i < cur ? "✓" : i + 1}</span><span class="st">${title(g)}</span>`;
      b.addEventListener("click", () => go(i));
      bar.appendChild(b);
    });
    nav.innerHTML = "";
    const back = document.createElement("button"); back.textContent = "← Back"; back.disabled = cur === 0; back.addEventListener("click", () => go(cur - 1));
    const mid = document.createElement("span"); mid.className = "stepof"; mid.textContent = `Step ${cur + 1} of ${groups.length}`;
    const next = document.createElement("button"); next.className = "primary";
    if (cur < groups.length - 1) { next.textContent = `Next: ${title(groups[cur + 1])} →`; next.addEventListener("click", () => go(cur + 1)); }
    else if (nextSec) { next.textContent = `Next chapter: ${nextSec.dataset.title} →`; next.addEventListener("click", () => { location.hash = nextSec.id; }); }
    else { next.textContent = "Back to contents"; next.addEventListener("click", () => { location.hash = ""; }); }
    nav.append(back, mid, next);
  }
  function go(i) { animate = true; cur = Math.max(0, Math.min(groups.length - 1, i)); render(); bar.scrollIntoView({ behavior: "smooth", block: "start" }); }
  new MutationObserver(layout).observe(mount, { childList: true });
  layout();
}
chapters.forEach((sec) => {
  if (sec.id in LESSONS) {
    sec.dataset.mode = "journey";
    const journey = document.createElement("div"); journey.className = "journey";
    const tabs = document.createElement("div"); tabs.className = "modetabs";
    if (JOURNEY_ONLY.has(sec.id)) tabs.hidden = true;
    tabs.innerHTML = `<button class="on" data-m="journey">Guided journey</button><button data-m="play">Playground</button>`;
    const ref = sec.querySelector(".idea, .stepbar, .mount");
    sec.insertBefore(tabs, ref);
    sec.insertBefore(journey, ref);
    tabs.addEventListener("click", (ev) => {
      const b = ev.target.closest("button"); if (!b) return;
      tabs.querySelectorAll("button").forEach((x) => x.classList.toggle("on", x === b));
      sec.dataset.mode = b.dataset.m;
      if (b.dataset.m === "play" && !sec.dataset.played) { sec.dataset.played = "1"; mounts[sec.id](sec.querySelector(".mount")); }
    });
  }
  setupSteps(sec);
});

route();

// Sidebar: collapsible on wide screens, a slide-in drawer on narrow ones.
{
  const body = document.body, side = document.getElementById("side");
  const setCollapsed = (c) => { body.classList.toggle("rail-collapsed", c); localStorage.setItem("rail-collapsed", c ? "1" : "0");
    document.getElementById("collapse").innerHTML = c ? "&#10095;" : "&#10094;"; document.getElementById("collapse").title = c ? "Expand the sidebar" : "Collapse the sidebar"; };
  setCollapsed(localStorage.getItem("rail-collapsed") === "1");
  document.getElementById("collapse").addEventListener("click", () => setCollapsed(!body.classList.contains("rail-collapsed")));
  const drawer = (o) => body.classList.toggle("drawer-open", o);
  document.getElementById("menubtn").addEventListener("click", () => drawer(true));
  document.getElementById("scrim").addEventListener("click", () => drawer(false));
  side.addEventListener("click", (e) => { if (e.target.closest("a")) drawer(false); });
}

// Skip link: a button, because a #hash link would be taken by the router.
document.getElementById("skip").addEventListener("click", () => document.getElementById("content").focus());
