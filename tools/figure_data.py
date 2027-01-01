"""Write assets/js/figure-data.js, the data of Figures 1 to 3, from the results of the code repository.

    python3 tools/figure_data.py [../whitener-bounds]
"""
import json
import statistics as st
import sys
from pathlib import Path

SITE = Path(__file__).resolve().parents[1]
CODE = Path(sys.argv[1]) if len(sys.argv) > 1 else SITE.parent / "whitener-bounds"
sys.path.insert(0, str(CODE.resolve() / "analysis"))
from common import FRACTIONS, MODELS, drift, error_ratios, layers, layerwise, networks, ratio  # noqa: E402


def digits(values) -> list[float]:
    """Five significant digits, as in the LaTeX figures."""
    return [float("%.5g" % v) for v in values]


def excess(model: str, kind: str) -> list[float]:
    """Median excess (%) over the 12 layers, for each number of calibration tokens (Figure 1b)."""
    return digits(100 * st.median(ratio(layer, f"{kind}{m}") - 1 for layer in layers(model))
                  for m in layerwise(model)["m_levels"])


def hidden(calibration: str, whitener: str) -> list[float]:
    """Relative error of the hidden states of GPT-2 after each block (Figure 3b)."""
    return digits(networks("gpt2", calibration, "0.25")[0][whitener]["hidden"][1:])


both = {"sequential", "independent"}
for model in MODELS:        # first, middle and last block, and four matrices in each
    names = [name.split(".")[1] for name in layerwise(model)["layers"]]
    assert names == ["attn_in", "attn_out", "mlp_in", "mlp_out"] * 3, model
assert len({tuple(hidden(c, "identity")) for c in both}) == 1      # plain SVD needs no calibration

data = {
    "layers": {name: [[layer["summary"]["d"], *digits([layer["summary"]["erank"]])] for layer in layers(model)]
               for model, name in MODELS.items()},
    "tokens": layerwise("gpt2")["m_levels"],
    "excess": {MODELS[model]: {"consecutive": excess(model, "sub"), "independent": excess(model, "iid")}
               for model in ("gpt2", "opt-1.3b", "llama2-7b")},
    "diagonal": {level: dict(zip(("compressed", "original"), map(digits, error_ratios(level)))) for level in FRACTIONS},
    "drift": {level: digits(drift(level)) for level in FRACTIONS},
    "hidden": {"plain": hidden("independent", "identity"),
               **{name: {c: hidden(c, key) for c in sorted(both)} for name, key in (("sample", "sub@4096"), ("reference", "ref"))}},
}
out = SITE / "assets" / "js" / "figure-data.js"
lines = ",\n".join(f'  "{key}": {json.dumps(value, separators=(",", ":"))}' for key, value in data.items())
out.write_text("// Written by tools/figure_data.py from the results of the code repository.\nexport default {\n%s\n};\n" % lines)
print("wrote", out.relative_to(SITE), out.stat().st_size, "bytes")
