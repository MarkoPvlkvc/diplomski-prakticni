// NOTE: pi-ai reads OPENROUTER_API_KEY from process.env at request time; getModel
// takes no apiKey parameter. The apiKey arg to createChatModel is a fail-fast
// startup check only; it is NOT threaded into getModel.
import { getModel } from "@earendil-works/pi-ai";
import type { Model, Api } from "@earendil-works/pi-ai";
import { ServiceError } from "../../errors.js";

export type ChatModel = Model<Api>;

export function createChatModel(opts: {
  apiKey: string;
  model: string;
}): ChatModel {
  if (!opts.apiKey) {
    throw new ServiceError({
      code: "missing_provider_key",
      message:
        "OPENROUTER_API_KEY is required for chat (read from process.env at request time by pi-ai)",
    });
  }
  if (!opts.model) {
    throw new ServiceError({
      code: "missing_provider_key",
      message: "LLM_DEFAULT_MODEL is required for chat",
    });
  }
  // getModel's second parameter is constrained to known model IDs at compile
  // time, but at runtime it's a plain map lookup; casting is safe here.
  const handle = getModel(
    "openrouter",
    opts.model as Parameters<
      typeof getModel<"openrouter", "deepseek/deepseek-v4-flash">
    >[1],
  ) as ChatModel | undefined;
  if (!handle) {
    throw new ServiceError({
      code: "missing_provider_key",
      message: `Model "${opts.model}" is not registered under the openrouter provider`,
    });
  }
  return handle;
}
