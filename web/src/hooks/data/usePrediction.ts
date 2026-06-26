import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import type { Static } from "@sinclair/typebox";
import type { FPVInputsSchema, PredictionSchema } from "@shared/schemas";
import { useAPI } from "@/lib/api";
import { PREDICTION_QUERY_KEYS } from "@/lib/constants";

type FPVInputs = Static<typeof FPVInputsSchema>;
type Prediction = Static<typeof PredictionSchema>;
type ModelName = "lr" | "rf" | "xgb";

function hashInputs(inputs: FPVInputs): string {
  return JSON.stringify(inputs);
}

export function usePrediction(args: { model: ModelName; inputs: FPVInputs | null }) {
  const api = useAPI();
  const query = useQuery<Prediction>({
    queryKey: args.inputs
      ? PREDICTION_QUERY_KEYS.byInput(args.model, hashInputs(args.inputs))
      : PREDICTION_QUERY_KEYS.all,
    queryFn: () => api.prediction.post({ model: args.model, inputs: args.inputs! }),
    enabled: args.inputs !== null,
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
