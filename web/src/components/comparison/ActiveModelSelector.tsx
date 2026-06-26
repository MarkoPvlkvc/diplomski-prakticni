import { MODEL_LABELS, type ModelName } from "@/hooks/useActiveModel";

export type { ModelName };

export function ActiveModelSelector({
  value,
  onChange,
}: {
  value: ModelName;
  onChange: (v: ModelName) => void;
}) {
  return (
    <div className="row" style={{ gap: 8 }}>
      <label style={{ fontSize: 11.5, color: "var(--ink-3)", fontWeight: 500 }}>
        Aktivni model
      </label>
      <select
        className="select"
        value={value}
        onChange={(e) => onChange(e.target.value as ModelName)}
        style={{ padding: "5px 26px 5px 9px", fontSize: 12.5 }}
      >
        {(Object.entries(MODEL_LABELS) as [ModelName, string][]).map(
          ([k, label]) => (
            <option key={k} value={k}>
              {label}
            </option>
          ),
        )}
      </select>
    </div>
  );
}
