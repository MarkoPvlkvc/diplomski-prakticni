import { useMutation } from "@tanstack/react-query";
import type { Static } from "@sinclair/typebox";
import type { FeatureSweepRequestSchema, FeatureSweepResponseSchema } from "@shared/schemas";
import { useAPI } from "@/lib/api";

type FeatureSweepRequest = Static<typeof FeatureSweepRequestSchema>;
type FeatureSweepResponse = Static<typeof FeatureSweepResponseSchema>;

export function useFeatureSweep() {
  const api = useAPI();
  const mutation = useMutation<FeatureSweepResponse, Error, FeatureSweepRequest>({
    mutationFn: (body) => api.featureSweep.post(body),
  });

  return {
    mutate: mutation.mutate,
    data: mutation.data,
    isPending: mutation.isPending,
    error: mutation.error,
    reset: mutation.reset,
  };
}
