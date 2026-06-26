import { useMutation } from "@tanstack/react-query";
import type { Static } from "@sinclair/typebox";
import type { BatchComparisonRequestSchema, BatchComparisonResponseSchema } from "@shared/schemas";
import { useAPI } from "@/lib/api";

type BatchComparisonRequest = Static<typeof BatchComparisonRequestSchema>;
type BatchComparisonResponse = Static<typeof BatchComparisonResponseSchema>;

export function useBatchComparison() {
  const api = useAPI();
  const mutation = useMutation<BatchComparisonResponse, Error, BatchComparisonRequest>({
    mutationFn: (body) => api.batchComparison.post(body),
  });

  return {
    mutate: mutation.mutate,
    data: mutation.data,
    isPending: mutation.isPending,
    error: mutation.error,
    reset: mutation.reset,
  };
}
