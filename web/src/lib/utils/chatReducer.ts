import type { SSEFrame } from "./sse";

export type ChatEvent =
  | { kind: "user"; content: string }
  | { kind: "assistant"; content: string; followups?: string[] }
  | { kind: "tool_call"; id: string; name: string; arguments: unknown; result?: unknown };

export type ChatStatus = "idle" | "streaming" | "done" | "error";
export type ChatError = { code: string; message: string };

export type ChatState = {
  status: ChatStatus;
  events: ChatEvent[];
  partialAssistant?: string;
  error?: ChatError;
};

export const initialChatState: ChatState = {
  status: "idle",
  events: [],
};

export type ChatAction =
  | { type: "user_message"; text: string }
  | { type: "reset" }
  | { type: "cancel" }
  | { type: "sse"; frame: SSEFrame };

// Matches a trailing ```followups\n{...}\n``` block at the end of the message,
// optionally followed by whitespace. Returns the stripped content and the parsed
// items array. On any parse error, returns the original content and undefined items.
const FOLLOWUPS_RE = /\n*```followups\s*\n([\s\S]*?)\n```\s*$/;

export function extractFollowups(raw: string): { content: string; followups?: string[] } {
  const m = raw.match(FOLLOWUPS_RE);
  if (!m) return { content: raw };
  try {
    const parsed = JSON.parse(m[1]!);
    if (!parsed || !Array.isArray(parsed.items)) return { content: raw };
    const items = parsed.items.filter((x: unknown): x is string => typeof x === "string");
    return { content: raw.slice(0, m.index!).trimEnd(), followups: items };
  } catch {
    return { content: raw };
  }
}

export function chatReducer(state: ChatState, action: ChatAction): ChatState {
  if (action.type === "user_message") {
    return {
      ...state,
      // Flip to "streaming" immediately so the Stop button appears and the user
      // gets visual feedback before the first SSE frame arrives.
      status: "streaming",
      events: [...state.events, { kind: "user", content: action.text }],
      partialAssistant: undefined,
      error: undefined,
    };
  }
  if (action.type === "reset") return initialChatState;
  if (action.type === "cancel") {
    // Commit any partial assistant text into events so the user doesn't lose
    // mid-stream content when they cancel.
    const partial = state.partialAssistant;
    const events =
      partial && partial.trim() !== ""
        ? [...state.events, { kind: "assistant", content: partial } as ChatEvent]
        : state.events;
    return { ...state, status: "done", events, partialAssistant: undefined };
  }

  // Guard: non-object or null SSE frame has no properties to read.
  if (typeof action.frame.data !== "object" || action.frame.data === null) return state;
  const data = action.frame.data as Record<string, unknown>;
  const frame = action.frame;

  switch (frame.event) {
    case "message_start":
      return { ...state, status: "streaming", partialAssistant: "" };

    case "message_delta": {
      const text = String(data.text ?? "");
      return { ...state, partialAssistant: (state.partialAssistant ?? "") + text };
    }

    case "message_end": {
      const raw = String(data.content ?? state.partialAssistant ?? "");
      const { content, followups } = extractFollowups(raw);
      // Pi-agent-core emits message_end for every assistant turn, including
      // turns that contain only tool_calls (no text). Skip those; the tool
      // cards already convey what happened; an empty bubble adds noise.
      if (content.trim() === "") {
        return { ...state, partialAssistant: undefined };
      }
      return {
        ...state,
        partialAssistant: undefined,
        events: [...state.events, { kind: "assistant", content, followups }],
      };
    }

    case "tool_call_start": {
      const call: Extract<ChatEvent, { kind: "tool_call" }> = {
        kind: "tool_call",
        id: String(data.id ?? ""),
        name: String(data.name ?? ""),
        arguments: data.arguments,
      };
      return { ...state, events: [...state.events, call] };
    }

    case "tool_call_end": {
      const id = String(data.id ?? "");
      const events = state.events.map((e) =>
        e.kind === "tool_call" && e.id === id ? { ...e, result: data.result } : e,
      );
      return { ...state, events };
    }

    case "agent_end":
      return { ...state, status: "done" };

    case "error":
      return {
        ...state,
        status: "error",
        error: {
          code: String(data.code ?? "unknown_error"),
          message: String(data.message ?? "Unknown error"),
        },
      };

    default:
      return state;
  }
}
