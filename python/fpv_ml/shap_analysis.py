"""SHAP explainability: TreeExplainer for tree models, LinearExplainer for LR.

The compute function returns the *positive class* SHAP values as a clean
(n_sub, n_features) float array. A shape-normalization helper hides the fact
that TreeExplainer returns (n, p, 2) for binary sklearn classifiers while
LinearExplainer returns (n, p); both feed the same downstream plot code.
"""
import argparse
import json
import sys
from pathlib import Path

import joblib
import matplotlib
import numpy as np
import pandas as pd
import shap
from sklearn.model_selection import train_test_split

from fpv_ml.config import FEATURE_COLS
from fpv_ml.hyperparams import MODEL_NAMES

# Backend selection MUST happen before importing pyplot.
matplotlib.use("Agg")
import matplotlib.pyplot as plt  # noqa: E402


def _select_positive_class_shap(sv) -> np.ndarray:
    """Normalize SHAP-value tensor for binary classifiers to (n, p) for class=1.

    Handles three shapes that show up across shap versions / explainer types:
      * np.ndarray (n, p, 2)  -> binary classifier, return [:, :, 1]
      * list of 2 arrays      -> legacy binary classifier, return list[1]
      * np.ndarray (n, p)     -> already single-output (LR / regressor), return as-is
    """
    if isinstance(sv, list):
        if len(sv) != 2:
            raise ValueError(f"unexpected SHAP list length {len(sv)}; expected 2 (binary classifier)")
        return np.asarray(sv[1])
    arr = np.asarray(sv)
    if arr.ndim == 3:
        if arr.shape[2] != 2:
            raise ValueError(f"unexpected SHAP tensor last-dim {arr.shape[2]}; expected 2")
        return arr[:, :, 1]
    if arr.ndim == 2:
        return arr
    raise ValueError(f"unexpected SHAP value shape {arr.shape}")


def compute_shap_values(
    estimator,
    X: pd.DataFrame,
    model_name: str,
    *,
    subsample_n: int = 1000,
    random_state: int = 42,
) -> tuple[pd.DataFrame, np.ndarray]:
    """Compute SHAP values for the positive class on a subsample of X.

    Returns (X_sub, shap_values) where shap_values.shape == (len(X_sub), n_features).

    Dispatch:
      * model_name in {"rf", "xgb"} -> shap.TreeExplainer
      * model_name == "lr"          -> shap.LinearExplainer with X_sub as background
    """
    if model_name not in ("lr", "rf", "xgb"):
        raise ValueError(f"unknown model: {model_name!r} (expected one of lr, rf, xgb)")

    n = min(len(X), subsample_n)
    X_sub = X.sample(n=n, random_state=random_state).reset_index(drop=True)

    if model_name in ("rf", "xgb"):
        explainer = shap.TreeExplainer(estimator)
        raw = explainer.shap_values(X_sub)
    else:  # lr
        # LinearExplainer needs a background distribution; the subsample itself works fine.
        explainer = shap.LinearExplainer(estimator, X_sub)
        raw = explainer.shap_values(X_sub)

    sv = _select_positive_class_shap(raw).astype(np.float64)
    return X_sub, sv


def _model_label(model_name: str) -> str:
    return {"lr": "Logistic Regression", "rf": "Random Forest", "xgb": "XGBoost"}[model_name]


def _model_label_hr(model_name: str) -> str:
    return {"lr": "Logistička regresija", "rf": "Slučajne šume", "xgb": "XGBoost"}[model_name]


def plot_beeswarm(
    X_sub: pd.DataFrame,
    shap_values: np.ndarray,
    model_name: str,
    out_path: Path,
) -> None:
    """Render a SHAP summary (beeswarm) plot for one model."""
    out_path.parent.mkdir(parents=True, exist_ok=True)
    plt.figure(figsize=(10, 8))
    # show=False so we control savefig; legacy summary_plot writes the current fig.
    shap.summary_plot(shap_values, X_sub, plot_type="dot", show=False)
    # shap.summary_plot hardcodes English axis label; override after the call.
    plt.gca().set_xlabel("SHAP vrijednost (utjecaj na izlaz modela)")
    plt.title(f"SHAP raspodjela ({_model_label(model_name)})")
    plt.tight_layout()
    plt.savefig(out_path, dpi=120, bbox_inches="tight")
    plt.close()


def plot_beeswarm_combined(
    xsub_per_model: dict[str, pd.DataFrame],
    shap_per_model: dict[str, np.ndarray],
    feature_names: list[str],
    out_path: Path,
    *,
    max_display: int = 20,
) -> None:
    """Render a merged 3-panel SHAP beeswarm figure with a shared feature order and colorbar."""
    import matplotlib as mpl

    # Shared feature order: descending total mean(|SHAP|) across all models.
    importance = {name: np.abs(sv).mean(axis=0) for name, sv in shap_per_model.items()}
    total = np.sum(list(importance.values()), axis=0)
    order = np.argsort(total)[::-1]
    top = order[:max_display]
    ordered_features = [feature_names[i] for i in top]  # noqa: F841 (used via X_ord columns)

    fig, axes = plt.subplots(
        1, len(MODEL_NAMES), figsize=(15, 8), sharey=True, constrained_layout=True
    )
    if len(MODEL_NAMES) == 1:
        axes = [axes]

    for ax, name in zip(axes, MODEL_NAMES):
        plt.sca(ax)
        X_ord = xsub_per_model[name].iloc[:, top]
        sv_ord = shap_per_model[name][:, top]
        shap.summary_plot(
            sv_ord, X_ord,
            plot_type="dot",
            sort=False,
            color_bar=False,
            show=False,
            plot_size=None,
        )
        ax.set_xlabel("")
        ax.set_title(_model_label_hr(name))

    for ax in axes[1:]:
        ax.tick_params(labelleft=False)

    # Shared colorbar using shap's red-blue feature-value colormap.
    try:
        from shap.plots import colors as shap_colors
        red_blue = shap_colors.red_blue
    except (ImportError, AttributeError):
        from matplotlib.colors import LinearSegmentedColormap
        red_blue = LinearSegmentedColormap.from_list("shap_rb", ["#008bfb", "#ff0051"])

    sm = mpl.cm.ScalarMappable(cmap=red_blue, norm=mpl.colors.Normalize(vmin=0, vmax=1))
    sm.set_array([])
    cbar = fig.colorbar(sm, ax=axes, fraction=0.015, pad=0.02, aspect=40, ticks=[0, 1])
    cbar.set_ticklabels(["niska", "visoka"])
    cbar.set_label("Vrijednost značajke")
    cbar.ax.tick_params(length=0)

    fig.supxlabel("SHAP vrijednost (utjecaj na izlaz modela)")

    out_path.parent.mkdir(parents=True, exist_ok=True)
    fig.savefig(out_path, dpi=120, bbox_inches="tight")
    plt.close(fig)


def plot_feature_importance_comparison(
    shap_per_model: dict[str, np.ndarray],
    feature_names: list[str],
    out_path: Path,
) -> None:
    """Horizontal grouped-bar chart: mean(|SHAP|) per feature for each model.

    Features are sorted by total importance (sum across models) descending,
    so the most impactful features are at the top.
    """
    n_features = len(feature_names)
    for name, sv in shap_per_model.items():
        if sv.shape[1] != n_features:
            raise ValueError(
                f"feature count mismatch for {name!r}: shap has {sv.shape[1]}, "
                f"expected {n_features}"
            )

    importance = {name: np.abs(sv).mean(axis=0) for name, sv in shap_per_model.items()}
    total = np.sum(list(importance.values()), axis=0)
    order = np.argsort(total)[::-1]
    sorted_features = [feature_names[i] for i in order]

    out_path.parent.mkdir(parents=True, exist_ok=True)
    fig, ax = plt.subplots(figsize=(10, max(6, 0.3 * n_features)))
    y = np.arange(n_features)
    bar_h = 0.8 / max(len(shap_per_model), 1)
    for i, (name, vals) in enumerate(importance.items()):
        ax.barh(y + i * bar_h, vals[order], height=bar_h, label=_model_label(name))
    ax.set_yticks(y + bar_h * (len(shap_per_model) - 1) / 2)
    ax.set_yticklabels(sorted_features)
    ax.invert_yaxis()
    ax.set_xlabel("Srednja |SHAP vrijednost|")
    ax.set_title("Usporedba važnosti značajki po modelu")
    ax.legend(loc="lower right")
    fig.tight_layout()
    fig.savefig(out_path, dpi=120, bbox_inches="tight")
    plt.close(fig)


def _emit(event: dict) -> None:
    print(json.dumps(event), flush=True)


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(
        prog="fpv_ml.shap_analysis",
        description="Compute SHAP values for fitted models and write beeswarm + comparison PNGs.",
    )
    parser.add_argument("--in", dest="in_path", type=Path, required=True,
                        help="labeled CSV (must match the one used to fit the estimators)")
    parser.add_argument("--models-dir", type=Path, required=True,
                        help="directory containing {lr,rf,xgb}.joblib")
    parser.add_argument("--out", dest="out_dir", type=Path, required=True,
                        help="output directory for PNG figures")
    parser.add_argument("--subsample-n", type=int, default=1000,
                        help="max rows to explain per model (default 1000)")
    parser.add_argument("--random-state", type=int, default=42,
                        help="LHS / subsample seed (must match training split, default 42)")
    args = parser.parse_args(argv)

    # Recreate the same train/test split as train.py so the SHAP analysis explains
    # the training distribution the model actually saw.
    df = pd.read_csv(args.in_path)
    X = df[list(FEATURE_COLS)]
    y = df["viable"]
    X_train, _, _, _ = train_test_split(
        X, y, test_size=0.2, stratify=y, random_state=args.random_state,
    )

    args.out_dir.mkdir(parents=True, exist_ok=True)

    shap_per_model: dict[str, np.ndarray] = {}
    xsub_per_model: dict[str, pd.DataFrame] = {}
    mean_abs_per_model: dict[str, dict[str, float]] = {}
    artifacts: list[Path] = []
    for name in MODEL_NAMES:
        joblib_path = args.models_dir / f"{name}.joblib"
        if not joblib_path.exists():
            print(json.dumps({
                "event": "error",
                "message": f"missing joblib: {joblib_path}",
            }), flush=True)
            return 1
        _emit({"event": "model_start", "name": name})
        estimator = joblib.load(joblib_path)
        X_sub, sv = compute_shap_values(
            estimator, X_train, name,
            subsample_n=args.subsample_n, random_state=args.random_state,
        )
        beeswarm_path = args.out_dir / f"shap_beeswarm_{name}.png"
        plot_beeswarm(X_sub, sv, name, beeswarm_path)
        shap_per_model[name] = sv
        xsub_per_model[name] = X_sub
        mean_abs = np.mean(np.abs(sv), axis=0)
        mean_abs_per_model[name] = {
            feat: float(mean_abs[i]) for i, feat in enumerate(FEATURE_COLS)
        }
        artifacts.append(beeswarm_path)
        _emit({"event": "model_done", "name": name, "artifacts": [str(beeswarm_path)]})

    comparison_path = args.out_dir / "feature_importance_comparison.png"
    plot_feature_importance_comparison(shap_per_model, list(FEATURE_COLS), comparison_path)
    artifacts.append(comparison_path)

    combined_path = args.out_dir / "shap_beeswarm_combined.png"
    plot_beeswarm_combined(xsub_per_model, shap_per_model, list(FEATURE_COLS), combined_path)
    artifacts.append(combined_path)
    _emit({"event": "combined_beeswarm_written", "path": str(combined_path)})

    mean_abs_path = args.models_dir / "shap_mean_abs.json"
    mean_abs_path.write_text(json.dumps(mean_abs_per_model, indent=2))
    artifacts.append(mean_abs_path)
    _emit({"event": "shap_mean_abs_written", "path": str(mean_abs_path)})

    _emit({"event": "complete", "artifacts": [str(p) for p in artifacts]})
    return 0


if __name__ == "__main__":
    sys.exit(main())
