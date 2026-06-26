export const ROUTES = {
  comparison: "/comparison",
  data: "/data",
  metrics: "/metrics",
  chat: "/chat",
} as const;

export const STORAGE_KEYS = {
  sessionId: "fpv:chat-session-id",
  activeModel: "fpv:active-model",
  persona: "fpv:chat-persona",
} as const;

export const PREDICTION_QUERY_KEYS = {
  all: ["prediction"] as const,
  byInput: (model: string, hash: string) => ["prediction", model, hash] as const,
};

export const SIMULATION_QUERY_KEYS = {
  all: ["simulation"] as const,
  byInput: (hash: string) => ["simulation", hash] as const,
};

export const METRICS_QUERY_KEYS = {
  all: ["metrics"] as const,
  latest: () => ["metrics", "latest"] as const,
};

export const FIGURE_QUERY_KEYS = {
  all: ["figure"] as const,
  byName: (name: string) => ["figure", name] as const,
};

export const DATASET_QUERY_KEYS = {
  all: ["datasets"] as const,
  list: () => ["datasets", "list"] as const,
};
