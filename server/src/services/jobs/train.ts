import path from "node:path";
import fs from "node:fs/promises";
import type { ServerConfig } from "../../config.js";
import { ServiceError } from "../../errors.js";
import { ok, err, type Result } from "../../lib/result.js";
import { spawnLineBuffered, type Spawner } from "../../lib/spawn.js";
import type { ModelName } from "@shared/schemas";
import type { TrainParams } from "../../forms/TrainForm.js";
import type { JobEventEmitter } from "../../lib/events.js";

export interface TrainSuccess {
  metricsPath: string;
  figuresDir: string;
}

export interface TrainService {
  call(
    params: TrainParams,
    emitter: JobEventEmitter,
  ): Promise<Result<TrainSuccess, ServiceError>>;
}

type PipelinePhase = "train" | "plot" | "shap" | "deep_analysis";

interface ParsedEvent {
  event: string;
  data: Record<string, unknown>;
}

function tryParseJsonl(line: string): ParsedEvent | null {
  const trimmed = line.trim();
  if (!trimmed.startsWith("{")) return null;
  let parsed: unknown;
  try { parsed = JSON.parse(trimmed); } catch { return null; }
  if (typeof parsed !== "object" || parsed === null) return null;
  const obj = parsed as { event?: unknown; [k: string]: unknown };
  if (typeof obj.event !== "string") return null;
  const { event, ...data } = obj as { event: string; [k: string]: unknown };
  return { event, data };
}

interface PhaseRunResult {
  metricsPath?: string;
  errorMessage?: string;
  code: number | null;
  stderr: string;
}

async function runPhase(
  phase: PipelinePhase,
  command: string,
  args: string[],
  cwd: string,
  spawner: Spawner,
  emitter: JobEventEmitter,
  onModelReady: (name: ModelName) => void,
): Promise<PhaseRunResult> {
  emitter.event("phase", { phase, state: "start" });
  let metricsPath: string | undefined;
  let errorMessage: string | undefined;
  const handle = spawner(command, args, {
    cwd,
    onStdoutLine(line) {
      const parsed = tryParseJsonl(line);
      if (!parsed) return;
      emitter.event(parsed.event, parsed.data);
      // Registry reload only fires for train.py's model_done events.
      if (phase === "train" && parsed.event === "model_done" && typeof parsed.data.name === "string") {
        onModelReady(parsed.data.name as ModelName);
      }
      if (phase === "train" && parsed.event === "complete" && typeof parsed.data.metrics_path === "string") {
        metricsPath = parsed.data.metrics_path;
      }
      if (parsed.event === "error" && typeof parsed.data.message === "string") {
        errorMessage = parsed.data.message;
      }
    },
  });
  const r = await handle.done;
  emitter.event("phase", { phase, state: "done" });
  return { metricsPath, errorMessage, code: r.code, stderr: r.stderr };
}

export function createTrainService(deps: {
  config: ServerConfig;
  spawner?: Spawner;
  onModelReady: (name: ModelName) => void;
}): TrainService {
  const spawner = deps.spawner ?? spawnLineBuffered;
  const pythonCwd = path.join(deps.config.repoRoot, "python");
  let inFlight = false;

  function emitError(emitter: JobEventEmitter, message: string): ServiceError {
    const e = new ServiceError({ code: "job_failed", message });
    emitter.event("error", { code: e.code, message: e.message });
    return e;
  }

  return {
    async call(params, emitter) {
      if (inFlight) {
        const e = new ServiceError({
          code: "bad_request",
          message: "another train job is already running",
        });
        emitter.event("error", { code: e.code, message: e.message });
        return err(e);
      }
      inFlight = true;
      const datasetAbs = path.join(deps.config.dataDir, params.datasetPath);
      try {
        await fs.access(datasetAbs);
      } catch {
        inFlight = false;
        const e = new ServiceError({
          code: "bad_request",
          message: `dataset not found: ${params.datasetPath}`,
          field: "datasetPath",
        });
        emitter.event("error", { code: e.code, message: e.message });
        return err(e);
      }

      try {
        await fs.mkdir(deps.config.modelsDir, { recursive: true });
        await fs.mkdir(deps.config.figuresDir, { recursive: true });

        const trainArgs = [
          "run", "python", "-m", "fpv_ml.train",
          "--in", datasetAbs,
          "--out", deps.config.modelsDir,
          "--models", params.models.join(","),
          "--cv", String(params.cv),
        ];
        if (params.tiny) trainArgs.push("--tiny");

        const trainRes = await runPhase(
          "train", "uv", trainArgs, pythonCwd, spawner, emitter, deps.onModelReady,
        );
        if (trainRes.code !== 0 || trainRes.errorMessage !== undefined) {
          return err(emitError(emitter,
            trainRes.errorMessage
              ?? `train exited with code ${trainRes.code}${trainRes.stderr ? `: ${trainRes.stderr.slice(0, 200)}` : ""}`,
          ));
        }
        if (trainRes.metricsPath === undefined) {
          return err(emitError(emitter, "train completed without emitting metrics_path"));
        }
        const metricsPath = trainRes.metricsPath;

        const plotArgs = [
          "run", "python", "-m", "fpv_ml.plot_metrics",
          "--in", datasetAbs,
          "--models-dir", deps.config.modelsDir,
          "--metrics-json", metricsPath,
          "--out", deps.config.figuresDir,
        ];
        const plotRes = await runPhase(
          "plot", "uv", plotArgs, pythonCwd, spawner, emitter, deps.onModelReady,
        );
        if (plotRes.code !== 0 || plotRes.errorMessage !== undefined) {
          return err(emitError(emitter,
            plotRes.errorMessage
              ?? `plot_metrics exited with code ${plotRes.code}${plotRes.stderr ? `: ${plotRes.stderr.slice(0, 200)}` : ""}`,
          ));
        }

        const shapArgs = [
          "run", "python", "-m", "fpv_ml.shap_analysis",
          "--in", datasetAbs,
          "--models-dir", deps.config.modelsDir,
          "--out", deps.config.figuresDir,
        ];
        const shapRes = await runPhase(
          "shap", "uv", shapArgs, pythonCwd, spawner, emitter, deps.onModelReady,
        );
        if (shapRes.code !== 0 || shapRes.errorMessage !== undefined) {
          return err(emitError(emitter,
            shapRes.errorMessage
              ?? `shap_analysis exited with code ${shapRes.code}${shapRes.stderr ? `: ${shapRes.stderr.slice(0, 200)}` : ""}`,
          ));
        }

        const deepAnalysisArgs = [
          "run", "python", "-m", "fpv_ml.deep_analysis.run_all",
          "--models-dir", deps.config.modelsDir,
          "--dataset", datasetAbs,
          "--figures-dir", deps.config.figuresDir,
        ];
        const deepAnalysisRes = await runPhase(
          "deep_analysis", "uv", deepAnalysisArgs, pythonCwd, spawner, emitter, deps.onModelReady,
        );
        if (deepAnalysisRes.code !== 0 || deepAnalysisRes.errorMessage !== undefined) {
          return err(emitError(emitter,
            deepAnalysisRes.errorMessage
              ?? `deep_analysis exited with code ${deepAnalysisRes.code}${deepAnalysisRes.stderr ? `: ${deepAnalysisRes.stderr.slice(0, 200)}` : ""}`,
          ));
        }

        emitter.event("pipeline_complete", {
          metricsPath,
          figuresDir: deps.config.figuresDir,
        });
        return ok({ metricsPath, figuresDir: deps.config.figuresDir });
      } finally {
        inFlight = false;
      }
    },
  };
}
