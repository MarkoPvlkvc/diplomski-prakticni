import axios, { type AxiosInstance, type AxiosResponse } from "axios";
import { useMemo } from "react";
import type { Static } from "@sinclair/typebox";
import type {
  FPVInputsSchema,
  SimulationResultSchema,
  PredictionSchema,
  MetricsSchema,
  DatasetListSchema,
  BatchComparisonRequestSchema,
  BatchComparisonResponseSchema,
  TimeCrossoverRequestSchema,
  TimeCrossoverResponseSchema,
  FeatureSweepRequestSchema,
  FeatureSweepResponseSchema,
} from "@shared/schemas";

type FPVInputs = Static<typeof FPVInputsSchema>;
type SimulationResult = Static<typeof SimulationResultSchema>;
type Prediction = Static<typeof PredictionSchema>;
type Metrics = Static<typeof MetricsSchema>;
type DatasetList = Static<typeof DatasetListSchema>;
type BatchComparisonRequest = Static<typeof BatchComparisonRequestSchema>;
type BatchComparisonResponse = Static<typeof BatchComparisonResponseSchema>;
type TimeCrossoverRequest = Static<typeof TimeCrossoverRequestSchema>;
type TimeCrossoverResponse = Static<typeof TimeCrossoverResponseSchema>;
type FeatureSweepRequest = Static<typeof FeatureSweepRequestSchema>;
type FeatureSweepResponse = Static<typeof FeatureSweepResponseSchema>;
type ModelName = "lr" | "rf" | "xgb";

function createInstance(): AxiosInstance {
  const instance = axios.create({
    baseURL: "/api",
    headers: { "Content-Type": "application/json" },
  });
  instance.interceptors.response.use(
    (res: AxiosResponse) => {
      if (res.data && typeof res.data === "object" && "data" in res.data) {
        res.data = res.data.data;
      }
      return res;
    },
    (err) => Promise.reject(err),
  );
  return instance;
}

export function useAPI() {
  return useMemo(() => {
    const http = createInstance();
    return {
      http,
      prediction: {
        post: (body: { model: ModelName; inputs: FPVInputs }) =>
          http.post<Prediction>("/prediction", body).then((r) => r.data),
      },
      simulation: {
        post: (body: FPVInputs) =>
          http.post<SimulationResult>("/simulation", body).then((r) => r.data),
      },
      metrics: {
        get: () => http.get<Metrics>("/metrics").then((r) => r.data),
      },
      figure: {
        url: (name: string) => `/api/figure/${encodeURIComponent(name)}`,
      },
      chat: {
        url: () => "/api/chat",
      },
      datasets: {
        get: () => http.get<DatasetList>("/datasets").then((r) => r.data),
      },
      generateDataset: { url: () => "/api/generate-dataset" },
      train: { url: () => "/api/train" },
      batchComparison: {
        post: (body: BatchComparisonRequest) =>
          http.post<BatchComparisonResponse>("/batch-comparison", body).then((r) => r.data),
      },
      timeCrossover: {
        post: (body: TimeCrossoverRequest) =>
          http.post<TimeCrossoverResponse>("/time-crossover", body).then((r) => r.data),
      },
      featureSweep: {
        post: (body: FeatureSweepRequest) =>
          http.post<FeatureSweepResponse>("/feature-sweep", body).then((r) => r.data),
      },
    };
  }, []);
}

export type API = ReturnType<typeof useAPI>;
