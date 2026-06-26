import { useState, useMemo } from "react";
import { X as XIcon } from "lucide-react";
import { ViabilityBadge, Badge } from "@/components/design/primitives";
import type { FPVInputs } from "@/lib/form-fields";

type SnapFormula = {
  Tcell_C: number;
  Pel_W: number;
  viable: boolean;
};

type SnapPrediction = {
  label: 0 | 1;
  probability: number;
};

export type Snapshot = {
  id: string;
  name: string;
  values: FPVInputs;
  formula: SnapFormula;
  prediction: SnapPrediction;
  modelName: string;
  ts: number;
};

export type SnapshotCardProps = {
  snap: Snapshot;
  current: FPVInputs;
  onLoad: () => void;
  onRename: (name: string) => void;
  onDelete: () => void;
};

export function SnapshotCard({
  snap,
  current,
  onLoad,
  onRename,
  onDelete,
}: SnapshotCardProps) {
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(snap.name);

  const diffs = useMemo(() => {
    let count = 0;
    for (const k of Object.keys(snap.values) as (keyof FPVInputs)[]) {
      if (snap.values[k] !== current[k]) count++;
    }
    return count;
  }, [snap, current]);

  const dt = new Date(snap.ts);
  const ts = `${dt.getHours().toString().padStart(2, "0")}:${dt.getMinutes().toString().padStart(2, "0")}`;

  function commitRename() {
    onRename(name);
    setEditing(false);
  }

  return (
    <div
      className="card"
      style={{
        padding: 14,
        display: "flex",
        flexDirection: "column",
        gap: 10,
      }}
    >
      <div className="row" style={{ justifyContent: "space-between", gap: 8 }}>
        {editing ? (
          <input
            className="input"
            value={name}
            autoFocus
            onChange={(e) => setName(e.target.value)}
            onBlur={commitRename}
            onKeyDown={(e) => {
              if (e.key === "Enter") commitRename();
            }}
            style={{ fontSize: 13, fontWeight: 600, padding: "4px 6px" }}
          />
        ) : (
          <button
            onClick={() => setEditing(true)}
            style={{
              appearance: "none",
              border: 0,
              background: "transparent",
              fontSize: 13.5,
              fontWeight: 600,
              color: "var(--ink)",
              cursor: "text",
              padding: 0,
              textAlign: "left",
            }}
          >
            {snap.name}
          </button>
        )}
        <button
          onClick={onDelete}
          title="Obriši"
          style={{
            appearance: "none",
            border: 0,
            background: "transparent",
            color: "var(--ink-4)",
            cursor: "pointer",
            padding: 4,
            borderRadius: 4,
            display: "grid",
            placeItems: "center",
            transition: "color 0.15s, background 0.15s",
          }}
          onMouseEnter={(e) => {
            e.currentTarget.style.color = "var(--neg)";
            e.currentTarget.style.background = "var(--neg-bg)";
          }}
          onMouseLeave={(e) => {
            e.currentTarget.style.color = "var(--ink-4)";
            e.currentTarget.style.background = "transparent";
          }}
        >
          <XIcon size={12} />
        </button>
      </div>

      <div className="row" style={{ gap: 6, flexWrap: "wrap" }}>
        <ViabilityBadge value={snap.formula.viable} />
        <ViabilityBadge value={snap.prediction.label === 1} />
        <Badge kind="neu">{snap.modelName.toUpperCase()}</Badge>
      </div>

      <dl className="kv" style={{ rowGap: 4, fontSize: 12 }}>
        <dt style={{ fontSize: 11.5 }}>Tcell</dt>
        <dd style={{ fontSize: 12 }}>
          {snap.formula.Tcell_C.toFixed(1)} <span className="dim">°C</span>
        </dd>
        <dt style={{ fontSize: 11.5 }}>Pel</dt>
        <dd style={{ fontSize: 12 }}>
          {snap.formula.Pel_W.toFixed(0)} <span className="dim">W</span>
        </dd>
        <dt style={{ fontSize: 11.5 }}>ML pouzdanost</dt>
        <dd style={{ fontSize: 12 }}>
          {(snap.prediction.probability * 100).toFixed(1)}{" "}
          <span className="dim">%</span>
        </dd>
      </dl>

      <div
        className="row"
        style={{
          justifyContent: "space-between",
          paddingTop: 8,
          borderTop: "1px solid var(--line-soft)",
        }}
      >
        <span className="dim" style={{ fontSize: 11 }}>
          {diffs === 0 ? "identično trenutnom" : `${diffs} razlika`} · {ts}
        </span>
        <button className="btn btn-sm" onClick={onLoad} title="Učitaj ovu konfiguraciju">
          Učitaj
        </button>
      </div>
    </div>
  );
}
