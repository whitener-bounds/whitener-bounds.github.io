// Page bootstrap: theme, navigation, copy buttons, math, and the two-by-two example.

const root = document.documentElement;

// ---------------------------------------------------------------- theme

const media = window.matchMedia("(prefers-color-scheme: dark)");
function stored() {
  try { return localStorage.getItem("theme"); } catch { return null; }
}
function effective() {
  const t = root.getAttribute("data-theme");
  return t || (media.matches ? "dark" : "light");
}
function announce() {
  const btn = document.querySelector(".theme-btn");
  if (btn) btn.setAttribute("aria-label", effective() === "dark" ? "Switch to light theme" : "Switch to dark theme");
}
const asked = new URLSearchParams(location.search).get("theme");
const saved = asked || stored();
if (saved === "light" || saved === "dark") root.setAttribute("data-theme", saved);
media.addEventListener("change", () => { if (!root.getAttribute("data-theme")) announce(); });
document.querySelector(".theme-btn")?.addEventListener("click", () => {
  const next = effective() === "dark" ? "light" : "dark";
  root.setAttribute("data-theme", next);
  try { localStorage.setItem("theme", next); } catch { /* private mode */ }
  announce();
});
announce();

// ---------------------------------------------------------------- navigation

const topbar = document.querySelector(".topbar");
const progress = document.querySelector(".progress");
const links = [...document.querySelectorAll(".navlinks a")];
const targets = links.map((a) => document.querySelector(a.getAttribute("href"))).filter(Boolean);
function onScroll() {
  const y = window.scrollY;
  topbar?.classList.toggle("scrolled", y > 140);
  const h = document.documentElement.scrollHeight - window.innerHeight;
  if (progress) progress.style.transform = `scaleX(${h > 0 ? Math.min(1, y / h) : 0})`;
  // the last section whose head has passed the top third of the viewport, and the last section
  // once the page is scrolled to the bottom
  let current = null;
  for (const t of targets) if (t.getBoundingClientRect().top < window.innerHeight * 0.35) current = t.id;
  if (h > 0 && y >= h - 2 && targets.length) current = targets[targets.length - 1].id;
  links.forEach((a) => a.classList.toggle("active", a.getAttribute("href") === `#${current}`));
}
window.addEventListener("scroll", onScroll, { passive: true });
onScroll();

const menuBtn = document.querySelector(".menu-btn");
const menu = document.querySelector(".mobile-menu");
menuBtn?.addEventListener("click", () => {
  const open = !menu.classList.contains("open");
  menu.classList.toggle("open", open);
  menuBtn.setAttribute("aria-expanded", String(open));
});
menu?.addEventListener("click", (e) => {
  if (e.target.closest("a")) { menu.classList.remove("open"); menuBtn.setAttribute("aria-expanded", "false"); }
});

// ---------------------------------------------------------------- copy buttons

document.querySelectorAll("[data-copy]").forEach((btn) => {
  btn.addEventListener("click", async () => {
    const src = document.querySelector(btn.getAttribute("data-copy"));
    if (!src) return;
    const text = src.innerText.trim();
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const r = document.createRange();
      r.selectNodeContents(src);
      const s = window.getSelection();
      s.removeAllRanges(); s.addRange(r);
      try { document.execCommand("copy"); } catch { /* ignore */ }
      s.removeAllRanges();
    }
    const old = btn.textContent;
    btn.textContent = "Copied";
    setTimeout(() => { btn.textContent = old; }, 1500);
  });
});

// ---------------------------------------------------------------- math

// A display wider than the column is shrunk to fit, to no less than 77% of its size; beyond that it scrolls.
function fitDisplays() {
  document.querySelectorAll(".katex-display > .katex").forEach((k) => {
    k.style.fontSize = "";
    const box = k.parentElement;
    const over = box.scrollWidth / box.clientWidth;
    if (over > 1.001) k.style.fontSize = `${parseFloat(getComputedStyle(k).fontSize) / Math.min(1.01 * over, 1.3)}px`;
  });
}
function renderMath() {
  if (!window.renderMathInElement) return;
  window.renderMathInElement(document.body, {
    delimiters: [
      { left: "\\[", right: "\\]", display: true },
      { left: "\\(", right: "\\)", display: false },
    ],
    throwOnError: false,
    ignoredClasses: ["no-math"],
  });
  // Keep the punctuation after a short inline formula on the formula's line. A line may always
  // break after a formula (an inline block), so the two go in a span that does not wrap; a long
  // formula is left free to break inside.
  document.querySelectorAll(".katex").forEach((k) => {
    const host = k.parentElement;                  // auto-render's span around each formula
    const t = host.nextSibling;
    if (host.closest(".katex-display") || !t || t.nodeType !== Node.TEXT_NODE) return;
    const punct = /^[.,;:)]+/.exec(t.data);
    if (!punct || k.getBoundingClientRect().width > 200) return;
    const glue = document.createElement("span");
    glue.className = "nowrap";
    host.replaceWith(glue);
    glue.append(host, punct[0]);
    t.data = t.data.slice(punct[0].length);
  });
  fitDisplays();
  // the KaTeX fonts load after the first layout, and change the widths
  document.fonts?.ready.then(fitDisplays);
  document.fonts?.addEventListener("loadingdone", fitDisplays);
  let queued = false;
  window.addEventListener("resize", () => {
    if (queued) return;
    queued = true;
    requestAnimationFrame(() => { queued = false; fitDisplays(); });
  });
}
if (document.readyState === "complete") renderMath();
else window.addEventListener("load", renderMath);

// ---------------------------------------------------------------- two-by-two example
//
// The separation example of the paper: X = I (so Sigma = I), W = diag(1+g, 1), rank one,
// whitener diag(1, (1+delta)^2). The whitened layer is diag(1+g, 1+delta); rank one keeps
// its longer axis. rho = 1+delta. If delta < g the whitener keeps e1, like the optimum:
// both errors vanish. If delta > g it keeps e2: the output error is (1+g) times the optimal
// one, and M* - M~ = diag(1+g, -1) has the norm of W, a relative factor error of 100%.

const demo = document.getElementById("separation");
if (demo) {
  const NS = "http://www.w3.org/2000/svg";
  const svg = demo.querySelector("svg.demo-svg");
  const gIn = demo.querySelector("#sep-g");
  const dIn = demo.querySelector("#sep-d");
  const gOut = demo.querySelector("#sep-g-out");
  const dOut = demo.querySelector("#sep-d-out");
  const rhoOut = demo.querySelector("#sep-rho");
  const ratioOut = demo.querySelector("#sep-ratio");
  const factorOut = demo.querySelector("#sep-factor");
  const verdict = demo.querySelector("#sep-verdict");

  // Each panel is a 320 x 290 cell: side by side on wide screens, stacked on narrow ones.
  const PW = 320, PH = 290, S = 56;                // S: pixels per unit length
  const panels = [
    { title: "What the exact objective sees", sub: "true second moment Σ = I" },
    { title: "What the whitener sees", sub: "surrogate Σ̃ = diag(1, (1+δ)²)" },
  ];
  const make = (tag, attrs, parent) => {
    const n = document.createElementNS(NS, tag);
    for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v);
    parent.appendChild(n);
    return n;
  };
  let layout = null, parts = [];
  function build() {
    const stacked = svg.parentElement.clientWidth < 520;
    if (layout === stacked) return false;
    layout = stacked;
    svg.replaceChildren();
    svg.setAttribute("viewBox", stacked ? `0 0 ${PW} ${2 * PH}` : `0 0 ${2 * PW} ${PH}`);
    parts = panels.map((p, i) => {
      const cx = stacked ? PW / 2 : PW / 2 + PW * i, top = stacked ? PH * i : 0, cy = top + 168;
      const g = make("g", {}, svg);
      make("rect", { class: "frame", x: cx - 152, y: top + 6, width: 304, height: PH - 12, rx: 10 }, g);
      make("text", { class: "panel-title", x: cx, y: top + 30, "text-anchor": "middle" }, g).textContent = p.title;
      make("text", { class: "panel-sub", x: cx, y: top + 48, "text-anchor": "middle" }, g).textContent = p.sub;
      make("circle", { class: "ref", cx, cy, r: S }, g);
      const ell = make("ellipse", { class: "ell", cx, cy }, g);
      const a1 = make("line", { x1: cx, y1: cy, y2: cy }, g);
      const a2 = make("line", { x1: cx, y1: cy, x2: cx }, g);
      const l1 = make("text", { class: "lab", "dominant-baseline": "middle" }, g);
      const l2 = make("text", { class: "lab", "text-anchor": "middle" }, g);
      return { cx, cy, ell, a1, a2, l1, l2 };
    });
    return true;
  }

  const fmt = (x) => x.toFixed(2);
  function draw() {
    const g = Number(gIn.value), d = Number(dIn.value);
    gOut.textContent = fmt(g);
    dOut.textContent = fmt(d);
    const axes = [[1 + g, 1], [1 + g, 1 + d]];     // semi-axes along e1 and e2 in each panel
    parts.forEach((P, i) => {
      const [x, y] = axes[i];
      const keep1 = x > y + 1e-12, keep2 = y > x + 1e-12;
      P.ell.setAttribute("rx", S * x);
      P.ell.setAttribute("ry", S * y);
      P.a1.setAttribute("x2", P.cx + S * x);
      P.a2.setAttribute("y2", P.cy - S * y);
      P.a1.setAttribute("class", keep2 ? "dropped" : "kept");
      P.a2.setAttribute("class", keep1 ? "dropped" : "kept");
      P.l1.setAttribute("x", P.cx + S * x + 8);
      P.l1.setAttribute("y", P.cy);
      P.l1.setAttribute("class", keep2 ? "lab" : "lab on");
      P.l1.textContent = `e₁ ${fmt(x)}`;
      P.l2.setAttribute("x", P.cx);
      P.l2.setAttribute("y", P.cy - S * y - 9);
      P.l2.setAttribute("class", keep1 ? "lab" : "lab on");
      P.l2.textContent = `e₂ ${fmt(y)}`;
    });
    rhoOut.textContent = fmt(1 + d);
    if (d < g) {
      ratioOut.textContent = "1.00"; ratioOut.className = "v ok";
      factorOut.textContent = "0%"; factorOut.className = "v ok";
      verdict.textContent = `δ < g: the whitener keeps e₁, like the optimum, so the compressed layer is exact.`;
    } else if (d > g) {
      ratioOut.textContent = fmt(1 + g); ratioOut.className = "v ok";
      factorOut.textContent = "100%"; factorOut.className = "v bad";
      verdict.textContent = `δ > g: the whitener keeps e₂. The output error is only ${fmt(1 + g)} times the optimum, ` +
        `within the bound ρ = ${fmt(1 + d)}, yet the factors are entirely wrong.`;
    } else {
      ratioOut.textContent = `1 or ${fmt(1 + g)}`; ratioOut.className = "v";
      factorOut.textContent = "0 or 100%"; factorOut.className = "v";
      verdict.textContent = "δ = g: both axes are equally long for the whitener, so either factor is optimal for it.";
    }
  }
  gIn.addEventListener("input", draw);
  dIn.addEventListener("input", draw);
  build();
  draw();
  new ResizeObserver(() => { if (build()) draw(); }).observe(svg.parentElement);
}
