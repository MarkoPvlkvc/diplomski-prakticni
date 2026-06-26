// Canonical order of ML feature columns: must match the column order the
// ONNX models were trained on. The predict service builds the input vector
// by reading FPVInputs fields in this exact order.
//
// SYNC WITH python/fpv_ml/config.py:FEATURE_COLS - update both together.
// 27 fields. Three FPVInputs fields are deliberately excluded from the ML
// feature set: irr_mode (always fixed at 1 in the engine, so it carries no
// signal); G_poa_front_Wm2 and G_poa_back_Wm2 (computed by the engine when
// irr_mode == 1; treated as engine-internal state rather than input features).
export const FEATURE_COLS = [
  "tech_index", "constr_index", "iam_model",
  "A_m2", "tilt_deg", "aoi_front_deg", "h_gap_m", "L_panel_m", "wind_dir_deg",
  "G_Wm2", "Tair_C", "Tsea_C", "Tsky_C", "rho_sea",
  "v_ref_ms", "h_ref_m", "wind_exp",
  "alpha_air0_Wm2K", "k_wind_Wm2K_per_ms",
  "alpha_sea_base_Wm2K", "wave_height_m",
  "time_years", "degradation_floor",
  "salt_enabled", "salt_thickness_mm", "lambda_salt_WmK", "k_salt_opt_1pm",
] as const;

export type FeatureCol = (typeof FEATURE_COLS)[number];
