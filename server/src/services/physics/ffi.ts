import koffi from "koffi";
import type { FPVInputs, FPVOutputs } from "@shared/schemas";
import { ServiceError } from "../../errors.js";

export interface FpvCoreLib {
  fpvCompute(inputs: FPVInputs): FPVOutputs;
}

const cache = new Map<string, FpvCoreLib>();

export function loadFpvCore(dylibPath: string): FpvCoreLib {
  const cached = cache.get(dylibPath);
  if (cached) return cached;

  // Layout MUST match FPVInputs struct in python/fpv_ml/physics.py.
  const FPVInputsStruct = koffi.struct("FPVInputs", {
    tech_index: "int",
    constr_index: "int",
    iam_model: "int",
    irr_mode: "int",

    A_m2: "double",
    tilt_deg: "double",
    aoi_front_deg: "double",
    h_gap_m: "double",
    L_panel_m: "double",
    wind_dir_deg: "double",

    G_Wm2: "double",
    Tair_C: "double",
    Tsky_C: "double",
    Tsea_C: "double",
    rho_sea: "double",

    v_ref_ms: "double",
    h_ref_m: "double",
    wind_exp: "double",
    alpha_air0_Wm2K: "double",
    k_wind_Wm2K_per_ms: "double",

    alpha_sea_base_Wm2K: "double",
    wave_height_m: "double",

    time_years: "double",
    degradation_floor: "double",

    salt_enabled: "int",
    salt_thickness_mm: "double",
    lambda_salt_WmK: "double",
    k_salt_opt_1pm: "double",

    G_poa_front_Wm2: "double",
    G_poa_back_Wm2: "double",
  });

  // Layout MUST match FPVOutputs struct in python/fpv_ml/physics.py.
  const FPVOutputsStruct = koffi.struct("FPVOutputs", {
    Tcell_C: "double",
    Pel_W: "double",

    G_front_Wm2: "double",
    G_back_Wm2: "double",

    tau_effective: "double",
    eta_ref_degraded: "double",
    alpha_sea_effective_Wm2K: "double",

    Pin_heat_W: "double",
    Pconv_air_W: "double",
    Prad_total_W: "double",
    Psea_layers_W: "double",
    residual_W: "double",

    iterations: "int",
    used_bisection: "int",
  });

  let fpvComputeNative: koffi.KoffiFunction;
  try {
    const lib = koffi.load(dylibPath);
    fpvComputeNative = lib.func(
      "fpv_compute",
      "int",
      [koffi.pointer(FPVInputsStruct), koffi.out(koffi.pointer(FPVOutputsStruct))],
    );
  } catch (e) {
    throw new ServiceError({
      code: "physics_engine_error",
      message: `failed to load libfpv_core from ${dylibPath}`,
      cause: e,
    });
  }

  const fpvCompute = (inputs: FPVInputs): FPVOutputs => {
    // koffi writes output fields via the out-pointer; the initial value is irrelevant.
    const outputs = {} as FPVOutputs;
    const rc = fpvComputeNative(inputs, outputs);
    if (rc !== 0) {
      throw new ServiceError({
        code: "physics_engine_error",
        message: `fpv_compute returned non-zero code ${rc}`,
      });
    }
    return outputs;
  };

  const wrapped: FpvCoreLib = { fpvCompute };
  cache.set(dylibPath, wrapped);
  return wrapped;
}
