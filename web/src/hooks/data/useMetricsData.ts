import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import type { Static } from "@sinclair/typebox";
import type { MetricsSchema } from "@shared/schemas";
import { useAPI } from "@/lib/api";
import { METRICS_QUERY_KEYS } from "@/lib/constants";

type Metrics = Static<typeof MetricsSchema>;

export function useMetricsData() {
  const api = useAPI();
  const query = useQuery<Metrics>({
    queryKey: METRICS_QUERY_KEYS.latest(),
    queryFn: () => api.metrics.get(),
  });

  return useMemo(
    () => ({
      data: query.data,
      isLoading: query.isLoading,
      isError: query.isError,
      error: query.error,
      refetch: query.refetch,
    }),
    [query.data, query.isLoading, query.isError, query.error, query.refetch],
  );
}
