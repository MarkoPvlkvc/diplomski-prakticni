import { useState, useMemo, useEffect } from "react";
import {
  Layers,
  Grid3x3,
  Sun,
  Zap,
  Wind,
  Clock,
  FlaskConical,
} from "lucide-react";
import {
  Field,
  Chevron,
} from "@/components/design/primitives";
import {
  FPV_FIELDS,
  FPV_DEFAULTS,
  GROUP_LABELS,
  type FieldDef,
  type FPVInputs,
} from "@/lib/form-fields";

type BoundaryEntry = {
  warn: number;
  danger: number;
  label: string;
  inverse?: boolean;
};

const BOUNDARIES: Partial<Record<keyof FPVInputs, BoundaryEntry>> = {
  wave_height_m:     { warn: 0.85, danger: 1.0,  label: "Visoki valovi, blizu praga pogodnosti" },
  v_ref_ms:          { warn: 11,   danger: 14,   label: "Jak vjetar, mehanička opterećenja" },
  salt_thickness_mm: { warn: 0.7,  danger: 0.9,  label: "Debeli sloj soli, gubici prijenosa svjetla" },
  Tair_C:            { warn: 38,   danger: 45,   label: "Visoka temperatura zraka" },
  G_Wm2:             { warn: 350,  danger: 200,  label: "Nisko sunčevo zračenje", inverse: true },
};

function fieldStatus(
  name: keyof FPVInputs,
  v: number,
): { level: "warn" | "danger"; tip: string } | null {
  const b = BOUNDARIES[name];
  if (!b || !Number.isFinite(v)) return null;
  if (b.inverse) {
    if (v < b.danger) return { level: "danger", tip: b.label };
    if (v < b.warn)   return { level: "warn",   tip: b.label };
  } else {
    if (v > b.danger) return { level: "danger", tip: b.label };
    if (v > b.warn)   return { level: "warn",   tip: b.label };
  }
  return null;
}

type GroupKey = FieldDef["group"];

const GROUP_ICONS: Record<GroupKey, React.ReactNode> = {
  categorical: <Layers size={14} />,
  geometric:   <Grid3x3 size={14} />,
  optical:     <Sun size={14} />,
  thermal:     <Zap size={14} />,
  wind:        <Wind size={14} />,
  aging:       <Clock size={14} />,
  salt:        <FlaskConical size={14} />,
};

function GroupGrid({
  fields,
  values,
  onChange,
}: {
  fields: FieldDef[];
  values: FPVInputs;
  onChange: (name: keyof FPVInputs, v: number) => void;
}) {
  return (
    <div style={{ display: "grid", gridTemplateColumns: "repeat(2, 1fr)", gap: "14px 18px" }}>
      {fields.map((f) => {
        const st = fieldStatus(f.name, values[f.name]);
        return (
          <Field
            key={f.name}
            label={f.label}
            value={values[f.name]}
            onChange={(v) => onChange(f.name, v)}
            min={f.min}
            max={f.max}
            step={f.step}
            status={st?.level}
            statusTip={st?.tip}
          />
        );
      })}
    </div>
  );
}

export type FPVInputFormProps = {
  onChange: (inputs: FPVInputs) => void;
  debounceMs?: number;
  initialInputs?: FPVInputs;
};

export function FPVInputForm({
  onChange,
  debounceMs = 200,
  initialInputs,
}: FPVInputFormProps) {
  const [values, setValues] = useState<FPVInputs>(initialInputs ?? FPV_DEFAULTS);
  const [open, setOpen] = useState<GroupKey>("categorical");

  useEffect(() => {
    const id = setTimeout(() => onChange(values), debounceMs);
    return () => clearTimeout(id);
  }, [values, debounceMs, onChange]);

  const grouped = useMemo(() => {
    const m: Record<string, FieldDef[]> = {};
    for (const f of FPV_FIELDS) (m[f.group] ||= []).push(f);
    return m as Record<GroupKey, FieldDef[]>;
  }, []);

  const groupOrder: GroupKey[] = [
    "categorical", "geometric", "optical", "thermal", "wind", "aging", "salt",
  ];

  function setField(name: keyof FPVInputs, v: number) {
    setValues((prev) => ({ ...prev, [name]: v }));
  }

  return (
    <div className="card" style={{ padding: 0, overflow: "hidden" }}>
      {groupOrder.map((groupKey, i) => {
        const fields = grouped[groupKey] ?? [];
        const isOpen = open === groupKey;

        const flags = fields.reduce(
          (acc, f) => {
            const s = fieldStatus(f.name, values[f.name]);
            if (s?.level === "danger") acc.danger++;
            else if (s?.level === "warn") acc.warn++;
            return acc;
          },
          { warn: 0, danger: 0 },
        );
        const flagged = flags.danger + flags.warn;
        const flagColor = flags.danger
          ? "var(--neg)"
          : flags.warn
            ? "var(--warn)"
            : undefined;

        return (
          <div
            key={groupKey}
            style={{
              borderBottom:
                i < groupOrder.length - 1
                  ? "1px solid var(--line-soft)"
                  : undefined,
            }}
          >
            <button
              onClick={() => setOpen(isOpen ? "categorical" : groupKey)}
              style={{
                appearance: "none",
                border: 0,
                background: isOpen ? "var(--bg-1)" : "transparent",
                width: "100%",
                display: "flex",
                alignItems: "center",
                gap: 10,
                padding: "12px 16px",
                cursor: "pointer",
                textAlign: "left",
                transition: "background 0.18s",
              }}
            >
              <span
                style={{
                  width: 24,
                  height: 24,
                  borderRadius: 6,
                  background: isOpen ? "var(--a-50)" : "var(--bg-2)",
                  color: isOpen ? "var(--a-600)" : "var(--ink-3)",
                  display: "grid",
                  placeItems: "center",
                  transition: "background 0.18s, color 0.18s",
                  flexShrink: 0,
                }}
              >
                {GROUP_ICONS[groupKey]}
              </span>
              <span style={{ fontWeight: 600, fontSize: 13, color: "var(--ink)" }}>
                {GROUP_LABELS[groupKey]}
              </span>
              {flagged > 0 && (
                <span
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: 5,
                    marginLeft: 4,
                    fontSize: 11,
                    fontWeight: 600,
                    color: flagColor,
                    padding: "1px 7px",
                    borderRadius: 999,
                    background: flags.danger ? "var(--neg-bg)" : "var(--warn-bg)",
                    border: `1px solid ${flags.danger ? "var(--neg-line)" : "var(--warn-line)"}`,
                  }}
                >
                  <span
                    style={{
                      width: 5,
                      height: 5,
                      borderRadius: "50%",
                      background: "currentColor",
                    }}
                  />
                  {flagged}
                </span>
              )}
              <span
                className="dim"
                style={{
                  fontSize: 11,
                  marginLeft: "auto",
                  fontFamily: "var(--font-mono)",
                }}
              >
                {fields.length} polja
              </span>
              <Chevron open={isOpen} size={14} />
            </button>

            <div
              style={{
                display: "grid",
                gridTemplateRows: isOpen ? "1fr" : "0fr",
                transition: "grid-template-rows 0.24s ease",
                background: "var(--bg)",
              }}
            >
              <div style={{ overflow: "hidden", minHeight: 0 }}>
                <div
                  style={{
                    padding: "10px 18px 20px",
                    opacity: isOpen ? 1 : 0,
                    transition: "opacity 0.18s ease",
                    transitionDelay: isOpen ? "0.06s" : "0s",
                  }}
                >
                  <GroupGrid
                    fields={fields}
                    values={values}
                    onChange={setField}
                  />
                </div>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
