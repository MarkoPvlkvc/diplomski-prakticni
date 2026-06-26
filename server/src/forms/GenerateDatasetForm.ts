import { Type, type Static } from "@sinclair/typebox";
import { Value } from "@sinclair/typebox/value";
import { ok, err, type Result } from "../lib/result.js";
import { ServiceError } from "../errors.js";

// Sanity ceiling for `n`: 10M is well beyond any legitimate frontend request.
// The cap exists to prevent typos and crafted DoS, not to enforce a precise size budget.
const N_MAX = 10_000_000;

const Schema = Type.Object({
  n: Type.Integer({ minimum: 1, maximum: N_MAX }),
  seed: Type.Integer(),
  chunk: Type.Optional(Type.Integer({ minimum: 1, maximum: N_MAX })),
});

export type GenerateDatasetParams = Required<Static<typeof Schema>>;

function parse(payload: unknown): Result<GenerateDatasetParams, ServiceError[]> {
  if (Value.Check(Schema, payload)) {
    return ok({
      n: payload.n,
      seed: payload.seed,
      chunk: payload.chunk ?? 1000,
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
        message: "payload did not match GenerateDataset schema",
      }),
    );
  }
  return err(errors);
}

export const GenerateDatasetForm = { parse };
