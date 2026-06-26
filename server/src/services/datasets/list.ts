import fs from "node:fs/promises";
import path from "node:path";
import type { ServerConfig } from "../../config.js";
import { ok, err, type Result } from "../../lib/result.js";
import { ServiceError } from "../../errors.js";

export interface ListDatasetsService {
  call(): Promise<Result<{ datasets: string[] }, ServiceError>>;
}

export function createListDatasetsService(deps: { config: ServerConfig }): ListDatasetsService {
  return {
    async call() {
      let entries: string[];
      try {
        entries = await fs.readdir(deps.config.dataDir);
      } catch (e) {
        // Missing dataDir = no datasets yet; not an error.
        if ((e as NodeJS.ErrnoException).code === "ENOENT") return ok({ datasets: [] });
        return err(new ServiceError({
          code: "job_failed",
          message: `failed to read dataDir: ${(e as Error).message}`,
          cause: e,
        }));
      }
      const csvs = entries.filter((n) => n.endsWith(".csv"));
      const withMtime = await Promise.all(
        csvs.map(async (n) => {
          const stat = await fs.stat(path.join(deps.config.dataDir, n));
          return { name: n, mtime: stat.mtimeMs };
        }),
      );
      withMtime.sort((a, b) => b.mtime - a.mtime); // newest first
      return ok({ datasets: withMtime.map((e) => e.name) });
    },
  };
}
