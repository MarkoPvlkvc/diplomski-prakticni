import { useState, useRef, type KeyboardEvent } from "react";
import { Send, Square, RotateCcw, Cpu } from "lucide-react";
import { PersonaToggle } from "./PersonaToggle";
import type { ModelName } from "@/hooks/useActiveModel";

export type ChatInputProps = {
  onSend: (message: string) => void;
  onCancel: () => void;
  onClear: () => void;
  streaming: boolean;
  hasMessages: boolean;
  persona: "technical" | "novice";
  onPersonaChange: (p: "technical" | "novice") => void;
  model: ModelName;
  onModelChange: (m: ModelName) => void;
};

export function ChatInput({
  onSend,
  onCancel,
  onClear,
  streaming,
  hasMessages,
  persona,
  onPersonaChange,
  model,
  onModelChange,
}: ChatInputProps) {
  const [value, setValue] = useState("");
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  function submit() {
    const trimmed = value.trim();
    if (!trimmed || streaming) return;
    onSend(trimmed);
    setValue("");
    textareaRef.current?.focus();
  }

  function onKey(e: KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      submit();
    }
    if (e.key === "Escape" && streaming) {
      e.preventDefault();
      onCancel();
    }
  }

  return (
    <div>
      <div
        style={{
          border: "1px solid var(--line)",
          borderRadius: 14,
          background: "var(--bg)",
          padding: "10px 10px 8px",
          display: "flex",
          flexDirection: "column",
          gap: 8,
          boxShadow: "var(--shadow-1)",
        }}
      >
        <div
          className="row"
          style={{ justifyContent: "space-between", gap: 8, padding: "2px 4px" }}
        >
          <PersonaToggle value={persona} onChange={onPersonaChange} />
          {hasMessages && (
            <button
              type="button"
              className="btn btn-sm"
              onClick={onClear}
              title="Obriši trenutni razgovor"
            >
              <RotateCcw size={11} /> Novi razgovor
            </button>
          )}
        </div>

        <textarea
          ref={textareaRef}
          value={value}
          onChange={(e) => setValue(e.target.value)}
          onKeyDown={onKey}
          placeholder="Pitajte bilo što o FPV konfiguraciji..."
          rows={2}
          style={{
            width: "100%",
            border: 0,
            outline: 0,
            resize: "none",
            background: "transparent",
            fontSize: 13.5,
            lineHeight: 1.5,
            color: "var(--ink)",
            fontFamily: "var(--font-ui)",
            minHeight: 48,
            padding: "4px 8px",
            boxSizing: "border-box",
          }}
        />

        <div className="row" style={{ justifyContent: "space-between", gap: 8 }}>
          <div
            className="row"
            style={{
              gap: 6,
              padding: "4px 10px",
              background: "var(--bg-1)",
              border: "1px solid var(--line-soft)",
              borderRadius: 999,
              fontSize: 11.5,
              color: "var(--ink-3)",
            }}
          >
            <Cpu size={12} />
            <span>Aktivni model</span>
            <select
              value={model}
              onChange={(e) => onModelChange(e.target.value as ModelName)}
              style={{
                appearance: "none",
                border: 0,
                background: "transparent",
                color: "var(--ink)",
                fontWeight: 600,
                fontSize: 11.5,
                fontFamily: "inherit",
                cursor: "pointer",
                padding: "0 4px",
              }}
            >
              <option value="lr">LR</option>
              <option value="rf">RF</option>
              <option value="xgb">XGB</option>
            </select>
          </div>

          {streaming ? (
            <button type="button" className="btn btn-danger" onClick={onCancel}>
              <Square size={11} /> Zaustavi
            </button>
          ) : (
            <button
              type="button"
              className="btn btn-primary"
              disabled={!value.trim()}
              onClick={submit}
            >
              <Send size={12} /> Pošalji
            </button>
          )}
        </div>
      </div>

      <div
        style={{
          fontSize: 11,
          color: "var(--ink-4)",
          marginTop: 8,
          textAlign: "center",
        }}
      >
        Enter za slanje · Shift+Enter za novi red · Esc za prekid streama
      </div>
    </div>
  );
}
