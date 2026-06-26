"""Illustration: Latin Hypercube Sampling vs. uniform random sampling.

Produces a side-by-side two-panel figure on the unit square [0,1]x[0,1].
Left panel: uniform random sampling. Right panel: LHS via scipy QMC.
An NxN grid at stratum boundaries makes LHS's one-per-row, one-per-column
property visually exact; the uniform panel shows clearly visible clustering
and empty strata at the same resolution.

CLI:
    uv run python -m fpv_ml.illustrations.lhs_vs_uniform [--out PATH]
"""
import argparse
import sys
from pathlib import Path

import matplotlib
import numpy as np
from scipy.stats.qmc import LatinHypercube

# Backend must be set before importing pyplot.
matplotlib.use("Agg")
import matplotlib.pyplot as plt  # noqa: E402

_N: int = 10    # N points -> NxN strata grid; small so property is visually exact
_SEED: int = 1  # seed 1: uniform gets row [1,0,1,0,4,1,0,1,0,2], stark contrast
_DEFAULT_OUT = Path("figures/lhs_vs_uniform_sampling.png")


def generate_samples(n: int = _N, seed: int = _SEED) -> tuple[np.ndarray, np.ndarray]:
    """Return (uniform, lhs) sample arrays of shape (n, 2) on [0,1]^2."""
    rng = np.random.default_rng(seed)
    uniform = rng.random((n, 2))

    sampler = LatinHypercube(d=2, seed=seed)
    lhs = sampler.random(n)

    return uniform, lhs


def plot_lhs_vs_uniform(out_path: Path, n: int = _N, seed: int = _SEED) -> None:
    """Render two-panel comparison figure and save to *out_path*."""
    uniform, lhs = generate_samples(n=n, seed=seed)

    fig, axes = plt.subplots(1, 2, figsize=(10, 5), sharey=True)

    # Grid lines at every stratum boundary i/n for i in 0..n.
    # Using exactly n divisions so each cell corresponds to one LHS stratum.
    grid_edges = np.linspace(0, 1, n + 1)

    # Shade empty row/column strata in the uniform panel to highlight gaps.
    row_bins = (uniform[:, 1] * n).astype(int).clip(0, n - 1)
    col_bins = (uniform[:, 0] * n).astype(int).clip(0, n - 1)
    row_counts = np.bincount(row_bins, minlength=n)
    col_counts = np.bincount(col_bins, minlength=n)
    empty_rows = np.where(row_counts == 0)[0]
    empty_cols = np.where(col_counts == 0)[0]

    panel_data: list[tuple] = [
        (axes[0], uniform, "Uniformno slučajno uzorkovanje", True),
        (axes[1], lhs,     "Latin Hypercube uzorkovanje",    False),
    ]

    for ax, pts, title, shade_gaps in panel_data:
        if shade_gaps:
            for ri in empty_rows:
                ax.axhspan(grid_edges[ri], grid_edges[ri + 1],
                           color="#d62728", alpha=0.08, zorder=0)
            for ci in empty_cols:
                ax.axvspan(grid_edges[ci], grid_edges[ci + 1],
                           color="#d62728", alpha=0.08, zorder=0)

        for edge in grid_edges:
            ax.axhline(edge, color="#aaaaaa", linewidth=0.5, zorder=1)
            ax.axvline(edge, color="#aaaaaa", linewidth=0.5, zorder=1)

        ax.scatter(pts[:, 0], pts[:, 1], s=80, color="#1f77b4", alpha=0.9,
                   edgecolors="white", linewidths=0.5, zorder=2)

        ax.set_xlim(0, 1)
        ax.set_ylim(0, 1)
        ax.set_aspect("equal")
        ax.set_xlabel("x₁", fontsize=11)
        ax.set_title(title, fontsize=11, pad=8)
        ax.grid(False)  # stratum grid already drawn manually above

    axes[0].set_ylabel("x₂", fontsize=11)

    fig.tight_layout()
    out_path.parent.mkdir(parents=True, exist_ok=True)
    fig.savefig(out_path, dpi=120, bbox_inches="tight")
    plt.close(fig)


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(
        prog="fpv_ml.illustrations.lhs_vs_uniform",
        description="Render LHS vs. uniform random sampling comparison figure.",
    )
    parser.add_argument(
        "--out", type=Path, default=_DEFAULT_OUT,
        help=f"output PNG path (default: {_DEFAULT_OUT})",
    )
    args = parser.parse_args(argv)

    plot_lhs_vs_uniform(args.out)
    print(f"Saved: {args.out}", flush=True)
    return 0


if __name__ == "__main__":
    sys.exit(main())
