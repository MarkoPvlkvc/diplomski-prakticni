import { Type } from "@sinclair/typebox";
import { Value } from "@sinclair/typebox/value";
import { ModelNameSchema, type ModelName } from "@shared/schemas";
import { ok, err, type Result } from "../lib/result.js";
import { ServiceError } from "../errors.js";

// datasetPath: non-empty, ending in .csv, with no path-traversal segment
// (a path component that is exactly `..`) and no leading `/` (absolute path).
// Note: filenames like `..hidden.csv` or `a..b.csv` are allowed; only
// segments equal to `..` are rejected, which is the actual security check.
const DatasetPathSchema = Type.String({
  minLength: 1,
  pattern: "^(?!/)(?!.*(?:^|/)\\.\\.(?:/|$)).+\\.csv$",
});

const Schema = Type.Object({
  datasetPath: DatasetPathSchema,
  models: Type.Optional(Type.Array(ModelNameSchema, { minItems: 1 })),
  cv: Type.Optional(Type.Integer({ minimum: 2, maximum: 20 })),
  tiny: Type.Optional(Type.Boolean()),
});

export interface TrainParams {
  datasetPath: string;
  models: ModelName[];
  cv: number;
  tiny: boolean;
}

function parse(payload: unknown): Result<TrainParams, ServiceError[]> {
  if (Value.Check(Schema, payload)) {
    return ok({
      datasetPath: payload.datasetPath,
      // Explicit ModelName[] annotation: the default array literal widens to
      // string[] without it, breaking TrainParams.models's narrower type.
      models: payload.models ?? (["lr", "rf", "xgb"] as ModelName[]),
      cv: payload.cv ?? 5,
      tiny: payload.tiny ?? false,
    });
  }
  const errors: ServiceError[] = [];
  for (const e of Value.Errors(Schema, payload)) {
    const field = e.path ? e.path.slice(1) : undefined;
    errors.push(
      new ServiceError({ code: "validation_failed", message: e.message, field }),
    );
  }
  if (errors.length === 0) {
    errors.push(
      new ServiceError({
        code: "validation_failed",
        message: "payload did not match Train schema",
      }),
    );
  }
  return err(errors);
}

export const TrainForm = { parse };
