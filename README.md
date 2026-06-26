# Diplomski: FPV Suitability Assessment

Master's thesis project: a machine-learning surrogate model and interactive web dashboard for assessing the suitability of floating photovoltaic (FPV) panel configurations on the open sea.

- **Title (HR):** Razvoj i evaluacija modela strojnog učenja za procjenu pogodnosti konfiguracije plutajućih fotonaponskih panela
- **Title (EN):** Development and evaluation of a machine-learning model for assessing the suitability of floating photovoltaic panel configurations

## What's in here

A deterministic physics model (compiled C engine) generates a labeled dataset; classifiers (LR / RF / XGBoost) are trained, exported to ONNX, and served from a Node backend alongside the physics engine itself. A React SPA exposes four pages: live formula-vs-ML comparison, dataset + training triggers with streamed progress, model metrics and figures, and an LLM chat agent that can call the physics engine, the ML classifier, web search, and a geocoder as tools.

There is no database. All artifacts (CSV, ONNX, joblib, PNG) live on the filesystem and are gitignored; run `pnpm seed` once to materialize them.

## Architecture

Two long-running dev processes; Python is invoked on demand as CLI batch jobs.

| Path                       | Role                                                                                                                                                                                                              |
| -------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `web/`                     | Vite + React 19 + TanStack Router SPA. Tailwind v4, shadcn/ui, React Query. Croatian UI strings. Port 5173.                                                                                                       |
| `server/`                  | Express + TypeScript (Node 22.19+). Loads `libfpv_core.dylib` via `koffi` FFI; runs ONNX inference via `onnxruntime-node`; hosts the chat agent via `pi-agent-core` + `pi-ai` (OpenRouter by default). Port 3000. |
| `python/`                  | uv-managed CLI scripts: dataset generation (LHS sampling), training (sklearn / xgboost), ONNX export, plotting, SHAP analysis. Never runs as a server.                                                            |
| `shared/`                  | TypeBox schemas (`FPVInputs`, `FPVOutputs`, `Prediction`, response envelope). Imported by `web/` and `server/` via `@shared/*` path aliases.                                                                      |
| `third-party/libfpv_core/` | Frozen compiled C physics engine (`.dylib` on macOS, `.dll` on Windows). Source of truth for the deterministic suitability formula.                                                                               |

## Prerequisites

- **Node** >= 22.19 (`engines` enforced in `package.json`)
- **pnpm** (corepack-enabled is fine: `corepack enable && corepack prepare pnpm@latest --activate`)
- **Python** >= 3.11
- **uv**: Python package manager (`brew install uv` or see [astral.sh/uv](https://docs.astral.sh/uv/))
- **`libfpv_core` binary**: Place `libfpv_core.dylib` (macOS) or `fpv_core.dll` (Windows) into `third-party/libfpv_core/`.

## Setup

```bash
# 1. Install JS + Python dependencies (web/, server/, shared/, then uv sync in python/)
pnpm bootstrap

# 2. Configure environment
cp .env.example .env
# then edit .env and fill in OPENROUTER_API_KEY and TAVILY_API_KEY

# 3. Seed: generate dataset, train models, plot metrics, SHAP, deep_analysis
pnpm seed
```

`pnpm seed` runs the full Python pipeline end-to-end and writes to `data/`, `models/`, and `figures/`. Expect a few minutes depending on dataset size (defaults to 10 000 samples).

Override defaults via flags (all optional):

```bash
pnpm seed --n 100000                    # bigger dataset
pnpm seed --n 50000 --seed 7 --cv 3     # custom seed + fewer CV folds
pnpm seed --models lr,xgb --tiny        # subset of models, fast training mode
```

Available flags: `--n`, `--seed`, `--chunk` (dataset gen); `--cv`, `--random-state`, `--models`, `--tiny` (training); `--data-out`, `--models-dir`, `--figures-dir` (path overrides). See `scripts/seed.mjs`.

### Required environment variables

`.env.example` lists everything; the minimum to run the chat page is:

| Variable             | Purpose                                                           |
| -------------------- | ----------------------------------------------------------------- |
| `OPENROUTER_API_KEY` | LLM provider for `/api/chat`                                      |
| `LLM_DEFAULT_MODEL`  | OpenRouter model id (default: `deepseek/deepseek-v4-flash`)       |
| `TAVILY_API_KEY`     | `web_search` tool for the chat agent                              |
| `PORT`               | Server port (default: 3000)                                       |
| `LIBFPV_CORE_PATH`   | Override if the C binary lives outside `third-party/libfpv_core/` |

The remaining `DATA_DIR` / `MODELS_DIR` / `FIGURES_DIR` knobs default to the matching folders at repo root and rarely need to change.

## Run

Two terminals:

```bash
# terminal 1: backend (Express, port 3000)
pnpm dev:server

# terminal 2: frontend (Vite, port 5173)
pnpm dev:web
```

Open <http://localhost:5173>. The four pages are:

- `/comparison`: live FPV form, side-by-side formula vs ML prediction with timing
- `/data`: trigger dataset regeneration and model retraining; progress streamed via SSE
- `/metrics`: per-model metrics table and paper-identical figures
- `/chat`: LLM agent with `run_simulation`, `check_viability`, `web_search`, `geocode` tools

## Documentation

See `docs/thesis-description.md` for the official Croatian thesis task (zadatak).

## Out of scope

- Authentication, multi-user, persistent sessions across reloads
- Database (filesystem-only artifacts)
- Cloud deployment, Docker (defense runs locally)
- Bilingual UI (single locale: Croatian)

## GitHub repo link

https://github.com/MarkoPvlkvc/diplomski-prakticni
