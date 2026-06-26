"""Render 2D hyperparameter heatmaps from saved GridSearchCV cv_results.

RF: max_depth x (n_estimators, min_samples_split) composite column axis (heatmap)
XGB: max_depth x (n_estimators, learning_rate) composite column axis (heatmap)
LR: C x solver (grouped bar, solver is categorical)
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

HEATMAP_LAYOUT = {
    "rf":  ("max_depth", ["n_estimators", "min_samples_split"]),
    "xgb": ("max_depth", ["n_estimators", "learning_rate"]),
}


def _pivot(cv_block: dict, row_param: str, col_params: list[str]) -> tuple[list, list[tuple], np.ndarray]:
    # sklearn encodes "no limit" hyperparams (e.g. RF max_depth=None) as None;
    # also any masked grid entry from GridSearchCV is None. Sort with a key that
    # tolerates a mix of None and numeric values, placing None last.
    sort_key = lambda v: (v is None, v)  # noqa: E731
    rows = sorted({p[row_param] for p in cv_block["params"]}, key=sort_key)
    col_combos = sorted(
        {(p[col_params[0]], p[col_params[1]]) for p in cv_block["params"]},
        key=lambda t: tuple(sort_key(v) for v in t),
    )
    grid = np.full((len(rows), len(col_combos)), np.nan)
    for p, score in zip(cv_block["params"], cv_block["mean_test_score"]):
        combo = (p[col_params[0]], p[col_params[1]])
        i = rows.index(p[row_param])
        j = col_combos.index(combo)
        grid[i, j] = score
    return rows, col_combos, grid


def _render_heatmap(name: str, rows: list, col_combos: list[tuple], grid: np.ndarray,
                    row_param: str, col_params: list[str]) -> plt.Figure:
    fig, ax = plt.subplots(figsize=(8, 5))
    im = ax.imshow(grid, cmap="viridis", aspect="auto")
    ax.set_xticks(range(len(col_combos)))
    ax.set_xticklabels(
        [" / ".join("None" if v is None else str(v) for v in combo) for combo in col_combos],
        rotation=45, ha="right",
    )
    ax.set_yticks(range(len(rows)))
    ax.set_yticklabels([str(r) for r in rows])
    ax.set_xlabel(" / ".join(col_params))
    ax.set_ylabel(row_param)
    best_i, best_j = np.unravel_index(np.nanargmax(grid), grid.shape)
    best_val = grid[best_i, best_j]
    best_combo = col_combos[best_j]
    title_line2 = (
        "(najbolji: " + row_param + "=" + str(rows[best_i]) + ", "
        + ", ".join(f"{cp}={v}" for cp, v in zip(col_params, best_combo))
        + f", F1={best_val:.4f})"
    )
    ax.set_title(f"{name.upper()} prosječna F1 unakrsne validacije\n" + title_line2)
    midpoint = (np.nanmax(grid) + np.nanmin(grid)) / 2
    for i in range(len(rows)):
        for j in range(len(col_combos)):
            if not np.isnan(grid[i, j]):
                ax.text(j, i, f"{grid[i, j]:.4f}", ha="center", va="center",
                        color="white" if grid[i, j] < midpoint else "black",
                        fontsize=8)
    fig.colorbar(im, ax=ax, label="Prosječna F1 unakrsne validacije")
    # Vertical divider between n_estimators groups (col_combos sorted by (n_estimators, inner_param))
    if len(col_combos) > 1:
        boundary = next(
            (j for j in range(1, len(col_combos)) if col_combos[j][0] != col_combos[j - 1][0]),
            None,
        )
        if boundary is not None:
            ax.axvline(x=boundary - 0.5, color="lightgrey", linewidth=0.8, alpha=0.5)
    fig.tight_layout()
    return fig


def _render_lr_bar(cv_block: dict) -> plt.Figure:
    c_values = sorted({p["C"] for p in cv_block["params"]})
    solvers = sorted({p["solver"] for p in cv_block["params"]})
    fig, ax = plt.subplots(figsize=(7, 5))
    width = 0.8 / len(solvers)
    best_val = np.nan
    best_c: float | None = None
    best_solver: str | None = None
    for idx, solver in enumerate(solvers):
        scores = []
        for c in c_values:
            match = [s for p, s in zip(cv_block["params"], cv_block["mean_test_score"])
                     if p["C"] == c and p["solver"] == solver]
            scores.append(match[0] if match else np.nan)
            if match and not np.isnan(match[0]) and (np.isnan(best_val) or match[0] > best_val):
                best_val = match[0]
                best_c = c
                best_solver = solver
        x = np.arange(len(c_values)) + idx * width - 0.4 + width / 2
        bars = ax.bar(x, scores, width=width, label=solver)
        ax.bar_label(bars, fmt="%.4f", fontsize=8, padding=2)
    ax.set_xticks(range(len(c_values)))
    # Format C values as powers-of-10 notation so the log-scale nature is visible
    # even though x positions are categorical (grouped bars prevent true log x-axis).
    ax.set_xticklabels([f"{c:g}" for c in c_values])
    ax.set_xlabel("C")
    ax.set_ylabel("Prosječna F1 unakrsne validacije")
    if not np.isnan(best_val):
        ax.set_title(
            f"LR prosječna F1 po C x solver\n"
            f"(najbolji: C={best_c:g}, solver={best_solver}, F1={best_val:.4f})"
        )
    else:
        ax.set_title("LR prosječna F1 po C x solver")
    ax.legend(title="solver")
    return fig


def run(cv_results_path: Path, out_dir: Path) -> None:
    emit("phase_start", {"phase": "deep_analysis", "module": "hyperparam_heatmap"})
    with open(cv_results_path) as f:
        cv = json.load(f)

    for name, (row_param, col_params) in HEATMAP_LAYOUT.items():
        cv_block = cv[name]
        rows, col_combos, grid = _pivot(cv_block, row_param, col_params)
        fig = _render_heatmap(name, rows, col_combos, grid, row_param, col_params)
        write_png(fig, out_dir / f"hyperparam_heatmap_{name}.png")

    fig_lr = _render_lr_bar(cv["lr"])
    write_png(fig_lr, out_dir / "hyperparam_heatmap_lr.png")

    emit("phase_done", {"phase": "deep_analysis", "module": "hyperparam_heatmap", "success": True})


def main() -> None:
    p = argparse.ArgumentParser()
    p.add_argument("--cv-results", type=Path, required=True)
    p.add_argument("--out-dir", type=Path, required=True)
    args = p.parse_args()
    run(args.cv_results, args.out_dir)


if __name__ == "__main__":
    main()
