// SYNC with python/fpv_ml/config.py PARAM_RANGES; drift causes train/inference distribution mismatch.

export type ParamRange = readonly [number, number];

export const PARAM_RANGES: Record<string, ParamRange> = {
  tech_index:           [0, 4],
  constr_index:         [0, 2],
  iam_model:            [1, 2],
  A_m2:                 [1.0, 4.0],
  tilt_deg:             [0.0, 45.0],
  aoi_front_deg:        [0.0, 80.0],
  h_gap_m:              [0.0, 3.0],
  L_panel_m:            [0.8, 2.5],
  wind_dir_deg:         [0.0, 90.0],
  G_Wm2:                [100.0, 1200.0],
  Tair_C:               [-5.0, 45.0],
  Tsea_C:               [2.0, 35.0],
  Tsky_C:               [-30.0, 30.0],
  rho_sea:              [0.05, 0.40],
  v_ref_ms:             [0.5, 20.0],
  h_ref_m:              [5.0, 20.0],
  wind_exp:             [0.06, 0.25],
  alpha_air0_Wm2K:      [4.0, 15.0],
  k_wind_Wm2K_per_ms:   [1.0, 6.0],
  alpha_sea_base_Wm2K:  [100.0, 500.0],
  wave_height_m:        [0.0, 1.5],
  time_years:           [0.0, 30.0],
  degradation_floor:    [0.55, 0.95],
  salt_enabled:         [0, 1],
  salt_thickness_mm:    [0.0, 1.5],
  lambda_salt_WmK:      [0.2, 2.0],
  k_salt_opt_1pm:       [200.0, 2000.0],
} as const;

// These are integer-valued (matches python INT_FEATURES); sampling must floor + clamp.
// For an integer feature with range [lo, hi], uniform sampling maps [0,1) ->
// floor((hi - lo + 1) * unit) + lo, giving each integer in {lo,...,hi} equal weight.
export const INT_FEATURES: ReadonlySet<string> = new Set([
  "tech_index", "constr_index", "iam_model", "salt_enabled",
]);
