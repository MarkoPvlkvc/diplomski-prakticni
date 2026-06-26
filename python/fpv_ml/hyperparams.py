"""GridSearchCV hyperparameter grids for the three classifiers.

Single source of truth, imported by train.py for fitting and by plot_metrics.py.

Grid sizes are kept moderate for ~50k-row training datasets:
each grid produces between 6 and 18 candidates x 5 CV folds.
"""

# Canonical short names used across the codebase, CLI flags, ONNX filenames.
MODEL_NAMES: tuple[str, ...] = ("lr", "rf", "xgb")

HYPERPARAMS: dict[str, dict[str, list]] = {
    "lr": {
        "C": [0.1, 1.0, 10.0],
        "solver": ["lbfgs"],
        "max_iter": [1000],
    },
    "rf": {
        "n_estimators": [100, 300],
        "max_depth": [10, 20, None],
        "min_samples_split": [2, 5],
    },
    "xgb": {
        "n_estimators": [100, 300],
        "max_depth": [4, 6, 8],
        "learning_rate": [0.05, 0.1],
    },
}
