import type { Static } from "@sinclair/typebox";
import type { FPVInputsSchema } from "@shared/schemas";

export type FPVInputs = Static<typeof FPVInputsSchema>;

export type FieldDef = {
  name: keyof FPVInputs;
  label: string;
  min: number;
  max: number;
  step: number;
  default: number;
  group: "categorical" | "geometric" | "optical" | "thermal" | "wind" | "aging" | "salt";
};

export const FPV_FIELDS: readonly FieldDef[] = [
  { name: "tech_index", label: "Tehnologija (0-4)", min: 0, max: 4, step: 1, default: 0, group: "categorical" },
  { name: "constr_index", label: "Konstrukcija (0-2)", min: 0, max: 2, step: 1, default: 0, group: "categorical" },
  { name: "iam_model", label: "IAM model (1-2)", min: 1, max: 2, step: 1, default: 1, group: "categorical" },
  { name: "irr_mode", label: "Mod zračenja (1-2)", min: 1, max: 2, step: 1, default: 1, group: "categorical" },
  { name: "salt_enabled", label: "Sol (0/1)", min: 0, max: 1, step: 1, default: 0, group: "categorical" },

  { name: "A_m2", label: "Površina A [m²]", min: 1.0, max: 4.0, step: 0.1, default: 1.7, group: "geometric" },
  { name: "tilt_deg", label: "Nagib [°]", min: 0, max: 45, step: 1, default: 10, group: "geometric" },
  { name: "aoi_front_deg", label: "Upadni kut [°]", min: 0, max: 80, step: 1, default: 20, group: "geometric" },
  { name: "h_gap_m", label: "Udaljenost od mora h [m]", min: 0, max: 3, step: 0.05, default: 0.3, group: "geometric" },
  { name: "L_panel_m", label: "Duljina panela L [m]", min: 0.8, max: 2.5, step: 0.05, default: 1.7, group: "geometric" },
  { name: "wind_dir_deg", label: "Smjer vjetra [°]", min: 0, max: 90, step: 1, default: 45, group: "geometric" },

  { name: "G_Wm2", label: "Sunčevo zračenje G [W/m²]", min: 100, max: 1200, step: 10, default: 800, group: "optical" },
  { name: "G_poa_front_Wm2", label: "POA prednje [W/m²]", min: 0, max: 2000, step: 10, default: 800, group: "optical" },
  { name: "G_poa_back_Wm2", label: "POA stražnje [W/m²]", min: 0, max: 2000, step: 5, default: 0, group: "optical" },

  { name: "Tair_C", label: "Temp. zraka [°C]", min: -5, max: 45, step: 0.5, default: 25, group: "thermal" },
  { name: "Tsky_C", label: "Temp. neba [°C]", min: -30, max: 30, step: 0.5, default: 10, group: "thermal" },
  { name: "Tsea_C", label: "Temp. mora [°C]", min: 2, max: 35, step: 0.5, default: 20, group: "thermal" },
  { name: "rho_sea", label: "Albedo mora ρ", min: 0.05, max: 0.40, step: 0.01, default: 0.06, group: "thermal" },

  { name: "v_ref_ms", label: "Brzina vjetra v [m/s]", min: 0.5, max: 20, step: 0.1, default: 3, group: "wind" },
  { name: "h_ref_m", label: "Visina mjerenja h [m]", min: 5, max: 20, step: 0.5, default: 10, group: "wind" },
  { name: "wind_exp", label: "Vjetri eksponent", min: 0.06, max: 0.25, step: 0.01, default: 0.14, group: "wind" },
  { name: "alpha_air0_Wm2K", label: "α zraka [W/m²K]", min: 4, max: 15, step: 0.5, default: 8, group: "wind" },
  { name: "k_wind_Wm2K_per_ms", label: "k vjetra [W/m²K·s]", min: 1, max: 6, step: 0.1, default: 3, group: "wind" },
  { name: "alpha_sea_base_Wm2K", label: "α mora [W/m²K]", min: 100, max: 500, step: 10, default: 200, group: "wind" },
  { name: "wave_height_m", label: "Visina vala [m]", min: 0, max: 1.5, step: 0.05, default: 0.5, group: "wind" },

  { name: "time_years", label: "Starost [god]", min: 0, max: 30, step: 1, default: 0, group: "aging" },
  { name: "degradation_floor", label: "Degradacija (min)", min: 0.55, max: 0.95, step: 0.01, default: 0.8, group: "aging" },

  { name: "salt_thickness_mm", label: "Debljina soli [mm]", min: 0, max: 1.5, step: 0.05, default: 0, group: "salt" },
  { name: "lambda_salt_WmK", label: "λ soli [W/mK]", min: 0.2, max: 2.0, step: 0.05, default: 0.6, group: "salt" },
  { name: "k_salt_opt_1pm", label: "k soli optička [1/m]", min: 200, max: 2000, step: 10, default: 500, group: "salt" },
] as const;

export const GROUP_LABELS: Record<FieldDef["group"], string> = {
  categorical: "Kategoričke varijable",
  geometric: "Geometrija",
  optical: "Optička svojstva",
  thermal: "Toplinska svojstva",
  wind: "Vjetar i mehanika",
  aging: "Starenje",
  salt: "Sol",
};

export const FPV_DEFAULTS: FPVInputs = Object.fromEntries(
  FPV_FIELDS.map((f) => [f.name, f.default]),
) as FPVInputs;
