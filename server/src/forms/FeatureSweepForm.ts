import { Value } from "@sinclair/typebox/value";
import {
  FeatureSweepRequestSchema,
  FPVInputsSchema,
  type FeatureSweepRequest,
} from "@shared/schemas";
import { ok, err, type Result } from "../lib/result.js";
import { ServiceError } from "../errors.js";

function parse(payload: unknown): Result<FeatureSweepRequest, ServiceError[]> {
  if (!Value.Check(FeatureSweepRequestSchema, payload)) {
    const errors: ServiceError[] = [];
    for (const e of Value.Errors(FeatureSweepRequestSchema, payload)) {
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
          message: "payload did not match FeatureSweepRequest schema",
        }),
      );
    }
    return err(errors);
  }

  const req = payload as FeatureSweepRequest;

  if (!(req.feature in FPVInputsSchema.properties)) {
    return err([
      new ServiceError({
        code: "validation_failed",
        message: "Nepoznato polje",
        field: "feature",
      }),
    ]);
  }

  if (req.min >= req.max) {
    return err([
      new ServiceError({
        code: "validation_failed",
        message: "max mora biti veći od min",
        field: "max",
      }),
    ]);
  }

  return ok(req);
}

export const FeatureSweepForm = { parse };
