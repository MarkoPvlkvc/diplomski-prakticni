import path from "node:path";
import { fileURLToPath } from "node:url";
import dotenv from "dotenv";

// `pnpm dev:server` runs from `server/`, so dotenv's default cwd lookup misses
// the repo-root `.env`. Resolve relative to this file instead.
const here = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(here, "../../.env") });

import { createApp } from "./app.js";
import { loadConfig } from "./config.js";

const config = loadConfig();
const app = createApp(config);

app.listen(config.port, () => {
  console.log(`[server] listening on http://localhost:${config.port}`);
  console.log(`[server] env=${config.nodeEnv} repoRoot=${config.repoRoot}`);
});
