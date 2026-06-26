import { useState } from "react";
import { RotateCcw, Eye, EyeOff } from "lucide-react";
import {
  Segmented,
  Skel,
  Badge,
  ErrBlock,
} from "@/components/design/primitives";
import { useBatchComparison } from "@/hooks/data/useBatchComparison";
import type { FPVInputs } from "@/lib/form-fields";
import type { ModelName } from "@/hooks/useActiveModel";

export type BatchComparisonPanelProps = {
  inputs: FPVInputs;
  model: ModelName;
};

type BatchMode = "same" | "random";

function agreementKind(rate: number): "pos" | "neu" | "neg" {
  if (rate >= 0.95) return "pos";
  if (rate >= 0.8) return "neu";
  return "neg";
}

export function BatchComparisonPanel({ inputs, model }: BatchComparisonPanelProps) {
  const [mode, setMode] = useState<BatchMode>("same");
  const [n, setN] = useState(100);
  const [seed, setSeed] = useState(42);
  const [showMismatch, setShowMismatch] = useState(false);

  const { mutate, data, isPending, error } = useBatchComparison();

  function handleRun() {
    mutate({
      mode,
      n,
      model,
      inputs: mode === "same" ? inputs : undefined,
      seed: mode === "random" ? seed : undefined,
    });
  }

  return (
    <div className="card">
      <div className="card-body">
        <div
          className="row"
          style={{ gap: 14, flexWrap: "wrap", marginBottom: 14 }}
        >
          <Segmented<BatchMode>
            value={mode}
            onChange={setMode}
            options={[
              { value: "same", label: "Isti ulaz xN" },
              { value: "random", label: "Slučajni uzorci xN" },
            ]}
          />
          <div className="row" style={{ gap: 6 }}>
            <label style={{ fontSize: 12, color: "var(--ink-3)" }}>N</label>
            <input
              className="input"
              type="number"
              min={1}
              max={1000}
              value={n}
              onChange={(e) =>
                setN(Math.min(1000, Math.max(1, Number(e.target.value) || 1)))
              }
              style={{ width: 90 }}
            />
          </div>
          {mode === "random" && (
            <div className="row" style={{ gap: 6 }}>
              <label style={{ fontSize: 12, color: "var(--ink-3)" }}>Seed</label>
              <input
                className="input"
                type="number"
                value={seed}
                onChange={(e) => setSeed(Number(e.target.value) || 0)}
                style={{ width: 80 }}
              />
            </div>
          )}
          <div className="spacer" />
          <button
            className="btn btn-primary"
            disabled={isPending}
            onClick={handleRun}
          >
            {isPending ? (
              <>
                <RotateCcw
                  size={13}
                  style={{ animation: "spin 0.8s linear infinite" }}
                />
                {" "}U tijeku...
              </>
            ) : (
              "Pokreni"
            )}
          </button>
        </div>

        {!data && !isPending && !error && (
          <div
            style={{
              padding: "28px 0",
              textAlign: "center",
              color: "var(--ink-4)",
              fontSize: 13,
            }}
          >
            Pokreni benchmark da vidiš mjerenja vremena i poklapanje predviđanja.
          </div>
        )}

        {isPending && (
          <div className="col" style={{ gap: 8, padding: "20px 0" }}>
            <div className="muted" style={{ fontSize: 12.5 }}>
              Pokrećem {n} usporedbi · model {model.toUpperCase()}...
            </div>
            <Skel h={28} />
            <Skel h={70} />
          </div>
        )}

        {error && (
          <ErrBlock
            code={"code" in error ? String((error as { code: unknown }).code) : undefined}
            message={error.message}
          />
        )}

        {data && !isPending && (
          <div className="col" style={{ gap: 16 }}>
            <div
              style={{
                padding: "16px 18px",
                background: "var(--a-50)",
                border: "1px solid var(--a-100)",
                borderRadius: "var(--radius-lg)",
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
              }}
            >
              <div>
                <div
                  style={{
                    fontSize: 11,
                    color: "var(--a-700)",
                    fontWeight: 600,
                    letterSpacing: "0.06em",
                    textTransform: "uppercase",
                  }}
                >
                  Brzina
                </div>
                <div
                  style={{
                    fontSize: 24,
                    fontWeight: 600,
                    color: "var(--ink)",
                    marginTop: 2,
                  }}
                >
                  {data.speedup >= 1 ? "ML je brži" : "Formula je brža"}{" "}
                  <span
                    className="mono"
                    style={{ color: "var(--a-700)" }}
                  >
                    {Math.abs(data.speedup).toFixed(1)}x
                  </span>
                </div>
              </div>
              <Badge kind={agreementKind(data.agreement.matchRate)}>
                Slaganje: {(data.agreement.matchRate * 100).toFixed(1)}% (
                {data.agreement.matchCount}/{data.n})
              </Badge>
            </div>

            <div
              style={{
                display: "grid",
                gridTemplateColumns: "1fr 1fr",
                gap: 14,
              }}
            >
              <div className="card" style={{ boxShadow: "none" }}>
                <header className="card-hd" style={{ padding: "10px 14px" }}>
                  <h3 style={{ fontSize: 12.5 }}>Formula (C motor)</h3>
                </header>
                <table className="tbl">
                  <tbody>
                    {(
                      [
                        ["Ukupno", data.formula.totalMs],
                        ["Prosjek", data.formula.avgMs],
                        ["p50", data.formula.p50Ms],
                        ["p95", data.formula.p95Ms],
                        ["p99", data.formula.p99Ms],
                        ["Min", data.formula.minMs],
                        ["Maks", data.formula.maxMs],
                      ] as [string, number][]
                    ).map(([k, v]) => (
                      <tr key={k}>
                        <td
                          style={{ color: "var(--ink-3)", padding: "7px 14px" }}
                        >
                          {k}
                        </td>
                        <td className="num" style={{ padding: "7px 14px" }}>
                          {v.toFixed(2)} <span className="dim">ms</span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="card" style={{ boxShadow: "none" }}>
                <header className="card-hd" style={{ padding: "10px 14px" }}>
                  <h3 style={{ fontSize: 12.5 }}>ML predviđanje (skupno)</h3>
                </header>
                <div
                  style={{
                    padding: "8px 14px",
                    borderBottom: "1px solid var(--line-soft)",
                    color: "var(--ink-3)",
                    fontSize: 11.5,
                    fontStyle: "italic",
                  }}
                >
                  Jedan skupni ONNX poziv; distribucija po uzorku nije
                  primjenjiva.
                </div>
                <table className="tbl">
                  <tbody>
                    <tr>
                      <td style={{ color: "var(--ink-3)", padding: "7px 14px" }}>
                        Ukupno
                      </td>
                      <td className="num" style={{ padding: "7px 14px" }}>
                        {data.ml.totalMs.toFixed(2)}{" "}
                        <span className="dim">ms</span>
                      </td>
                    </tr>
                    <tr>
                      <td style={{ color: "var(--ink-3)", padding: "7px 14px" }}>
                        Prosjek/uzorak
                      </td>
                      <td className="num" style={{ padding: "7px 14px" }}>
                        {data.ml.avgMs.toFixed(3)}{" "}
                        <span className="dim">ms</span>
                      </td>
                    </tr>
                    <tr>
                      <td style={{ color: "var(--ink-3)", padding: "7px 14px" }}>
                        Propusnost
                      </td>
                      <td className="num" style={{ padding: "7px 14px" }}>
                        {Math.round(data.ml.throughputPerSec).toLocaleString()}{" "}
                        <span className="dim">/s</span>
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>

            {data.agreement.mismatches.length > 0 && (
              <div>
                <button
                  className="btn btn-sm"
                  onClick={() => setShowMismatch((s) => !s)}
                >
                  {showMismatch ? (
                    <EyeOff size={12} />
                  ) : (
                    <Eye size={12} />
                  )}
                  {" "}
                  {showMismatch
                    ? `Sakrij nepodudaranja (${data.agreement.mismatches.length})`
                    : `Prikaži nepodudaranja (${data.agreement.mismatches.length})`}
                </button>
                {showMismatch && (
                  <div
                    className="log"
                    style={{ marginTop: 8, height: "auto", maxHeight: 180 }}
                  >
                    {data.agreement.mismatches.map((m) => (
                      <div key={m.idx}>
                        <span className="l-ts">
                          #{String(m.idx).padStart(3, "0")}
                        </span>
                        {" · "}formula={m.formulaLabel === 1 ? "DA" : "NE"}
                        {" · "}ml={m.mlLabel === 1 ? "DA" : "NE"}{" "}
                        <span className="dim">
                          (prob={m.mlProbability.toFixed(2)})
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
