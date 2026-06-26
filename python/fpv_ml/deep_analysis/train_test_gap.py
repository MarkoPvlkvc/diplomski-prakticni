"""Train-vs-test F1 gap surface.

Reads the per-model train_f1 / test_f1 written by train.py (Phase 1) and
renders a grouped bar chart with the gap labeled above each pair. A wide
gap signals overfitting.
"""
from __future__ import annotations

import argparse
import json
from pathlib import Path

import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
import numpy as np

from fpv_ml.deep_analysis.common import emit, write_png


def _render(model_names: list[str], train_f1: list[float], test_f1: list[float]) -> plt.Figure:
    fig, ax = plt.subplots(figsize=(8, 5))
    x = np.arange(len(model_names))
    width = 0.35
    ax.bar(x - width / 2, train_f1, width, label="Trening F1", color="#4a90e2")
    ax.bar(x + width / 2, test_f1, width, label="Test F1", color="#f0ad4e")
    for i, (tr, te) in enumerate(zip(train_f1, test_f1)):
        gap = tr - te
        y = max(tr, te) + 0.01
        ax.text(i, y, f"Δ={gap:+.3f}", ha="center", va="bottom", fontsize=9)
    ax.set_xticks(x)
    ax.set_xticklabels([m.upper() for m in model_names])
    ax.set_ylabel("F1")
    ax.set_title("Razlika trening-test F1 po modelu")
    ax.set_ylim(0, max(max(train_f1), max(test_f1)) * 1.1)
    ax.legend()
    ax.grid(True, axis="y", alpha=0.3)
    return fig


def run(metrics_path: Path, out_dir: Path) -> None:
    emit("phase_start", {"phase": "deep_analysis", "module": "train_test_gap"})
    metrics = json.loads(metrics_path.read_text())
    models = metrics.get("models", [])

    missing = [m["name"] for m in models if "train_f1" not in m or "f1" not in m]
    if missing or not models:
        emit("skipped", {"module": "train_test_gap",
                          "reason": f"missing train_f1 for: {missing}" if missing
                                    else "no models in metrics.json"})
        emit("phase_done", {"phase": "deep_analysis", "module": "train_test_gap", "success": True})
        return

    names = [m["name"] for m in models]
    train_f1 = [float(m["train_f1"]) for m in models]
    test_f1 = [float(m["f1"]) for m in models]

    fig = _render(names, train_f1, test_f1)
    write_png(fig, out_dir / "train_test_gap.png")

    emit("phase_done", {"phase": "deep_analysis", "module": "train_test_gap", "success": True})


def main() -> None:
    p = argparse.ArgumentParser()
    p.add_argument("--metrics", type=Path, required=True)
    p.add_argument("--out-dir", type=Path, required=True)
    args = p.parse_args()
    run(args.metrics, args.out_dir)


if __name__ == "__main__":
    main()
