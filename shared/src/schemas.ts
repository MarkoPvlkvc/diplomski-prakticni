// Bounds for FPVInputsSchema mirror python/fpv_ml/config.py:PARAM_RANGES.
// FPVOutputsSchema mirrors python/fpv_ml/physics.py:FPVOutputs (C struct).
// MetricsSchema mirrors models/metrics.json written by train.py.

import { Type, type Static, type TSchema } from "@sinclair/typebox";

export const ApiErrorSchema = Type.Object({
  code: Type.String(),
  message: Type.String(),
  field: Type.Optional(Type.String()),
});
export type ApiError = Static<typeof ApiErrorSchema>;

export const ApiErrorsSchema = Type.Object({
  errors: Type.Array(ApiErrorSchema),
});
export type ApiErrorsBody = Static<typeof ApiErrorsSchema>;

// Helper: wraps any TypeBox schema in the success envelope `{ data: T }`.
// Consumers compose per-endpoint response schemas, e.g.:
//   const ExampleResponseSchema = Type.Union([
//     apiSuccess(Type.Object({ value: Type.Number() })),
//     ApiErrorsSchema,
//   ]);
export const apiSuccess = <T extends TSchema>(data: T) =>
  Type.Object({ data });

// SYNC WITH python/fpv_ml/hyperparams.py:MODEL_NAMES - update both together

export const ModelNameSchema = Type.Union([
  Type.Literal("lr"),
  Type.Literal("rf"),
  Type.Literal("xgb"),
]);
export type ModelName = Static<typeof ModelNameSchema>;

export const PredictionSchema = Type.Object({
  label: Type.Union([Type.Literal(0), Type.Literal(1)]),
  probability: Type.Number({ minimum: 0, maximum: 1 }),
  activeModel: ModelNameSchema,
  ms: Type.Number({ minimum: 0 }),
});
export type Prediction = Static<typeof PredictionSchema>;

// Mirrors the C engine's FPVInputs struct (python/fpv_ml/physics.py:16-55).
// Bounds for the 27 ML-feature fields mirror python/fpv_ml/config.py:PARAM_RANGES.
// Five fields use Type.Integer to match c_int declarations in the C struct:
//   - 4 are ML features (tech_index, constr_index, iam_model, salt_enabled) - match INT_FEATURES
//   - irr_mode is NOT an ML feature; it's an integer mode flag the C engine requires
//
// The 3 fields NOT in PARAM_RANGES (irr_mode + G_poa_front_Wm2 + G_poa_back_Wm2)
// are required by the C engine struct. irr_mode defaults to 1 (simple mode);
// POA overrides are 0.0 unless irr_mode == 2.
//
// SYNC WITH python/fpv_ml/config.py:PARAM_RANGES - update both together.

export const FPVInputsSchema = Type.Object({
  tech_index: Type.Integer({ minimum: 0, maximum: 4 }),
  constr_index: Type.Integer({ minimum: 0, maximum: 2 }),
  iam_model: Type.Integer({ minimum: 1, maximum: 2 }),
  irr_mode: Type.Integer({ minimum: 1, maximum: 2 }),

  A_m2: Type.Number({ minimum: 1.0, maximum: 4.0 }),
  tilt_deg: Type.Number({ minimum: 0.0, maximum: 45.0 }),
  aoi_front_deg: Type.Number({ minimum: 0.0, maximum: 80.0 }),
  h_gap_m: Type.Number({ minimum: 0.0, maximum: 3.0 }),
  L_panel_m: Type.Number({ minimum: 0.8, maximum: 2.5 }),
  wind_dir_deg: Type.Number({ minimum: 0.0, maximum: 90.0 }),

  G_Wm2: Type.Number({ minimum: 100.0, maximum: 1200.0 }),
  Tair_C: Type.Number({ minimum: -5.0, maximum: 45.0 }),
  Tsky_C: Type.Number({ minimum: -30.0, maximum: 30.0 }),
  Tsea_C: Type.Number({ minimum: 2.0, maximum: 35.0 }),
  rho_sea: Type.Number({ minimum: 0.05, maximum: 0.40 }),

  v_ref_ms: Type.Number({ minimum: 0.5, maximum: 20.0 }),
  h_ref_m: Type.Number({ minimum: 5.0, maximum: 20.0 }),
  wind_exp: Type.Number({ minimum: 0.06, maximum: 0.25 }),
  alpha_air0_Wm2K: Type.Number({ minimum: 4.0, maximum: 15.0 }),
  k_wind_Wm2K_per_ms: Type.Number({ minimum: 1.0, maximum: 6.0 }),
  alpha_sea_base_Wm2K: Type.Number({ minimum: 100.0, maximum: 500.0 }),
  wave_height_m: Type.Number({ minimum: 0.0, maximum: 1.5 }),

  time_years: Type.Number({ minimum: 0.0, maximum: 30.0 }),
  degradation_floor: Type.Number({ minimum: 0.55, maximum: 0.95 }),

  salt_enabled: Type.Integer({ minimum: 0, maximum: 1 }),
  salt_thickness_mm: Type.Number({ minimum: 0.0, maximum: 1.5 }),
  lambda_salt_WmK: Type.Number({ minimum: 0.2, maximum: 2.0 }),
  k_salt_opt_1pm: Type.Number({ minimum: 200.0, maximum: 2000.0 }),

  // POA overrides (used when irr_mode == 2). Upper bound 2000 is a generous
  // sanity cap; realistic POA irradiance is 0-1500 W/m². Without a cap, bogus
  // values would pass the trust boundary to the C engine (undefined behavior).
  G_poa_front_Wm2: Type.Number({ minimum: 0.0, maximum: 2000.0 }),
  G_poa_back_Wm2: Type.Number({ minimum: 0.0, maximum: 2000.0 }),
});
export type FPVInputs = Static<typeof FPVInputsSchema>;

// FPVOutputsSchema mirrors the C engine's FPVOutputs struct
// (python/fpv_ml/physics.py:58-78). No min/max on outputs; these are
// computed quantities, not user-validated input. Only semantic constraints:
// iterations >= 0, used_bisection in {0, 1}.
//
// SimulationResultSchema is the actual response payload for /api/simulation:
// the raw FPVOutputs + the derived `viable` boolean + per-request `ms` timing.

export const FPVOutputsSchema = Type.Object({
  Tcell_C: Type.Number(),
  Pel_W: Type.Number(),

  G_front_Wm2: Type.Number(),
  G_back_Wm2: Type.Number(),

  tau_effective: Type.Number(),
  eta_ref_degraded: Type.Number(),
  alpha_sea_effective_Wm2K: Type.Number(),

  Pin_heat_W: Type.Number(),
  Pconv_air_W: Type.Number(),
  Prad_total_W: Type.Number(),
  Psea_layers_W: Type.Number(),
  residual_W: Type.Number(),

  iterations: Type.Integer({ minimum: 0 }),
  used_bisection: Type.Integer({ minimum: 0, maximum: 1 }),
});
export type FPVOutputs = Static<typeof FPVOutputsSchema>;

export const SimulationResultSchema = Type.Intersect([
  FPVOutputsSchema,
  Type.Object({
    viable: Type.Boolean(),
    ms: Type.Number({ minimum: 0 }),
  }),
]);
export type SimulationResult = Static<typeof SimulationResultSchema>;

// Metrics (mirrors models/metrics.json written by train.py:write_metrics_json)
// generated_at is stored as a string (not Date) because JSON has no Date type.
// Format is whatever Python's datetime.now(UTC).isoformat() produces; checked
// loosely here as a non-empty string. Format-level validation (date-time
// regex) is not enforced; downstream consumers can parse with Date.parse.
//
// best_params shape varies per model (LogReg has C, RandomForest has
// n_estimators + max_depth, etc.) so it's typed as a string-keyed object.

export const FeatureSelectionRowSchema = Type.Object({
  model: ModelNameSchema,
  k: Type.Integer({ minimum: 1 }),
  dropped_features: Type.Array(Type.String()),
  accuracy: Type.Number({ minimum: 0, maximum: 1 }),
  f1: Type.Number({ minimum: 0, maximum: 1 }),
  roc_auc: Type.Number({ minimum: 0, maximum: 1 }),
});
export type FeatureSelectionRow = Static<typeof FeatureSelectionRowSchema>;

export const ModelMetricsSchema = Type.Object({
  name: ModelNameSchema,
  accuracy: Type.Number({ minimum: 0, maximum: 1 }),
  precision: Type.Number({ minimum: 0, maximum: 1 }),
  recall: Type.Number({ minimum: 0, maximum: 1 }),
  f1: Type.Number({ minimum: 0, maximum: 1 }),
  roc_auc: Type.Number({ minimum: 0, maximum: 1 }),
  train_accuracy: Type.Optional(Type.Number({ minimum: 0, maximum: 1 })),
  train_f1: Type.Optional(Type.Number({ minimum: 0, maximum: 1 })),
  train_roc_auc: Type.Optional(Type.Number({ minimum: 0, maximum: 1 })),
  train_time_s: Type.Number({ minimum: 0 }),
  best_params: Type.Record(Type.String(), Type.Unknown()),
});
export type ModelMetrics = Static<typeof ModelMetricsSchema>;

export const ExperimentConfigSchema = Type.Object({
  cv: Type.Integer({ minimum: 2 }),
  random_state: Type.Integer(),
  tiny: Type.Boolean(),
  dataset_path: Type.String({ minLength: 1 }),
  dataset_n_rows: Type.Optional(Type.Integer({ minimum: 1 })),
  models_requested: Type.Array(ModelNameSchema, { minItems: 1 }),
});
export type ExperimentConfig = Static<typeof ExperimentConfigSchema>;

export const MetricsSchema = Type.Object({
  generated_at: Type.String({ minLength: 1 }),
  n_train: Type.Integer({ minimum: 0 }),
  n_test: Type.Integer({ minimum: 0 }),
  experiment: Type.Optional(ExperimentConfigSchema),
  models: Type.Array(ModelMetricsSchema),
  feature_selection: Type.Optional(Type.Array(FeatureSelectionRowSchema)),
});
export type Metrics = Static<typeof MetricsSchema>;

export const BatchModeSchema = Type.Union([Type.Literal("same"), Type.Literal("random")]);
export type BatchMode = Static<typeof BatchModeSchema>;

export const BatchTimingStatsSchema = Type.Object({
  count: Type.Integer({ minimum: 1 }),
  totalMs: Type.Number({ minimum: 0 }),
  avgMs: Type.Number({ minimum: 0 }),
  minMs: Type.Number({ minimum: 0 }),
  maxMs: Type.Number({ minimum: 0 }),
  p50Ms: Type.Number({ minimum: 0 }),
  p95Ms: Type.Number({ minimum: 0 }),
  p99Ms: Type.Number({ minimum: 0 }),
});
export type BatchTimingStats = Static<typeof BatchTimingStatsSchema>;

export const BatchedTimingStatsSchema = Type.Object({
  count: Type.Integer({ minimum: 1 }),
  totalMs: Type.Number({ minimum: 0 }),
  avgMs: Type.Number({ minimum: 0 }),
  throughputPerSec: Type.Number({ minimum: 0 }),
});
export type BatchedTimingStats = Static<typeof BatchedTimingStatsSchema>;

export const BatchMismatchSchema = Type.Object({
  idx: Type.Integer({ minimum: 0 }),
  formulaLabel: Type.Union([Type.Literal(0), Type.Literal(1)]),
  mlLabel: Type.Union([Type.Literal(0), Type.Literal(1)]),
  mlProbability: Type.Number({ minimum: 0, maximum: 1 }),
});
export type BatchMismatch = Static<typeof BatchMismatchSchema>;

export const BatchComparisonRequestSchema = Type.Object({
  mode: BatchModeSchema,
  n: Type.Integer({ minimum: 1, maximum: 1000 }),
  model: ModelNameSchema,
  inputs: Type.Optional(FPVInputsSchema),  // required when mode === "same"; enforced at form level
  seed: Type.Optional(Type.Integer()),      // for reproducible "random" mode; defaults to 42
});
export type BatchComparisonRequest = Static<typeof BatchComparisonRequestSchema>;

export const BatchComparisonResponseSchema = Type.Object({
  mode: BatchModeSchema,
  n: Type.Integer({ minimum: 1 }),
  formula: BatchTimingStatsSchema,
  ml: BatchedTimingStatsSchema,
  speedup: Type.Number({ minimum: 0 }),  // formula.avgMs / max(ml.avgMs, 1e-9)
  agreement: Type.Object({
    matchCount: Type.Integer({ minimum: 0 }),
    matchRate: Type.Number({ minimum: 0, maximum: 1 }),
    mismatches: Type.Array(BatchMismatchSchema),  // capped at 10
  }),
});
export type BatchComparisonResponse = Static<typeof BatchComparisonResponseSchema>;

export const TimeCrossoverRequestSchema = Type.Object({
  maxN: Type.Integer({ minimum: 1, maximum: 10000 }),
  activeModel: ModelNameSchema,
});
export type TimeCrossoverRequest = Static<typeof TimeCrossoverRequestSchema>;

export const TimeCrossoverPointSchema = Type.Object({
  N: Type.Integer({ minimum: 1 }),
  formulaMs: Type.Number({ minimum: 0 }),
  mlMs: Type.Number({ minimum: 0 }),
  formulaCumMs: Type.Number({ minimum: 0 }),
  mlCumMs: Type.Number({ minimum: 0 }),
});
export type TimeCrossoverPoint = Static<typeof TimeCrossoverPointSchema>;

export const TimeCrossoverResponseSchema = Type.Object({
  points: Type.Array(TimeCrossoverPointSchema),
  crossoverN: Type.Union([Type.Integer({ minimum: 1 }), Type.Null()]),
});
export type TimeCrossoverResponse = Static<typeof TimeCrossoverResponseSchema>;

export const FeatureSweepRequestSchema = Type.Object({
  baseline: FPVInputsSchema,
  feature: Type.String({ minLength: 1 }),
  min: Type.Number(),
  max: Type.Number(),
  steps: Type.Integer({ minimum: 10, maximum: 100 }),
});
export type FeatureSweepRequest = Static<typeof FeatureSweepRequestSchema>;

export const FeatureSweepPointSchema = Type.Object({
  value: Type.Number(),
  formula_viable: Type.Boolean(),
  probabilities: Type.Record(Type.String(), Type.Number({ minimum: 0, maximum: 1 })),
});
export type FeatureSweepPoint = Static<typeof FeatureSweepPointSchema>;

export const FeatureSweepResponseSchema = Type.Object({
  points: Type.Array(FeatureSweepPointSchema),
});
export type FeatureSweepResponse = Static<typeof FeatureSweepResponseSchema>;

export const DatasetListSchema = Type.Object({
  datasets: Type.Array(Type.String({ minLength: 1 })),
});
export type DatasetList = Static<typeof DatasetListSchema>;

export const ChatMessageSchema = Type.Object({
  role: Type.Union([
    Type.Literal("user"),
    Type.Literal("assistant"),
    Type.Literal("system"),
  ]),
  content: Type.String(),
});
export type ChatMessage = Static<typeof ChatMessageSchema>;

export const ChatToolCallSchema = Type.Object({
  id: Type.String(),
  name: Type.String(),
  arguments: Type.Unknown(),
  result: Type.Optional(Type.Unknown()),
});
export type ChatToolCall = Static<typeof ChatToolCallSchema>;

export const PersonaSchema = Type.Union([Type.Literal("technical"), Type.Literal("novice")]);
export type Persona = Static<typeof PersonaSchema>;

export const ChatRequestSchema = Type.Object({
  sessionId: Type.String({ minLength: 1, maxLength: 128 }),
  message: Type.String({ minLength: 1, maxLength: 4000 }),
  activeModel: Type.Optional(ModelNameSchema),
  persona: Type.Optional(PersonaSchema),
});
export type ChatRequest = Static<typeof ChatRequestSchema>;
