import { useState, useEffect, Fragment } from "react";
import { Cpu, Square } from "lucide-react";
import { toast } from "sonner";
import { useNavigate } from "@tanstack/react-router";
import {
  Card,
  SectionHd,
  StatusBadge,
  LogScroller,
  ErrBlock,
  type LogLine,
} from "@/components/design/primitives";
import type { UseTrainingJob } from "@/hooks/data/useTrainingJob";
import type { PostTrainPhaseKey, PostTrainPhaseState } from "@/lib/utils/jobReducer";
import type { UseDatasetJob } from "@/hooks/data/useDatasetJob";
import { useDatasets } from "@/hooks/data/useDatasets";

const MODEL_DEFS = [
  { key: "lr", abbr: "LR", name: "Logistička regresija" },
  { key: "rf", abbr: "RF", name: "Slučajna šuma" },
  { key: "xgb", abbr: "XGB", name: "XGBoost" },
] as const;

const POST_TRAIN_PHASES: ReadonlyArray<{
  key: PostTrainPhaseKey;
  label: string;
  desc: string;
}> = [
  { key: "plot_metrics",       label: "Vizualizacije",            desc: "Crta ROC, matrice zabune, krivulje učenja." },
  { key: "shap_analysis",      label: "SHAP analiza",             desc: "Računa važnost značajki po modelu." },
  { key: "hyperparam_heatmap", label: "Heatmape hiperparametara", desc: "2D mreže CV rezultata po modelu." },
  { key: "feature_selection",  label: "Krivulja odabira značajki", desc: "15 dotreniravanja (3 modela x 5 podskupova)." },
  { key: "class_distribution", label: "Raspodjela razreda",         desc: "Bar pogodnosti + top-15 značajki po CoV." },
  { key: "train_test_gap",     label: "Razlika trening-test",       desc: "Trening F1 naspram test F1 po modelu." },
  { key: "time_crossover",    label: "Vremenski preokret",          desc: "Brzina formule i ML modela po veličini serije." },
];

// Stable empty array for the loading state; avoids allocating a new [] on every
// render, which would defeat the render-time prev-ref tracking below.
const EMPTY_DATASETS: readonly string[] = [];

function modelBadgeStatus(
  modelState: string | undefined,
): "idle" | "running" | "done" {
  if (modelState === "start") return "running";
  if (modelState === "done") return "done";
  return "idle";
}

function phaseBadgeStatus(s: PostTrainPhaseState): "idle" | "running" | "done" | "error" {
  if (s === "running") return "running";
  if (s === "done") return "done";
  if (s === "failed") return "error";
  return "idle";
}

export function TrainCard({
  training,
  dataset,
}: {
  training: UseTrainingJob;
  dataset: UseDatasetJob;
}) {
  const navigate = useNavigate();
  const { data: datasetsData } = useDatasets();
  // Reference the underlying React-Query value (stable across renders); don't
  // collapse to `?? []` here, that allocates a fresh array each render and the
  // render-time prev-tracking below would loop forever.
  const datasetsRef = datasetsData?.datasets;
  const datasets = datasetsRef ?? EMPTY_DATASETS;

  const defaultPath =
    dataset.status === "done" && dataset.completePayload
      ? ((dataset.completePayload as { path?: string }).path ?? "fpv_dataset.csv")
      : datasets[0] ?? "";

  const [datasetPath, setDatasetPath] = useState(defaultPath);

  // Render-time sync (React docs pattern: "Adjusting some state when a prop changes").
  // Tracks prev value with state; render-time setState bails out current render and re-runs.
  const [prevCompletePayload, setPrevCompletePayload] = useState(
    dataset.completePayload,
  );
  if (dataset.completePayload !== prevCompletePayload) {
    setPrevCompletePayload(dataset.completePayload);
    if (dataset.status === "done" && dataset.completePayload) {
      const path = (dataset.completePayload as { path?: string }).path;
      if (path) setDatasetPath(path);
    }
  }
  const [prevDatasetsRef, setPrevDatasetsRef] = useState(datasetsRef);
  if (datasetsRef !== prevDatasetsRef) {
    setPrevDatasetsRef(datasetsRef);
    if (!datasetPath && datasets.length > 0) {
      setDatasetPath(datasets[0]);
    }
  }

  const prevStatus = usePrev(training.status);

  useEffect(() => {
    if (prevStatus === "streaming" && training.status === "done") {
      toast.success("Treniranje gotovo", {
        action: {
          label: "Pogledaj metrike",
          onClick: () => void navigate({ to: "/metrics" }),
        },
      });
    }
  }, [training.status, prevStatus, navigate]);

  function handleStart() {
    training.start({
      models: ["lr", "rf", "xgb"],
      datasetPath,
    });
  }

  function handleCancel() {
    training.cancel();
    toast.warning("Treniranje prekinuto");
  }

  const isRunning = training.status === "streaming";
  const showProgress = training.status !== "idle";
  const lines: LogLine[] = training.log.map((l) => ({ message: l }));

  return (
    <div>
      <SectionHd num={2} title="Treniraj modele" hint="3 modela · CV · SHAP · figure" />
      <Card>
        <div
          className="row"
          style={{ flexWrap: "wrap", gap: 14, alignItems: "center", marginBottom: 18 }}
        >
          <div
            className="row"
            style={{ gap: 8, flex: 1, minWidth: 320, maxWidth: 520 }}
          >
            <label
              style={{
                fontSize: 12.5,
                color: "var(--ink-3)",
                fontWeight: 500,
                whiteSpace: "nowrap",
              }}
            >
              CSV putanja
            </label>
            <select
              className="select input-ui"
              value={datasetPath}
              onChange={(e) => setDatasetPath(e.target.value)}
              disabled={datasets.length === 0}
              style={{ flex: 1 }}
            >
              {datasets.length === 0 ? (
                <option>Nema skupova podataka, generirajte jedan gore.</option>
              ) : (
                <>
                  <option value="">Odaberite skup podataka</option>
                  {datasets.map((d) => (
                    <option key={d} value={d}>
                      {d}
                    </option>
                  ))}
                </>
              )}
            </select>
          </div>
          <div className="spacer" />
          <button
            className="btn btn-primary"
            disabled={isRunning || datasets.length === 0}
            onClick={handleStart}
          >
            <Cpu size={13} /> Treniraj sve modele
          </button>
          {isRunning && (
            <button className="btn" onClick={handleCancel}>
              <Square size={12} /> Zaustavi
            </button>
          )}
        </div>

        {!showProgress && (
          <div
            style={{
              padding: "36px 0",
              textAlign: "center",
              color: "var(--ink-4)",
              fontSize: 13,
            }}
          >
            <Cpu
              size={20}
              style={{ display: "block", margin: "0 auto 8px", color: "var(--ink-5)" }}
            />
            <div>
              Odaberi skup podataka i pokreni trening; pratit ćeš fazu, metrike po modelu i log
              poziva.
            </div>
          </div>
        )}

        {showProgress && training.status !== "error" && (
          <div className="col" style={{ gap: 14 }}>
            <div className="row" style={{ justifyContent: "space-between" }}>
              <div className="row" style={{ gap: 10 }}>
                <StatusBadge status={training.status} />
                <span className="muted" style={{ fontSize: 12.5 }}>
                  Faza:
                </span>
                <span style={{ fontSize: 12.5, fontWeight: 500 }}>
                  {training.lastPhase?.phase ?? "-"}
                </span>
                {training.lastPhase?.state === "start" && (
                  <span className="dim" style={{ fontSize: 11.5 }}>
                    (U tijeku)
                  </span>
                )}
                {training.lastPhase?.state === "done" && (
                  <span className="dim" style={{ fontSize: 11.5 }}>
                    (Gotovo)
                  </span>
                )}
              </div>
            </div>

            <div
              style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 10 }}
            >
              {MODEL_DEFS.map((m) => {
                const st = training.modelStatus[m.key];
                const mState = st?.state;
                return (
                  <div
                    key={m.key}
                    style={{
                      border: "1px solid var(--line)",
                      borderRadius: "var(--radius)",
                      padding: 12,
                      background: mState === "start" ? "var(--a-50)" : "var(--bg)",
                      borderColor: mState === "start" ? "var(--a-100)" : "var(--line)",
                    }}
                  >
                    <div
                      className="row"
                      style={{ justifyContent: "space-between", marginBottom: 8 }}
                    >
                      <div className="row" style={{ gap: 8 }}>
                        <span
                          className="mono"
                          style={{
                            fontWeight: 700,
                            fontSize: 11,
                            padding: "2px 6px",
                            borderRadius: 4,
                            background: "var(--bg-2)",
                            color: "var(--ink-2)",
                          }}
                        >
                          {m.abbr}
                        </span>
                        <span style={{ fontSize: 12, fontWeight: 500 }}>{m.name}</span>
                      </div>
                      <StatusBadge status={modelBadgeStatus(mState)} />
                    </div>
                    {st?.metrics ? (
                      <dl className="kv" style={{ rowGap: 4, fontSize: 11.5 }}>
                        {Object.entries(st.metrics).map(([k, v]) => (
                          <Fragment key={k}>
                            <dt style={{ fontSize: 11.5 }}>{k}</dt>
                            <dd style={{ fontSize: 11.5 }}>
                              {typeof v === "number"
                                ? v.toFixed(k.includes("s]") ? 2 : 3)
                                : String(v)}
                            </dd>
                          </Fragment>
                        ))}
                      </dl>
                    ) : (
                      <div className="dim" style={{ fontSize: 11.5, padding: "8px 0" }}>
                        {mState === "start" ? "Treniranje u tijeku..." : "Čeka na red"}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            <div style={{ marginTop: 4 }}>
              <div style={{ fontSize: 13, fontWeight: 500, color: "var(--ink-2)", marginBottom: 8 }}>
                Naknadne faze
              </div>
              <div style={{ display: "grid", gap: 8 }}>
                {POST_TRAIN_PHASES.map(({ key, label, desc }) => {
                  const phaseState = training.postTrainPhases[key];
                  const isRunning = phaseState === "running";
                  return (
                    <div
                      key={key}
                      style={{
                        border: "1px solid " + (isRunning ? "var(--a-100)" : "var(--line)"),
                        background: isRunning ? "var(--a-50)" : "transparent",
                        borderRadius: "var(--radius)",
                        padding: 12,
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "center",
                        gap: 12,
                      }}
                    >
                      <div>
                        <div style={{ fontWeight: 500 }}>{label}</div>
                        <div style={{ fontSize: 12, color: "var(--ink-3)" }}>{desc}</div>
                      </div>
                      <StatusBadge status={phaseBadgeStatus(phaseState)} />
                    </div>
                  );
                })}
              </div>
            </div>

            <LogScroller lines={lines} />
          </div>
        )}

        {training.status === "error" && training.error && (
          <ErrBlock code={training.error.code} message={training.error.message} />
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
