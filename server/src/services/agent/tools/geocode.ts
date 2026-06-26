import { Type, type Static } from "@sinclair/typebox";
import { Value } from "@sinclair/typebox/value";
import type { Tool } from "./index.js";

const ParamsSchema = Type.Object({
  q: Type.String({ minLength: 1 }),
});
type Params = Static<typeof ParamsSchema>;

interface NominatimHit {
  lat?: string;
  lon?: string;
  display_name?: string;
}

export interface GeocodeResult {
  lat: number;
  lon: number;
  displayName: string;
}

export type GeocodeOutput =
  | GeocodeResult
  | { result: null }
  | { error: string; message: string };

export function createGeocodeTool(deps: {
  userAgent: string;
  fetch?: typeof fetch;
}): Tool<Params, GeocodeOutput> {
  const fetchFn = deps.fetch ?? fetch;
  return {
    name: "geocode",
    description:
      "Resolve a place name to (latitude, longitude) via OpenStreetMap Nominatim. Returns { lat, lon, displayName } or { result: null } if no match. Use when the user names a location and you need coordinates.",
    paramsSchema: JSON.parse(JSON.stringify(ParamsSchema)),
    async execute(params) {
      if (!Value.Check(ParamsSchema, params)) {
        return { error: "validation_failed", message: "q must be a non-empty string" };
      }
      const url = new URL("https://nominatim.openstreetmap.org/search");
      url.searchParams.set("q", params.q);
      url.searchParams.set("format", "json");
      url.searchParams.set("limit", "1");
      try {
        const resp = await fetchFn(url.toString(), {
          headers: { "User-Agent": deps.userAgent },
        });
        if (!resp.ok) {
          return { error: "external_api_failed", message: `Nominatim HTTP ${resp.status}` };
        }
        const hits = (await resp.json()) as NominatimHit[];
        const first = hits[0];
        if (!first || !first.lat || !first.lon) return { result: null };
        return {
          lat: Number(first.lat),
          lon: Number(first.lon),
          displayName: first.display_name ?? "",
        };
      } catch (e) {
        return {
          error: "external_api_failed",
          message: e instanceof Error ? e.message : String(e),
        };
      }
    },
  };
}
