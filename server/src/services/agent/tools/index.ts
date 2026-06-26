import type { ServerConfig } from "../../../config.js";
import type { ModelRegistry } from "../../ml/registry.js";
import { createRunSimulationTool } from "./runSimulation.js";
import { createCheckViabilityTool } from "./checkViability.js";
import { createWebSearchTool } from "./webSearch.js";
import { createGeocodeTool } from "./geocode.js";

export interface Tool<TParams = unknown, TResult = unknown> {
  name: string;
  description: string;
  paramsSchema: object;
  execute: (params: TParams) => Promise<TResult>;
}

export function createToolRegistry(deps: {
  config: Pick<ServerConfig, "libfpvCorePath" | "tavilyApiKey" | "nominatimUserAgent">;
  modelRegistry: ModelRegistry;
  fetch?: typeof fetch;
}): Tool[] {
  return [
    createRunSimulationTool({ config: deps.config }),
    createCheckViabilityTool({ registry: deps.modelRegistry }),
    createWebSearchTool({ apiKey: deps.config.tavilyApiKey, fetch: deps.fetch }),
    createGeocodeTool({ userAgent: deps.config.nominatimUserAgent, fetch: deps.fetch }),
  ] as Tool[];
}
