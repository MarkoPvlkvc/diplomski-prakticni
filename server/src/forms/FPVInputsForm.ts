import { Value } from "@sinclair/typebox/value";
import { FPVInputsSchema, type FPVInputs } from "@shared/schemas";
import { ok, err, type Result } from "../lib/result.js";
import { ServiceError } from "../errors.js";

function parse(payload: unknown): Result<FPVInputs, ServiceError[]> {
  if (Value.Check(FPVInputsSchema, payload)) {
    return ok(payload);
  }
  const errors: ServiceError[] = [];
  for (const e of Value.Errors(FPVInputsSchema, payload)) {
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
        message: "payload did not match FPVInputs schema",
      }),
    );
  }
  return err(errors);
}

export const FPVInputsForm = { parse };
