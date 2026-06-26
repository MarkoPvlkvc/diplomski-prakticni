"""Feature-selection retraining sweep: drop bottom-N features by shared SHAP rank,
retrain each model using its known best_params, measure F1/accuracy/AUC.

Closes thesis Requirement 5 (impact of feature selection on prediction quality).
"""
from __future__ import annotations

import argparse
import json
from collections import defaultdict
from pathlib import Path
from typing import Sequence

import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
import pandas as pd
from sklearn.ensemble import RandomForestClassifier
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import accuracy_score, f1_score, roc_auc_score
from sklearn.model_selection import train_test_split
from xgboost import XGBClassifier

from fpv_ml.deep_analysis.common import emit, load_shared_feature_ranking, write_png

DEFAULT_SUBSET_SIZES = (27, 22, 17, 12, 7)  # matches len(FEATURE_COLS) == 27


def _model_from_best_params(name: str, params: dict, random_seed: int):
    if name == "lr":
        return LogisticRegression(random_state=random_seed, **params)
    if name == "rf":
        return RandomForestClassifier(random_state=random_seed, n_jobs=-1, **params)
    if name == "xgb":
        return XGBClassifier(
            random_state=random_seed,
            eval_metric="logloss",
            **params,
        )
    raise ValueError(f"Unknown model name: {name}")


def run(
    dataset_path: Path,
    shap_mean_abs_path: Path,
    best_params_per_model: dict[str, dict],
    random_seed: int,
    out_models_dir: Path,
    out_figures_dir: Path,
    subset_sizes: Sequence[int] = DEFAULT_SUBSET_SIZES,
) -> None:
    emit("phase_start", {"phase": "deep_analysis", "module": "feature_selection"})

    ranking = load_shared_feature_ranking(shap_mean_abs_path)
    df = pd.read_csv(dataset_path)
    y = df["viable"]

    rows: list[dict] = []
    series: dict[str, list[tuple[int, float]]] = defaultdict(list)
    for model_name, params in best_params_per_model.items():
        emit("model_start", {"name": model_name})
        for k in subset_sizes:
            kept = ranking[:k]
            dropped = ranking[k:]
            X = df[kept]
            X_train, X_test, y_train, y_test = train_test_split(
                X, y, test_size=0.2, stratify=y, random_state=random_seed
            )
            model = _model_from_best_params(model_name, params, random_seed)
            model.fit(X_train, y_train)
            y_pred = model.predict(X_test)
            y_proba = model.predict_proba(X_test)[:, 1]
            rows.append({
                "model": model_name,
                "k": k,
                "dropped_features": dropped,
                "accuracy": float(accuracy_score(y_test, y_pred)),
                "f1": float(f1_score(y_test, y_pred)),
                "roc_auc": float(roc_auc_score(y_test, y_proba)),
            })
            series[model_name].append((k, rows[-1]["f1"]))
            emit("subset_done", {"name": model_name, "k": k, "f1": rows[-1]["f1"]})
        emit("model_done", {"name": model_name})

    out_models_dir.mkdir(parents=True, exist_ok=True)
    (out_models_dir / "feature_selection.json").write_text(json.dumps(rows, indent=2))

    fig, ax = plt.subplots(figsize=(7, 5))
    for model_name in best_params_per_model:
        pairs = sorted(series[model_name])
        ks = [k for k, _ in pairs]
        f1s = [f1 for _, f1 in pairs]
        ax.plot(ks, f1s, marker="o", label=model_name.upper())
    ax.set_xlabel("Broj zadržanih značajki")
    ax.set_ylabel("F1 na test skupu")
    ax.set_title("Krivulja odabira značajki")
    ax.legend()
    ax.grid(True, alpha=0.3)
    write_png(fig, out_figures_dir / "feature_selection_curve.png")

    emit("phase_done", {"phase": "deep_analysis", "module": "feature_selection", "success": True})


def main() -> None:
    p = argparse.ArgumentParser()
    p.add_argument("--dataset", type=Path, required=True)
    p.add_argument("--shap-mean-abs", type=Path, required=True)
    p.add_argument("--metrics", type=Path, required=True,
                   help="Path to metrics.json (for best_params and random_seed).")
    p.add_argument("--models-dir", type=Path, required=True)
    p.add_argument("--figures-dir", type=Path, required=True)
    args = p.parse_args()

    metrics = json.loads(args.metrics.read_text())
    best_params = {m["name"]: m["best_params"] for m in metrics["models"]}
    random_seed = metrics.get("experiment", {}).get("random_state", 55)
    run(
        dataset_path=args.dataset,
        shap_mean_abs_path=args.shap_mean_abs,
        best_params_per_model=best_params,
        random_seed=random_seed,
        out_models_dir=args.models_dir,
        out_figures_dir=args.figures_dir,
    )


if __name__ == "__main__":
    main()
