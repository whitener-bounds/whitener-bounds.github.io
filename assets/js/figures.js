// Figures 1 to 3 as interactive charts: plain SVG, without a library. A chart is drawn at the width of
// its container, so that its text keeps the same size on a phone, and takes its colors from site.css.
import data from "./figure-data.js?v=2";

// ---------------------------------------------------------------- elements and numbers

const NS = "http://www.w3.org/2000/svg";
function build(node, attributes, children) {
  for (const [name, value] of Object.entries(attributes)) node.setAttribute(name, value);
  node.append(...children.flat(Infinity));
  return node;
}
const svg = (tag, attributes = {}, ...children) => build(document.createElementNS(NS, tag), attributes, children);
const html = (tag, attributes = {}, ...children) => build(document.createElement(tag), attributes, children);

// "*d*" is a math letter (a capital Greek one is upright, as in the paper) and "^10" an exponent
const rich = (text, make = html) => text.split(/(\*[^*]+\*|\^\d+)/).filter(Boolean).map((part) =>
  part[0] === "*" ? make(make === svg ? "tspan" : "span", { class: /[Α-Ω]/.test(part) ? "math upright" : "math" }, part.slice(1, -1))
  : part[0] === "^" ? (make === svg ? svg("tspan", { class: "sup", dy: "-0.5em" }, part.slice(1)) : html("sup", {}, part.slice(1)))
  : part);

const integer = (v) => (v >= 10000 ? Math.round(v).toLocaleString("en-US") : String(Math.round(v)));
const three = (v) => v.toPrecision(3);
const two = (v) => v.toFixed(2);
const percent = (v) => `${v.toFixed(v >= 10 ? 0 : v >= 1 ? 1 : 2)}%`;

const linear = ([a, b], [p, q]) => (v) => p + ((v - a) / (b - a)) * (q - p);
const log = (domain, range) => { const f = linear(domain.map(Math.log), range); return (v) => f(Math.log(v)); };

// ---------------------------------------------------------------- marks

const SHAPES = {
  circle: (x, y, r) => svg("circle", { class: "dot", cx: x, cy: y, r }),
  square: (x, y, r) => svg("rect", { class: "dot", x: x - 0.9 * r, y: y - 0.9 * r, width: 1.8 * r, height: 1.8 * r, rx: 1 }),
  triangle: (x, y, r) => svg("path", { class: "dot", "stroke-linejoin": "round", d: `M${x},${y - 1.2 * r}L${x + 1.15 * r},${y + 0.85 * r}H${x - 1.15 * r}Z` }),
};
const classes = ({ dashed, dense }) => `series${dashed ? " dashed" : ""}${dense ? " dense" : ""}`;

// a short piece of the line with its marker, for the legend and the tooltip
function sample({ color = "var(--ink-2)", shape, dashed = false }) {
  const key = svg("svg", { class: `key ${classes({ dashed })}`, width: 26, height: 12, "aria-hidden": "true", style: `--c: ${color}` });
  key.append(svg("path", { class: "line", d: "M1,6H25" }), ...(shape ? [SHAPES[shape](13, 6, 4)] : []));
  return key;
}

// ---------------------------------------------------------------- a chart: size, pointer, keyboard, tooltip

// draw(width) gives { height, nodes, find(x, y), mark(i), at(i) }: the drawing, the value nearest to a
// point, the marks that single it out, and the place of its tooltip, whose content is tip(i).
function chart(host, { label, count, draw, tip, keys }) {
  const layer = svg("g"), box = html("div", { class: "tip", hidden: "" });
  const live = html("p", { class: "visually-hidden", "aria-live": "polite" });
  const plot = html("div", { class: "plot", tabindex: "0", role: "group", "aria-label": `${label} The arrow keys move through the values.` });
  host.append(plot, live);
  let view, width = 0, current = null;

  function hide() {
    current = null;
    box.hidden = true;
    layer.replaceChildren();
  }
  function show(i) {
    current = i;
    layer.replaceChildren(...view.mark(i));
    box.replaceChildren(...tip(i));
    box.hidden = false;
    // below its row, or above it; for lines above the plot, where it hides no curve
    const { x, top, bottom = Infinity } = view.at(i), w = box.offsetWidth, h = box.offsetHeight;
    box.style.left = `${Math.max(0, Math.min(width - w, x - w / 2))}px`;
    box.style.top = `${bottom + h <= view.height ? bottom : top - h}px`;
  }
  new ResizeObserver(() => {
    if (!plot.clientWidth || plot.clientWidth === width) return;
    width = plot.clientWidth;
    view = draw(width);
    plot.replaceChildren(svg("svg", { width, height: view.height, viewBox: `0 0 ${width} ${view.height}`, "aria-hidden": "true" }, view.nodes, layer), box);
    if (current == null) hide(); else show(current);
  }).observe(plot);

  const follow = (event) => {
    const r = plot.getBoundingClientRect();
    show(view.find(event.clientX - r.left, event.clientY - r.top));
  };
  plot.addEventListener("pointermove", follow);
  plot.addEventListener("pointerdown", follow);
  plot.addEventListener("pointercancel", hide);      // the finger scrolls the page
  plot.addEventListener("pointerleave", (event) => { if (event.pointerType !== "touch") hide(); });
  document.addEventListener("pointerdown", (event) => { if (!plot.contains(event.target)) hide(); });
  plot.addEventListener("blur", hide);
  plot.addEventListener("keydown", (event) => {
    const next = { Home: 0, End: count - 1, ...keys(current) }[event.key];
    if (event.key === "Escape") hide();
    if (next == null) return;
    event.preventDefault();
    show(Math.max(0, Math.min(count - 1, next)));
    const spoken = box.cloneNode(true);
    spoken.querySelectorAll("sup").forEach((e) => e.prepend(" to the power "));
    live.textContent = [...spoken.querySelectorAll("p, td, th")].map((e) => e.textContent).filter(Boolean).join(", ");
  });
}

const heading = (title, detail) => [html("p", { class: "tip-title" }, rich(title)), ...(detail ? [html("p", {}, rich(detail))] : [])];
const row = (key, value, name) => html("tr", {}, html("td", {}, key), html("td", { class: "value" }, value), html("td", {}, rich(name)));

// The axes. The title of the y axis stands above it, so that it reads horizontally.
function axes(box, X, Y, x, y) {
  const text = (label, attributes) => svg("text", attributes, rich(label, svg));
  return svg("g", { class: "axes" },
    y.ticks.map(([v, label]) => [svg("line", { class: "grid", x1: box.l, x2: box.r, y1: Y(v), y2: Y(v) }),
      text(label, { x: box.l - 8, y: Y(v), dy: "0.32em", "text-anchor": "end" })]),
    svg("line", { class: "base", x1: box.l, x2: box.r, y1: box.b, y2: box.b }),
    x.ticks.map(([v, label]) => [svg("line", { class: "base", x1: X(v), x2: X(v), y1: box.b, y2: box.b + 4 }),
      text(label, { x: X(v), y: box.b + 18, "text-anchor": "middle" })]),
    text(x.title, { class: "axis-title", x: (box.l + box.r) / 2, y: box.b + 38, "text-anchor": "middle" }),
    text(y.title, { class: "axis-title", x: 0, y: 11 }));
}

// ---------------------------------------------------------------- lines with a crosshair

// series: { values, color, shape, dashed, tags, end }; "end" names a line at its right end
function lines(host, { label, x, y, series, tip, one = false, notes = [] }) {
  const xs = x.values;
  let faded = null;
  const dense = xs.length > 12;      // small markers without a ring, which would make the line look dashed
  const groups = series.map((s) => svg("g", { class: classes({ ...s, dense }), style: `--c: ${s.color}` }));
  const fade = () => groups.forEach((g, k) => g.classList.toggle("faded", faded != null && !series[k].tags.includes(faded)));

  chart(host, {
    label, tip, count: xs.length,
    keys: (i) => ({ ArrowRight: i == null ? 0 : i + 1, ArrowLeft: i == null ? xs.length - 1 : i - 1 }),
    draw(width) {
      const box = { l: y.room, r: width - (x.room ?? 12), t: 28, b: 249 };
      const X = (x.log ? log : linear)(x.domain, [box.l, box.r]), Y = (y.log ? log : linear)(y.domain, [box.b, box.t]);
      const r = dense ? (width < 480 ? 2.75 : 3.25) : 4;
      series.forEach((s, k) => groups[k].replaceChildren(
        svg("path", { class: "line", d: `M${s.values.map((v, i) => `${X(xs[i]).toFixed(1)},${Y(v).toFixed(1)}`).join("L")}` }),
        ...s.values.map((v, i) => SHAPES[s.shape ?? "circle"](X(xs[i]), Y(v), r)),
        ...(s.end ? [svg("text", { class: "end", x: box.r + 10, y: Y(s.values.at(-1)), dy: "0.32em" }, rich(s.end, svg))] : [])));
      fade();
      return {
        height: box.b + 44,
        nodes: [axes(box, X, Y, x, y),
          ...(one ? [svg("line", { class: "reference", x1: box.l, x2: box.r, y1: Y(1), y2: Y(1) })] : []),
          ...notes.map(([v, side, text]) => svg("text", { x: side === "end" ? box.r - 2 : box.l + 6, y: Y(v), "text-anchor": side }, text)),
          ...groups],
        find: (px) => xs.reduce((best, v, i) => (Math.abs(X(v) - px) < Math.abs(X(xs[best]) - px) ? i : best), 0),
        at: (i) => ({ x: X(xs[i]), top: box.t - 6 }),
        mark: (i) => [svg("line", { class: "crosshair", x1: X(xs[i]), x2: X(xs[i]), y1: box.t - 6, y2: box.b }),
          ...series.map((s, k) => svg("g", { class: `${groups[k].getAttribute("class").replace(" dense", "")} on`, style: `--c: ${s.color}` },
            SHAPES[s.shape ?? "circle"](X(xs[i]), Y(s.values[i]), 5.5)))],
      };
    },
  });
  return (tag) => { faded = tag; fade(); };
}

// A legend that also highlights: pointing at an entry fades the other lines, and a click keeps them faded.
function legend(place, items, highlight) {
  let kept = null;
  const buttons = items.map(({ name, tag = name, ...look }) => {
    const b = html("button", { type: "button", "aria-pressed": "false" }, sample(look), html("span", {}, rich(name)));
    b.addEventListener("pointerenter", () => highlight(tag));
    b.addEventListener("focus", () => highlight(tag));
    for (const leave of ["pointerleave", "blur"]) b.addEventListener(leave, () => highlight(kept));
    b.addEventListener("click", () => {
      kept = kept === tag ? null : tag;
      buttons.forEach((other) => other.setAttribute("aria-pressed", String(other === b && kept === tag)));
      highlight(kept ?? tag);
    });
    return b;
  });
  // the entries for the line styles stay together when the legend needs a second line
  const styles = buttons.filter((_, i) => items[i].dashed != null), others = buttons.filter((_, i) => items[i].dashed == null);
  place.append(...others, ...(styles.length ? [html("span", { class: "group" }, styles)] : []));
}

// ---------------------------------------------------------------- rows of dots (Figure 1a)

// Each row has its dots and, as vertical marks, the limits that they are compared with.
function rows(host, { label, x, groups, tip }) {
  const dots = groups.flatMap(({ name, values }, k) => values.map(([limit, value], j) => ({ name, k, j, limit, value })));
  // the arrow keys follow the values of a row and jump to the nearest value of the next one
  const order = groups.map((_, k) => dots.map((_, i) => i).filter((i) => dots[i].k === k).sort((a, b) => dots[a].value - dots[b].value));
  const beside = (i, step) => { const o = order[dots[i].k]; return o[Math.max(0, Math.min(o.length - 1, o.indexOf(i) + step))]; };
  const across = (i, step) => {
    const o = order[Math.max(0, Math.min(order.length - 1, dots[i].k + step))], far = (j) => Math.abs(Math.log(dots[j].value / dots[i].value));
    return dots[o[0]].k === dots[i].k ? i : o.reduce((a, b) => (far(b) < far(a) ? b : a));
  };
  chart(host, {
    label, count: dots.length, tip: (i) => tip(dots[i]),
    keys: (i) => (i == null ? { ArrowRight: order[0][0], ArrowDown: order[0][0] }
      : { ArrowRight: beside(i, 1), ArrowLeft: beside(i, -1), ArrowDown: across(i, 1), ArrowUp: across(i, -1), Home: order[dots[i].k][0], End: order[dots[i].k].at(-1) }),
    draw(width) {
      const radius = 3.5, step = width < 480 ? 40 : 35, box = { l: 92, r: width - 12, t: 4, b: 4 + step * groups.length };
      const X = log(x.domain, [box.l, box.r]), middle = (k) => box.t + (k + 0.5) * step;
      // a dot that would hide another one of its row moves up or down, as little as possible
      const place = [], shifts = Array.from({ length: 2 * Math.floor(step / 2 - radius) }, (_, n) => (n % 2 ? 1 : -1) * Math.ceil(n / 2));
      order.forEach((o) => o.forEach((i) => {
        const px = X(dots[i].value), near = o.filter((j) => place[j]);
        const room = (dy) => Math.min(2 * radius + 0.5, ...near.map((j) => Math.hypot(place[j].px - px, place[j].dy - dy)));
        place[i] = { px, dy: shifts.reduce((best, dy) => (room(dy) > room(best) + 0.01 ? dy : best), 0) };
      }));
      const y = (i) => middle(dots[i].k) + place[i].dy;
      const limit = (value, k, name = "limit") => svg("line", { class: name, x1: X(value), x2: X(value), y1: middle(k) - 8, y2: middle(k) + 8 });
      return {
        height: box.b + 44,
        nodes: [
          svg("g", { class: "axes" },
            x.ticks.map(([v, text]) => [svg("line", { class: "grid", x1: X(v), x2: X(v), y1: box.t, y2: box.b }),
              svg("text", { x: X(v), y: box.b + 18, "text-anchor": "middle" }, text)]),
            svg("line", { class: "base", x1: box.l, x2: box.r, y1: box.b, y2: box.b }),
            svg("text", { class: "axis-title", x: width < 310 ? width / 2 : (box.l + box.r) / 2, y: box.b + 38, "text-anchor": "middle" }, rich(x.title, svg)),
            groups.map(({ name }, k) => svg("text", { class: "row-name", x: 0, y: middle(k), dy: "0.32em" }, name))),
          ...groups.flatMap(({ values }, k) => [...new Set(values.map(([d]) => d))].map((d) => limit(d, k))),
          svg("g", { class: "series", style: "--c: var(--s1)" }, dots.map((_, i) => SHAPES.circle(place[i].px, y(i), radius))),
        ],
        find(px, py) {
          const k = Math.max(0, Math.min(groups.length - 1, Math.floor((py - box.t) / step)));
          const far = (i) => Math.hypot(place[i].px - px, y(i) - py);
          return order[k].reduce((a, b) => (far(b) < far(a) ? b : a));
        },
        at: (i) => ({ x: place[i].px, top: middle(dots[i].k) - step / 2 - 2, bottom: middle(dots[i].k) + step / 2 + 2 }),
        mark: (i) => [svg("path", { class: "gap", d: `M${place[i].px},${y(i)}L${X(dots[i].limit)},${middle(dots[i].k)}` }),
          limit(dots[i].limit, dots[i].k, "limit on"),
          svg("g", { class: "series on", style: "--c: var(--s1)" }, SHAPES.circle(place[i].px, y(i), 5.5))],
      };
    },
  });
}

// ---------------------------------------------------------------- the figures

// a panel with its title and the place of its legend
function panel(figure, title) {
  const place = html("div", { class: "legend" });
  const node = html("div", { class: "panel" }, html("p", { class: "panel-title" }, title), place);
  document.querySelector(`#fig-${figure} .panels`).append(node);
  return [node, place];
}
// in a figure with one chart below the other, each chart gets its part of the caption
function captions(figure, ...nodes) {
  const foot = document.querySelector(`#fig-${figure} .fig-foot`);
  [...foot.children].forEach((part, i) => { part.className = "caption"; nodes[i].append(part); });
  foot.remove();
}
// the values as tables, for readers who prefer them and for screen readers
const align = (cell) => (/^[\d.,]+%?$/.test(cell) ? "number" : "text");
function tables(figure, ...list) {
  document.querySelector(`#fig-${figure} .fig-frame`).append(html("details", { class: "fig-data" }, html("summary", {}, "Show the values"),
    ...list.map(([caption, head, body]) => html("div", { class: "fig-table", tabindex: "0", role: "region", "aria-label": caption }, html("table", {},
      html("caption", {}, caption),
      html("thead", {}, html("tr", {}, head.map((cell, i) => html("th", { scope: "col", class: align(body[0][i]) }, rich(cell))))),
      html("tbody", {}, body.map((cells) => html("tr", {}, cells.map((cell, i) => html(i ? "td" : "th", { class: align(cell), ...(i ? {} : { scope: "row" }) }, rich(String(cell))))))))))));
}

const BLUE = "var(--s1)", ORANGE = "var(--s2)", GREEN = "var(--s3)";
const BLOCKS = ["first block", "middle block", "last block"];
const JOINT = ["GPT-2", "ViT-B/16"], TWO_LAYER_MLP = [...JOINT, "OPT-1.3B"];
const matrix = (model, j) => [JOINT.includes(model) ? "query, key and value projection" : "query projection", "attention output projection",
  ...(TWO_LAYER_MLP.includes(model) ? ["first MLP matrix", "second MLP matrix"] : ["MLP up projection", "MLP down projection"])][j % 4];
const NUMBERS = Array.from({ length: 24 }, (_, i) => i + 1);
const position = (i) => `block ${Math.floor(i / 2) + 1}, ${i % 2 ? "second" : "first"} MLP matrix`;
const MATRICES = { values: NUMBERS, domain: [0.4, 24.6], ticks: [1, 4, 8, 12, 16, 20, 24].map((v) => [v, String(v)]), title: "compressed matrix, in forward order" };

// a tooltip with one row per color and one column per line style
const grid = (columns, body) => html("table", {},
  html("thead", {}, html("tr", {}, html("td", { colspan: 2 }), columns.map(([name, dashed]) => html("th", { scope: "col" }, sample({ dashed }), html("br"), name)))),
  html("tbody", {}, body.map(([look, name, ...values]) => html("tr", {}, html("td", {}, sample(look)), html("td", {}, rich(name)),
    values.map((v) => html("td", { class: "value", ...(values.length < columns.length ? { colspan: columns.length } : {}) }, v))))));

function figure1() {
  const [a, keyA] = panel(1, "(a) Effective rank of each layer");
  keyA.append(html("span", {}, svg("svg", { class: "key series", width: 12, height: 12, "aria-hidden": "true", style: `--c: ${BLUE}` }, SHAPES.circle(6, 6, 4)), "effective rank"),
    html("span", {}, svg("svg", { class: "key", width: 8, height: 14, "aria-hidden": "true" }, svg("line", { class: "limit", x1: 4, x2: 4, y1: 0, y2: 14 })), html("span", {}, rich("number of inputs *d*"))));
  rows(a, {
    label: "Effective rank of the second moment for 12 layers of each of seven models: between 1.06 and 41.5, far below the number of inputs, which is between 768 and 18,944.",
    x: { domain: [0.85, 24000], ticks: [1, 10, 100, 1000, 10000].map((v) => [v, integer(v)]), title: "effective rank, or number of inputs" },
    groups: Object.entries(data.layers).map(([name, values]) => ({ name, values })),
    tip: ({ name, j, limit, value }) => [...heading(name, `${BLOCKS[Math.floor(j / 4)]}, ${matrix(name, j)}`),
      html("table", {}, row("", three(value), "effective rank"), row("", integer(limit), "inputs")),
      html("p", { class: "tip-note" }, `The strongest direction carries ${integer(limit / value)} times as much energy as the average one.`)],
  });

  const [b, keyB] = panel(1, "(b) Amount of calibration data");
  const models = [["GPT-2", BLUE, "circle"], ["OPT-1.3B", ORANGE, "square"], ["Llama-2-7B", GREEN, "triangle"]];
  const kinds = [["consecutive", false], ["independent", true]];
  const highlight = lines(b, {
    label: "Median excess of the sample second moment against the number of calibration tokens for three models: from 13 to 38 percent at 1024 consecutive tokens to 0.6 to 2.4 percent at 262,144; lower with independent tokens.",
    x: { values: data.tokens, log: true, domain: [800, 335000], ticks: data.tokens.map((m) => [m, `2^${Math.log2(m)}`]), title: "calibration tokens *m*" },
    y: { log: true, domain: [0.27, 55], ticks: [0.3, 1, 3, 10, 30].map((v) => [v, `${v}%`]), title: "median excess", room: 42 },
    series: models.flatMap(([name, color, shape]) => kinds.map(([kind, dashed]) => ({ color, shape, dashed, tags: [name, kind], values: data.excess[name][kind] }))),
    tip: (i) => [...heading(`2^${Math.log2(data.tokens[i])} = ${integer(data.tokens[i])} tokens`),
      grid(kinds, models.map(([name, color, shape]) => [{ color, shape }, name, ...kinds.map(([kind]) => percent(data.excess[name][kind][i]))]))],
  });
  legend(keyB, [...models.map(([name, color, shape]) => ({ name, color, shape })),
    ...kinds.map(([tag, dashed]) => ({ name: `${tag} tokens`, tag, dashed }))], highlight);

  captions(1, a, b);
  tables(1, ["(a) Effective rank of each layer", ["Model", "Block", "Matrix", "Inputs *d*", "Effective rank"],
    Object.entries(data.layers).flatMap(([name, values]) => values.map(([d, value], j) => [name, BLOCKS[Math.floor(j / 4)].split(" ")[0], matrix(name, j), integer(d), three(value)]))],
  ["(b) Median excess of the sample second moment", ["Tokens *m*", ...models.flatMap(([name]) => kinds.map(([kind]) => `${name}, ${kind}`))],
    data.tokens.map((m, i) => [integer(m), ...models.flatMap(([name]) => kinds.map(([kind]) => percent(data.excess[name][kind][i])))])]);
}

function figure2() {
  const inputs = [["compressed", BLUE, "circle", "in the compressed network"], ["original", "var(--quiet)", "circle", "in the original network"]];
  const levels = Object.keys(data.diagonal), highlights = [], key = html("div", { class: "legend shared" });
  document.querySelector("#fig-2 .panels").append(key);
  for (const level of levels) {
    const [node] = panel(2, html("span", {}, rich(`*φ* = ${level}`)));
    highlights.push(lines(node, {
      label: `Error of the diagonal whitener divided by that of plain SVD for the 24 MLP matrices of GPT-2 at φ = ${level}: always below one on the inputs of the original network, above one for most matrices of the second half on those of the compressed network.`,
      x: MATRICES, one: true,
      y: { domain: [0.4, 1.6], ticks: [0.5, 0.75, 1, 1.25, 1.5].map((v) => [v, String(v)]), title: "ratio of the layer errors", room: 38 },
      notes: [[1.555, "start", "diagonal whitener worse"], [0.45, "end", "diagonal whitener better"]],
      series: inputs.map(([tag, color, shape]) => ({ color, shape, tags: [tag], values: data.diagonal[level][tag] })).reverse(),
      tip: (i) => [...heading(`Matrix ${i + 1}`, position(i)),
        html("table", {}, inputs.map(([tag, color, shape, name]) => row(sample({ color, shape }), two(data.diagonal[level][tag][i]), name)))],
    }));
  }
  legend(key, inputs.map(([tag, color, shape, name]) => ({ name: `inputs ${name}`, tag, color, shape })), (tag) => highlights.forEach((f) => f(tag)));
  tables(2, ["Error of the diagonal whitener divided by that of plain SVD", ["Matrix", "Position", ...levels.flatMap((level) => inputs.map(([tag]) => `*φ* = ${level}, ${tag} network`))],
    NUMBERS.map((k, i) => [k, position(i), ...levels.flatMap((level) => inputs.map(([tag]) => two(data.diagonal[level][tag][i])))])]);
}

function figure3() {
  const [a, note] = panel(3, "(a) Activation drift");
  note.append(html("span", {}, "Change of the inputs of each matrix when the previous ones are compressed"));
  const levels = [["0.25", "var(--p2)", "circle"], ["0.5", "var(--p1)", "circle"]];
  lines(a, {
    label: "Activation drift for the 24 MLP matrices of GPT-2: one at the first matrix, highest at the fourth and, after the first, larger at φ = 0.25 than at φ = 0.5.",
    x: { ...MATRICES, room: 66 },
    y: { log: true, domain: [0.75, 1300], ticks: [1, 10, 100, 1000].map((v) => [v, String(v)]), title: "discrepancy *ρ*", room: 38 },
    series: levels.map(([level, color, shape]) => ({ color, shape, tags: [], values: data.drift[level], end: `*φ* = ${level}` })),
    tip: (i) => [...heading(`Matrix ${i + 1}`, position(i)),
      html("table", {}, levels.map(([level, color, shape]) => row(sample({ color, shape }), three(data.drift[level][i]), `*φ* = ${level}`)))],
  });

  const [b, key] = panel(3, html("span", {}, rich("(b) Error of the hidden states, *φ* = 0.25")));
  const whiteners = [["plain", BLUE, "circle", "plain SVD"], ["sample", ORANGE, "square", "sample, 2^12 tokens"], ["reference", GREEN, "triangle", "reference *Σ*"]];
  const kinds = [["sequential", false], ["independent", true]];
  const blocks = data.hidden.plain.map((_, i) => i + 1);
  const highlight = lines(b, {
    label: "Relative error of the hidden states of GPT-2 after each of the 12 blocks at φ = 0.25: highest with plain SVD, and lower with sequential than with independent calibration after every block but the first.",
    x: { values: blocks, domain: [0.6, 12.4], ticks: blocks.map((v) => [v, String(v)]), title: "block" },
    y: { domain: [0, 1], ticks: [0, 0.25, 0.5, 0.75, 1].map((v) => [v, String(v)]), title: "relative error", room: 38 },
    series: whiteners.flatMap(([name, color, shape]) => (name === "plain" ? [{ color, shape, tags: [name, "sequential", "independent"], values: data.hidden.plain }]      // needs no calibration
      : kinds.map(([kind, dashed]) => ({ color, shape, dashed, tags: [name, kind], values: data.hidden[name][kind] })))),
    tip: (i) => [...heading(`After block ${i + 1}`),
      grid(kinds, whiteners.map(([name, color, shape, text]) => [{ color, shape }, text, ...(name === "plain" ? [two(data.hidden.plain[i])] : kinds.map(([kind]) => two(data.hidden[name][kind][i])))]))],
  });
  legend(key, [...whiteners.map(([tag, color, shape, name]) => ({ name, tag, color, shape })), ...kinds.map(([tag, dashed]) => ({ name: `${tag} calibration`, tag, dashed }))], highlight);

  captions(3, a, b);
  tables(3, ["(a) Activation drift", ["Matrix", "Position", ...levels.map(([level]) => `*φ* = ${level}`)],
    NUMBERS.map((k, i) => [k, position(i), ...levels.map(([level]) => three(data.drift[level][i]))])],
  ["(b) Relative error of the hidden states", ["Block", "plain SVD", ...whiteners.slice(1).flatMap(([, , , text]) => kinds.map(([kind]) => `${text}, ${kind}`))],
    blocks.map((k, i) => [k, two(data.hidden.plain[i]), ...whiteners.slice(1).flatMap(([name]) => kinds.map(([kind]) => two(data.hidden[name][kind][i])))])]);
}

figure1();
figure2();
figure3();
