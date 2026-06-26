# libfpv_core

Frozen compiled C physics engine implementing the FPV energy-balance and suitability formula.

- `libfpv_core.dylib`: macOS shared library
- `fpv_core.dll`: Windows DLL

## Rebuilding

The C source (`fpv_core.c`, `fpv_core.h`) is kept separately. If the engine needs to be rebuilt, compile it and re-copy the resulting binary here.

## Loaded by

- **Python:** `python/fpv_ml/physics.py` via `ctypes`
- **Node server:** `server/src/services/physics/ffi.ts` via `koffi`

Both languages load the same binary, so there is one source of physics truth.

## Function exposed

`fpv_compute(FPVInputs* in, FPVOutputs* out)`. See `python/fpv_ml/physics.py` for the struct layouts.
