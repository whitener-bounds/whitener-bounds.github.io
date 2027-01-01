# whitener-bounds.github.io

Source of **https://whitener-bounds.github.io/**, the companion page of

> Van Tien Pham. **How Accurate Must the Whitener Be? Transfer Bounds for Activation-Aware
> Low-Rank Compression of Neural Networks.** *Neurocomputing* (2026) 135823.
> [doi:10.1016/j.neucom.2026.135823](https://doi.org/10.1016/j.neucom.2026.135823)

The page summarizes the paper, shows its main results and plays the video about it; its three figures
are interactive. The code and the summaries of the runs are in
[whitener-bounds/whitener-bounds](https://github.com/whitener-bounds/whitener-bounds).

## Layout

| Path | What it holds |
|---|---|
| `index.html` | the page: all text and math |
| `assets/css/site.css` | design tokens (light and dark), typography, layout, figure chrome |
| `assets/js/main.js` | theme, navigation, video, map of the visitors, copy buttons and math rendering |
| `assets/js/figures.js` | Figs. 1 to 3 of the paper as interactive charts, drawn in SVG without a library |
| `assets/js/figure-data.js` | the data of the charts, written by `tools/figure_data.py` |
| `assets/js/lib/katex/` | KaTeX 0.16.47, vendored with its license |
| `assets/fonts/` | Source Serif 4 (SIL Open Font License), Latin subsets |
| `assets/img/fig1.svg` to `fig3.svg` | Figs. 1 to 3 as in the paper, shown when scripts are disabled; made from `tex/fig_*.tex` of the code repository (`make figures`, then `pdftocairo -svg`) |
| `assets/img/video.jpg` | the picture that starts the video, also shown in the README of the code repository; the player is loaded from YouTube only after a click |
| `assets/img/og.png` | the image shown when the page is shared |
| `assets/whitener-bounds-slides.pdf` | the slides of the video |
| `assets/visitors.html` | the map of the visitors in the footer, from [MapMyVisitors](https://mapmyvisitors.com/web/1cac4); it loads code from other sites and is therefore shown in a sandboxed frame |
| `tools/figure_data.py` | reads the results of the code repository and writes `figure-data.js` |
| `tools/og.html` | the source of `og.png` |

No build step: the site is static files, served as they are (`.nojekyll` keeps GitHub
Pages from running Jekyll).

## Preview locally

```bash
python3 -m http.server 8000      # then open http://localhost:8000/
```

`main.js` is an ES module, which browsers do not load from the file system, so the page
needs a server. `?theme=dark` or `?theme=light` opens it in a given theme.

After a change to `site.css`, `main.js`, `figures.js` or `figure-data.js`, raise the number after `?v=`
in `index.html` (and in the first lines of `figures.js` for `figure-data.js`), so that browsers do not
use an old copy with the new page.

When the results change, `python3 tools/figure_data.py ../whitener-bounds` updates the data of the
charts from a clone of the code repository.

`assets/img/og.png` is a screenshot of `tools/og.html` at 1200 × 630 (see the comment in
that file).

## Deployment

GitHub Pages serves the `main` branch from the repository root: pushing to `main`
publishes the page.

## Licenses

The code of the site is under the Apache License 2.0 (`LICENSE`). The text summarizes the
paper, and the figures and the results quoted are from it. Vendored third-party files keep their own licenses: KaTeX (MIT,
`assets/js/lib/katex/LICENSE`) and Source Serif 4 (SIL Open Font License 1.1,
`assets/fonts/OFL.txt`).
