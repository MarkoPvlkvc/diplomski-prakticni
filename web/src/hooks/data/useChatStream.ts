import { useCallback, useReducer, useRef } from "react";
import { useAPI } from "@/lib/api";
import { parseSSE } from "@/lib/utils/sse";
import { chatReducer, initialChatState, type ChatState } from "@/lib/utils/chatReducer";

export type UseChatStream = ChatState & {
  send: (message: string, opts?: { persona?: "technical" | "novice" }) => Promise<void>;
  cancel: () => void;
  reset: () => void;
};

export function useChatStream(sessionId: string): UseChatStream {
  const api = useAPI();
  const [state, dispatch] = useReducer(chatReducer, initialChatState);
  const abortRef = useRef<AbortController | null>(null);

  const send = useCallback(
    async (message: string, opts?: { persona?: "technical" | "novice" }) => {
      dispatch({ type: "user_message", text: message });

      abortRef.current?.abort();
      const ac = new AbortController();
      abortRef.current = ac;

      try {
        const res = await fetch(api.chat.url(), {
          method: "POST",
          headers: { "Content-Type": "application/json", Accept: "text/event-stream" },
          body: JSON.stringify({ sessionId, message, persona: opts?.persona }),
          signal: ac.signal,
        });

        if (!res.ok || !res.body) {
          const body = await res.json().catch(() => null);
          const err = body?.errors?.[0] ?? { code: "bad_request", message: `HTTP ${res.status}` };
          dispatch({ type: "sse", frame: { event: "error", data: err } });
          return;
        }

        for await (const frame of parseSSE(res.body, ac.signal)) {
          dispatch({ type: "sse", frame });
        }
      } catch (e) {
        if ((e as Error).name !== "AbortError") {
          dispatch({
            type: "sse",
            frame: { event: "error", data: { code: "agent_failed", message: (e as Error).message } },
          });
        }
      }
    },
    [api, sessionId],
  );

  const cancel = useCallback(() => {
    abortRef.current?.abort();
    dispatch({ type: "cancel" });
  }, []);
  const reset = useCallback(() => dispatch({ type: "reset" }), []);

  return { ...state, send, cancel, reset };
}
