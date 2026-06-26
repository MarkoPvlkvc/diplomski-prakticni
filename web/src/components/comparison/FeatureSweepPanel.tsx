import { useState, useMemo } from "react";
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
} from "recharts";
import { ErrBlock } from "@/components/design/primitives";
import { useFeatureSweep } from "@/hooks/data/useFeatureSweep";
import { FPV_FIELDS, FPV_DEFAULTS, GROUP_LABELS, type FPVInputs } from "@/lib/form-fields";

// Palette for model lines, consistent with project colors (red = formula ref, blue family = models)
const MODEL_COLORS = ["#5cb85c", "#5bc0de", "#f0ad4e", "#9b59b6", "#1abc9c"];
// Stepped formula reference line uses a muted red to echo the formula color in BatchComparisonPanel
const FORMULA_COLOR = "#d9534f";

// Only continuous (non-categorical) fields can be meaningfully swept
const SWEEPABLE_FIELDS = FPV_FIELDS.filter((f) => f.group !== "categorical");

type ChartRow = {
  value: number;
  formula_viable_num: number;
  [key: string]: number;
};

export function FeatureSweepPanel() {
  const [selectedFeature, setSelectedFeature] = useState<keyof FPVInputs>("G_Wm2");
  const [baseline, setBaseline] = useState<FPVInputs>(FPV_DEFAULTS);
  const { mutate, data, isPending, error } = useFeatureSweep();

  const selectedFieldDef = SWEEPABLE_FIELDS.find((f) => f.name === selectedFeature)
    ?? SWEEPABLE_FIELDS[0];

  function handleRun() {
    mutate({
      baseline,
      feature: selectedFeature,
      min: selectedFieldDef.min,
      max: selectedFieldDef.max,
      steps: 50,
    });
  }

  // Flatten nested probabilities for Recharts; avoids reliance on string-path dataKey
  // which varies by Recharts version. Each row: { value, formula_viable_num, [modelName]: prob }
  const chartData = useMemo<ChartRow[]>(() => {
    if (!data) return [];
    return data.points.map((pt) => {
      const row: ChartRow = {
        value: pt.value,
        formula_viable_num: pt.formula_viable ? 1 : 0,
      };
      for (const [model, prob] of Object.entries(pt.probabilities)) {
        row[model] = prob;
      }
      return row;
    });
  }, [data]);

  const modelNames = useMemo<string[]>(() => {
    if (!data || data.points.length === 0) return [];
    return Object.keys(data.points[0].probabilities);
  }, [data]);

  const modelCount = modelNames.length;
  const pointCount = data?.points.length ?? 50;

  // Group ALL 30 fields by group label for the baseline form (categoricals included so the
  // user can set e.g. tech_index before sweeping G_Wm2). The picker still uses SWEEPABLE_FIELDS.
  const groupedFields = useMemo(() => {
    const groups: Partial<Record<string, typeof FPV_FIELDS[number][]>> = {};
    for (const f of FPV_FIELDS) {
      if (!groups[f.group]) groups[f.group] = [];
      groups[f.group]!.push(f);
    }
    return groups;
  }, []);

  return (
    <div className="card">
      <div className="card-body">
        <p style={{ fontSize: 12.5, color: "var(--ink-3)", margin: "0 0 14px" }}>
          Pratite kako se vjerojatnost ispravnosti svakog modela mijenja kada jedan ulazni parametar prelazi
          cijeli raspon, dok ostali ostaju na zadanim vrijednostima. Formula (C motor) prikazana je kao
          referentna stepenica.
        </p>

        <div className="row" style={{ gap: 10, alignItems: "center", marginBottom: 14 }}>
          <label
            htmlFor="feature-sweep-picker"
            style={{ fontSize: 12, color: "var(--ink-3)", whiteSpace: "nowrap" }}
          >
            Ulazni parametar
          </label>
          <select
            id="feature-sweep-picker"
            className="select"
            value={selectedFeature}
            onChange={(e) => setSelectedFeature(e.target.value as keyof FPVInputs)}
            style={{ fontSize: 12.5 }}
          >
            {SWEEPABLE_FIELDS.map((f) => (
              <option key={f.name} value={f.name}>
                {f.label}
              </option>
            ))}
          </select>
        </div>

        <details style={{ marginBottom: 16 }}>
          <summary
            style={{
              cursor: "pointer",
              fontSize: 12.5,
              fontWeight: 600,
              color: "var(--ink-2)",
              userSelect: "none",
              marginBottom: 8,
            }}
          >
            Polazna konfiguracija
          </summary>
          <div className="col" style={{ gap: 14, marginTop: 10 }}>
            {(Object.entries(groupedFields) as [string, typeof FPV_FIELDS[number][]][]).map(
              ([group, fields]) => (
                <div key={group}>
                  <div
                    style={{
                      fontSize: 11,
                      fontWeight: 600,
                      color: "var(--ink-4)",
                      letterSpacing: "0.06em",
                      textTransform: "uppercase",
                      marginBottom: 6,
                    }}
                  >
                    {GROUP_LABELS[group as keyof typeof GROUP_LABELS] ?? group}
                  </div>
                  <div className="col" style={{ gap: 6 }}>
                    {fields.map((f) => {
                      const isSwept = f.name === selectedFeature;
                      return (
                        <div
                          key={f.name}
                          className="row"
                          style={{ gap: 10, alignItems: "center" }}
                        >
                          <label
                            style={{
                              fontSize: 12,
                              color: "var(--ink-3)",
                              minWidth: 200,
                              flexShrink: 0,
                            }}
                          >
                            {f.label}
                          </label>
                          {isSwept ? (
                            <span
                              className="badge badge-acc"
                              data-testid="sweep-pill"
                              style={{ fontSize: 11 }}
                            >
                              Trenutno se prelazi
                            </span>
                          ) : (
                            <>
                              <input
                                type="range"
                                min={f.min}
                                max={f.max}
                                step={f.step}
                                value={baseline[f.name]}
                                onChange={(e) =>
                                  setBaseline((prev) => ({
                                    ...prev,
                                    [f.name]: Number(e.target.value),
                                  }))
                                }
                                style={{ flex: 1 }}
                              />
                              <span
                                className="mono"
                                style={{
                                  fontSize: 11.5,
                                  color: "var(--ink-2)",
                                  minWidth: 50,
                                  textAlign: "right",
                                }}
                              >
                                {baseline[f.name]}
                              </span>
                            </>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              ),
            )}
          </div>
        </details>

        <div className="row" style={{ gap: 12, alignItems: "center", marginBottom: 16 }}>
          <button
            className="btn btn-primary"
            type="button"
            onClick={handleRun}
            disabled={isPending}
          >
            {isPending ? "Računam..." : "Pokreni"}
          </button>
          <span style={{ fontSize: 12, color: "var(--ink-4)" }}>
            {pointCount} točaka · {modelCount > 0 ? modelCount : "?"} modela
          </span>
        </div>

        {error && <ErrBlock message={error.message} />}

        {data && chartData.length > 0 ? (
          <div
            data-testid="feature-sweep-chart"
            style={{ height: 300, width: "100%" }}
          >
            <ResponsiveContainer>
              <LineChart
                data={chartData}
                margin={{ top: 16, right: 24, bottom: 24, left: 8 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="var(--line-soft)" />
                <XAxis
                  dataKey="value"
                  type="number"
                  domain={["auto", "auto"]}
                  tickFormatter={(v: number) => v.toLocaleString("hr-HR")}
                  label={{
                    value: selectedFieldDef.label,
                    position: "insideBottom",
                    offset: -12,
                    fontSize: 11,
                  }}
                />
                {/* Single Y-axis [0, 1] works for both P(viable) and the 0/1 formula step.
                    A separate right axis would duplicate the scale with no added information. */}
                <YAxis
                  domain={[0, 1]}
                  tickFormatter={(v: number) => v.toFixed(1)}
                  label={{ value: "P(ispravan)", angle: -90, position: "insideLeft", fontSize: 11 }}
                />
                <Tooltip
                  formatter={(v: unknown, name: unknown) => [
                    typeof v === "number" ? v.toFixed(3) : String(v),
                    String(name),
                  ]}
                  labelFormatter={(label: unknown) =>
                    `${selectedFieldDef.label}: ${typeof label === "number" ? label.toLocaleString("hr-HR") : String(label)}`
                  }
                />
                <Legend />
                {modelNames.map((model, i) => (
                  <Line
                    key={model}
                    type="monotone"
                    dataKey={model}
                    name={model.toUpperCase()}
                    stroke={MODEL_COLORS[i % MODEL_COLORS.length]}
                    dot={false}
                    strokeWidth={1.8}
                  />
                ))}
                <Line
                  type="step"
                  dataKey="formula_viable_num"
                  name="Formula (ispravan)"
                  stroke={FORMULA_COLOR}
                  strokeDasharray="5 3"
                  strokeOpacity={0.65}
                  dot={false}
                  strokeWidth={1.5}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        ) : (
          !isPending && (
            <div
              style={{
                padding: "30px 0",
                textAlign: "center",
                color: "var(--ink-4)",
                fontSize: 12.5,
              }}
            >
              Odaberi parametar i konfiguraciju pa klikni Pokreni; graf prikazuje krivulju osjetljivosti.
            </div>
          )
        )}
      </div>
    </div>
  );
}
