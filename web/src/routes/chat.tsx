import { useState, useEffect } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { ChatMessages } from "@/components/chat/ChatMessages";
import { EmptyStateStarters } from "@/components/chat/EmptyStateStarters";
import { ChatInput } from "@/components/chat/ChatInput";
import { useChatStream } from "@/hooks/data/useChatStream";
import { useActiveModel } from "@/hooks/useActiveModel";
import { STORAGE_KEYS } from "@/lib/constants";

export const Route = createFileRoute("/chat")({
  component: ChatPage,
});

function ChatPage() {
  const [sessionId] = useState(() => {
    const existing = sessionStorage.getItem(STORAGE_KEYS.sessionId);
    if (existing) return existing;
    const fresh = crypto.randomUUID();
    sessionStorage.setItem(STORAGE_KEYS.sessionId, fresh);
    return fresh;
  });

  const [persona, setPersona] = useState<"technical" | "novice">(() => {
    const stored = localStorage.getItem(STORAGE_KEYS.persona);
    return stored === "novice" ? "novice" : "technical";
  });

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.persona, persona);
  }, [persona]);

  const [model, setModel] = useActiveModel();
  const chat = useChatStream(sessionId);
  const streaming = chat.status === "streaming";
  const hasMessages = chat.events.length > 0 || chat.partialAssistant !== undefined;

  return (
    <div style={{ display: "flex", flexDirection: "column", height: "100vh" }}>
      <div
        style={{
          padding: "32px 36px 24px",
          borderBottom: "1px solid var(--line-soft)",
        }}
      >
        <div className="page-title">
          <span className="crumb">Stranica · Razgovor</span>
          <h1 style={{ margin: 0, fontSize: 26, fontWeight: 600, letterSpacing: "-0.02em" }}>
            Razgovor
          </h1>
          <span className="meta" style={{ fontSize: 12.5, color: "var(--ink-3)" }}>
            LLM agent · 4 alata · streaming odgovor
          </span>
        </div>
      </div>

      {chat.events.length === 0 && chat.partialAssistant === undefined ? (
        <div style={{ flex: 1, overflowY: "auto", padding: "28px 36px 16px" }}>
          <div style={{ maxWidth: 880, margin: "0 auto" }}>
            <EmptyStateStarters onPick={(text) => chat.send(text, { persona })} />
          </div>
        </div>
      ) : (
        <ChatMessages
          events={chat.events}
          partialAssistant={chat.partialAssistant}
          onFollowupClick={(text) => chat.send(text, { persona })}
        />
      )}

      {chat.error && (
        <div
          style={{
            margin: "0 36px 8px",
            padding: "10px 14px",
            borderRadius: 8,
            border: "1px solid var(--neg)",
            background: "var(--neg-bg)",
            fontSize: 13,
            color: "var(--neg)",
          }}
        >
          <span className="mono" style={{ fontSize: 11, textTransform: "uppercase" }}>
            {chat.error.code}
          </span>{" "}
          {chat.error.message}
        </div>
      )}

      <div
        style={{
          padding: "14px 36px 22px",
          borderTop: "1px solid var(--line-soft)",
          background: "var(--bg)",
        }}
      >
        <div style={{ maxWidth: 880, margin: "0 auto" }}>
          <ChatInput
            onSend={(msg) => chat.send(msg, { persona })}
            onCancel={chat.cancel}
            onClear={chat.reset}
            streaming={streaming}
            hasMessages={hasMessages}
            persona={persona}
            onPersonaChange={setPersona}
            model={model}
            onModelChange={setModel}
          />
        </div>
      </div>
    </div>
  );
}
