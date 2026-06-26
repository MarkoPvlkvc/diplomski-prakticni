import { spawn } from "node:child_process";

export interface SpawnOptions {
  cwd?: string;
  env?: NodeJS.ProcessEnv;
  onStdoutLine: (line: string) => void;
  onStderrChunk?: (chunk: string) => void;
  signal?: AbortSignal;
}

export interface SpawnResult {
  code: number | null;
  signal: NodeJS.Signals | null;
  stderr: string;
}

export interface SpawnHandle {
  done: Promise<SpawnResult>;
  kill: (signal?: NodeJS.Signals) => void;
}

export type Spawner = (
  command: string,
  args: string[],
  opts: SpawnOptions,
) => SpawnHandle;

export const spawnLineBuffered: Spawner = (command, args, opts) => {
  const child = spawn(command, args, {
    cwd: opts.cwd,
    env: opts.env,
    stdio: ["ignore", "pipe", "pipe"],
  });

  if (!child.stdout || !child.stderr) {
    throw new Error("spawnLineBuffered: stdout/stderr streams not piped (check stdio config)");
  }

  let buffer = "";
  let stderr = "";

  child.stdout.setEncoding("utf8");
  child.stdout.on("data", (chunk: string) => {
    buffer += chunk;
    let nl = buffer.indexOf("\n");
    while (nl !== -1) {
      const line = buffer.slice(0, nl);
      buffer = buffer.slice(nl + 1);
      opts.onStdoutLine(line);
      nl = buffer.indexOf("\n");
    }
  });
  child.stderr.setEncoding("utf8");
  child.stderr.on("data", (chunk: string) => {
    stderr += chunk;
    opts.onStderrChunk?.(chunk);
  });

  const abortListener = () => {
    if (!child.killed) child.kill("SIGTERM");
  };
  opts.signal?.addEventListener("abort", abortListener);

  const done = new Promise<SpawnResult>((resolve) => {
    child.on("exit", (code, signal) => {
      opts.signal?.removeEventListener("abort", abortListener);
      if (buffer.length > 0) {
        opts.onStdoutLine(buffer);
        buffer = "";
      }
      resolve({ code, signal, stderr });
    });
  });

  return {
    done,
    kill: (sig: NodeJS.Signals = "SIGTERM") => {
      if (!child.killed) child.kill(sig);
    },
  };
};
