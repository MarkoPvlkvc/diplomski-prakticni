"""ctypes binding to libfpv_core: the deterministic C physics engine.

The library exposes one function:
    int fpv_compute(FPVInputs *inputs, FPVOutputs *outputs)

Struct layouts MUST match the libfpv_core C engine exactly.
A mismatched field offset gives silent garbage output.
"""
import ctypes
import platform
from pathlib import Path

from fpv_ml.config import VIABILITY_CRITERIA


class FPVInputs(ctypes.Structure):
    _fields_ = [
        ("tech_index", ctypes.c_int),
        ("constr_index", ctypes.c_int),
        ("iam_model", ctypes.c_int),
        ("irr_mode", ctypes.c_int),

        ("A_m2", ctypes.c_double),
        ("tilt_deg", ctypes.c_double),
        ("aoi_front_deg", ctypes.c_double),
        ("h_gap_m", ctypes.c_double),
        ("L_panel_m", ctypes.c_double),
        ("wind_dir_deg", ctypes.c_double),

        ("G_Wm2", ctypes.c_double),
        ("Tair_C", ctypes.c_double),
        ("Tsky_C", ctypes.c_double),
        ("Tsea_C", ctypes.c_double),
        ("rho_sea", ctypes.c_double),

        ("v_ref_ms", ctypes.c_double),
        ("h_ref_m", ctypes.c_double),
        ("wind_exp", ctypes.c_double),
        ("alpha_air0_Wm2K", ctypes.c_double),
        ("k_wind_Wm2K_per_ms", ctypes.c_double),

        ("alpha_sea_base_Wm2K", ctypes.c_double),
        ("wave_height_m", ctypes.c_double),

        ("time_years", ctypes.c_double),
        ("degradation_floor", ctypes.c_double),

        ("salt_enabled", ctypes.c_int),
        ("salt_thickness_mm", ctypes.c_double),
        ("lambda_salt_WmK", ctypes.c_double),
        ("k_salt_opt_1pm", ctypes.c_double),

        ("G_poa_front_Wm2", ctypes.c_double),
        ("G_poa_back_Wm2", ctypes.c_double),
    ]


class FPVOutputs(ctypes.Structure):
    _fields_ = [
        ("Tcell_C", ctypes.c_double),
        ("Pel_W", ctypes.c_double),

        ("G_front_Wm2", ctypes.c_double),
        ("G_back_Wm2", ctypes.c_double),

        ("tau_effective", ctypes.c_double),
        ("eta_ref_degraded", ctypes.c_double),
        ("alpha_sea_effective_Wm2K", ctypes.c_double),

        ("Pin_heat_W", ctypes.c_double),
        ("Pconv_air_W", ctypes.c_double),
        ("Prad_total_W", ctypes.c_double),
        ("Psea_layers_W", ctypes.c_double),
        ("residual_W", ctypes.c_double),

        ("iterations", ctypes.c_int),
        ("used_bisection", ctypes.c_int),
    ]


_lib_cache: dict[str, ctypes.CDLL] = {}


def load_library(path: Path) -> ctypes.CDLL:
    """Load and cache libfpv_core for a given path. Configures fpv_compute signature."""
    key = str(path)
    if key in _lib_cache:
        return _lib_cache[key]
    lib = ctypes.CDLL(key)
    lib.fpv_compute.argtypes = [ctypes.POINTER(FPVInputs), ctypes.POINTER(FPVOutputs)]
    lib.fpv_compute.restype = ctypes.c_int
    _lib_cache[key] = lib
    return lib


def _default_lib_path() -> Path:
    """Resolve libfpv_core path relative to repo root."""
    name = "libfpv_core.dylib" if platform.system() == "Darwin" else "fpv_core.dll"
    here = Path(__file__).resolve()
    repo_root = here.parent.parent.parent  # python/fpv_ml/physics.py -> /diplomski
    return repo_root / "third-party" / "libfpv_core" / name


def compute(inputs: dict, lib_path: Path | None = None) -> dict:
    """Run the C engine on the given inputs dict; return outputs dict.

    `inputs` must contain every field expected by FPVInputs.
    Missing fields raise KeyError with the field name in the message.
    """
    lib_path = lib_path or _default_lib_path()
    lib = load_library(lib_path)

    inp = FPVInputs()
    for name, _ctype in FPVInputs._fields_:
        if name not in inputs:
            raise KeyError(name)
        setattr(inp, name, inputs[name])

    out = FPVOutputs()
    rc = lib.fpv_compute(ctypes.byref(inp), ctypes.byref(out))
    if rc != 0:
        raise ValueError(f"fpv_compute returned error code {rc}")

    return {name: getattr(out, name) for name, _ctype in FPVOutputs._fields_}


def is_viable(outputs: dict) -> bool:
    """Apply the four viability thresholds to a single compute() output dict.

    Returns True iff ALL of:
      - Pel_W > pel_min_w
      - tcell_min_c < Tcell_C < tcell_max_c
      - |residual_W| < residual_max_w
      - eta_ref_degraded > eta_min

    """
    return (
        outputs["Pel_W"] > VIABILITY_CRITERIA["pel_min_w"]
        and VIABILITY_CRITERIA["tcell_min_c"] < outputs["Tcell_C"] < VIABILITY_CRITERIA["tcell_max_c"]
        and abs(outputs["residual_W"]) < VIABILITY_CRITERIA["residual_max_w"]
        and outputs["eta_ref_degraded"] > VIABILITY_CRITERIA["eta_min"]
    )
