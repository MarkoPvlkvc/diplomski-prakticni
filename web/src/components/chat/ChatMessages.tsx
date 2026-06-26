import { useRef, useEffect, useState } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import type { Components } from "react-markdown";
import { ChevronRight, Layers } from "lucide-react";
import { ToolCallCard } from "./ToolCallCard";
import type { ChatEvent } from "@/lib/utils/chatReducer";
import { rehypeGlossary } from "@/lib/chatGlossaryPlugin";
import { GLOSSARY } from "@/lib/chatGlossary";

export type ChatMessagesProps = {
  events: ChatEvent[];
  partialAssistant?: string;
  onFollowupClick?: (text: string) => void;
};

const REMARK_PLUGINS = [remarkGfm];
const REHYPE_PLUGINS = [rehypeGlossary(GLOSSARY)];

const mdComponents: Components = {
  p: ({ node: _node, ...props }) => <p className="leading-relaxed" {...props} />,
  ul: ({ node: _node, ...props }) => <ul className="list-disc pl-5 space-y-1" {...props} />,
  ol: ({ node: _node, ...props }) => <ol className="list-decimal pl-5 space-y-1" {...props} />,
  li: ({ node: _node, ...props }) => <li {...props} />,
  h1: ({ node: _node, ...props }) => <h1 className="text-base font-semibold mt-2" {...props} />,
  h2: ({ node: _node, ...props }) => <h2 className="text-sm font-semibold mt-2" {...props} />,
  h3: ({ node: _node, ...props }) => <h3 className="text-sm font-semibold mt-2" {...props} />,
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  code: ({ node: _node, className, children, ...props }: any) => {
    const isInline = !className;
    return isInline ? (
      <code
        className="rounded bg-muted px-1 py-0.5 font-mono text-xs"
        {...props}
      >
        {children}
      </code>
    ) : (
      <code className={className} {...props}>
        {children}
      </code>
    );
  },
  pre: ({ node: _node, ...props }) => (
    <pre className="overflow-x-auto rounded bg-muted p-2 text-xs font-mono" {...props} />
  ),
  a: ({ node: _node, ...props }) => (
    <a className="underline underline-offset-2" target="_blank" rel="noreferrer" {...props} />
  ),
  table: ({ node: _node, ...props }) => (
    <table className="w-full text-xs border-collapse" {...props} />
  ),
  th: ({ node: _node, ...props }) => (
    <th className="border-b text-left py-1 pr-2 font-medium" {...props} />
  ),
  td: ({ node: _node, ...props }) => <td className="border-b py-1 pr-2" {...props} />,
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  span: ({ children, className, title, node: _node, ...rest }: any) => {
    const cls = typeof className === "string" ? className : "";
    if (cls.split(/\s+/).includes("glossary-term")) {
      return (
        <span
          title={title as string | undefined}
          className="cursor-help border-b border-dotted border-current"
        >
          {children}
        </span>
      );
    }
    return (
      <span className={className} title={title} {...rest}>
        {children}
      </span>
    );
  },
};

function stripStreamingFollowups(content: string): string {
  const idx = content.indexOf("```followups");
  return idx >= 0 ? content.slice(0, idx).trimEnd() : content;
}

function UserBubble({ content }: { content: string }) {
  return (
    <div style={{ display: "flex", justifyContent: "flex-end", marginBottom: 16 }}>
      <div style={{ maxWidth: "78%" }}>
        <div className="eyebrow" style={{ textAlign: "right", marginBottom: 6 }}>
          Vi
        </div>
        <div
          style={{
            background: "var(--a-600)",
            color: "white",
            padding: "12px 16px",
            borderRadius: "14px 14px 4px 14px",
            fontSize: 13.5,
            lineHeight: 1.6,
          }}
        >
          {content}
        </div>
      </div>
    </div>
  );
}

function AssistantBubble({
  content,
  streaming,
  followups,
  onFollowupClick,
}: {
  content: string;
  streaming?: boolean;
  followups?: string[];
  onFollowupClick?: (text: string) => void;
}) {
  return (
    <div style={{ display: "flex", marginBottom: 16 }}>
      <div style={{ maxWidth: "85%" }}>
        <div
          className="eyebrow"
          style={{ marginBottom: 6, display: "flex", alignItems: "center", gap: 6 }}
        >
          <span
            style={{
              width: 16,
              height: 16,
              borderRadius: 4,
              display: "inline-grid",
              placeItems: "center",
              background: "var(--a-50)",
              color: "var(--a-600)",
            }}
          >
            <svg
              width="10"
              height="10"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2" />
            </svg>
          </span>
          Asistent
        </div>
        <div
          style={{
            background: "var(--bg-1)",
            color: "var(--ink)",
            padding: "14px 18px",
            borderRadius: "14px 14px 14px 4px",
            fontSize: 13.5,
            lineHeight: 1.7,
            border: "1px solid var(--line-soft)",
          }}
        >
          <ReactMarkdown
            remarkPlugins={REMARK_PLUGINS}
            rehypePlugins={REHYPE_PLUGINS}
            components={mdComponents}
          >
            {content}
          </ReactMarkdown>
          {streaming && (
            <span
              style={{
                display: "inline-block",
                width: 7,
                height: 14,
                marginLeft: 2,
                marginBottom: -2,
                background: "var(--a-600)",
                verticalAlign: "middle",
                animation: "blink 0.9s steps(1, end) infinite",
              }}
            />
          )}
        </div>
        {followups && followups.length > 0 && !streaming && (
          <div style={{ marginTop: 10 }}>
            <div className="eyebrow" style={{ marginBottom: 6 }}>
              Sljedeća pitanja
            </div>
            <div className="row" style={{ flexWrap: "wrap", gap: 6 }}>
              {followups.map((f, i) => (
                <button
                  key={i}
                  type="button"
                  className="chip"
                  style={{ padding: "5px 10px", fontSize: 11.5, borderRadius: 999 }}
                  onClick={() => onFollowupClick?.(f)}
                >
                  {f} <ChevronRight size={11} />
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

type ToolCallEvent = Extract<ChatEvent, { kind: "tool_call" }>;

function ToolGroup({ tools }: { tools: ToolCallEvent[] }) {
  const [collapsed, setCollapsed] = useState(false);

  if (tools.length < 2) {
    return (
      <>
        {tools.map((t, i) => (
          <ToolCallCard key={i} call={t} />
        ))}
      </>
    );
  }

  return (
    <div style={{ marginBottom: 16 }}>
      <div
        className="row"
        style={{
          gap: 8,
          marginBottom: 8,
          background: "var(--bg-1)",
          border: "1px solid var(--line-soft)",
          borderRadius: 999,
          padding: "5px 12px 5px 8px",
          maxWidth: "fit-content",
        }}
      >
        <span
          style={{
            width: 22,
            height: 22,
            borderRadius: 6,
            background: "var(--a-50)",
            color: "var(--a-700)",
            display: "grid",
            placeItems: "center",
          }}
        >
          <Layers size={11} />
        </span>
        <span style={{ fontSize: 12, color: "var(--ink-2)", fontWeight: 500 }}>
          Pozvano <strong style={{ color: "var(--ink)" }}>{tools.length} alata</strong>
        </span>
        <button
          type="button"
          onClick={() => setCollapsed((c) => !c)}
          style={{
            appearance: "none",
            border: 0,
            background: "transparent",
            color: "var(--a-700)",
            fontSize: 11.5,
            fontWeight: 500,
            cursor: "pointer",
            padding: "2px 6px",
            borderRadius: 6,
          }}
        >
          {collapsed ? "Proširi sve" : "Sažmi sve"}
        </button>
      </div>
      {!collapsed &&
        tools.map((t, i) => <ToolCallCard key={i} call={t} />)}
    </div>
  );
}

function renderMessages(
  events: ChatEvent[],
  partialAssistant: string | undefined,
  onFollowupClick?: (text: string) => void,
) {
  const out: React.ReactNode[] = [];
  let buf: ToolCallEvent[] = [];

  let lastAssistantIdx = -1;
  for (let i = events.length - 1; i >= 0; i--) {
    if (events[i]!.kind === "assistant") {
      lastAssistantIdx = i;
      break;
    }
  }

  const flush = (key: string) => {
    if (buf.length) {
      out.push(<ToolGroup key={`g-${key}`} tools={buf} />);
      buf = [];
    }
  };

  events.forEach((event, i) => {
    if (event.kind === "tool_call") {
      buf.push(event);
    } else {
      flush(`b-${i}`);
      if (event.kind === "user") {
        out.push(<UserBubble key={i} content={event.content} />);
      } else if (event.kind === "assistant") {
        const isLast = i === lastAssistantIdx;
        const showFollowups = isLast && !partialAssistant;
        out.push(
          <AssistantBubble
            key={i}
            content={event.content}
            followups={showFollowups ? event.followups : undefined}
            onFollowupClick={onFollowupClick}
          />,
        );
      }
    }
  });

  flush("tail");

  if (partialAssistant !== undefined) {
    const stripped = stripStreamingFollowups(partialAssistant);
    if (stripped.trim() !== "") {
      out.push(
        <AssistantBubble
          key="partial"
          content={stripped}
          streaming
        />,
      );
    }
  }

  return out;
}

export function ChatMessages({ events, partialAssistant, onFollowupClick }: ChatMessagesProps) {
  const scrollerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (scrollerRef.current) {
      scrollerRef.current.scrollTop = scrollerRef.current.scrollHeight;
    }
  }, [events.length, partialAssistant]);

  return (
    <div ref={scrollerRef} style={{ flex: 1, overflowY: "auto", padding: "28px 36px 16px" }}>
      <div style={{ maxWidth: 880, margin: "0 auto" }}>
        {renderMessages(events, partialAssistant, onFollowupClick)}
      </div>
    </div>
  );
}
