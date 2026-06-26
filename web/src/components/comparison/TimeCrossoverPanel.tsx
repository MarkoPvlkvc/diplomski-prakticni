import { useState } from "react";
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ReferenceLine,
  ResponsiveContainer,
} from "recharts";
import { ErrBlock } from "@/components/design/primitives";
import { useTimeCrossover } from "@/hooks/data/useTimeCrossover";
import { useActiveModel, MODEL_LABELS } from "@/hooks/useActiveModel";

export function TimeCrossoverPanel() {
  const [activeModel] = useActiveModel();
  const [maxN, setMaxN] = useState(1000);
  const { mutate, data, isPending, error } = useTimeCrossover();

  function handleRun() {
    mutate({ maxN, activeModel });
  }

  return (
    <div className="card">
      <div className="card-body">
        <p style={{ fontSize: 12.5, color: "var(--ink-3)", margin: "0 0 12px" }}>
          Kumulativno vrijeme formule (N sekvencijalnih poziva) naspram ML-a (jedan batched poziv) za aktivni model
          {" "}<strong>{MODEL_LABELS[activeModel]}</strong>. Mjeri se na fiksnoj zadanoj konfiguraciji panela.
        </p>

        <div className="row" style={{ gap: 12, alignItems: "end", marginBottom: 14 }}>
          <div className="row" style={{ gap: 6 }}>
            <label htmlFor="time-crossover-maxN" style={{ fontSize: 12, color: "var(--ink-3)" }}>
              maxN
            </label>
            <input
              id="time-crossover-maxN"
              className="input"
              type="number"
              min={1}
              max={10000}
              value={maxN}
              onChange={(e) =>
                setMaxN(Math.min(10000, Math.max(1, Number(e.target.value) || 1)))
              }
              style={{ width: 110 }}
            />
          </div>
          <button
            className="btn btn-primary"
            type="button"
            onClick={handleRun}
            disabled={isPending}
          >
            {isPending ? "Mjerim..." : "Pokreni"}
          </button>
        </div>

        {error && <ErrBlock message={error.message} />}

        {data ? (
          <div style={{ height: 280, width: "100%" }}>
            <ResponsiveContainer>
              <LineChart data={data.points} margin={{ top: 16, right: 24, bottom: 8, left: 8 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--line-soft)" />
                <XAxis
                  dataKey="N"
                  type="number"
                  scale="log"
                  domain={["auto", "auto"]}
                  tickFormatter={(v: number) => v.toLocaleString("hr-HR")}
                  label={{ value: "N", position: "insideBottomRight", offset: -4 }}
                />
                <YAxis
                  tickFormatter={(v: number) => v.toFixed(0)}
                  label={{ value: "Kumulativno ms", angle: -90, position: "insideLeft" }}
                />
                <Tooltip
                  formatter={(v: unknown, name: unknown) => [
                    typeof v === "number" ? v.toFixed(2) + " ms" : String(v),
                    String(name),
                  ]}
                  labelFormatter={(label: unknown) =>
                    `N = ${typeof label === "number" ? label.toLocaleString("hr-HR") : String(label)}`
                  }
                />
                <Legend />
                <Line
                  type="monotone"
                  dataKey="formulaCumMs"
                  name="Formula"
                  stroke="#d9534f"
                  dot
                />
                <Line
                  type="monotone"
                  dataKey="mlCumMs"
                  name="ML"
                  stroke="#5cb85c"
                  dot
                />
                {data.crossoverN !== null && (
                  <ReferenceLine
                    x={data.crossoverN}
                    stroke="var(--ink-3)"
                    strokeDasharray="3 3"
                    label={{
                      value: `Preokret N=${data.crossoverN}`,
                      position: "top",
                      fontSize: 11,
                    }}
                  />
                )}
              </LineChart>
            </ResponsiveContainer>
          </div>
        ) : (
          <div
            style={{
              padding: "30px 0",
              textAlign: "center",
              color: "var(--ink-4)",
              fontSize: 12.5,
            }}
          >
            Odaberi maxN i pokreni mjerenje; graf prikazuje kumulativno vrijeme po koraku.
          </div>
        )}
      </div>
    </div>
  );
}
