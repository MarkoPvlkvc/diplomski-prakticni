import type { ChatMessage, ChatRequest } from "@shared/schemas";
import type { ServerConfig } from "../../config.js";
import type { JobEventEmitter } from "../../lib/events.js";
import { ServiceError } from "../../errors.js";
import { ok, err, type Result } from "../../lib/result.js";
import type { SessionStore } from "./sessionStore.js";
import type { Tool } from "./tools/index.js";
import { pickSystemPrompt } from "./prompt.js";
import { createChatModel, type ChatModel } from "./provider.js";

export type ChatAgentEvent =
  | { type: "message_start"; data: { role: "assistant" } }
  | { type: "message_delta"; data: { text: string } }
  | { type: "tool_call_start"; data: { id: string; name: string; arguments: unknown } }
  | { type: "tool_call_end";   data: { id: string; name: string; result: unknown } }
  | { type: "message_end";     data: { content: string } }
  | { type: "agent_end";       data: { messages: ChatMessage[] } }
  | { type: "error";           data: { code: string; message: string } };

export interface ChatAgent {
  run(userMessage: string, onEvent: (ev: ChatAgentEvent) => void): Promise<void>;
}

export type ChatAgentFactory = (deps: {
  systemPrompt: string;
  model: ChatModel;
  tools: Tool[];
  history: ChatMessage[];
}) => ChatAgent;

export interface ChatService {
  call(
    params: ChatRequest,
    emitter: JobEventEmitter,
  ): Promise<Result<{ assistantMessage: string }, ServiceError>>;
}

type ChatConfig = Pick<ServerConfig,
  "openrouterApiKey" | "llmDefaultModel" | "tavilyApiKey" | "nominatimUserAgent" | "libfpvCorePath">;

export function createChatService(deps: {
  config: ChatConfig;
  sessionStore: SessionStore;
  tools: Tool[];
  agentFactory: ChatAgentFactory;
}): ChatService {
  return {
    async call(params, emitter) {
      // Provider-key check first; fail before mutating the session.
      if (!deps.config.openrouterApiKey || !deps.config.llmDefaultModel) {
        const e = new ServiceError({
          code: "missing_provider_key",
          message: "OPENROUTER_API_KEY and LLM_DEFAULT_MODEL are required",
        });
        emitter.event("error", { code: e.code, message: e.message });
        return err(e);
      }

      let model: ChatModel;
      try {
        model = createChatModel({
          apiKey: deps.config.openrouterApiKey,
          model: deps.config.llmDefaultModel,
        });
      } catch (e) {
        const code = e instanceof ServiceError ? e.code : "agent_failed";
        const message = e instanceof Error ? e.message : String(e);
        emitter.event("error", { code, message });
        return err(new ServiceError({ code: code as ServiceError["code"], message }));
      }

      // Append the user message BEFORE building the agent so the history
      // passed to the factory already includes it.
      const userMessage: ChatMessage = { role: "user", content: params.message };
      deps.sessionStore.append(params.sessionId, userMessage);
      const session = deps.sessionStore.getOrCreate(params.sessionId);

      const agent = deps.agentFactory({
        systemPrompt: pickSystemPrompt(params.persona),
        model,
        tools: deps.tools,
        history: session.messages,
      });

      let finalAssistant = "";
      try {
        await agent.run(params.message, (ev) => {
          emitter.event(ev.type, ev.data);
          if (ev.type === "message_end") {
            finalAssistant = ev.data.content;
          }
        });
      } catch (e) {
        const message = e instanceof Error ? e.message : String(e);
        const se = new ServiceError({ code: "agent_failed", message });
        emitter.event("error", { code: se.code, message: se.message });
        return err(se);
      }

      if (finalAssistant) {
        deps.sessionStore.append(params.sessionId, {
          role: "assistant",
          content: finalAssistant,
        });
      }
      return ok({ assistantMessage: finalAssistant });
    },
  };
}
