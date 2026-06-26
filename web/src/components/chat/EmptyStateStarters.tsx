import type { FC } from "react";
import { Sun, Grid3x3, MapPin, HelpCircle, MessageSquare } from "lucide-react";

const STARTERS = [
  { prompt: "Je li zadana FPV konfiguracija pogodna na mirnom moru?", Icon: Sun },
  { prompt: "Što se dogodi ako udvostručim broj panela?", Icon: Grid3x3 },
  { prompt: "Pronađi mediteransku lokaciju s niskim visinama valova za FPV.", Icon: MapPin },
  { prompt: "Objasni razumljivim jezikom kako se izračunava ocjena pogodnosti.", Icon: HelpCircle },
] as const;

export type EmptyStateStartersProps = {
  onPick: (prompt: string) => void;
};

export function EmptyStateStarters({ onPick }: EmptyStateStartersProps) {
  return (
    <div style={{ maxWidth: 720, margin: "40px auto", textAlign: "center" }}>
      <div
        style={{
          width: 56,
          height: 56,
          borderRadius: 14,
          margin: "0 auto 14px",
          background: "linear-gradient(135deg, var(--a) 0%, var(--a-600) 100%)",
          color: "white",
          display: "grid",
          placeItems: "center",
          boxShadow: "0 8px 24px -8px color-mix(in oklab, var(--a) 60%, transparent)",
        }}
      >
        <MessageSquare size={26} strokeWidth={1.8} />
      </div>
      <h2 style={{ fontSize: 20, fontWeight: 600, margin: 0, color: "var(--ink)" }}>
        Pokušajte pitati
      </h2>
      <p
        style={{
          fontSize: 13.5,
          color: "var(--ink-3)",
          marginTop: 6,
          marginBottom: 22,
        }}
      >
        Kliknite na bilo koji prijedlog za početak ili upišite vlastito pitanje ispod.
      </p>
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(2, 1fr)",
          gap: 10,
          textAlign: "left",
        }}
      >
        {STARTERS.map(({ prompt, Icon }) => (
          <StarterCard key={prompt} prompt={prompt} Icon={Icon} onPick={onPick} />
        ))}
      </div>
    </div>
  );
}

function StarterCard({
  prompt,
  Icon,
  onPick,
}: {
  prompt: string;
  Icon: FC<{ size?: number }>;
  onPick: (p: string) => void;
}) {
  function handleEnter(el: HTMLButtonElement | null, enter: boolean) {
    if (!el) return;
    el.style.borderColor = enter ? "var(--a)" : "var(--line)";
    el.style.background = enter ? "var(--a-50)" : "var(--bg)";
  }

  return (
    <button
      type="button"
      onClick={() => onPick(prompt)}
      onMouseEnter={(e) => handleEnter(e.currentTarget, true)}
      onMouseLeave={(e) => handleEnter(e.currentTarget, false)}
      style={{
        appearance: "none",
        border: "1px solid var(--line)",
        background: "var(--bg)",
        borderRadius: 10,
        padding: "12px 14px",
        cursor: "pointer",
        fontSize: 13,
        color: "var(--ink)",
        textAlign: "left",
        transition: "border-color 0.12s, background 0.12s",
        display: "flex",
        alignItems: "flex-start",
        gap: 10,
      }}
    >
      <span
        style={{
          width: 22,
          height: 22,
          borderRadius: 6,
          flexShrink: 0,
          background: "var(--a-50)",
          color: "var(--a-600)",
          display: "grid",
          placeItems: "center",
        }}
      >
        <Icon size={12} />
      </span>
      <span style={{ lineHeight: 1.5 }}>{prompt}</span>
    </button>
  );
}
