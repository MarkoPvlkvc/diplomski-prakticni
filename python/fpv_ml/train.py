"""ML training pipeline: GridSearchCV per model, returns metrics + fitted estimator.

CLI (``python -m fpv_ml.train``) runs a per-model loop, emitting JSONL events to
stdout so the Express server can relay them as SSE to the dashboard:

    {"event": "model_start", "name": "lr"}
    {"event": "model_done",  "name": "lr", "metrics": {...}, "artifacts": [...]}
    ...
    {"event": "complete", "metrics_path": "<out>/metrics.json"}

Note: cv_fold events are deliberately omitted.
GridSearchCV does not expose per-fold callbacks cleanly, and model-level
granularity is sufficient for the dashboard's training-progress UI.
"""
import argparse
import json
import sys
import time
from collections.abc import Sequence
from datetime import UTC, datetime
from pathlib import Path

import joblib
import numpy as np
import pandas as pd
from sklearn.ensemble import RandomForestClassifier
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import (
    accuracy_score,
    f1_score,
    precision_score,
    recall_score,
    roc_auc_score,
)
from sklearn.model_selection import GridSearchCV, train_test_split
from xgboost import XGBClassifier

from fpv_ml.config import FEATURE_COLS
from fpv_ml.deep_analysis.common import cv_results_to_jsonable as _cv_results_to_jsonable
from fpv_ml.export_onnx import export_to_onnx, verify_onnx_matches_sklearn
from fpv_ml.hyperparams import HYPERPARAMS, MODEL_NAMES


def _make_estimator(model_name: str):
    if model_name == "lr":
        return LogisticRegression(random_state=42)
    if model_name == "rf":
        return RandomForestClassifier(random_state=42, n_jobs=-1)
    if model_name == "xgb":
        return XGBClassifier(random_state=42, n_jobs=-1, eval_metric="logloss")
    raise ValueError(f"unknown model: {model_name!r} (expected one of lr, rf, xgb)")


def _scale_pos_weight(y_train: pd.Series) -> float:
    """Class-imbalance weight for XGBoost: n_negative / n_positive."""
    n_pos = int((y_train == 1).sum())
    n_neg = int((y_train == 0).sum())
    return n_neg / max(n_pos, 1)


def _compute_metrics(y_true, y_pred, y_proba) -> dict[str, float]:
    return {
        "accuracy":  float(accuracy_score(y_true, y_pred)),
        "precision": float(precision_score(y_true, y_pred, zero_division=0)),
        "recall":    float(recall_score(y_true, y_pred, zero_division=0)),
        "f1":        float(f1_score(y_true, y_pred, zero_division=0)),
        "roc_auc":   float(roc_auc_score(y_true, y_proba)),
    }


def train_single(
    model_name: str,
    X_train: pd.DataFrame, y_train: pd.Series,
    X_test: pd.DataFrame, y_test: pd.Series,
    grid: dict[str, list],
    cv: int = 5,
) -> dict:
    """Fit one model with GridSearchCV, evaluate on test set, return result dict.

    Returns:
        {
          "name": str,
          "estimator": fitted best_estimator_,
          "metrics": {accuracy, precision, recall, f1, roc_auc},
          "best_params": dict,
          "n_train": int, "n_test": int,
          "train_time_s": float,
        }
    """
    base = _make_estimator(model_name)
    if model_name == "xgb":
        base.set_params(scale_pos_weight=_scale_pos_weight(y_train))
    search = GridSearchCV(base, param_grid=grid, scoring="f1", cv=cv, n_jobs=-1, refit=True)

    t0 = time.perf_counter()
    search.fit(X_train, y_train)
    train_time_s = time.perf_counter() - t0

    estimator = search.best_estimator_
    y_pred = estimator.predict(X_test)
    y_proba = estimator.predict_proba(X_test)[:, 1]
    metrics = _compute_metrics(y_test, y_pred, y_proba)

    y_train_pred = estimator.predict(X_train)
    y_train_proba = estimator.predict_proba(X_train)[:, 1]

    return {
        "name": model_name,
        "estimator": estimator,
        "metrics": metrics,
        "best_params": dict(search.best_params_),
        "n_train": int(len(X_train)),
        "n_test": int(len(X_test)),
        "train_time_s": float(train_time_s),
        "train_accuracy": float(accuracy_score(y_train, y_train_pred)),
        "train_f1": float(f1_score(y_train, y_train_pred)),
        "train_roc_auc": float(roc_auc_score(y_train, y_train_proba)),
        "cv_results": _cv_results_to_jsonable(search.cv_results_),
    }


def train_all(
    df: pd.DataFrame,
    models: Sequence[str],
    grids: dict[str, dict[str, list]],
    test_size: float = 0.2,
    random_state: int = 42,
    cv: int = 5,
) -> list[dict]:
    """Fit every requested model on the same train/test split of `df`.

    `df` must contain FEATURE_COLS and a `viable` column.
    Returns one result dict per model (see `train_single`).

    NOTE: this convenience function exists for library/test callers that don't
    need progress streaming. The CLI in this module (`main()`) does its own
    per-model loop because `model_start` events must fire BEFORE each fit, not
    after the whole batch completes, the dashboard's training-progress UI
    depends on that timing.
    """
    X = df[list(FEATURE_COLS)]
    y = df["viable"]
    X_train, X_test, y_train, y_test = train_test_split(
        X, y, test_size=test_size, stratify=y, random_state=random_state,
    )

    results: list[dict] = []
    for name in models:
        # Let _make_estimator raise the canonical "unknown model" error early,
        # before attempting any fit work.
        _make_estimator(name)
        results.append(train_single(
            model_name=name,
            X_train=X_train, y_train=y_train,
            X_test=X_test, y_test=y_test,
            grid=grids[name], cv=cv,
        ))
    return results


def write_metrics_json(
    results: list[dict],
    out_path: Path,
    experiment: dict | None = None,
    dataset_n_rows: int | None = None,
) -> None:
    """Persist per-model metrics summary to JSON.

    `results` is the output of `train_all`. The fitted `estimator` objects
    are not serializable and are dropped before writing.
    If `experiment` is provided it is included as a top-level "experiment" key.
    """
    if not results:
        raise ValueError("results is empty")

    # Sanity: every result should agree on the split sizes (train_all enforces this).
    n_train = results[0]["n_train"]
    n_test = results[0]["n_test"]

    models_payload = []
    for r in results:
        models_payload.append({
            "name": r["name"],
            **r["metrics"],
            "train_accuracy": r["train_accuracy"],
            "train_f1":       r["train_f1"],
            "train_roc_auc":  r["train_roc_auc"],
            "train_time_s": r["train_time_s"],
            "best_params": r["best_params"],
        })

    payload: dict = {
        "generated_at": datetime.now(UTC).isoformat(),
        "n_train": n_train,
        "n_test": n_test,
    }
    if experiment is not None:
        if dataset_n_rows is not None:
            experiment = {**experiment, "dataset_n_rows": dataset_n_rows}
        payload["experiment"] = experiment
    payload["models"] = models_payload
    out_path.parent.mkdir(parents=True, exist_ok=True)
    out_path.write_text(json.dumps(payload, indent=2))


_TINY_GRIDS: dict[str, dict[str, list]] = {
    "lr":  {"C": [1.0], "solver": ["lbfgs"], "max_iter": [200]},
    # min_samples_split must be present: deep_analysis.hyperparam_heatmap reads it as a grid axis.
    # 2 is sklearn's default, so training behavior is unchanged.
    "rf":  {"n_estimators": [50], "max_depth": [10], "min_samples_split": [2]},
    "xgb": {"n_estimators": [50], "max_depth": [4], "learning_rate": [0.1]},
}


def _emit(event: dict) -> None:
    print(json.dumps(event), flush=True)


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(prog="fpv_ml.train", description="Train FPV classifiers.")
    parser.add_argument("--in", dest="in_path", type=Path, required=True,
                        help="input labeled CSV (has FEATURE_COLS + 'viable')")
    parser.add_argument("--out", dest="out_dir", type=Path, required=True,
                        help="output directory for .joblib + .onnx + metrics.json")
    parser.add_argument("--models", type=str, default=",".join(MODEL_NAMES),
                        help="comma-separated model names")
    parser.add_argument("--cv", type=int, default=5, help="GridSearchCV folds")
    parser.add_argument("--tiny", action="store_true",
                        help="use 1-candidate grids (for tests / smoke runs)")
    # Only affects train/test split; model constructors use random_state=42 by convention.
    parser.add_argument("--random-state", type=int, default=42,
                        help="random_state for train/test split")
    args = parser.parse_args(argv)

    models = tuple(args.models.split(","))
    for m in models:
        if m not in MODEL_NAMES:
            parser.error(f"unknown model {m!r}; choose from {MODEL_NAMES}")

    grids = _TINY_GRIDS if args.tiny else HYPERPARAMS
    df = pd.read_csv(args.in_path)
    args.out_dir.mkdir(parents=True, exist_ok=True)

    # Same split as train_all so the holdout is deterministic for ONNX verify.
    X = df[list(FEATURE_COLS)]
    y = df["viable"]
    X_train, X_test, y_train, y_test = train_test_split(
        X, y, test_size=0.2, stratify=y, random_state=args.random_state,
    )

    results: list[dict] = []
    for name in models:
        _emit({"event": "model_start", "name": name})
        result = train_single(
            model_name=name,
            X_train=X_train, y_train=y_train,
            X_test=X_test, y_test=y_test,
            grid=grids[name], cv=args.cv,
        )
        joblib_path = args.out_dir / f"{name}.joblib"
        onnx_path = args.out_dir / f"{name}.onnx"
        joblib.dump(result["estimator"], joblib_path)
        export_to_onnx(result["estimator"], name,
                       n_features=len(FEATURE_COLS), out_path=onnx_path)
        verify_onnx_matches_sklearn(result["estimator"], onnx_path,
                                    X_holdout=X_test.values[:100])
        _emit({
            "event": "model_done",
            "name": name,
            "metrics": result["metrics"],
            "artifacts": [str(joblib_path), str(onnx_path)],
        })
        results.append(result)

    metrics_path = args.out_dir / "metrics.json"
    experiment = {
        "cv": args.cv,
        "random_state": args.random_state,
        "tiny": args.tiny,
        "dataset_path": args.in_path.name,
        "models_requested": list(models),
    }
    write_metrics_json(results, metrics_path, experiment=experiment, dataset_n_rows=len(df))
    cv_results_path = args.out_dir / "cv_results.json"
    cv_results_payload = {r["name"]: r["cv_results"] for r in results}
    cv_results_path.write_text(json.dumps(cv_results_payload, indent=2))
    _emit({"event": "cv_results_written", "path": str(cv_results_path)})
    _emit({"event": "complete", "metrics_path": str(metrics_path)})
    return 0


if __name__ == "__main__":
    sys.exit(main())
