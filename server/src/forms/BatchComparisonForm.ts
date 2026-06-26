import { Value } from "@sinclair/typebox/value";
import { BatchComparisonRequestSchema, type BatchComparisonRequest } from "@shared/schemas";
import { ok, err, type Result } from "../lib/result.js";
import { ServiceError } from "../errors.js";

function parse(payload: unknown): Result<BatchComparisonRequest, ServiceError[]> {
  if (!Value.Check(BatchComparisonRequestSchema, payload)) {
    const errors: ServiceError[] = [];
    for (const e of Value.Errors(BatchComparisonRequestSchema, payload)) {
      const field = e.path ? e.path.slice(1) : undefined;
      errors.push(
        new ServiceError({
          code: "validation_failed",
          message: e.message,
          field,
        }),
      );
    }
    if (errors.length === 0) {
      errors.push(
        new ServiceError({
          code: "validation_failed",
          message: "payload did not match BatchComparisonRequest schema",
        }),
      );
    }
    return err(errors);
  }

  if (payload.mode === "same" && !payload.inputs) {
    return err([
      new ServiceError({
        code: "validation_failed",
        message: "inputs is required when mode is 'same'",
        field: "inputs",
      }),
    ]);
  }

  const result: BatchComparisonRequest = {
    ...payload,
    seed: payload.seed ?? 42,
  };

  return ok(result);
}

export const BatchComparisonForm = { parse };
