"""Shared utilities for deep_analysis modules.

All Python-side I/O conventions live here: load joblib models, load the same
test split that train.py used, write a PNG, emit JSONL events to stdout,
load the shared SHAP feature ranking, convert sklearn cv_results_ to JSON.
"""
from __future__ import annotations

import json
import sys
from pathlib import Path
from typing import Any

import joblib
import matplotlib.pyplot as plt
import numpy as np
import pandas as pd
from sklearn.model_selection import train_test_split

from fpv_ml.config import FEATURE_COLS
from fpv_ml.hyperparams import MODEL_NAMES


def load_joblibs(models_dir: Path) -> dict[str, Any]:
    """Load the three trained sklearn/xgboost estimators from <models_dir>/<name>.joblib."""
    out: dict[str, Any] = {}
    for name in MODEL_NAMES:
        p = models_dir / f"{name}.joblib"
        if not p.exists():
            raise FileNotFoundError(f"Missing model artifact: {p}")
        out[name] = joblib.load(p)
    return out


def load_test_split(
    dataset_path: Path, random_seed: int, test_size: float = 0.2
) -> tuple[pd.DataFrame, pd.Series]:
    """Reproduce the same stratified 80/20 split that train.py uses, returning the test half."""
    df = pd.read_csv(dataset_path)
    X = df[list(FEATURE_COLS)]
    y = df["viable"]
    _, X_test, _, y_test = train_test_split(
        X, y, test_size=test_size, stratify=y, random_state=random_seed
    )
    return X_test, y_test


def write_png(fig: plt.Figure, path: Path, dpi: int = 120) -> None:
    """Write a matplotlib figure with the project-wide convention (tight bbox, dpi=120)."""
    path.parent.mkdir(parents=True, exist_ok=True)
    fig.savefig(path, dpi=dpi, bbox_inches="tight")
    plt.close(fig)


def emit(event: str, data: dict[str, Any] | None = None) -> None:
    """Print one JSONL event to stdout matching the flat envelope used by train.py and shap_analysis.py."""
    payload = {"event": event, **(data or {})}
    sys.stdout.write(json.dumps(payload) + "\n")
    sys.stdout.flush()


def load_shared_feature_ranking(shap_mean_abs_path: Path) -> list[str]:
    """Average mean(|SHAP|) across the 3 models and return features sorted descending."""
    with open(shap_mean_abs_path) as f:
        per_model = json.load(f)
    features = list(next(iter(per_model.values())).keys())
    averaged = {feat: float(np.mean([per_model[m][feat] for m in per_model])) for feat in features}
    return sorted(features, key=lambda f: averaged[f], reverse=True)


def cv_results_to_jsonable(cv_results: dict) -> dict:
    """Convert sklearn GridSearchCV.cv_results_ to plain JSON, handling masked arrays."""
    out: dict = {}
    for key, val in cv_results.items():
        if isinstance(val, np.ma.MaskedArray):
            mask = (
                np.asarray(val.mask, bool).tolist()
                if val.mask is not np.ma.nomask
                else [False] * val.size
            )
            out[key] = [None if m else v for v, m in zip(val.data.tolist(), mask)]
        elif isinstance(val, np.ndarray):
            out[key] = val.tolist()
        else:
            out[key] = val
    return out
