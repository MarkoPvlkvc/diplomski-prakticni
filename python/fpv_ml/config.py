"""Configuration constants for the FPV ML pipeline."""
from pathlib import Path

# irr_mode excluded: always fixed at 1 in the C engine, so it carries no signal.
FEATURE_COLS: list[str] = [
    "tech_index", "constr_index", "iam_model",
    "A_m2", "tilt_deg", "aoi_front_deg", "h_gap_m", "L_panel_m", "wind_dir_deg",
    "G_Wm2", "Tair_C", "Tsea_C", "Tsky_C", "rho_sea",
    "v_ref_ms", "h_ref_m", "wind_exp",
    "alpha_air0_Wm2K", "k_wind_Wm2K_per_ms",
    "alpha_sea_base_Wm2K", "wave_height_m",
    "time_years", "degradation_floor",
    "salt_enabled", "salt_thickness_mm", "lambda_salt_WmK", "k_salt_opt_1pm",
]

# Sampling ranges: tuple (lo, hi) for continuous, list [...] for categorical.
PARAM_RANGES: dict[str, tuple[float, float] | list] = {
    "tech_index":           (0, 4),
    "constr_index":         (0, 2),
    "iam_model":            (1, 2),
    "A_m2":                 (1.0, 4.0),
    "tilt_deg":             (0.0, 45.0),
    "aoi_front_deg":        (0.0, 80.0),
    "h_gap_m":              (0.0, 3.0),
    "L_panel_m":            (0.8, 2.5),
    "wind_dir_deg":         (0.0, 90.0),
    "G_Wm2":                (100.0, 1200.0),
    "Tair_C":               (-5.0, 45.0),
    "Tsea_C":               (2.0, 35.0),
    "Tsky_C":               (-30.0, 30.0),
    "rho_sea":              (0.05, 0.40),
    "v_ref_ms":             (0.5, 20.0),
    "h_ref_m":              (5.0, 20.0),
    "wind_exp":             (0.06, 0.25),
    "alpha_air0_Wm2K":      (4.0, 15.0),
    "k_wind_Wm2K_per_ms":   (1.0, 6.0),
    "alpha_sea_base_Wm2K":  (100.0, 500.0),
    "wave_height_m":        (0.0, 1.5),
    "time_years":           (0.0, 30.0),
    "degradation_floor":    (0.55, 0.95),
    "salt_enabled":         (0, 1),
    "salt_thickness_mm":    (0.0, 1.5),
    "lambda_salt_WmK":      (0.2, 2.0),
    "k_salt_opt_1pm":       (200.0, 2000.0),
}

# Feature names that must be integer-valued (match `c_int` fields in FPVInputs).
# Sampling casts continuous LHS draws via floor((hi - lo + 1) * unit) + lo,
# mapping [0, 1) to {lo, ..., hi} (hi inclusive). Without this, ctypes silently
# truncates floats to int, creating train/inference skew.
INT_FEATURES: set[str] = {"tech_index", "constr_index", "iam_model", "salt_enabled"}

# A sample is `viable = 1` iff ALL of the following hold:
VIABILITY_CRITERIA: dict[str, float] = {
    "pel_min_w": 50.0,        # minimum useful electrical output
    "tcell_min_c": -10.0,     # cell temperature lower safety bound
    "tcell_max_c": 85.0,      # cell temperature upper safety bound
    "residual_max_w": 1.0,    # energy balance solver convergence tolerance
    "eta_min": 0.10,          # degraded efficiency must exceed 10%
}

# Default filesystem paths (relative to repo root). Overridable via env in CLI scripts.
DATA_DIR = Path("data")
MODELS_DIR = Path("models")
FIGURES_DIR = Path("figures")
