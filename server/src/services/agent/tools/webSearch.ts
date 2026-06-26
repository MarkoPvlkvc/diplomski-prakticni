import { Type, type Static } from "@sinclair/typebox";
import { Value } from "@sinclair/typebox/value";
import type { Tool } from "./index.js";

const ParamsSchema = Type.Object({
  query: Type.String({ minLength: 1 }),
  max_results: Type.Optional(Type.Integer({ minimum: 1, maximum: 20 })),
});
type Params = Static<typeof ParamsSchema>;

interface TavilyResultRaw { title?: string; url?: string; content?: string }
interface TavilyResponse { results?: TavilyResultRaw[] }

export interface WebSearchResult {
  title: string;
  url: string;
  snippet: string;
}

export type WebSearchOutput =
  | { results: WebSearchResult[] }
  | { error: string; message: string };

export function createWebSearchTool(deps: {
  apiKey: string | undefined;
  fetch?: typeof fetch;
}): Tool<Params, WebSearchOutput> {
  const fetchFn = deps.fetch ?? fetch;
  return {
    name: "web_search",
    description:
      "Search the web via Tavily and return the top results with title, URL, and snippet. Use for recent events, real locations, equipment specs, or any fact outside the simulation domain.",
    paramsSchema: JSON.parse(JSON.stringify(ParamsSchema)),
    async execute(params) {
      if (!Value.Check(ParamsSchema, params)) {
        return { error: "validation_failed", message: "query must be a non-empty string" };
      }
      if (!deps.apiKey) {
        return { error: "missing_provider_key", message: "TAVILY_API_KEY not set" };
      }
      const body = {
        api_key: deps.apiKey,
        query: params.query,
        max_results: params.max_results ?? 5,
      };
      try {
        const resp = await fetchFn("https://api.tavily.com/search", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        });
        if (!resp.ok) {
          return {
            error: "external_api_failed",
            message: `Tavily returned HTTP ${resp.status}`,
          };
        }
        const json = (await resp.json()) as TavilyResponse;
        const results = (json.results ?? []).map((r) => ({
          title: r.title ?? "",
          url: r.url ?? "",
          snippet: r.content ?? "",
        }));
        return { results };
      } catch (e) {
        return {
          error: "external_api_failed",
          message: e instanceof Error ? e.message : String(e),
        };
      }
    },
  };
}
