import express, { type Express } from "express";
import type { ServerConfig } from "./config.js";
import { healthcheckRouter } from "./routes/healthcheck.js";
import { simulationRouter } from "./routes/simulation.js";
import { predictionRouter } from "./routes/prediction.js";
import { metricsRouter } from "./routes/metrics.js";
import { figureRouter } from "./routes/figure.js";
import { generateDatasetRouter } from "./routes/generateDataset.js";
import { trainRouter } from "./routes/train.js";
import { chatRouter } from "./routes/chat.js";
import { datasetsRouter } from "./routes/datasets.js";
import { batchComparisonRouter } from "./routes/batchComparison.js";
import { timeCrossoverRouter } from "./routes/timeCrossover.js";
import { featureSweepRouter } from "./routes/featureSweep.js";
import { createModelRegistry } from "./services/ml/registry.js";
import { createListDatasetsService } from "./services/datasets/list.js";
import { createGenerateDatasetService } from "./services/jobs/generateDataset.js";
import { createTrainService } from "./services/jobs/train.js";
import { createChatService } from "./services/agent/runChat.js";
import { createSessionStore } from "./services/agent/sessionStore.js";
import { createToolRegistry } from "./services/agent/tools/index.js";
import type { Tool } from "./services/agent/tools/index.js";
import type { Spawner } from "./lib/spawn.js";
import type { ChatAgentFactory } from "./services/agent/runChat.js";

// pi-agent-core -> our ChatAgentEvent name mapping:
//   message_start        (message.role === "assistant") -> message_start { role: "assistant" }
//   message_update       (assistantMessageEvent.type === "text_delta") -> message_delta { text: delta }
//   message_end          (message.role === "assistant") -> message_end { content: first text block }
//   tool_execution_start -> tool_call_start { id, name, arguments }
//   tool_execution_end   -> tool_call_end   { id, name, result }
//   agent_end            -> agent_end { messages: normalized to ChatMessage[] }
//   agent_start / turn_start / turn_end / tool_execution_update -> ignored
import { Agent } from "@earendil-works/pi-agent-core";
import type { AgentEvent, AgentTool, AgentToolResult, AgentMessage } from "@earendil-works/pi-agent-core";
import type { ChatMessage } from "@shared/schemas";

export interface CreateAppOverrides {
  spawner?: Spawner;
  agentFactory?: ChatAgentFactory;
  fetch?: typeof fetch;
  featureSweepDeps?: import("./services/comparison/featureSweep.js").FeatureSweepDeps;
}

export function createApp(
  config: ServerConfig,
  overrides: CreateAppOverrides = {},
): Express {
  const app = express();
  app.use(express.json({ limit: "1mb" }));

  const modelRegistry = createModelRegistry({ modelsDir: config.modelsDir });
  const generateDatasetService = createGenerateDatasetService({
    config,
    spawner: overrides.spawner,
  });
  const trainService = createTrainService({
    config,
    spawner: overrides.spawner,
    onModelReady: (name) => modelRegistry.reload(name),
  });

  const listDatasetsService = createListDatasetsService({ config });
  const sessionStore = createSessionStore({ ttlMs: 60 * 60 * 1000 }); // 1h
  const tools = createToolRegistry({
    config,
    modelRegistry,
    fetch: overrides.fetch,
  });
  const agentFactory = overrides.agentFactory ?? defaultAgentFactory;
  const chatService = createChatService({
    config,
    sessionStore,
    tools,
    agentFactory,
  });

  app.use(healthcheckRouter());
  app.use(simulationRouter(config));
  app.use(predictionRouter(modelRegistry));
  app.use(batchComparisonRouter(config, modelRegistry));
  app.use(timeCrossoverRouter(config, modelRegistry));
  app.use(featureSweepRouter(config, modelRegistry, overrides.featureSweepDeps));
  app.use(metricsRouter(config));
  app.use(figureRouter(config));
  app.use(datasetsRouter(listDatasetsService));
  app.use(generateDatasetRouter(generateDatasetService));
  app.use(trainRouter(trainService));
  app.use(chatRouter(chatService));
  return app;
}

function adaptTool(tool: Tool): AgentTool {
  return {
    name: tool.name,
    description: tool.description,
    label: tool.name,
    // paramsSchema is plain JSON Schema; pi-ai's AgentTool.parameters requires TSchema.
    // Our schemas are structurally compatible; cast through unknown.
    parameters: tool.paramsSchema as unknown as AgentTool["parameters"],
    async execute(
      _toolCallId: string,
      params: unknown,
    ): Promise<AgentToolResult<unknown>> {
      const result = await tool.execute(params);
      return {
        content: [{ type: "text", text: JSON.stringify(result) }],
        details: result,
      };
    },
  };
}

function toChatMessages(agentMessages: AgentMessage[]): ChatMessage[] {
  const out: ChatMessage[] = [];
  for (const m of agentMessages) {
    if (typeof m !== "object" || m === null) continue;
    // Cast through unknown to access fields from the heterogeneous AgentMessage union.
    const msg = m as unknown as Record<string, unknown>;
    if (msg["role"] === "user" && typeof msg["content"] === "string") {
      out.push({ role: "user", content: msg["content"] });
    } else if (msg["role"] === "assistant" && Array.isArray(msg["content"])) {
      const text = (msg["content"] as Array<Record<string, unknown>>)
        .filter((b) => b["type"] === "text")
        .map((b) => String(b["text"] ?? ""))
        .join("");
      if (text) out.push({ role: "assistant", content: text });
    }
  }
  return out;
}

// pi-ai's AssistantMessage.content is (TextContent | ThinkingContent | ToolCall)[],
// always an array of blocks. Our session store keeps assistant content as a string
// (it's how it leaves runChat.ts and how the shared ChatMessage schema is shaped).
// Convert here so pi-agent-core sees properly-shaped messages; without this, turn 2+
// silently break because convertToLlm receives an invalid AssistantMessage.
function toAgentMessages(history: typeof Agent.prototype.state.messages | ReadonlyArray<{ role: string; content: string }>): AgentMessage[] {
  return (history as ReadonlyArray<{ role: string; content: string }>).map((m): AgentMessage => {
    if (m.role === "assistant") {
      return { role: "assistant", content: [{ type: "text", text: m.content }] } as unknown as AgentMessage;
    }
    return { role: m.role, content: m.content } as unknown as AgentMessage;
  });
}

const defaultAgentFactory: ChatAgentFactory = (deps) => {
  return {
    async run(_userMessage, onEvent) {
      const agent = new Agent({
        initialState: {
          systemPrompt: deps.systemPrompt,
          model: deps.model,
          tools: deps.tools.map(adaptTool),
          // Seed the transcript with the existing session history so the agent
          // has conversation context. runChat already appended the current user
          // message to the session before calling us, so history includes it.
          messages: toAgentMessages(deps.history),
        },
      });

      const unsubscribe = agent.subscribe((event: AgentEvent) => {
        switch (event.type) {
          case "message_start":
            if (
              typeof event.message === "object" &&
              event.message !== null &&
              (event.message as unknown as Record<string, unknown>)["role"] === "assistant"
            ) {
              onEvent({ type: "message_start", data: { role: "assistant" } });
            }
            break;

          case "message_update":
            if (event.assistantMessageEvent.type === "text_delta") {
              onEvent({
                type: "message_delta",
                data: { text: event.assistantMessageEvent.delta },
              });
            }
            break;

          case "message_end": {
            const m = event.message as unknown as Record<string, unknown>;
            if (m["role"] === "assistant") {
              const content = Array.isArray(m["content"])
                ? (m["content"] as Array<Record<string, unknown>>)
                    .filter((b) => b["type"] === "text")
                    .map((b) => String(b["text"] ?? ""))
                    .join("")
                : "";
              onEvent({ type: "message_end", data: { content } });
            }
            break;
          }

          case "tool_execution_start":
            onEvent({
              type: "tool_call_start",
              data: {
                id: event.toolCallId,
                name: event.toolName,
                arguments: event.args,
              },
            });
            break;

          case "tool_execution_end": {
            // pi-agent-core emits the AgentToolResult envelope.
            // adaptTool() stores the raw tool output in `.details`; prefer that.
            // Fallback: parse `content[0].text` (which adaptTool stringifies from the same value).
            // Final fallback: pass event.result through unchanged.
            let result: unknown = event.result;
            if (typeof result === "object" && result !== null) {
              const env = result as { details?: unknown; content?: Array<{ type?: string; text?: string }> };
              if (env.details !== undefined) {
                result = env.details;
              } else if (Array.isArray(env.content)) {
                const first = env.content[0];
                if (first && first.type === "text" && typeof first.text === "string") {
                  try { result = JSON.parse(first.text); }
                  catch { result = first.text; }
                }
              }
            }
            onEvent({
              type: "tool_call_end",
              data: { id: event.toolCallId, name: event.toolName, result },
            });
            break;
          }

          case "agent_end":
            onEvent({
              type: "agent_end",
              data: { messages: toChatMessages(event.messages) },
            });
            break;

          // agent_start, turn_start, turn_end, tool_execution_update: no-op
          default:
            break;
        }
      });

      try {
        // runChat already appended the user message into deps.history (= initialState.messages)
        // before constructing this agent. Use continue() to run from the current transcript
        // without re-adding the user message; prompt() would duplicate it.
        await agent.continue();
      } finally {
        unsubscribe();
      }
    },
  };
};
