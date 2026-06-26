import type { Static } from "@sinclair/typebox";
import type { ExperimentConfigSchema } from "@shared/schemas";
import { Card } from "@/components/design/primitives";

type ExperimentConfig = Static<typeof ExperimentConfigSchema>;

export function ExperimentConfigCard({ config }: { config: ExperimentConfig }) {
  return (
    <Card>
      <dl
        className="kv"
        style={{ gridTemplateColumns: "220px 1fr", maxWidth: 720 }}
      >
        <dt style={{ fontWeight: 500 }}>CV preklopi</dt>
        <dd style={{ textAlign: "left" }}>{config.cv}</dd>

        <dt style={{ fontWeight: 500 }}>Random state</dt>
        <dd style={{ textAlign: "left" }}>{config.random_state}</dd>

        <dt style={{ fontWeight: 500 }}>Smanjeni način</dt>
        <dd style={{ textAlign: "left" }}>{config.tiny ? "da" : "ne"}</dd>

        <dt style={{ fontWeight: 500 }}>Datoteka skupa podataka</dt>
        <dd style={{ textAlign: "left" }}>{config.dataset_path}</dd>

        <dt style={{ fontWeight: 500 }}>Broj redaka</dt>
        <dd style={{ textAlign: "left" }}>{config.dataset_n_rows?.toLocaleString("hr-HR") ?? "-"}</dd>

        <dt style={{ fontWeight: 500 }}>Traženi modeli</dt>
        <dd style={{ textAlign: "left" }}>{config.models_requested.join(", ")}</dd>
      </dl>
    </Card>
  );
}
