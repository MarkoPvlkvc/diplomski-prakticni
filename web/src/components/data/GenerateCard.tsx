import { useState, useEffect } from "react";
import { Database, Square } from "lucide-react";
import { toast } from "sonner";
import {
  Card,
  SectionHd,
  StatusBadge,
  LogScroller,
  ErrBlock,
  type LogLine,
} from "@/components/design/primitives";
import type { UseDatasetJob } from "@/hooks/data/useDatasetJob";

export function GenerateCard({ dataset }: { dataset: UseDatasetJob }) {
  const [n, setN] = useState(10000);
  const [seed, setSeed] = useState(42);

  const prevStatus = usePrev(dataset.status);

  useEffect(() => {
    if (prevStatus === "streaming" && dataset.status === "done") {
      toast.success("Skup generiran");
    }
  }, [dataset.status, prevStatus]);

  function handleStart() {
    dataset.start({ n, seed });
  }

  function handleCancel() {
    dataset.cancel();
    toast.warning("Generiranje prekinuto");
  }

  const lines: LogLine[] = dataset.log.map((l) => ({ message: l }));
  const isRunning = dataset.status === "streaming";
  const showProgress = dataset.status !== "idle";

  return (
    <div>
      <SectionHd num={1} title="Generiraj skup podataka" hint="C motor · sample -> CSV" />
      <Card>
        <div className="row" style={{ flexWrap: "wrap", gap: 14, alignItems: "center", marginBottom: 18 }}>
          <div className="row" style={{ gap: 8 }}>
            <label style={{ fontSize: 12.5, color: "var(--ink-3)", fontWeight: 500 }}>
              Broj uzoraka
            </label>
            <input
              className="input"
              type="number"
              min={100}
              max={1000000}
              step={100}
              value={n}
              onChange={(e) => setN(parseInt(e.target.value || "100", 10))}
              style={{ width: 130 }}
            />
          </div>
          <div className="row" style={{ gap: 8 }}>
            <label style={{ fontSize: 12.5, color: "var(--ink-3)", fontWeight: 500 }}>Seed</label>
            <input
              className="input"
              type="number"
              value={seed}
              onChange={(e) => setSeed(parseInt(e.target.value || "0", 10))}
              style={{ width: 100 }}
            />
          </div>
          <div className="spacer" />
          <button className="btn btn-primary" disabled={isRunning} onClick={handleStart}>
            <Database size={13} /> Generiraj skup podataka
          </button>
          {isRunning && (
            <button className="btn" onClick={handleCancel}>
              <Square size={12} /> Zaustavi
            </button>
          )}
        </div>

        {!showProgress && (
          <div style={{ padding: "32px 0", textAlign: "center", color: "var(--ink-4)", fontSize: 13 }}>
            <Database
              size={20}
              style={{ display: "block", margin: "0 auto 8px", color: "var(--ink-5)" }}
            />
            <div>Generiraj skup da vidiš napredak, brzinu uzorkovanja i lokaciju izlazne datoteke.</div>
          </div>
        )}

        {showProgress && dataset.status !== "error" && (
          <div className="col" style={{ gap: 12 }}>
            <div className="row" style={{ justifyContent: "space-between" }}>
              <StatusBadge status={dataset.status} />
              <span className="mono dim" style={{ fontSize: 12 }}>
                {(dataset.progress?.done ?? 0).toLocaleString("hr-HR")} /{" "}
                {(dataset.progress?.total ?? 0).toLocaleString("hr-HR")}
              </span>
            </div>
            <div className="bar">
              <div
                style={{
                  width: `${dataset.progress?.total ? (dataset.progress.done / dataset.progress.total) * 100 : 0}%`,
                }}
              />
            </div>
            <LogScroller lines={lines} />
          </div>
        )}

        {dataset.status === "error" && dataset.error && (
          <ErrBlock code={dataset.error.code} message={dataset.error.message} />
        )}
      </Card>
    </div>
  );
}

function usePrev<T>(value: T): T | undefined {
  const [current, setCurrent] = useState<T | undefined>(undefined);
  const [prev, setPrev] = useState<T | undefined>(undefined);
  if (current !== value) {
    setPrev(current);
    setCurrent(value);
  }
  return prev;
}
