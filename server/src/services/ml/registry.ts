import path from "node:path";
import fs from "node:fs/promises";
import type { ModelName } from "@shared/schemas";
import { ServiceError } from "../../errors.js";
import { ok, err, type Result } from "../../lib/result.js";
import { createSession, type OnnxSession } from "./onnxRuntime.js";

export interface ModelRegistry {
  get(name: ModelName): Promise<Result<OnnxSession, ServiceError>>;
  reload(name: ModelName): void;
}

export function createModelRegistry(opts: {
  modelsDir: string;
}): ModelRegistry {
  const sessions = new Map<ModelName, OnnxSession>();
  const inflight = new Map<ModelName, Promise<Result<OnnxSession, ServiceError>>>();

  async function load(name: ModelName): Promise<Result<OnnxSession, ServiceError>> {
    const file = path.join(opts.modelsDir, `${name}.onnx`);
    try {
      await fs.access(file);
    } catch {
      return err(new ServiceError({
        code: "model_not_found",
        message: `ONNX file not found for model '${name}' at ${file}`,
      }));
    }
    try {
      const session = await createSession(file);
      sessions.set(name, session);
      return ok(session);
    } catch (e) {
      return err(new ServiceError({
        code: "model_load_failed",
        message: `failed to load ONNX session for '${name}'`,
        cause: e,
      }));
    }
  }

  return {
    async get(name) {
      const cached = sessions.get(name);
      if (cached) return ok(cached);

      const pending = inflight.get(name);
      if (pending) return pending;

      const promise = load(name).finally(() => inflight.delete(name));
      inflight.set(name, promise);
      return promise;
    },
    reload(name) {
      sessions.delete(name);
      inflight.delete(name);
    },
  };
}
