import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { Layers, RotateCcw, Cpu } from "lucide-react";
import { toast } from "sonner";
import { FPVInputForm } from "@/components/comparison/FPVInputForm";
import { ComparisonPanel } from "@/components/comparison/ComparisonPanel";
import { BatchComparisonPanel } from "@/components/comparison/BatchComparisonPanel";
import { TimeCrossoverPanel } from "@/components/comparison/TimeCrossoverPanel";
import { FeatureSweepPanel } from "@/components/comparison/FeatureSweepPanel";
import { SnapshotCard, type Snapshot } from "@/components/comparison/SnapshotCard";
import { PresetChips } from "@/components/comparison/PresetChips";
import { SectionHd } from "@/components/design/primitives";
import { useSimulation } from "@/hooks/data/useSimulation";
import { usePrediction } from "@/hooks/data/usePrediction";
import { useActiveModel, MODEL_LABELS, type ModelName } from "@/hooks/useActiveModel";
import { FPV_DEFAULTS, type FPVInputs } from "@/lib/form-fields";
import { PRESETS, type Preset } from "@/lib/presets";
import { STORAGE_KEYS } from "@/lib/constants";

export const Route = createFileRoute("/comparison")({
  component: ComparisonPage,
});

const SNAPSHOTS_KEY = "fpv.snapshots";

function loadSnapshots(): Snapshot[] {
  try {
    return JSON.parse(localStorage.getItem(SNAPSHOTS_KEY) ?? "[]") as Snapshot[];
  } catch {
    return [];
  }
}

function saveSnapshotsToStorage(snaps: Snapshot[]) {
  localStorage.setItem(SNAPSHOTS_KEY, JSON.stringify(snaps));
}

function ComparisonPage() {
  const [inputs, setInputs] = useState<FPVInputs>(FPV_DEFAULTS);
  const [model, setModel] = useActiveModel();
  // Key + presetInputs force FPVInputForm remount on preset apply
  const [formKey, setFormKey] = useState("default");
  const [formSeed, setFormSeed] = useState<FPVInputs>(FPV_DEFAULTS);
  const [snapshots, setSnapshots] = useState<Snapshot[]>(loadSnapshots);

  const sim = useSimulation(inputs);
  const pred = usePrediction({ model, inputs });

  function applyPreset(preset: Preset) {
    const next = preset.inputs;
    setInputs(next);
    setFormSeed(next);
    setFormKey(preset.id);
    toast.info(`Predložak primijenjen: ${preset.label}`);
  }

  function handleReset() {
    setInputs(FPV_DEFAULTS);
    setFormSeed(FPV_DEFAULTS);
    setFormKey("reset-" + Date.now());
    toast.info("Vraćeno na zadane vrijednosti");
  }

  function handleSaveSnapshot() {
    if (!sim.data || !pred.data) return;
    const name = `Scenarij ${snapshots.length + 1}`;
    const snap: Snapshot = {
      id: Date.now().toString(36),
      name,
      values: { ...inputs },
      formula: {
        Tcell_C: sim.data.Tcell_C,
        Pel_W: sim.data.Pel_W,
        viable: sim.data.viable,
      },
      prediction: {
        label: pred.data.label,
        probability: pred.data.probability,
      },
      modelName: model,
      ts: Date.now(),
    };
    const next = [...snapshots, snap];
    setSnapshots(next);
    saveSnapshotsToStorage(next);
    toast.success(`Snimka spremljena: ${name}`, {
      action: {
        label: "Poništi",
        onClick: () => {
          setSnapshots((s) => {
            const updated = s.filter((x) => x.id !== snap.id);
            saveSnapshotsToStorage(updated);
            return updated;
          });
        },
      },
    });
  }

  function loadSnapshot(snap: Snapshot) {
    setInputs(snap.values);
    setFormSeed(snap.values);
    setFormKey("snap-" + snap.id);
    setModel(snap.modelName as ModelName);
  }

  function renameSnapshot(id: string, name: string) {
    setSnapshots((s) => {
      const updated = s.map((x) => (x.id === id ? { ...x, name } : x));
      saveSnapshotsToStorage(updated);
      return updated;
    });
  }

  function deleteSnapshot(id: string) {
    setSnapshots((s) => {
      const updated = s.filter((x) => x.id !== id);
      saveSnapshotsToStorage(updated);
      return updated;
    });
  }

  function clearSnapshots() {
    setSnapshots([]);
    saveSnapshotsToStorage([]);
    toast.info("Sve snimke obrisane");
  }

  // Verify STORAGE_KEYS.persona is accessible at compile time.
  void STORAGE_KEYS.persona;

  return (
    <div className="page">
      <div className="page-bar">
        <div className="page-title">
          <span className="crumb">Stranica · Usporedba</span>
          <h1>Usporedba</h1>
          <span className="meta">
            Side-by-side: deterministički motor naspram surogat modela.
          </span>
        </div>
      </div>

      <div
        style={{
          display: "grid",
          gridTemplateColumns: "460px 1fr",
          gap: 28,
          alignItems: "flex-start",
        }}
      >
        <div style={{ position: "sticky", top: 20 }}>
          <SectionHd
            title="Ulazni parametri"
            action={
              <div className="row" style={{ gap: 6 }}>
                <button
                  className="btn btn-sm"
                  onClick={handleSaveSnapshot}
                  title="Spremi trenutnu konfiguraciju"
                  disabled={!sim.data || !pred.data}
                >
                  <Layers size={11} /> Snimi
                </button>
                <button
                  className="btn btn-sm"
                  onClick={handleReset}
                  title="Resetiraj na zadane vrijednosti"
                >
                  <RotateCcw size={11} /> Reset
                </button>
              </div>
            }
          />

          <PresetChips presets={PRESETS} onApply={applyPreset} />

          <FPVInputForm
            key={formKey}
            initialInputs={formSeed}
            onChange={setInputs}
          />
        </div>

        <div className="col" style={{ gap: 28 }}>
          <div
            className="row"
            style={{
              justifyContent: "space-between",
              alignItems: "center",
              padding: "10px 14px",
              background: "var(--bg-1)",
              border: "1px solid var(--line-soft)",
              borderRadius: "var(--radius-lg)",
            }}
          >
            <div className="row" style={{ gap: 8, color: "var(--ink-3)", fontSize: 12 }}>
              <Cpu size={14} strokeWidth={1.8} />
              <span>Rezultati ispod koriste model:</span>
            </div>
            <div className="row" style={{ gap: 8 }}>
              <label
                style={{
                  fontSize: 11.5,
                  color: "var(--ink-3)",
                  fontWeight: 500,
                }}
              >
                Aktivni model
              </label>
              <select
                className="select"
                value={model}
                onChange={(e) => setModel(e.target.value as ModelName)}
                style={{ padding: "5px 26px 5px 9px", fontSize: 12.5 }}
              >
                {(Object.entries(MODEL_LABELS) as [ModelName, string][]).map(
                  ([k, label]) => (
                    <option key={k} value={k}>
                      {label}
                    </option>
                  ),
                )}
              </select>
            </div>
          </div>

          <div>
            <SectionHd
              title="Pojedinačna usporedba"
              hint="auto-osvježavanje · 200 ms debounce"
            />
            <ComparisonPanel
              simulation={sim.data}
              prediction={pred.data}
              values={inputs}
              model={model}
            />
          </div>

          <div>
            <SectionHd
              title="Skupna usporedba"
              hint="benchmark · profiliranje vremena"
            />
            <BatchComparisonPanel inputs={inputs} model={model} />
          </div>

          <div>
            <SectionHd
              title="Krivulja vremena"
              hint="formula naspram ML · zadana konfiguracija"
            />
            <TimeCrossoverPanel />
          </div>

          <div>
            <SectionHd
              title="Krivulja osjetljivosti"
              hint="jedan parametar · svi modeli"
            />
            <FeatureSweepPanel />
          </div>
        </div>
      </div>

      {snapshots.length > 0 && (
        <div style={{ marginTop: 32 }}>
          <SectionHd
            title="Snimljeni scenariji"
            action={
              <button className="btn btn-sm" onClick={clearSnapshots}>
                Obriši sve
              </button>
            }
          />
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fill, minmax(280px, 1fr))",
              gap: 14,
            }}
          >
            {snapshots.map((s) => (
              <SnapshotCard
                key={s.id}
                snap={s}
                current={inputs}
                onLoad={() => loadSnapshot(s)}
                onRename={(n) => renameSnapshot(s.id, n)}
                onDelete={() => deleteSnapshot(s.id)}
              />
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
