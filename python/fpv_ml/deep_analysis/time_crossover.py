"""Formula vs ML inference time crossover analysis.

Sweeps N geometrically across [1, 10, ..., MAX_N], timing N sequential C-engine
calls (formula) and one batched model.predict(N rows) call (ML) per trained
model. Renders a log-x / linear-y figure with crossover annotations, same
axis scaling as the interactive ``/usporedba`` panel for visual consistency.

Uses the same BASELINE_INPUT dict as the server-side microbenchmark, so
the Python and TS figures are directly comparable.
"""
from __future__ import annotations

import argparse
import time
from pathlib import Path
from typing import Any, Callable

import joblib
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
import numpy as np

from fpv_ml.config import FEATURE_COLS
from fpv_ml.deep_analysis.common import emit, write_png
from fpv_ml import physics

BASELINE_INPUT: dict[str, float | int] = {
    "tech_index": 0,
    "constr_index": 0,
    "iam_model": 1,
    "irr_mode": 1,
    "salt_enabled": 0,
    "A_m2": 1.7,
    "tilt_deg": 10,
    "aoi_front_deg": 20,
    "h_gap_m": 0.3,
    "L_panel_m": 1.7,
    "wind_dir_deg": 45,
    "G_Wm2": 800,
    "Tair_C": 25,
    "Tsky_C": 10,
    "Tsea_C": 20,
    "rho_sea": 0.06,
    "v_ref_ms": 3,
    "h_ref_m": 10,
    "wind_exp": 0.14,
    "alpha_air0_Wm2K": 8,
    "k_wind_Wm2K_per_ms": 3,
    "alpha_sea_base_Wm2K": 200,
    "wave_height_m": 0.5,
    "time_years": 0,
    "degradation_floor": 0.8,
    "salt_thickness_mm": 0,
    "lambda_salt_WmK": 0.6,
    "k_salt_opt_1pm": 500,
    "G_poa_front_Wm2": 800,
    "G_poa_back_Wm2": 0,
}

MAX_N = 10_000
_MAX_POINTS = 10


def _geometric_series(max_n: int = MAX_N, max_points: int = _MAX_POINTS) -> list[int]:
    """Powers of 10 up to max_n, append max_n if not present, dedup, sort, cap at max_points.

    Mirrors geometricSeries() in timeCrossover.ts.
    """
    series: list[int] = [1]
    n = 10
    while n <= max_n and len(series) < max_points:
        series.append(n)
        n *= 10
    if series[-1] != max_n:
        series.append(max_n)
    deduped = sorted(set(v for v in series if v <= max_n))
    return deduped[:max_points]


def _baseline_vector() -> np.ndarray:
    """BASELINE_INPUT values in FEATURE_COLS order as a 1D float64 array."""
    return np.array([BASELINE_INPUT[f] for f in FEATURE_COLS], dtype=np.float64)


def _default_formula_timer(n: int, lib_path: Path | None) -> float:
    """Time N sequential physics.compute() calls; return elapsed ms."""
    t0 = time.perf_counter()
    for _ in range(n):
        physics.compute(BASELINE_INPUT, lib_path)
    return (time.perf_counter() - t0) * 1000.0


def _default_ml_timer(model: Any, n: int) -> float:
    """Time one batched model.predict(N rows) call; return elapsed ms."""
    vec = _baseline_vector()
    batch = np.tile(vec, (n, 1))
    t0 = time.perf_counter()
    model.predict(batch)
    return (time.perf_counter() - t0) * 1000.0


def _render(
    series: list[int],
    formula_cum: list[float],
    ml_cum: dict[str, list[float]],
    crossover_n: dict[str, int | None],
) -> plt.Figure:
    fig, ax = plt.subplots(figsize=(9, 6))

    ax.semilogx(series, formula_cum, "k-o", label="Formula", linewidth=2)

    colors = plt.rcParams["axes.prop_cycle"].by_key()["color"]

    # Group models by crossover N so labels stack vertically when several share an N.
    crossovers_by_n: dict[int, list[str]] = {}
    for name in ml_cum:
        cn = crossover_n[name]
        if cn is not None:
            crossovers_by_n.setdefault(cn, []).append(name)

    ymax = max([*formula_cum, *(v for cum in ml_cum.values() for v in cum)])

    for idx, (name, cum) in enumerate(ml_cum.items()):
        color = colors[idx % len(colors)]
        ax.semilogx(series, cum, "-s", color=color, label=f"ML: {name.upper()}", linewidth=1.5)
        cn = crossover_n[name]
        if cn is not None:
            ax.axvline(cn, color=color, linestyle="--", linewidth=1, alpha=0.7)
            slot = crossovers_by_n[cn].index(name)
            y_pos = ymax * (0.70 - 0.08 * slot)
            ax.annotate(
                f"{name.upper()}: N={cn}",
                xy=(cn, y_pos),
                xytext=(cn * 1.15, y_pos),
                fontsize=8,
                color=color,
            )

    ax.set_title("Vremenski preokret: formula vs. ML")
    ax.set_xlabel("Broj scenarija (N)")
    ax.set_ylabel("Kumulativno vrijeme (ms)")
    ax.legend(loc="upper left")
    ax.grid(True, which="both", alpha=0.3)
    fig.tight_layout()
    return fig


def run(
    models_dir: Path,
    out_dir: Path,
    *,
    lib_path: Path | None = None,
    formula_timer: Callable[[int], float] | None = None,
    ml_timer: Callable[[Any, int], float] | None = None,
) -> None:
    """Sweep N values and compare formula vs ML inference time per model.

    For each N in a geometric series up to MAX_N, times N sequential C-engine
    calls (formula) and one batched model.predict(N rows) call per trained
    model. Renders a log-x / linear-y figure with crossover annotations and
    writes it to ``out_dir/time_crossover.png``.

    Emits ``phase_start`` at entry and ``phase_done`` at exit (including the
    graceful-skip path when no ``*.joblib`` models are found in ``models_dir``).

    Args:
        models_dir: Directory containing trained ``*.joblib`` model files.
        out_dir: Directory where ``time_crossover.png`` is written.
        lib_path: Optional path to ``libfpv_core``. Passed to
            ``physics.compute``; auto-discovered when ``None``.
        formula_timer: Injectable timer for the C-engine sweep. Defaults to
            ``_default_formula_timer``. Receives ``n`` and returns elapsed ms.
        ml_timer: Injectable timer for one batched ML predict. Defaults to
            ``_default_ml_timer``. Receives ``(model, n)`` and returns elapsed ms.
    """
    emit("phase_start", {"phase": "deep_analysis", "module": "time_crossover"})

    model_files = sorted(models_dir.glob("*.joblib")) if models_dir.exists() else []
    if not model_files:
        emit("phase_done", {"phase": "deep_analysis", "module": "time_crossover", "success": True})
        return

    models: dict[str, Any] = {p.stem: joblib.load(p) for p in model_files}

    _formula_timer: Callable[[int], float] = (
        formula_timer if formula_timer is not None
        else (lambda n: _default_formula_timer(n, lib_path))
    )
    _ml_timer: Callable[[Any, int], float] = (
        ml_timer if ml_timer is not None
        else _default_ml_timer
    )

    series = _geometric_series()

    formula_cum: list[float] = []
    ml_cum: dict[str, list[float]] = {name: [] for name in models}
    crossover_n: dict[str, int | None] = {name: None for name in models}

    formula_running = 0.0
    ml_running: dict[str, float] = {name: 0.0 for name in models}

    for N in series:
        formula_running += _formula_timer(N)
        formula_cum.append(formula_running)

        for name, model in models.items():
            ml_running[name] += _ml_timer(model, N)
            ml_cum[name].append(ml_running[name])
            if crossover_n[name] is None and ml_running[name] < formula_running:
                crossover_n[name] = N

    fig = _render(series, formula_cum, ml_cum, crossover_n)
    write_png(fig, out_dir / "time_crossover.png")

    emit("phase_done", {"phase": "deep_analysis", "module": "time_crossover", "success": True})


def main() -> None:
    p = argparse.ArgumentParser(description="Formula vs ML timing crossover figure")
    p.add_argument("--models-dir", type=Path, required=True)
    p.add_argument("--out-dir", type=Path, required=True)
    p.add_argument("--lib-path", type=Path, default=None)
    args = p.parse_args()
    run(args.models_dir, args.out_dir, lib_path=args.lib_path)


if __name__ == "__main__":
    main()
