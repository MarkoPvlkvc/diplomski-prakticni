import { useFigureData } from "@/hooks/data/useFigureData";

interface Props {
  name: string;
  title: string;
  idx: number;
  onOpen: (i: number) => void;
}

export function FigureCard({ name, title, idx, onOpen }: Props) {
  return (
    <button
      onClick={() => onOpen(idx)}
      className="fig-card"
      style={{
        appearance: "none",
        border: "1px solid var(--line)",
        padding: 0,
        background: "var(--bg)",
        borderRadius: "var(--radius-lg)",
        cursor: "zoom-in",
        textAlign: "left",
        width: "100%",
        boxShadow: "var(--shadow-1)",
        overflow: "hidden",
        transition: "transform 0.15s ease, box-shadow 0.15s ease, border-color 0.15s ease",
      }}
    >
      <header
        style={{
          padding: "10px 14px",
          borderBottom: "1px solid var(--line-soft)",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
        }}
      >
        <span style={{ fontSize: 12, fontWeight: 600, color: "var(--ink)" }}>{title}</span>
        <span style={{ fontSize: 10.5, color: "var(--ink-4)", fontFamily: "var(--font-mono)" }}>
          PNG
        </span>
      </header>
      <img
        src={useFigureData.url(name)}
        alt={title}
        style={{
          display: "block",
          width: "100%",
          height: "auto",
          aspectRatio: "4 / 3",
          objectFit: "contain",
          background: "var(--bg-1)",
        }}
        loading="lazy"
      />
    </button>
  );
}
