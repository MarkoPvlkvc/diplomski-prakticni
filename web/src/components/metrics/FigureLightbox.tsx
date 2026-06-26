import { useEffect } from "react";
import { X, ChevronLeft, ChevronRight } from "lucide-react";
import { useFigureData } from "@/hooks/data/useFigureData";

interface FigureEntry {
  name: string;
  title: string;
}

interface Props {
  figures: FigureEntry[];
  index: number;
  onClose: () => void;
  onNav: (i: number) => void;
}

export function FigureLightbox({ figures, index, onClose, onNav }: Props) {
  const f = figures[index];

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      else if (e.key === "ArrowRight") onNav(Math.min(figures.length - 1, index + 1));
      else if (e.key === "ArrowLeft") onNav(Math.max(0, index - 1));
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [index, figures.length, onClose, onNav]);

  return (
    <div
      onClick={onClose}
      style={{
        position: "fixed",
        inset: 0,
        background: "rgba(15, 23, 42, 0.78)",
        backdropFilter: "blur(3px)",
        zIndex: 2147483646,
        display: "flex",
        flexDirection: "column",
        padding: "32px 56px",
      }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          color: "white",
          marginBottom: 16,
        }}
      >
        <div>
          <div
            style={{
              fontSize: 11,
              fontWeight: 600,
              letterSpacing: "0.08em",
              textTransform: "uppercase",
              color: "rgba(255,255,255,0.55)",
            }}
          >
            Figura {index + 1} / {figures.length}
          </div>
          <div style={{ fontSize: 18, fontWeight: 600, marginTop: 2 }}>{f.title}</div>
        </div>
        <button
          onClick={onClose}
          style={{
            appearance: "none",
            background: "rgba(255,255,255,0.1)",
            color: "white",
            border: "1px solid rgba(255,255,255,0.2)",
            padding: "6px 12px",
            borderRadius: 8,
            cursor: "pointer",
            fontSize: 12,
            fontWeight: 500,
            display: "inline-flex",
            alignItems: "center",
            gap: 6,
          }}
        >
          <X size={13} /> Zatvori
          <kbd
            style={{
              fontFamily: "var(--font-mono)",
              fontSize: 10,
              padding: "1px 5px",
              background: "rgba(255,255,255,0.15)",
              borderRadius: 3,
              marginLeft: 4,
            }}
          >
            Esc
          </kbd>
        </button>
      </div>

      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          flex: 1,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          position: "relative",
        }}
      >
        <button
          onClick={() => onNav(Math.max(0, index - 1))}
          disabled={index === 0}
          style={{
            appearance: "none",
            background: "rgba(255,255,255,0.1)",
            color: "white",
            border: "1px solid rgba(255,255,255,0.2)",
            width: 44,
            height: 44,
            borderRadius: "50%",
            cursor: "pointer",
            display: "grid",
            placeItems: "center",
            opacity: index === 0 ? 0.3 : 1,
            position: "absolute",
            left: -56,
            top: "50%",
            transform: "translateY(-50%)",
          }}
        >
          <ChevronLeft size={18} />
        </button>

        <div
          style={{
            background: "white",
            borderRadius: 12,
            width: "100%",
            maxWidth: 1100,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            overflow: "hidden",
            boxShadow: "0 20px 60px rgba(0,0,0,0.5)",
          }}
        >
          <img
            src={useFigureData.url(f.name)}
            alt={f.title}
            style={{ display: "block", width: "100%", height: "auto" }}
          />
        </div>

        <button
          onClick={() => onNav(Math.min(figures.length - 1, index + 1))}
          disabled={index === figures.length - 1}
          style={{
            appearance: "none",
            background: "rgba(255,255,255,0.1)",
            color: "white",
            border: "1px solid rgba(255,255,255,0.2)",
            width: 44,
            height: 44,
            borderRadius: "50%",
            cursor: "pointer",
            display: "grid",
            placeItems: "center",
            opacity: index === figures.length - 1 ? 0.3 : 1,
            position: "absolute",
            right: -56,
            top: "50%",
            transform: "translateY(-50%)",
          }}
        >
          <ChevronRight size={18} />
        </button>
      </div>

      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          marginTop: 14,
          color: "rgba(255,255,255,0.5)",
          fontSize: 11.5,
          textAlign: "center",
        }}
      >
        {"<- ->"} za navigaciju · klik izvan slike za zatvoriti
      </div>
    </div>
  );
}
