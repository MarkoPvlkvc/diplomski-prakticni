import { Value } from "@sinclair/typebox/value";
import {
  TimeCrossoverRequestSchema,
  type TimeCrossoverRequest,
} from "@shared/schemas";
import { ok, err, type Result } from "../lib/result.js";
import { ServiceError } from "../errors.js";

function parse(payload: unknown): Result<TimeCrossoverRequest, ServiceError[]> {
  if (!Value.Check(TimeCrossoverRequestSchema, payload)) {
    const errors: ServiceError[] = [];
    for (const e of Value.Errors(TimeCrossoverRequestSchema, payload)) {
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
          message: "payload did not match TimeCrossoverRequest schema",
        }),
      );
    }
    return err(errors);
  }
  return ok(payload);
}

export const TimeCrossoverForm = { parse };
