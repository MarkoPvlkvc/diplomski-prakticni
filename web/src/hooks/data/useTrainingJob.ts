import { useCallback, useReducer, useRef } from "react";
import { toast } from "sonner";
import { useAPI } from "@/lib/api";
import { parseSSE } from "@/lib/utils/sse";
import { jobReducer, initialJobState, type JobState, type JobError } from "@/lib/utils/jobReducer";

export type TrainJobInput = {
  models: Array<"lr" | "rf" | "xgb">;
  datasetPath: string;
  cv?: number;
  tiny?: boolean;
};

export type UseTrainingJob = JobState & {
  start: (input: TrainJobInput) => Promise<void>;
  cancel: () => void;
};

function reportError(err: JobError) {
  toast.error(`Training: ${err.message}`);
}

export function useTrainingJob(): UseTrainingJob {
  const api = useAPI();
  const [state, dispatch] = useReducer(jobReducer, initialJobState);
  const abortRef = useRef<AbortController | null>(null);

  const start = useCallback(
    async (input: TrainJobInput) => {
      abortRef.current?.abort();
      const ac = new AbortController();
      abortRef.current = ac;

      try {
        const res = await fetch(api.train.url(), {
          method: "POST",
          headers: { "Content-Type": "application/json", Accept: "text/event-stream" },
          body: JSON.stringify(input),
          signal: ac.signal,
        });

        if (!res.ok || !res.body) {
          const body = await res.json().catch(() => null);
          const err: JobError = body?.errors?.[0] ?? { code: "bad_request", message: `HTTP ${res.status}` };
          dispatch({ event: "error", data: err });
          reportError(err);
          return;
        }

        for await (const frame of parseSSE(res.body, ac.signal)) {
          dispatch(frame);
          if (frame.event === "error") {
            const raw = (frame.data ?? {}) as Record<string, unknown>;
            reportError({
              code: String(raw.code ?? "unknown_error"),
              message: String(raw.message ?? "Unknown error"),
            });
          }
        }
      } catch (e) {
        if ((e as Error).name !== "AbortError") {
          const err: JobError = { code: "external_api_failed", message: (e as Error).message };
          dispatch({ event: "error", data: err });
          reportError(err);
        }
      }
    },
    [api],
  );

  const cancel = useCallback(() => {
    abortRef.current?.abort();
  }, []);

  return { ...state, start, cancel };
}
