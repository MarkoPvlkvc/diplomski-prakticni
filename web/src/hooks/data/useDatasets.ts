import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import type { Static } from "@sinclair/typebox";
import type { DatasetListSchema } from "@shared/schemas";
import { useAPI } from "@/lib/api";
import { DATASET_QUERY_KEYS } from "@/lib/constants";

type DatasetList = Static<typeof DatasetListSchema>;

export function useDatasets() {
  const api = useAPI();
  const query = useQuery<DatasetList>({
    queryKey: DATASET_QUERY_KEYS.list(),
    queryFn: () => api.datasets.get(),
  });

  return useMemo(
    () => ({
      data: query.data,
      isLoading: query.isLoading,
      isError: query.isError,
    }),
    [query.data, query.isLoading, query.isError],
  );
}
