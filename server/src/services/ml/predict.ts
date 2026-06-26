import { performance } from "node:perf_hooks";
import { Tensor } from "onnxruntime-node";
import type { FPVInputs, ModelName, Prediction } from "@shared/schemas";
import { FEATURE_COLS } from "@shared/featureCols";
import { ServiceError } from "../../errors.js";
import { ok, err, isErr, type Result } from "../../lib/result.js";
import type { ModelRegistry } from "./registry.js";
import type { OnnxSession } from "./onnxRuntime.js";

function inputVector(inputs: FPVInputs): Float32Array {
  const arr = new Float32Array(FEATURE_COLS.length);
  for (let i = 0; i < FEATURE_COLS.length; i++) {
    const key = FEATURE_COLS[i] as keyof FPVInputs;
    arr[i] = Number(inputs[key]);
  }
  return arr;
}

function extractPrediction(
  session: OnnxSession,
  results: Record<string, Tensor>,
): { label: 0 | 1; probability: number } {
  // Convention from skl2onnx / onnxmltools: outputs are [label, probabilities].
  // Names vary by converter ("label" / "output_label", "probabilities" / "output_probability").
  const [labelName, probName] = session.outputNames as [string, string];
  const labelTensor = results[labelName];
  const probTensor = results[probName];
  if (!labelTensor || !probTensor) {
    throw new ServiceError({
      code: "inference_failed",
      message: `ONNX session returned unexpected output names: ${session.outputNames.join(", ")}`,
    });
  }
  const labelRaw = labelTensor.data as BigInt64Array | Int32Array | Float32Array;
  const label = Number(labelRaw[0]) === 1 ? 1 : 0;
  if (probTensor.type !== "float32") {
    throw new ServiceError({
      code: "inference_failed",
      message: `expected probabilities tensor of type 'float32', got '${probTensor.type}' (model export may have zipmap=True)`,
    });
  }
  const probs = probTensor.data as Float32Array;
  // Shape is [1, 2]; index 1 = P(class=1).
  const probability = probs.length >= 2 ? probs[1]! : probs[0]!;
  return { label, probability };
}

async function call(
  modelName: ModelName,
  inputs: FPVInputs,
  registry: ModelRegistry,
): Promise<Result<Prediction, ServiceError>> {
  const session = await registry.get(modelName);
  if (isErr(session)) return err(session.error);

  try {
    const inputName = session.value.inputNames[0]!;
    const tensor = new Tensor("float32", inputVector(inputs), [1, FEATURE_COLS.length]);
    const start = performance.now();
    const results = await session.value.run({ [inputName]: tensor });
    const ms = performance.now() - start;
    const { label, probability } = extractPrediction(session.value, results);
    return ok({ label, probability, activeModel: modelName, ms });
  } catch (e) {
    if (e instanceof ServiceError) return err(e);
    return err(
      new ServiceError({
        code: "inference_failed",
        message: e instanceof Error ? e.message : String(e),
        cause: e,
      }),
    );
  }
}

async function callBatch(
  modelName: ModelName,
  inputs: FPVInputs[],
  registry: ModelRegistry,
): Promise<Result<{
  labels: (0 | 1)[];
  probabilities: number[];
  totalMs: number;
}, ServiceError>> {
  const session = await registry.get(modelName);
  if (isErr(session)) return err(session.error);

  const N = inputs.length;
  const cols = FEATURE_COLS.length;
  const flat = new Float32Array(N * cols);
  for (let i = 0; i < N; i++) {
    flat.set(inputVector(inputs[i]!), i * cols);
  }

  try {
    const inputName = session.value.inputNames[0]!;
    const tensor = new Tensor("float32", flat, [N, cols]);
    const start = performance.now();
    const results = await session.value.run({ [inputName]: tensor });
    const totalMs = performance.now() - start;

    const [labelName, probName] = session.value.outputNames as [string, string];
    const labelTensor = results[labelName];
    const probTensor = results[probName];
    if (!labelTensor || !probTensor) {
      return err(new ServiceError({
        code: "inference_failed",
        message: `ONNX session returned unexpected output names: ${session.value.outputNames.join(", ")}`,
      }));
    }
    if (labelTensor.dims[0] !== N || probTensor.dims[0] !== N) {
      return err(new ServiceError({
        code: "inference_failed",
        message: `ONNX batch output shape mismatch: expected ${N} rows, got label=${labelTensor.dims[0]} prob=${probTensor.dims[0]}`,
      }));
    }
    if (probTensor.type !== "float32") {
      return err(new ServiceError({
        code: "inference_failed",
        message: `expected probabilities tensor of type 'float32', got '${probTensor.type}' (model export may have zipmap=True)`,
      }));
    }

    const labelRaw = labelTensor.data as BigInt64Array | Int32Array | Float32Array;
    const probs = probTensor.data as Float32Array;
    const labels: (0 | 1)[] = [];
    const probabilities: number[] = [];
    for (let i = 0; i < N; i++) {
      labels.push(Number(labelRaw[i]) === 1 ? 1 : 0);
      // Shape is [N, 2]; index i*2+1 = P(class=1) for row i.
      probabilities.push(probs[i * 2 + 1]!);
    }

    return ok({ labels, probabilities, totalMs });
  } catch (e) {
    if (e instanceof ServiceError) return err(e);
    return err(new ServiceError({
      code: "inference_failed",
      message: e instanceof Error ? e.message : String(e),
      cause: e,
    }));
  }
}

export const predict = { call, callBatch };
