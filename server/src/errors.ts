export type ServiceErrorCode =
  | "validation_failed"     // input failed form validation -> 422
  | "physics_engine_error"  // libfpv_core returned non-zero -> 500
  | "model_not_found"       // ONNX session not loaded -> 404
  | "model_load_failed"     // ONNX file present but corrupt -> 500
  | "inference_failed"      // session.run rejected -> 500
  | "metrics_unavailable"   // metrics.json missing or malformed -> 404
  | "figure_not_found"      // PNG missing or path traversal -> 404
  | "job_failed"            // Python subprocess crashed or emitted error -> 500
  | "tool_failed"           // tool invocation crashed (in-process) -> 500
  | "external_api_failed"   // Tavily / Nominatim 4xx-5xx or network -> 502
  | "agent_failed"          // pi-agent-core threw during run() -> 500
  | "missing_provider_key"  // OPENROUTER_API_KEY absent at chat-time -> 500
  | "bad_request";          // catch-all 400

export interface ServiceErrorInit {
  code: ServiceErrorCode;
  message: string;
  field?: string;
  cause?: unknown;
}

export class ServiceError extends Error {
  readonly code: ServiceErrorCode;
  readonly field?: string;
  constructor(init: ServiceErrorInit) {
    super(init.message, init.cause ? { cause: init.cause } : undefined);
    this.name = "ServiceError";
    this.code = init.code;
    this.field = init.field;
  }
}

export function httpStatusForErrorCode(code: ServiceErrorCode): number {
  switch (code) {
    case "validation_failed": return 422;
    case "model_not_found":
    case "metrics_unavailable":
    case "figure_not_found":
      return 404;
    case "bad_request": return 400;
    case "external_api_failed": return 502;
    case "physics_engine_error":
    case "model_load_failed":
    case "inference_failed":
    case "job_failed":
    case "tool_failed":
    case "agent_failed":
    case "missing_provider_key":
      return 500;
  }
}
