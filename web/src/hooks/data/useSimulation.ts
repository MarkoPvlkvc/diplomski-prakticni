import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import type { Static } from "@sinclair/typebox";
import type { FPVInputsSchema, SimulationResultSchema } from "@shared/schemas";
import { useAPI } from "@/lib/api";
import { SIMULATION_QUERY_KEYS } from "@/lib/constants";

type FPVInputs = Static<typeof FPVInputsSchema>;
type SimulationResult = Static<typeof SimulationResultSchema>;

function hashInputs(inputs: FPVInputs): string {
  return JSON.stringify(inputs);
}

export function useSimulation(inputs: FPVInputs | null) {
  const api = useAPI();
  const query = useQuery<SimulationResult>({
    queryKey: inputs
      ? SIMULATION_QUERY_KEYS.byInput(hashInputs(inputs))
      : SIMULATION_QUERY_KEYS.all,
    queryFn: () => api.simulation.post(inputs!),
    enabled: inputs !== null,
  });

  return useMemo(
    () => ({
      data: query.data,
      isLoading: query.isLoading,
      isFetching: query.isFetching,
      isError: query.isError,
      error: query.error,
    }),
    [query.data, query.isLoading, query.isFetching, query.isError, query.error],
  );
}
