"""Latin Hypercube sampling over the FPV input space.

All 27 features are LHS-sampled jointly to preserve marginal stratification per dimension.
Integer-typed features (listed in INT_FEATURES) are cast after sampling via
`floor((hi - lo + 1) * unit) + lo`, which maps [0, 1) to {lo, ..., hi} (hi inclusive).

"""
import numpy as np
import pandas as pd
from scipy.stats import qmc

from fpv_ml.config import FEATURE_COLS, INT_FEATURES, PARAM_RANGES


def latin_hypercube(n: int, seed: int = 42) -> pd.DataFrame:
    """Generate n LHS samples over the FEATURE_COLS input space.

    Returns a DataFrame of shape (n, len(FEATURE_COLS)) with columns in FEATURE_COLS order.
    Integer features (per INT_FEATURES) are cast to int dtype; the rest remain float.
    """
    if n == 0:
        return pd.DataFrame(
            {col: pd.Series(dtype="int64" if col in INT_FEATURES else "float64")
             for col in FEATURE_COLS}
        )

    sampler = qmc.LatinHypercube(d=len(FEATURE_COLS), seed=seed)
    unit = sampler.random(n=n)  # shape (n, d), values in [0, 1)

    data: dict[str, np.ndarray] = {}
    for i, col in enumerate(FEATURE_COLS):
        lo, hi = PARAM_RANGES[col]
        u = unit[:, i]
        if col in INT_FEATURES:
            data[col] = (np.floor(u * (hi - lo + 1)) + lo).astype(int)
        else:
            data[col] = u * (hi - lo) + lo

    return pd.DataFrame(data, columns=FEATURE_COLS)
