import type { Static } from "@sinclair/typebox";
import type { MetricsSchema } from "@shared/schemas";
import { Card } from "@/components/design/primitives";

type ModelMetrics = Static<typeof MetricsSchema>["models"][number];

const MODEL_LABEL: Record<string, string> = {
  lr:  "Logistička regresija",
  rf:  "Slučajna šuma",
  xgb: "XGBoost",
};

export function BestParamsSection({ models }: { models: ModelMetrics[] }) {
  return (
    <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 14 }}>
      {models.map((m) => (
        <Card
          key={m.name}
          title={
            <span className="row" style={{ gap: 8 }}>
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
              {MODEL_LABEL[m.name] ?? m.name}
            </span>
          }
        >
          {Object.keys(m.best_params).length === 0 ? (
            <div className="dim" style={{ fontSize: 12.5 }}>
              Nema podešenih hiperparametara.
            </div>
          ) : (
            <dl className="kv" style={{ gridTemplateColumns: "1fr auto", rowGap: 6 }}>
              {Object.entries(m.best_params).map(([k, v]) => (
                <span key={k} style={{ display: "contents" }}>
                  <dt style={{ fontFamily: "var(--font-mono)", fontSize: 12 }}>{k}</dt>
                  <dd>{typeof v === "string" ? v : JSON.stringify(v)}</dd>
                </span>
              ))}
            </dl>
          )}
        </Card>
      ))}
    </div>
  );
}
