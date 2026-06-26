import { Sun, Snowflake, Zap, Waves } from "lucide-react";
import type { Preset } from "@/lib/presets";

const PRESET_ICONS: Record<string, React.ReactNode> = {
  "adriatic-summer": <Sun size={13} />,
  "north-sea-winter": <Snowflake size={13} />,
  tropical: <Zap size={13} />,
  "calm-cool": <Waves size={13} />,
};

export function PresetChips({
  presets,
  onApply,
}: {
  presets: Preset[];
  onApply: (preset: Preset) => void;
}) {
  return (
    <div
      style={{
        display: "flex",
        flexWrap: "wrap",
        gap: 6,
        marginBottom: 12,
        padding: "10px 12px",
        background: "var(--bg-1)",
        border: "1px solid var(--line-soft)",
        borderRadius: "var(--radius-lg)",
      }}
    >
      <span className="eyebrow" style={{ width: "100%", marginBottom: 4, fontSize: 10 }}>
        Predlošci
      </span>
      {presets.map((p) => (
        <button
          key={p.id}
          className="chip"
          onClick={() => onApply(p)}
          title={p.description}
          style={{ padding: "6px 10px", fontSize: 12 }}
        >
          <span
            className="chip-ico"
            style={{
              color: "var(--a-600)",
              background: "var(--a-50)",
              width: 18,
              height: 18,
            }}
          >
            {PRESET_ICONS[p.id] ?? <Sun size={13} />}
          </span>
          {p.label}
        </button>
      ))}
    </div>
  );
}
