import type { SSEFrame } from "./sse";

export type JobStatus = "idle" | "streaming" | "done" | "error";

export type JobError = { code: string; message: string };

export type ModelStatusEntry = {
  state: "start" | "done";
  metrics?: Record<string, number>;
};

export type PostTrainPhaseKey =
  | "plot_metrics"
  | "shap_analysis"
  | "hyperparam_heatmap"
  | "feature_selection"
  | "class_distribution"
  | "train_test_gap"
  | "time_crossover";

export type PostTrainPhaseState = "pending" | "running" | "done" | "failed";

export type JobState = {
  status: JobStatus;
  lastPhase?: { phase: string; state: "start" | "done" };
  progress?: { done: number; total: number };
  log: string[];
  modelStatus: Record<string, ModelStatusEntry>;
  postTrainPhases: Record<PostTrainPhaseKey, PostTrainPhaseState>;
  completePayload?: unknown;
  error?: JobError;
};

const initialPostTrainPhases: Record<PostTrainPhaseKey, PostTrainPhaseState> = {
  plot_metrics: "pending",
  shap_analysis: "pending",
  hyperparam_heatmap: "pending",
  feature_selection: "pending",
  class_distribution: "pending",
  train_test_gap: "pending",
  time_crossover: "pending",
};

export const initialJobState: JobState = {
  status: "idle",
  log: [],
  modelStatus: {},
  postTrainPhases: { ...initialPostTrainPhases },
};

export const MAX_LOG = 200;

export function jobReducer(state: JobState, frame: SSEFrame): JobState {
  if (typeof frame.data !== "object" || frame.data === null) return state;
  const data = frame.data as Record<string, unknown>;

  switch (frame.event) {
    case "phase": {
      const phase = String(data.phase ?? "");
      const phaseState = data.state === "done" ? "done" : "start";
      const nextPostTrain = { ...state.postTrainPhases };

      if (phase === "plot") {
        nextPostTrain.plot_metrics = phaseState === "done" ? "done" : "running";
      } else if (phase === "shap") {
        nextPostTrain.shap_analysis = phaseState === "done" ? "done" : "running";
      }

      return {
        ...state,
        status: state.status === "error" ? "error" : "streaming",
        lastPhase: { phase, state: phaseState },
        postTrainPhases: nextPostTrain,
      };
    }
    case "phase_start": {
      const module = String(data.module ?? "");
      const nextPostTrain = { ...state.postTrainPhases };
      if (module === "hyperparam_heatmap") {
        nextPostTrain.hyperparam_heatmap = "running";
      } else if (module === "feature_selection") {
        nextPostTrain.feature_selection = "running";
      } else if (module === "class_distribution") {
        nextPostTrain.class_distribution = "running";
      } else if (module === "train_test_gap") {
        nextPostTrain.train_test_gap = "running";
      } else if (module === "time_crossover") {
        nextPostTrain.time_crossover = "running";
      }
      return {
        ...state,
        status: state.status === "error" ? "error" : "streaming",
        postTrainPhases: nextPostTrain,
      };
    }
    case "phase_done": {
      const module = String(data.module ?? "");
      const nextPostTrain = { ...state.postTrainPhases };
      if (module === "hyperparam_heatmap") {
        nextPostTrain.hyperparam_heatmap = "done";
      } else if (module === "feature_selection") {
        nextPostTrain.feature_selection = "done";
      } else if (module === "class_distribution") {
        nextPostTrain.class_distribution = "done";
      } else if (module === "train_test_gap") {
        nextPostTrain.train_test_gap = "done";
      } else if (module === "time_crossover") {
        nextPostTrain.time_crossover = "done";
      }
      return {
        ...state,
        status: state.status === "error" ? "error" : "streaming",
        postTrainPhases: nextPostTrain,
      };
    }
    case "progress": {
      const done = Number(data.done ?? 0);
      const total = Number(data.total ?? 0);
      return {
        ...state,
        status: state.status === "error" ? "error" : "streaming",
        progress: { done, total },
      };
    }
    case "log": {
      const line = String((data as { line?: string }).line ?? "");
      const next = state.log.length >= MAX_LOG ? [...state.log.slice(-(MAX_LOG - 1)), line] : [...state.log, line];
      return { ...state, log: next };
    }
    case "model_start": {
      // Guard: if we're past the train phase, ignore stale model_* events from later phases.
      if (state.lastPhase !== undefined && state.lastPhase.phase !== "train") return state;
      const name = String(data.name ?? "");
      return { ...state, modelStatus: { ...state.modelStatus, [name]: { state: "start" } } };
    }
    case "model_done": {
      if (state.lastPhase !== undefined && state.lastPhase.phase !== "train") return state;
      const name = String(data.name ?? "");
      return {
        ...state,
        modelStatus: {
          ...state.modelStatus,
          [name]: { state: "done", metrics: data.metrics as Record<string, number> | undefined },
        },
      };
    }
    case "complete":
    case "pipeline_complete": {
      return { ...state, status: "done", completePayload: data };
    }
    case "error": {
      const nextPostTrain = { ...state.postTrainPhases };
      for (const k of Object.keys(nextPostTrain) as PostTrainPhaseKey[]) {
        if (nextPostTrain[k] === "running") nextPostTrain[k] = "failed";
      }
      return {
        ...state,
        status: "error",
        postTrainPhases: nextPostTrain,
        error: {
          code: String(data.code ?? "unknown_error"),
          message: String(data.message ?? "Unknown error"),
        },
      };
    }
    default:
      return state;
  }
}
