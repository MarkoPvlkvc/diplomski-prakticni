"""Dataset generation: LHS over input space -> C engine labeling -> labeled DataFrame.

Each row carries the full FEATURE_COLS input vector, all FPVOutputs fields (for
downstream inspection without re-running the engine), and a binary `viable` label
derived via `physics.is_viable()`.

If the C engine returns a nonzero error code for a sample, that sample is silently
skipped and a new one drawn so the final DataFrame has exactly `n` rows.
"""
import argparse
import json
import sys
from pathlib import Path

import pandas as pd

from fpv_ml.config import FEATURE_COLS, INT_FEATURES
from fpv_ml.physics import FPVOutputs, _default_lib_path, compute, is_viable
from fpv_ml.sampling import latin_hypercube

_OUTPUT_COLS: tuple[str, ...] = tuple(name for name, _ctype in FPVOutputs._fields_)


def generate(n: int, seed: int, lib_path: Path) -> pd.DataFrame:
    """Generate `n` labeled FPV samples.

    Returns a DataFrame with columns: FEATURE_COLS + _OUTPUT_COLS + {"viable"}.
    `lib_path` is the absolute path to libfpv_core.dylib / fpv_core.dll.
    """
    all_cols = list(FEATURE_COLS) + list(_OUTPUT_COLS) + ["viable"]
    if n == 0:
        return pd.DataFrame(columns=all_cols)

    rows: list[dict] = []
    batch = max(n, 16)
    next_seed = seed

    while len(rows) < n:
        samples = latin_hypercube(n=batch, seed=next_seed)
        next_seed += 1  # different LHS draw on the next batch if needed
        for _, sample_row in samples.iterrows():
            if len(rows) >= n:
                break
            # FPVInputs needs every field; FEATURE_COLS excludes `irr_mode`
            # (always 1) and `G_poa_front_Wm2` / `G_poa_back_Wm2` (engine-internal
            # POA override; left at 0 means the engine computes from G_Wm2).
            raw = sample_row.to_dict()
            inputs = {k: int(v) if k in INT_FEATURES else float(v) for k, v in raw.items()}
            inputs["irr_mode"] = 1
            inputs["G_poa_front_Wm2"] = 0.0
            inputs["G_poa_back_Wm2"] = 0.0
            try:
                outputs = compute(inputs, lib_path=lib_path)
            except ValueError:
                continue  # engine error -> skip this draw, keep going
            row = {col: sample_row[col] for col in FEATURE_COLS}
            row.update(outputs)
            row["viable"] = int(is_viable(outputs))
            rows.append(row)

    df = pd.DataFrame(rows, columns=all_cols)
    return df



def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(
        prog="fpv_ml.generate_dataset",
        description="Generate a labeled FPV training dataset.",
    )
    parser.add_argument("--n", type=int, required=True, help="number of samples (>0)")
    parser.add_argument("--seed", type=int, default=42, help="LHS seed")
    parser.add_argument("--out", type=Path, required=True, help="output CSV path")
    parser.add_argument("--lib", type=Path, default=None,
                        help="path to libfpv_core (defaults to bundled binary)")
    parser.add_argument("--chunk", type=int, default=1000,
                        help="emit a progress event every N samples")
    args = parser.parse_args(argv)

    if args.n <= 0:
        parser.error("--n must be positive")

    lib_path = args.lib or _default_lib_path()

    args.out.parent.mkdir(parents=True, exist_ok=True)
    all_chunks: list[pd.DataFrame] = []
    done = 0
    next_seed = args.seed
    while done < args.n:
        this_chunk = min(args.chunk, args.n - done)
        df_chunk = generate(n=this_chunk, seed=next_seed, lib_path=lib_path)
        all_chunks.append(df_chunk)
        done += this_chunk
        next_seed += 1000  # ensure non-overlapping LHS seeds across chunks
        print(json.dumps({"event": "progress", "done": done, "total": args.n}), flush=True)

    df = pd.concat(all_chunks, ignore_index=True)
    df.to_csv(args.out, index=False)
    print(json.dumps({"event": "complete", "path": str(args.out), "rows": len(df)}), flush=True)
    return 0


if __name__ == "__main__":
    sys.exit(main())
