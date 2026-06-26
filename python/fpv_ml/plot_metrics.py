"""Classification metrics figures: confusion matrix, ROC curve, learning curve.

CLI (``python -m fpv_ml.plot_metrics``) orchestrates all three plot categories,
emitting JSONL events to stdout so the Express server can relay them as SSE.
"""
import argparse
import json
import sys
from pathlib import Path

import joblib
import matplotlib
import numpy as np
import pandas as pd
from sklearn.base import clone
from sklearn.metrics import (
    ConfusionMatrixDisplay,
    RocCurveDisplay,
    auc,
    confusion_matrix,
    f1_score,
    roc_curve,
)
from sklearn.model_selection import train_test_split

from fpv_ml.config import FEATURE_COLS
from fpv_ml.hyperparams import MODEL_NAMES

# Backend selection MUST happen before importing pyplot.
matplotlib.use("Agg")
import matplotlib.pyplot as plt  # noqa: E402

_DEFAULT_LEARNING_SIZES: tuple[int, ...] = (1000, 2500, 5000, 10000, 25000, 40000)


# Croatian class labels.
_CLASS_LABELS: tuple[str, str] = ("nije pogodno", "pogodno")


def _model_label(model_name: str) -> str:
    return {"lr": "Logistic Regression", "rf": "Random Forest", "xgb": "XGBoost"}[model_name]


def plot_confusion_matrix(
    y_true: np.ndarray, y_pred: np.ndarray, model_name: str, out_path: Path,
) -> None:
    """Confusion matrix for one model. Class labels in Croatian."""
    cm = confusion_matrix(y_true, y_pred, labels=[0, 1])
    fig, ax = plt.subplots(figsize=(5, 5))
    ConfusionMatrixDisplay(cm, display_labels=_CLASS_LABELS).plot(ax=ax, colorbar=False)
    # sklearn hardcodes English axis labels inside .plot(); override after the call.
    ax.set_xlabel("Predviđena oznaka")
    ax.set_ylabel("Stvarna oznaka")
    ax.set_title(f"Matrica zabune ({_model_label(model_name)})")
    out_path.parent.mkdir(parents=True, exist_ok=True)
    fig.tight_layout()
    fig.savefig(out_path, dpi=120, bbox_inches="tight")
    plt.close(fig)


def plot_roc_curve(
    y_true: np.ndarray, y_proba: np.ndarray, model_name: str, out_path: Path,
) -> None:
    """ROC curve for one model, with AUC in the legend."""
    fpr, tpr, _ = roc_curve(y_true, y_proba)
    roc_auc = auc(fpr, tpr)
    fig, ax = plt.subplots(figsize=(6, 5))
    RocCurveDisplay(fpr=fpr, tpr=tpr, roc_auc=roc_auc,
                    name=_model_label(model_name)).plot(ax=ax)
    ax.plot([0, 1], [0, 1], linestyle="--", color="gray", alpha=0.5)
    ax.set_xlabel("Stopa lažno pozitivnih")
    ax.set_ylabel("Stopa stvarno pozitivnih")
    ax.set_title(f"ROC krivulja ({_model_label(model_name)})")
    out_path.parent.mkdir(parents=True, exist_ok=True)
    fig.tight_layout()
    fig.savefig(out_path, dpi=120, bbox_inches="tight")
    plt.close(fig)


def compute_learning_curve_data(
    estimators: dict,
    X_train,
    y_train,
    X_test,
    y_test,
    train_sizes: list[int],
    random_state: int = 42,
) -> dict[str, dict[int, float]]:
    """For each estimator, clone+refit on the first `size` rows of (X_train, y_train)
    for each `size` in `train_sizes`, evaluate F1 on (X_test, y_test).

    Returns {model_name -> {train_size -> f1}}. Sizes larger than len(X_train)
    are silently skipped (their inclusion would just mean "the same as the
    biggest valid size", which is misleading on the plot).
    """
    # Shuffle indices once so every size uses the same prefix of the same shuffle.
    rng = np.random.default_rng(random_state)
    shuffled_idx = rng.permutation(len(X_train))

    valid_sizes = [s for s in train_sizes if s <= len(X_train)]
    out: dict[str, dict[int, float]] = {}
    for name, fitted in estimators.items():
        per_size: dict[int, float] = {}
        for size in valid_sizes:
            idx = shuffled_idx[:size]
            X_sub = X_train.iloc[idx]
            y_sub = y_train.iloc[idx]
            est = clone(fitted)
            est.fit(X_sub, y_sub)
            y_pred = est.predict(X_test)
            per_size[size] = float(f1_score(y_test, y_pred, zero_division=0))
        out[name] = per_size
    return out


def plot_learning_curve(curves: dict[str, dict[int, float]], out_path: Path) -> None:
    """One PNG with one line per model: F1 vs n_train."""
    fig, ax = plt.subplots(figsize=(8, 6))
    for name, curve in curves.items():
        sizes = list(curve.keys())
        f1s = list(curve.values())
        ax.plot(sizes, f1s, marker="o", label=_model_label(name))
    ax.set_xscale("log")
    ax.set_xlabel("Veličina skupa za treniranje")
    ax.set_ylabel("F1 ocjena")
    ax.set_title("Krivulja učenja (F1 na test skupu)")
    ax.set_ylim(0.0, 1.05)
    ax.grid(True, alpha=0.3)
    ax.legend(loc="lower right")
    out_path.parent.mkdir(parents=True, exist_ok=True)
    fig.tight_layout()
    fig.savefig(out_path, dpi=120, bbox_inches="tight")
    plt.close(fig)



def plot_roc_combined(
    y_true: np.ndarray,
    probas: dict[str, np.ndarray],
    out_path: Path,
) -> None:
    """ROC curves for all three models on one axes, with AUC values in legend."""
    fig, ax = plt.subplots(figsize=(7, 6))
    for name, y_proba in probas.items():
        fpr, tpr, _ = roc_curve(y_true, y_proba)
        roc_auc = auc(fpr, tpr)
        RocCurveDisplay(fpr=fpr, tpr=tpr, roc_auc=roc_auc,
                        name=_model_label(name)).plot(ax=ax)
    ax.plot([0, 1], [0, 1], linestyle="--", color="gray", alpha=0.5, label="Slučajni klasifikator")
    ax.set_xlabel("Stopa lažno pozitivnih")
    ax.set_ylabel("Stopa stvarno pozitivnih")
    ax.set_title("ROC krivulje (sva tri modela)")
    ax.legend(loc="lower right")
    ax.grid(True, alpha=0.3)
    out_path.parent.mkdir(parents=True, exist_ok=True)
    fig.tight_layout()
    fig.savefig(out_path, dpi=120, bbox_inches="tight")
    plt.close(fig)


def plot_confusion_matrices_3up(
    y_true: np.ndarray,
    preds: dict[str, np.ndarray],
    out_path: Path,
) -> None:
    """One row, three confusion matrices side-by-side (LR, RF, XGB order)."""
    fig, axes = plt.subplots(1, 3, figsize=(15, 5))
    for ax, name in zip(axes, MODEL_NAMES, strict=True):
        cm = confusion_matrix(y_true, preds[name], labels=[0, 1])
        ConfusionMatrixDisplay(cm, display_labels=_CLASS_LABELS).plot(ax=ax, colorbar=False)
        ax.set_xlabel("Predviđena oznaka")
        ax.set_ylabel("Stvarna oznaka")
        ax.set_title(f"Matrica zabune ({_model_label(name)})")
    out_path.parent.mkdir(parents=True, exist_ok=True)
    fig.tight_layout()
    fig.savefig(out_path, dpi=120, bbox_inches="tight")
    plt.close(fig)


def _emit(event: dict) -> None:
    print(json.dumps(event), flush=True)



def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(
        prog="fpv_ml.plot_metrics",
        description="Render confusion / ROC / learning curve PNGs.",
    )
    parser.add_argument("--in", dest="in_path", type=Path, required=True,
                        help="labeled CSV (must match the one used to fit the estimators)")
    parser.add_argument("--models-dir", type=Path, required=True,
                        help="directory containing {lr,rf,xgb}.joblib")
    parser.add_argument("--metrics-json", type=Path, required=False,
                        help="(unused, kept for backwards-compat with server invocation)")
    parser.add_argument("--out", dest="out_dir", type=Path, required=True,
                        help="output directory for PNG figures")
    parser.add_argument("--learning-sizes", type=str,
                        default=",".join(str(s) for s in _DEFAULT_LEARNING_SIZES),
                        help="comma-separated train sizes for learning curve")
    parser.add_argument("--random-state", type=int, default=42,
                        help="must match train.py split seed, default 42")
    args = parser.parse_args(argv)

    for name in MODEL_NAMES:
        if not (args.models_dir / f"{name}.joblib").exists():
            _emit({"event": "error", "message": f"missing joblib: {name}.joblib"})
            return 1

    df = pd.read_csv(args.in_path)
    X = df[list(FEATURE_COLS)]
    y = df["viable"]
    X_train, X_test, y_train, y_test = train_test_split(
        X, y, test_size=0.2, stratify=y, random_state=args.random_state,
    )

    args.out_dir.mkdir(parents=True, exist_ok=True)

    estimators = {name: joblib.load(args.models_dir / f"{name}.joblib")
                  for name in MODEL_NAMES}
    all_artifacts: list[Path] = []

    _emit({"event": "plot_start", "name": "confusion_matrix"})
    cm_paths: list[Path] = []
    for name, est in estimators.items():
        y_pred = est.predict(X_test)
        p = args.out_dir / f"confusion_matrix_{name}.png"
        plot_confusion_matrix(y_test.values, y_pred, name, p)
        cm_paths.append(p)
    _emit({"event": "plot_done", "name": "confusion_matrix",
           "artifacts": [str(p) for p in cm_paths]})
    all_artifacts.extend(cm_paths)

    _emit({"event": "plot_start", "name": "roc_curve"})
    roc_paths: list[Path] = []
    probas: dict[str, np.ndarray] = {}
    for name, est in estimators.items():
        y_proba = est.predict_proba(X_test)[:, 1]
        probas[name] = y_proba
        p = args.out_dir / f"roc_curve_{name}.png"
        plot_roc_curve(y_test.values, y_proba, name, p)
        roc_paths.append(p)
    _emit({"event": "plot_done", "name": "roc_curve",
           "artifacts": [str(p) for p in roc_paths]})
    all_artifacts.extend(roc_paths)

    _emit({"event": "plot_start", "name": "roc_combined"})
    roc_combined_path = args.out_dir / "roc_combined.png"
    plot_roc_combined(y_test.values, probas, roc_combined_path)
    _emit({"event": "plot_done", "name": "roc_combined",
           "artifacts": [str(roc_combined_path)]})
    all_artifacts.append(roc_combined_path)

    _emit({"event": "plot_start", "name": "confusion_matrices_3up"})
    preds: dict[str, np.ndarray] = {name: est.predict(X_test)
                                    for name, est in estimators.items()}
    cm3up_path = args.out_dir / "confusion_matrices_3up.png"
    plot_confusion_matrices_3up(y_test.values, preds, cm3up_path)
    _emit({"event": "plot_done", "name": "confusion_matrices_3up",
           "artifacts": [str(cm3up_path)]})
    all_artifacts.append(cm3up_path)

    _emit({"event": "plot_start", "name": "learning_curve"})
    learning_sizes = [int(s) for s in args.learning_sizes.split(",") if s.strip()]
    curves = compute_learning_curve_data(
        estimators, X_train, y_train, X_test, y_test,
        train_sizes=learning_sizes, random_state=args.random_state,
    )
    lc_path = args.out_dir / "learning_curve_f1.png"
    plot_learning_curve(curves, lc_path)
    _emit({"event": "plot_done", "name": "learning_curve", "artifacts": [str(lc_path)]})
    all_artifacts.append(lc_path)

    _emit({"event": "complete", "artifacts": [str(p) for p in all_artifacts]})
    return 0


if __name__ == "__main__":
    sys.exit(main())
