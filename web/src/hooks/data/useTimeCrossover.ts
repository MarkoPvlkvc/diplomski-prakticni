import { useMutation } from "@tanstack/react-query";
import type { Static } from "@sinclair/typebox";
import type { TimeCrossoverRequestSchema, TimeCrossoverResponseSchema } from "@shared/schemas";
import { useAPI } from "@/lib/api";

type TimeCrossoverRequest = Static<typeof TimeCrossoverRequestSchema>;
type TimeCrossoverResponse = Static<typeof TimeCrossoverResponseSchema>;

export function useTimeCrossover() {
  const api = useAPI();
  const mutation = useMutation<TimeCrossoverResponse, Error, TimeCrossoverRequest>({
    mutationFn: (body) => api.timeCrossover.post(body),
  });

  return {
    mutate: mutation.mutate,
    data: mutation.data,
    isPending: mutation.isPending,
    error: mutation.error,
    reset: mutation.reset,
  };
}
