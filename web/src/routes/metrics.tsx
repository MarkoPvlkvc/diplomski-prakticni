import { useState, useEffect, type ReactNode } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { Download, List } from "lucide-react";
import { toast } from "sonner";
import { useMetricsData } from "@/hooks/data/useMetricsData";
import type { Metrics } from "@shared/schemas";
import { ErrBlock } from "@/components/design/primitives";
import { MetricsTable } from "@/components/metrics/MetricsTable";
import { BestParamsSection } from "@/components/metrics/BestParamsSection";
import { ExperimentConfigCard } from "@/components/metrics/ExperimentConfigCard";
import { FigureCard } from "@/components/metrics/FigureCard";
import { FigureRow } from "@/components/metrics/FigureRow";
import { FigureLightbox } from "@/components/metrics/FigureLightbox";

export const Route = createFileRoute("/metrics")({
  component: MetricsPage,
});

const FIGURES = [
  { name: "confusion_matrices_3up.png", title: "Matrice zabune (LR, RF, XGB)" },
  { name: "roc_combined.png", title: "ROC krivulje (sva tri modela)" },
  { name: "learning_curve_f1.png", title: "Krivulja učenja (F1)" },
  { name: "shap_beeswarm_lr.png",  title: "LR · SHAP" },
  { name: "shap_beeswarm_rf.png",  title: "RF · SHAP" },
  { name: "shap_beeswarm_xgb.png", title: "XGB · SHAP" },
  { name: "feature_importance_comparison.png", title: "Važnost značajki (LR naspram RF naspram XGB)" },
  { name: "hyperparam_heatmap_rf.png",  title: "RF · heatmapa hiperparametara" },
  { name: "hyperparam_heatmap_xgb.png", title: "XGB · heatmapa hiperparametara" },
  { name: "hyperparam_heatmap_lr.png",  title: "LR · heatmapa hiperparametara" },
  { name: "feature_selection_curve.png", title: "F1 vs broj značajki" },
  { name: "class_distribution.png", title: "Raspodjela razreda i top-15 značajki" },
  { name: "train_test_gap.png", title: "Razlika trening-test F1" },
  { name: "time_crossover.png", title: "Vremenski preokret: formula vs. ML" },
];

const SECTIONS = [
  { id: "config",   label: "Konfiguracija" },
  { id: "models",   label: "Pregled modela" },
  { id: "hparams",    label: "Hiperparametri" },
  { id: "cm",         label: "Matrice zabune" },
  { id: "roc",        label: "ROC krivulje" },
  { id: "learning",   label: "Krivulja učenja" },
  { id: "shap",       label: "SHAP roj točaka" },
  { id: "fi",         label: "Važnost značajki" },
  { id: "heatmaps",          label: "Heatmape hiperparametara" },
  { id: "feature-selection", label: "Krivulja odabira značajki" },
  { id: "train-test-gap",    label: "Razlika trening-test" },
  { id: "class-distribution", label: "Raspodjela razreda" },
  { id: "time-crossover",    label: "Vremenski preokret" },
];

function formatDate(iso: string) {
  return new Intl.DateTimeFormat("hr-HR", { dateStyle: "long" }).format(new Date(iso));
}

function downloadJson(obj: unknown, filename: string) {
  const blob = new Blob([JSON.stringify(obj, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
  toast.success("metrics.json preuzimanje pokrenuto");
}

function Section({
  id,
  title,
  desc,
  children,
}: {
  id: string;
  title: string;
  desc?: string;
  children: ReactNode;
}) {
  return (
    <section id={id} style={{ scrollMarginTop: 20 }}>
      <header style={{ marginBottom: 16 }}>
        <h2 className="h2" style={{ fontSize: 16, marginBottom: 6 }}>
          {title}
        </h2>
        {desc && (
          <p
            style={{
              margin: 0,
              fontSize: 13,
              color: "var(--ink-3)",
              maxWidth: 880,
              lineHeight: 1.6,
            }}
          >
            {desc}
          </p>
        )}
      </header>
      {children}
    </section>
  );
}

function HeatmapsSection({ openLightbox }: { openLightbox: (idx: number) => void }) {
  return (
    <Section
      id="heatmaps"
      title="Heatmape hiperparametara"
      desc="Dvodimenzionalna toplinska mapa koja pokazuje F1 rezultat za sve kombinacije dvaju hiperparametara. Tamnije boje označavaju bolji F1, što omogućuje otkrivanje interakcija između hiperparametara koje jednodimenzionalna pretraga ne bi otkrila."
    >
      <FigureRow cols={3}>
        <FigureCard name="hyperparam_heatmap_rf.png"  title="RF · heatmapa hiperparametara"  idx={FIGURES.findIndex((f) => f.name === "hyperparam_heatmap_rf.png")}  onOpen={openLightbox} />
        <FigureCard name="hyperparam_heatmap_xgb.png" title="XGB · heatmapa hiperparametara" idx={FIGURES.findIndex((f) => f.name === "hyperparam_heatmap_xgb.png")} onOpen={openLightbox} />
        <FigureCard name="hyperparam_heatmap_lr.png"  title="LR · heatmapa hiperparametara"  idx={FIGURES.findIndex((f) => f.name === "hyperparam_heatmap_lr.png")}  onOpen={openLightbox} />
      </FigureRow>
    </Section>
  );
}

function FeatureSelectionSection({
  metrics,
  openLightbox,
}: {
  metrics: Metrics;
  openLightbox: (idx: number) => void;
}) {
  const rows = metrics.feature_selection ?? [];
  const fsIdx = FIGURES.findIndex((f) => f.name === "feature_selection_curve.png");
  return (
    <Section
      id="feature-selection"
      title="Krivulja odabira značajki"
      desc="Prikazuje kako se F1 rezultat mijenja kada se postepeno uklanjaju najmanje važne značajke. Vrhunac krivulje označava optimalni broj značajki: lijevo od vrha model nema dovoljno informacija, desno od vrha suvišne značajke dodaju šum i smanjuju performanse."
    >
      <FigureRow cols={1}>
        <FigureCard
          name="feature_selection_curve.png"
          title="F1 vs broj značajki"
          idx={fsIdx}
          onOpen={openLightbox}
        />
      </FigureRow>
      {rows.length > 0 && (
        <div style={{ overflowX: "auto", marginTop: 16 }}>
          <table
            style={{
              width: "100%",
              fontSize: 13,
              borderCollapse: "collapse",
              tableLayout: "auto",
            }}
          >
            <thead>
              <tr style={{ borderBottom: "1px solid var(--line-soft)" }}>
                {(["Model", "Broj značajki (k)", "Točnost", "F1", "ROC-AUC"] as const).map(
                  (h) => (
                    <th
                      key={h}
                      style={{
                        padding: "6px 12px",
                        textAlign: "left",
                        fontWeight: 600,
                        color: "var(--ink-2)",
                        whiteSpace: "nowrap",
                      }}
                    >
                      {h}
                    </th>
                  ),
                )}
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr
                  key={`${r.model}-${r.k}`}
                  style={{ borderBottom: "1px solid var(--line-soft)" }}
                >
                  <td style={{ padding: "6px 12px", fontWeight: 500 }}>
                    {r.model.toUpperCase()}
                  </td>
                  <td style={{ padding: "6px 12px" }}>{r.k}</td>
                  <td style={{ padding: "6px 12px" }}>{r.accuracy.toFixed(3)}</td>
                  <td style={{ padding: "6px 12px" }}>{r.f1.toFixed(3)}</td>
                  <td style={{ padding: "6px 12px" }}>{r.roc_auc.toFixed(3)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Section>
  );
}

function MetricsPage() {
  const { data, isLoading, isError } = useMetricsData();
  const [active, setActive] = useState("config");
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);

  useEffect(() => {
    const handler = () => {
      let cur = "config";
      for (const s of SECTIONS) {
        const el = document.getElementById(s.id);
        if (el && el.getBoundingClientRect().top < 120) cur = s.id;
      }
      setActive(cur);
    };
    window.addEventListener("scroll", handler);
    return () => window.removeEventListener("scroll", handler);
  }, []);

  if (isLoading) return <div className="page"><p>Učitavanje metrika...</p></div>;
  if (isError || !data)
    return (
      <div className="page">
        <ErrBlock message="Metrike nisu dostupne. Pokrenite trening na stranici Podaci." />
      </div>
    );

  return (
    <div className="page">
      <div className="page-bar">
        <div className="page-title">
          <span className="crumb">Stranica · Metrike</span>
          <h1>Metrike</h1>
          <span className="meta">
            Generirano{" "}
            <strong style={{ color: "var(--ink-2)" }}>{formatDate(data.generated_at)}</strong>
            {" · "}trening{" "}
            <span className="mono">{data.n_train.toLocaleString("hr-HR")}</span>
            {" / "}test{" "}
            <span className="mono">{data.n_test.toLocaleString("hr-HR")}</span>
          </span>
        </div>
      </div>

      <div
        style={{
          display: "grid",
          gridTemplateColumns: "180px 1fr",
          gap: 32,
          alignItems: "flex-start",
        }}
      >
        <aside
          style={{
            position: "sticky",
            top: 24,
            display: "flex",
            flexDirection: "column",
            gap: 18,
          }}
        >
          <div>
            <div className="eyebrow" style={{ marginBottom: 10, paddingLeft: 8 }}>
              Sadržaj
            </div>
            <nav className="col" style={{ gap: 1 }}>
              {SECTIONS.map((s) => (
                <a
                  key={s.id}
                  href={`#${s.id}`}
                  style={{
                    padding: "6px 10px",
                    borderRadius: 6,
                    fontSize: 12.5,
                    textDecoration: "none",
                    color: active === s.id ? "var(--a-700)" : "var(--ink-3)",
                    background: active === s.id ? "var(--a-50)" : "transparent",
                    borderLeft:
                      active === s.id
                        ? "2px solid var(--a-600)"
                        : "2px solid transparent",
                    fontWeight: active === s.id ? 600 : 500,
                  }}
                >
                  {s.label}
                </a>
              ))}
            </nav>
          </div>

          <div
            className="no-print"
            style={{ paddingTop: 14, borderTop: "1px solid var(--line-soft)" }}
          >
            <div className="eyebrow" style={{ marginBottom: 10, paddingLeft: 8 }}>
              Izvoz
            </div>
            <div className="col" style={{ gap: 6 }}>
              <button
                className="btn btn-sm"
                style={{ justifyContent: "flex-start", width: "100%" }}
                onClick={() =>
                  fetch("/api/metrics")
                    .then((r) => r.json())
                    .then((j: unknown) => downloadJson(j, "metrics.json"))
                }
              >
                <Download size={12} /> metrics.json
              </button>
              <button
                className="btn btn-sm"
                style={{ justifyContent: "flex-start", width: "100%" }}
                onClick={() => toast.info("Funkcija u pripremi")}
              >
                <Download size={12} /> Sve figure (.zip)
              </button>
              <button
                className="btn btn-sm"
                style={{ justifyContent: "flex-start", width: "100%" }}
                onClick={() => window.print()}
              >
                <List size={12} /> Ispis (PDF)
              </button>
            </div>
          </div>
        </aside>

        <div className="col" style={{ gap: 44, minWidth: 0 }}>

          {data.experiment && (
            <Section
              id="config"
              title="Konfiguracija eksperimenta"
              desc="Postavke pod kojima su modeli trenirani: broj preklopa unakrsne validacije, fiksni seed za reproducibilnost te lokacija ulaznog skupa podataka."
            >
              <ExperimentConfigCard config={data.experiment} />
            </Section>
          )}

          <Section
            id="models"
            title="Pregled modela"
            desc={`Svaki redak predstavlja jedan trenirani model evaluiran na izdvojenom test skupu koji nije vidio za vrijeme treniranja. Točnost je postotak testnih uzoraka ispravno klasificiranih. Preciznost govori koliko često je predviđanje „pogodno” bilo zaista točno; odziv govori koliko od stvarno pogodnih slučajeva je model prepoznao. F1 kombinira preciznost i odziv u jedan broj, a ROC AUC sažima kvalitetu klasifikatora kroz sve pragove odluke (1,0 = savršeno, 0,5 = nasumično pogađanje).`}
          >
            <MetricsTable metrics={data} />
          </Section>

          <Section
            id="hparams"
            title="Najbolji hiperparametri"
            desc={`Hiperparametri su postavke koje se određuju prije treniranja (veličina modela, jakost regularizacije itd.). Ovo su vrijednosti koje su dale najbolji F1 na unakrsnoj validaciji za svaki model iz pretražene mreže vrijednosti , cijela mreža je prikazana ispod u odjeljku „Pretraga hiperparametara”.`}
          >
            <BestParamsSection models={data.models} />
          </Section>

          <Section
            id="cm"
            title="Matrice zabune"
            desc="Svako polje broji koliko je testnih uzoraka završilo u toj kategoriji. Reci su stvarna oznaka (0 = nepogodno, 1 = pogodno), stupci su što je model predvidio. Dijagonalna polja su ispravna; izvan dijagonale su pogreške: gore desno je lažna uzbuna (predviđeno pogodno, a nije), dolje lijevo je propušteni pogodni slučaj."
          >
            <FigureRow cols={1}>
              <FigureCard
                name="confusion_matrices_3up.png"
                title="Matrice zabune (LR, RF, XGB)"
                idx={FIGURES.findIndex((f) => f.name === "confusion_matrices_3up.png")}
                onOpen={setLightboxIndex}
              />
            </FigureRow>
          </Section>

          <Section
            id="roc"
            title="ROC krivulje"
            desc="Pomiče prag odluke modela od strogog do permisivnog i prati stopu stvarnih pozitiva naspram lažnih pozitiva pri svakoj postavci. Što se krivulja više približava gornjem lijevom kutu, to model bolje razlikuje pogodne od nepogodnih. Broj označen kao AUC (površina ispod krivulje) je sažetak u jednom broju: 1,0 je savršeno, 0,5 je nasumično pogađanje."
          >
            <FigureRow cols={1}>
              <FigureCard
                name="roc_combined.png"
                title="ROC krivulje (sva tri modela)"
                idx={FIGURES.findIndex((f) => f.name === "roc_combined.png")}
                onOpen={setLightboxIndex}
              />
            </FigureRow>
          </Section>

          <Section
            id="learning"
            title="Krivulja učenja"
            desc="Prikazuje kako se F1 rezultat modela mijenja dok ga treniramo na sve više podataka. Veliki razmak između krivulja treninga i testa znači da je model zapamtio trening skup umjesto da se generalizira (overfitting). Krivulje koje su se izravnale na desnoj strani znače da dodavanje više podataka vjerojatno ne bi pomoglo; krivulje koje još rastu znače da bi više podataka pomoglo."
          >
            <FigureRow cols={1}>
              <FigureCard
                name="learning_curve_f1.png"
                title="Krivulja učenja (F1)"
                idx={FIGURES.findIndex((f) => f.name === "learning_curve_f1.png")}
                onOpen={setLightboxIndex}
              />
            </FigureRow>
          </Section>

          <Section
            id="shap"
            title="SHAP roj točaka (po modelu)"
            desc="Otvara crnu kutiju modela. Svaki redak je jedna ulazna značajka, svaka točka je jedan testni uzorak. Horizontalni položaj točke pokazuje koliko je ta značajka gurnula predviđanje modela prema 'pogodno' (desno) ili 'nepogodno' (lijevo). Boja pokazuje je li vrijednost značajke bila visoka (crvena) ili niska (plava). Značajke na vrhu najviše utječu na predviđanja."
          >
            <FigureRow cols={3}>
              <FigureCard name="shap_beeswarm_lr.png"  title="LR · SHAP"  idx={FIGURES.findIndex((f) => f.name === "shap_beeswarm_lr.png")}  onOpen={setLightboxIndex} />
              <FigureCard name="shap_beeswarm_rf.png"  title="RF · SHAP"  idx={FIGURES.findIndex((f) => f.name === "shap_beeswarm_rf.png")}  onOpen={setLightboxIndex} />
              <FigureCard name="shap_beeswarm_xgb.png" title="XGB · SHAP" idx={FIGURES.findIndex((f) => f.name === "shap_beeswarm_xgb.png")} onOpen={setLightboxIndex} />
            </FigureRow>
          </Section>

          <Section
            id="fi"
            title="Usporedba važnosti značajki"
            desc="Stupičasti dijagram koji prikazuje koje ulazne značajke svaki od tri modela smatra najvažnijima. Kada se sva tri modela slažu o najvažnijim značajkama, to je jak dokaz da ti ulazi zaista pokreću pogodnost, a ne artefakt jednog specifičnog algoritma."
          >
            <FigureRow cols={1}>
              <FigureCard
                name="feature_importance_comparison.png"
                title="Važnost značajki (LR naspram RF naspram XGB)"
                idx={FIGURES.findIndex((f) => f.name === "feature_importance_comparison.png")}
                onOpen={setLightboxIndex}
              />
            </FigureRow>
          </Section>

          <HeatmapsSection openLightbox={setLightboxIndex} />

          <FeatureSelectionSection metrics={data} openLightbox={setLightboxIndex} />

          <Section
            id="train-test-gap"
            title="Razlika trening-test"
            desc="Veliki razmak između F1 na trening skupu i test skupu znak je overfittinga: model je zapamtio trening primjere umjesto da je naučio generalizirati. Stupci pokazuju oba rezultata po modelu, a Δ iznad para označava razliku."
          >
            <FigureRow cols={1}>
              <FigureCard
                name="train_test_gap.png"
                title="Razlika trening-test F1"
                idx={FIGURES.findIndex((f) => f.name === "train_test_gap.png")}
                onOpen={setLightboxIndex}
              />
            </FigureRow>
          </Section>

          <Section
            id="class-distribution"
            title="Raspodjela razreda"
            desc="Gornji red prikazuje koliko je uzoraka pogodno naspram nepogodno u skupu podataka; neuravnoteženost može objasniti zašto neki modeli imaju visoku točnost ali slabo prepoznavanje manjinskog razreda. Donji red sadrži histograme 15 značajki s najvećim koeficijentom varijacije: značajke s najširim rasponom imaju najveći potencijal utjecaja na predviđanje."
          >
            <FigureRow cols={1}>
              <FigureCard
                name="class_distribution.png"
                title="Raspodjela razreda i top-15 značajki"
                idx={FIGURES.findIndex((f) => f.name === "class_distribution.png")}
                onOpen={setLightboxIndex}
              />
            </FigureRow>
          </Section>

          <Section
            id="time-crossover"
            title="Vremenski preokret: formula vs. ML"
            desc="Krivulje prikazuju kumulativno vrijeme determinističke formule i ML modela za rastući broj scenarija. Točka preokreta označava broj scenarija pri kojem ML model postaje brži od formule."
          >
            <FigureRow cols={1}>
              <FigureCard
                name="time_crossover.png"
                title="Vremenski preokret: formula vs. ML"
                idx={FIGURES.findIndex((f) => f.name === "time_crossover.png")}
                onOpen={setLightboxIndex}
              />
            </FigureRow>
          </Section>

        </div>
      </div>

      {lightboxIndex !== null && (
        <FigureLightbox
          figures={FIGURES}
          index={lightboxIndex}
          onClose={() => setLightboxIndex(null)}
          onNav={setLightboxIndex}
        />
      )}
    </div>
  );
}
