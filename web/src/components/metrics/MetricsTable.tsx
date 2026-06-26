import type { Static } from "@sinclair/typebox";
import type { MetricsSchema, ModelMetricsSchema } from "@shared/schemas";
import { Badge, Card } from "@/components/design/primitives";

type Metrics = Static<typeof MetricsSchema>;
type ModelMetrics = Static<typeof ModelMetricsSchema>;

interface ColDef {
  label: string;
  get?: (m: ModelMetrics) => number;
  format: (m: ModelMetrics) => string;
  lowerIsBetter?: boolean;
}

const COLS: ColDef[] = [
  { label: "Točnost",                get: (m) => m.accuracy,     format: (m) => m.accuracy.toFixed(3) },
  { label: "Preciznost",             get: (m) => m.precision,    format: (m) => m.precision.toFixed(3) },
  { label: "Odziv",                  get: (m) => m.recall,       format: (m) => m.recall.toFixed(3) },
  { label: "F1",                     get: (m) => m.f1,           format: (m) => m.f1.toFixed(3) },
  { label: "Train F1 / Test F1",     format: (m) => typeof m.train_f1 === "number" ? `${m.train_f1.toFixed(3)} / ${m.f1.toFixed(3)}` : "-" },
  { label: "ROC AUC",                get: (m) => m.roc_auc,      format: (m) => m.roc_auc.toFixed(3) },
  { label: "Vrijeme treniranja [s]", get: (m) => m.train_time_s, format: (m) => m.train_time_s.toFixed(2), lowerIsBetter: true },
];

const MODEL_LABEL: Record<string, string> = {
  lr:  "Logistička regresija",
  rf:  "Slučajna šuma",
  xgb: "XGBoost",
};

export function MetricsTable({ metrics }: { metrics: Metrics }) {
  const models = metrics.models;

  // For each column, compute index of winner (columns without `get` are never winners)
  const winners = COLS.map((col) => {
    if (!col.get) return -1;
    const getter = col.get;
    if (col.lowerIsBetter) {
      return models.reduce((bi, m, i) => (getter(m) < getter(models[bi]) ? i : bi), 0);
    }
    return models.reduce((bi, m, i) => (getter(m) > getter(models[bi]) ? i : bi), 0);
  });

  // Overall best = highest F1 (col index 3)
  const bestOverallIdx = winners[3];

  return (
    <Card padded={false}>
      <table className="tbl">
        <thead>
          <tr>
            <th>Model</th>
            {COLS.map((c) => (
              <th key={c.label} className="num">
                {c.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {models.map((m, mi) => (
            <tr key={m.name}>
              <td>
                <div className="row" style={{ gap: 8 }}>
                  <span
                    className="mono"
                    style={{
                      fontWeight: 700,
                      fontSize: 10.5,
                      padding: "1px 5px",
                      borderRadius: 4,
                      background: "var(--bg-2)",
                      color: "var(--ink-2)",
                    }}
                  >
                    {m.name.toUpperCase()}
                  </span>
                  <span style={{ fontWeight: 500 }}>{MODEL_LABEL[m.name] ?? m.name}</span>
                  {mi === bestOverallIdx && (
                    <Badge kind="acc" dot={false}>
                      najbolji
                    </Badge>
                  )}
                </div>
              </td>
              {COLS.map((col, ci) => {
                const isWinner = winners[ci] !== -1 && mi === winners[ci];
                return (
                  <td
                    key={col.label}
                    className="num"
                    style={{
                      color: isWinner ? "var(--a-700)" : "var(--ink)",
                      fontWeight: isWinner ? 700 : 400,
                      background: isWinner ? "var(--a-50)" : "transparent",
                    }}
                  >
                    {col.format(m)}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </Card>
  );
}
