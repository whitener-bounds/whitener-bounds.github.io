# whitener-bounds.github.io

Source of **https://whitener-bounds.github.io/**, the companion page of

> Van Tien Pham. **How Accurate Must the Whitener Be? Transfer Bounds for Activation-Aware
> Low-Rank Compression of Neural Networks.** *Neurocomputing* (2026), 135823.
> https://doi.org/10.1016/j.neucom.2026.135823

The page summarizes the paper's results, works its two-by-two example of a layer with
near-optimal output and entirely wrong factors as an interactive figure, and shows the
paper's two figures. The code, and the summary of every run behind the paper's numbers,
are in [whitener-bounds/whitener-bounds](https://github.com/whitener-bounds/whitener-bounds).

## Layout

| Path | What it holds |
|---|---|
| `index.html` | the page: all text and math |
| `assets/css/site.css` | design tokens (light and dark), typography, layout, figure chrome |
| `assets/js/main.js` | theme, navigation, math rendering, and the interactive two-by-two example |
| `assets/js/lib/katex/` | KaTeX 0.16.47, vendored with its license |
| `assets/fonts/` | Source Serif 4 (SIL Open Font License), Latin subsets |
| `assets/img/fig1.svg`, `assets/img/fig2.svg` | Figs. 1 and 2 of the paper |
| `assets/img/og.png` | the image shown when the page is shared |
| `tools/og.html` | the source of `og.png` |

No build step: the site is static files, served as they are (`.nojekyll` keeps GitHub
Pages from running Jekyll).

## Preview locally

```bash
python3 -m http.server 8000      # then open http://localhost:8000/
```

`main.js` is an ES module, which browsers do not load from the file system, so the page
needs a server. `?theme=dark` or `?theme=light` opens it in a given theme.

`assets/img/og.png` is a screenshot of `tools/og.html` at 1200 × 630 (see the comment in
that file).

## Deployment

GitHub Pages serves the `main` branch from the repository root: pushing to `main`
publishes the page.

## Licenses

The code of the site is under the Apache License 2.0 (`LICENSE`). The text summarizes the
article, published in *Neurocomputing* (Elsevier), and the figures and the results quoted
are from it. Vendored third-party files keep their own licenses: KaTeX (MIT,
`assets/js/lib/katex/LICENSE`) and Source Serif 4 (SIL Open Font License 1.1,
`assets/fonts/OFL.txt`).
