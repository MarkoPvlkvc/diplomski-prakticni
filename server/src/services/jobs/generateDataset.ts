import path from "node:path";
import fs from "node:fs/promises";
import type { ServerConfig } from "../../config.js";
import { ServiceError } from "../../errors.js";
import { ok, err, type Result } from "../../lib/result.js";
import { spawnLineBuffered, type Spawner } from "../../lib/spawn.js";
import type { GenerateDatasetParams } from "../../forms/GenerateDatasetForm.js";
import type { JobEventEmitter } from "../../lib/events.js";

export interface GenerateDatasetSuccess {
  path: string;
  rows: number;
}

export interface GenerateDatasetService {
  call(
    params: GenerateDatasetParams,
    emitter: JobEventEmitter,
  ): Promise<Result<GenerateDatasetSuccess, ServiceError>>;
}

function timestamp(): string {
  // e.g. 2026-05-24T143022Z, date-readable + filename-safe.
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, "0");
  return (
    `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}` +
    `T${pad(d.getUTCHours())}${pad(d.getUTCMinutes())}${pad(d.getUTCSeconds())}Z`
  );
}

export function createGenerateDatasetService(deps: {
  config: ServerConfig;
  spawner?: Spawner;
}): GenerateDatasetService {
  const spawner = deps.spawner ?? spawnLineBuffered;
  let inFlight = false;

  return {
    async call(params, emitter) {
      if (inFlight) {
        const e = new ServiceError({
          code: "bad_request",
          message: "another generate-dataset job is already running",
        });
        emitter.event("error", { code: e.code, message: e.message });
        return err(e);
      }
      inFlight = true;
      try {
        const outPath = path.join(
          deps.config.dataDir,
          `fpv_n${params.n}_seed${params.seed}_${timestamp()}.csv`,
        );

        const argv = [
          "run",
          "python",
          "-m",
          "fpv_ml.generate_dataset",
          "--n",
          String(params.n),
          "--seed",
          String(params.seed),
          "--out",
          outPath,
          "--chunk",
          String(params.chunk),
        ];

        let pythonErrorMessage: string | undefined;
        let rows = 0;

        // Spawn first (synchronous) so the handle's done-promise is set up
        // before we do any async I/O. This ensures concurrent callers get the
        // correct inFlight guard regardless of fs.mkdir scheduling.
        const handle = spawner("uv", argv, {
          cwd: path.join(deps.config.repoRoot, "python"),
          onStdoutLine(line) {
            const trimmed = line.trim();
            if (!trimmed.startsWith("{")) return; // skip non-JSON noise
            let parsed: unknown;
            try {
              parsed = JSON.parse(trimmed);
            } catch {
              return;
            }
            if (typeof parsed !== "object" || parsed === null) return;
            const obj = parsed as { event?: string; [k: string]: unknown };
            if (typeof obj.event !== "string") return;
            const { event, ...data } = obj as { event: string; [k: string]: unknown };
            if (event === "error" && typeof data.message === "string") {
              pythonErrorMessage = data.message;
            }
            if (event === "complete" && typeof data.rows === "number") {
              rows = data.rows;
            }
            // Override path with one relative to dataDir so it round-trips
            // through TrainForm (which rejects absolute paths and joins with
            // dataDir on its side).
            if (event === "complete") {
              const relPath = path.relative(deps.config.dataDir, outPath);
              emitter.event(event, { ...data, path: relPath });
            } else {
              emitter.event(event, data);
            }
          },
        });

        const [result] = await Promise.all([
          handle.done,
          fs.mkdir(deps.config.dataDir, { recursive: true }),
        ]);
        if (result.code !== 0 || pythonErrorMessage !== undefined) {
          const message =
            pythonErrorMessage ??
            `generate_dataset exited with code ${result.code}${result.stderr ? `: ${result.stderr.slice(0, 200)}` : ""}`;
          const e = new ServiceError({ code: "job_failed", message });
          emitter.event("error", { code: e.code, message: e.message });
          return err(e);
        }
        return ok({ path: path.relative(deps.config.dataDir, outPath), rows });
      } finally {
        inFlight = false;
      }
    },
  };
}
