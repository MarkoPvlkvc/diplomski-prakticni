import { Equal } from "lucide-react";
import {
  Badge,
  ViabilityBadge,
  Timing,
  Tip,
  Skel,
} from "@/components/design/primitives";
import { DisagreementBlock } from "./DisagreementBlock";
import type { FPVInputs } from "@/lib/form-fields";

type SimulationResult = {
  Tcell_C: number;
  Pel_W: number;
  residual_W: number;
  iterations: number;
  viable: boolean;
  ms: number;
};

type Prediction = {
  label: 0 | 1;
  probability: number;
  activeModel: string;
  ms: number;
};

const NotEqualIcon = ({ size = 12 }: { size?: number }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2.4"
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <line x1="5" y1="9" x2="19" y2="9" />
    <line x1="5" y1="15" x2="19" y2="15" />
    <line x1="17" y1="5" x2="7" y2="19" />
  </svg>
);

export type ComparisonPanelProps = {
  simulation: SimulationResult | undefined;
  prediction: Prediction | undefined;
  values: FPVInputs;
  model: string;
};

export function ComparisonPanel({
  simulation,
  prediction,
  values,
}: ComparisonPanelProps) {
  const agreed =
    simulation && prediction
      ? simulation.viable === (prediction.label === 1)
      : null;
  const speedup =
    simulation && prediction
      ? simulation.ms / Math.max(prediction.ms, 0.0001)
      : null;

  return (
    <div className="card" style={{ padding: 0 }}>
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "1fr 1fr",
          gap: 0,
        }}
      >
        <div
          style={{
            padding: "16px 18px",
            borderRight: "1px solid var(--line-soft)",
          }}
        >
          <div
            className="row"
            style={{ justifyContent: "space-between", marginBottom: 12 }}
          >
            <div>
              <div className="eyebrow" style={{ color: "var(--ink-4)" }}>
                Formula · C motor
              </div>
              <div style={{ fontSize: 14, fontWeight: 600, marginTop: 2 }}>
                Deterministička simulacija
              </div>
            </div>
            {simulation ? (
              <ViabilityBadge value={simulation.viable} />
            ) : (
              <Skel w={70} h={20} />
            )}
          </div>

          {simulation ? (
            <dl className="kv">
              <dt>
                <Tip tip="Temperatura ćelije (K -> °C)">Tcell</Tip>
              </dt>
              <dd>
                {simulation.Tcell_C.toFixed(2)}{" "}
                <span className="dim">°C</span>
              </dd>
              <dt>
                <Tip tip="Električna snaga modula">Pel</Tip>
              </dt>
              <dd>
                {simulation.Pel_W.toFixed(2)} <span className="dim">W</span>
              </dd>
              <dt>Residual</dt>
              <dd style={{ fontSize: 12 }}>
                {simulation.residual_W.toExponential(2)}{" "}
                <span className="dim">W</span>
              </dd>
              <dt>Iter.</dt>
              <dd>{simulation.iterations}</dd>
            </dl>
          ) : (
            <div className="col" style={{ gap: 7 }}>
              <Skel h={14} />
              <Skel h={14} />
              <Skel h={14} />
              <Skel h={14} />
            </div>
          )}

          <div style={{ marginTop: 12 }}>
            {simulation ? (
              <Timing label="Formula" ms={simulation.ms} />
            ) : (
              <span className="dim mono" style={{ fontSize: 11.5 }}>
                Učitavanje...
              </span>
            )}
          </div>
        </div>

        <div style={{ padding: "16px 18px" }}>
          <div
            className="row"
            style={{ justifyContent: "space-between", marginBottom: 12 }}
          >
            <div>
              <div className="eyebrow" style={{ color: "var(--ink-4)" }}>
                ML predviđanje
              </div>
              <div style={{ fontSize: 14, fontWeight: 600, marginTop: 2 }}>
                Surogat ONNX model
              </div>
            </div>
            {prediction ? (
              <ViabilityBadge value={prediction.label === 1} />
            ) : (
              <Skel w={70} h={20} />
            )}
          </div>

          {prediction ? (
            <>
              <dl className="kv">
                <dt>Oznaka</dt>
                <dd>{prediction.label === 1 ? "DA" : "NE"}</dd>
                <dt>Vjerojatnost</dt>
                <dd>
                  {(prediction.probability * 100).toFixed(1)}{" "}
                  <span className="dim">%</span>
                </dd>
                <dt>Model</dt>
                <dd>{prediction.activeModel.toUpperCase()}</dd>
              </dl>
              <div style={{ marginTop: 12, marginBottom: 6 }}>
                <div className="bar" style={{ height: 4 }}>
                  <div
                    style={{
                      width: `${prediction.probability * 100}%`,
                      background:
                        prediction.label === 1
                          ? "var(--pos)"
                          : "var(--neg)",
                    }}
                  />
                </div>
                <div
                  className="row"
                  style={{
                    justifyContent: "space-between",
                    marginTop: 4,
                    fontSize: 10.5,
                    color: "var(--ink-4)",
                    fontFamily: "var(--font-mono)",
                  }}
                >
                  <span>0%</span>
                  <span>granica 50%</span>
                  <span>100%</span>
                </div>
              </div>
            </>
          ) : (
            <div className="col" style={{ gap: 7 }}>
              <Skel h={14} />
              <Skel h={14} />
              <Skel h={14} />
              <Skel h={20} style={{ marginTop: 4 }} />
            </div>
          )}

          <div style={{ marginTop: 10 }}>
            {prediction ? (
              <Timing label="ML" ms={prediction.ms} />
            ) : (
              <span className="dim mono" style={{ fontSize: 11.5 }}>
                Učitavanje...
              </span>
            )}
          </div>
        </div>
      </div>

      {agreed !== null && simulation && prediction && speedup !== null && (
        <div
          style={{
            padding: "12px 18px",
            background: "var(--bg-1)",
            borderTop: "1px solid var(--line-soft)",
            display: "flex",
            alignItems: "center",
            gap: 14,
            flexWrap: "wrap",
          }}
        >
          <Badge
            kind={agreed ? "pos" : "warn"}
            icon={
              agreed ? (
                <Equal size={12} strokeWidth={2.2} />
              ) : (
                <NotEqualIcon size={12} />
              )
            }
          >
            {agreed ? "Podudaranje" : "Nepodudaranje"}
          </Badge>
          <span className="muted" style={{ fontSize: 12.5 }}>
            ML je{" "}
            <span
              className="mono"
              style={{ color: "var(--ink)", fontWeight: 600 }}
            >
              {speedup.toFixed(1)}x
            </span>{" "}
            brži
          </span>
          {!agreed && (
            <DisagreementBlock values={values} formula={simulation} />
          )}
        </div>
      )}
    </div>
  );
}
