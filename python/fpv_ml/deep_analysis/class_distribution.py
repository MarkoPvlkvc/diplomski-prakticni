"""Class balance + per-feature distribution overview.

Renders a single combined PNG with:
  - Top row: viable / not-viable bar counts with percentage labels
  - Bottom: 3x5 grid of histograms for the 15 features with the highest
    coefficient of variation (CoV = std / |mean|, with NaN-safe guard
    against zero-mean features).

Closes thesis Requirement 7 (interpretability) by surfacing the input
distribution shape that drove the trained models.
"""
from __future__ import annotations

import argparse
from pathlib import Path

import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
import numpy as np
import pandas as pd

from fpv_ml.config import FEATURE_COLS
from fpv_ml.deep_analysis.common import emit, write_png


def _top_cov_features(df: pd.DataFrame, k: int = 15) -> list[str]:
    """Return the k feature names with the highest coefficient of variation.

    Zero-mean or zero-variance features get CoV=0 so they fall to the end.
    """
    scores: dict[str, float] = {}
    for feat in FEATURE_COLS:
        col = df[feat].astype(float)
        mean = col.mean()
        std = col.std()
        scores[feat] = (std / abs(mean)) if abs(mean) > 1e-12 else 0.0
    return sorted(scores, key=lambda f: scores[f], reverse=True)[:k]


def _render_combined(df: pd.DataFrame, top_features: list[str]) -> plt.Figure:
    fig = plt.figure(figsize=(14, 10))
    gs = fig.add_gridspec(4, 5, height_ratios=[1, 1, 1, 1])

    ax_top = fig.add_subplot(gs[0, :])
    counts = df["viable"].value_counts().reindex([0, 1], fill_value=0)
    total = int(counts.sum())
    pcts = [100.0 * c / total for c in counts]
    bars = ax_top.bar(
        ["Nije pogodno (0)", "Pogodno (1)"],
        counts.values,
        color=["#d9534f", "#5cb85c"],
    )
    for bar, c, p in zip(bars, counts.values, pcts):
        ax_top.text(
            bar.get_x() + bar.get_width() / 2,
            bar.get_height(),
            f"{int(c)} ({p:.1f}%)",
            ha="center", va="bottom",
        )
    ax_top.set_ylabel("Broj uzoraka")
    ax_top.set_title(f"Raspodjela razreda (n={total})")

    for i, feat in enumerate(top_features):
        row = 1 + i // 5
        col = i % 5
        ax = fig.add_subplot(gs[row, col])
        ax.hist(df[feat].astype(float), bins=30, color="#4a90e2", edgecolor="white", linewidth=0.5)
        ax.set_title(feat, fontsize=9)
        ax.tick_params(labelsize=7)
        if col == 0:
            ax.set_ylabel("Broj uzoraka", fontsize=8)

    fig.suptitle("Raspodjela razreda i top-15 značajki po CoV", fontsize=13)
    fig.tight_layout(rect=(0, 0, 1, 0.97))
    return fig


def run(dataset_path: Path, out_dir: Path) -> None:
    emit("phase_start", {"phase": "deep_analysis", "module": "class_distribution"})
    df = pd.read_csv(dataset_path)
    top = _top_cov_features(df, k=15)
    fig = _render_combined(df, top)
    write_png(fig, out_dir / "class_distribution.png")
    emit("phase_done", {"phase": "deep_analysis", "module": "class_distribution", "success": True})


def main() -> None:
    p = argparse.ArgumentParser()
    p.add_argument("--dataset", type=Path, required=True)
    p.add_argument("--out-dir", type=Path, required=True)
    args = p.parse_args()
    run(args.dataset, args.out_dir)


if __name__ == "__main__":
    main()
