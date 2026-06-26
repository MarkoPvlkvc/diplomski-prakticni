import { useEffect } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { useDatasetJob } from "@/hooks/data/useDatasetJob";
import { useTrainingJob } from "@/hooks/data/useTrainingJob";
import { METRICS_QUERY_KEYS, FIGURE_QUERY_KEYS, DATASET_QUERY_KEYS } from "@/lib/constants";
import { GenerateCard } from "@/components/data/GenerateCard";
import { TrainCard } from "@/components/data/TrainCard";

export const Route = createFileRoute("/data")({
  component: DataPage,
});

function DataPage() {
  const qc = useQueryClient();
  const dataset = useDatasetJob();
  const training = useTrainingJob();

  useEffect(() => {
    if (training.status === "done") {
      qc.invalidateQueries({ queryKey: METRICS_QUERY_KEYS.all });
      qc.invalidateQueries({ queryKey: FIGURE_QUERY_KEYS.all });
    }
  }, [training.status, qc]);

  useEffect(() => {
    if (dataset.status === "done") {
      qc.invalidateQueries({ queryKey: DATASET_QUERY_KEYS.all });
    }
  }, [dataset.status, qc]);

  return (
    <div className="page">
      <div className="page-bar">
        <div className="page-title">
          <span className="crumb">Stranica · Podaci</span>
          <h1>Podaci</h1>
          <span className="meta">
            Generiranje uzoraka iz fizikalnog motora i treniranje surogatnih modela.
          </span>
        </div>
      </div>
      <div className="col" style={{ gap: 28 }}>
        <GenerateCard dataset={dataset} />
        <TrainCard training={training} dataset={dataset} />
      </div>
    </div>
  );
}
