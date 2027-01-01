// Page bootstrap: theme, navigation, video, copy buttons and math.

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

// ---------------------------------------------------------------- video

// The picture links to the video on YouTube. A plain click plays the video on the page instead. Nothing is loaded
// from YouTube before that.
document.querySelector("a.video")?.addEventListener("click", (e) => {
  if (e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
  e.preventDefault();
  const link = e.currentTarget;
  const player = document.createElement("iframe");
  player.src = `https://www.youtube-nocookie.com/embed/${new URL(link.href).searchParams.get("v")}?autoplay=1&rel=0`;
  player.title = "Video: How accurate must the whitener be?";
  player.allow = "autoplay; encrypted-media; fullscreen; picture-in-picture; web-share";
  player.referrerPolicy = "strict-origin-when-cross-origin";
  const box = document.createElement("div");
  box.className = "video";
  box.append(player);
  link.replaceWith(box);
  player.focus();
});

// ---------------------------------------------------------------- map of the visitors

// It comes from another site. It is loaded after everything else, so that a slow answer does not delay the page.
window.addEventListener("load", () => {
  const map = document.querySelector(".visitors");
  if (map) map.src = map.dataset.src;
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
