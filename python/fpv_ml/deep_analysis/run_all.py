"""Orchestrate all deep_analysis modules.

Discovers and runs every analysis sub-module currently shipped in the package.
Wraps the whole run in outer phase_start / phase_done markers for SSE consumers.
"""
from __future__ import annotations

import argparse
import json
from pathlib import Path

from fpv_ml.deep_analysis import (
    class_distribution,
    feature_selection,
    hyperparam_heatmap,
    time_crossover,
    train_test_gap,
)
from fpv_ml.deep_analysis.common import emit


def run(
    models_dir: Path,
    dataset_path: Path,
    figures_dir: Path,
    skip: bool = False,
) -> None:
    emit("phase_start", {"phase": "deep_analysis_all"})
    if skip:
        emit("skipped", {"reason": "--skip-deep-analysis flag set"})
        emit("phase_done", {"phase": "deep_analysis_all", "success": True})
        return

    cv_results_path = models_dir / "cv_results.json"
    shap_mean_abs_path = models_dir / "shap_mean_abs.json"
    metrics_path = models_dir / "metrics.json"

    if cv_results_path.exists():
        hyperparam_heatmap.run(cv_results_path=cv_results_path, out_dir=figures_dir)
    else:
        emit("skipped", {"module": "hyperparam_heatmap", "reason": f"missing {cv_results_path}"})

    if dataset_path.exists():
        class_distribution.run(dataset_path=dataset_path, out_dir=figures_dir)
    else:
        emit("skipped", {"module": "class_distribution",
                          "reason": f"missing {dataset_path}"})

    if shap_mean_abs_path.exists() and metrics_path.exists():
        metrics = json.loads(metrics_path.read_text())
        best_params = {m["name"]: m["best_params"] for m in metrics["models"]}
        random_seed = metrics.get("experiment", {}).get("random_state", 55)
        feature_selection.run(
            dataset_path=dataset_path,
            shap_mean_abs_path=shap_mean_abs_path,
            best_params_per_model=best_params,
            random_seed=random_seed,
            out_models_dir=models_dir,
            out_figures_dir=figures_dir,
        )
    else:
        emit("skipped", {"module": "feature_selection",
                          "reason": "missing shap_mean_abs.json or metrics.json"})

    if metrics_path.exists():
        train_test_gap.run(metrics_path=metrics_path, out_dir=figures_dir)
    else:
        emit("skipped", {"module": "train_test_gap",
                          "reason": f"missing {metrics_path}"})

    if models_dir.exists():
        time_crossover.run(models_dir=models_dir, out_dir=figures_dir)
    else:
        emit("skipped", {"module": "time_crossover",
                          "reason": f"missing {models_dir}"})

    emit("phase_done", {"phase": "deep_analysis_all", "success": True})


def main() -> None:
    p = argparse.ArgumentParser()
    p.add_argument("--models-dir", type=Path, required=True)
    p.add_argument("--dataset", type=Path, required=True)
    p.add_argument("--figures-dir", type=Path, required=True)
    p.add_argument("--skip-deep-analysis", action="store_true")
    args = p.parse_args()
    run(args.models_dir, args.dataset, args.figures_dir, args.skip_deep_analysis)


if __name__ == "__main__":
    main()
