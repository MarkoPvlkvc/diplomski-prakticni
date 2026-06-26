import path from "node:path";
import { fileURLToPath } from "node:url";

export interface ServerConfig {
  port: number;
  nodeEnv: "development" | "production" | "test";
  repoRoot: string;
  dataDir: string;
  modelsDir: string;
  figuresDir: string;
  libfpvCorePath: string;
  openrouterApiKey?: string;
  llmDefaultModel?: string;
  tavilyApiKey?: string;
  nominatimUserAgent: string;
}

const REPO_ROOT_DEFAULT = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "..",
  "..",
);

export function loadConfig(opts: {
  env?: NodeJS.ProcessEnv;
  repoRoot?: string;
} = {}): ServerConfig {
  const env = opts.env ?? process.env;
  const repoRoot = opts.repoRoot ?? REPO_ROOT_DEFAULT;

  const resolve = (rel: string | undefined, fallback: string) =>
    path.resolve(repoRoot, rel ?? fallback);

  const defaultLibName =
    process.platform === "win32"
      ? "third-party/libfpv_core/fpv_core.dll"
      : "third-party/libfpv_core/libfpv_core.dylib";

  return {
    port: Number(env.PORT ?? 3000),
    nodeEnv: (env.NODE_ENV as ServerConfig["nodeEnv"]) ?? "development",
    repoRoot,
    dataDir: resolve(env.DATA_DIR, "data"),
    modelsDir: resolve(env.MODELS_DIR, "models"),
    figuresDir: resolve(env.FIGURES_DIR, "figures"),
    libfpvCorePath: resolve(env.LIBFPV_CORE_PATH, defaultLibName),
    openrouterApiKey: env.OPENROUTER_API_KEY,
    llmDefaultModel: env.LLM_DEFAULT_MODEL,
    tavilyApiKey: env.TAVILY_API_KEY,
    nominatimUserAgent:
      env.NOMINATIM_USER_AGENT ??
      "diplomski-fpv/0.1",
  };
}
