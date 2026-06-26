import { Link, useRouterState } from "@tanstack/react-router";
import {
  Columns2,
  Database,
  Gauge,
  MessageSquare,
} from "lucide-react";
import { ROUTES } from "@/lib/constants";
import { useMetricsData } from "@/hooks/data/useMetricsData";
import { Badge } from "@/components/design/primitives";

type NavItem = {
  to: string;
  label: string;
  desc: string;
  icon: React.ReactNode;
};

const NAV: readonly NavItem[] = [
  {
    to: ROUTES.comparison,
    label: "Usporedba",
    desc: "Live usporedba formula vs ML",
    icon: <Columns2 size={16} />,
  },
  {
    to: ROUTES.data,
    label: "Podaci",
    desc: "Generiranje + treniranje",
    icon: <Database size={16} />,
  },
  {
    to: ROUTES.metrics,
    label: "Metrike",
    desc: "Tablica i figure",
    icon: <Gauge size={16} />,
  },
  {
    to: ROUTES.chat,
    label: "Razgovor",
    desc: "LLM agent",
    icon: <MessageSquare size={16} />,
  },
] as const;

function formatTimestamp(iso: string | undefined): string {
  if (!iso) return "-";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "-";
  const day = d.getDate().toString().padStart(2, "0");
  const month = (d.getMonth() + 1).toString().padStart(2, "0");
  const hours = d.getHours().toString().padStart(2, "0");
  const minutes = d.getMinutes().toString().padStart(2, "0");
  return `${day}.${month}.${d.getFullYear()} · ${hours}:${minutes}`;
}

function LastTrainingCard() {
  const metrics = useMetricsData();
  const data = metrics.data;

  const best =
    data && data.models?.length
      ? [...data.models].sort((a, b) => b.f1 - a.f1)[0]
      : null;

  return (
    <div
      style={{
        marginTop: "auto",
        display: "flex",
        flexDirection: "column",
        gap: 8,
      }}
    >
      <div className="eyebrow" style={{ paddingLeft: 8, marginBottom: 2 }}>
        Posljednje treniranje
      </div>
      <div
        style={{
          padding: "10px 12px",
          background: "var(--bg-1)",
          border: "1px solid var(--line-soft)",
          borderRadius: 10,
        }}
      >
        {best && data ? (
          <>
            <div
              className="row"
              style={{ justifyContent: "space-between", marginBottom: 6 }}
            >
              <span
                style={{
                  fontSize: 12,
                  fontWeight: 600,
                  color: "var(--ink)",
                }}
              >
                {best.name === "lr"
                  ? "Logistička regresija"
                  : best.name === "rf"
                    ? "Slučajna šuma"
                    : "XGBoost"}
              </span>
              <Badge kind="pos">najbolji</Badge>
            </div>
            <dl className="kv" style={{ rowGap: 3 }}>
              <dt style={{ fontSize: 11 }}>F1</dt>
              <dd style={{ fontSize: 11.5 }}>{best.f1.toFixed(3)}</dd>
              <dt style={{ fontSize: 11 }}>ROC AUC</dt>
              <dd style={{ fontSize: 11.5 }}>{best.roc_auc.toFixed(3)}</dd>
              <dt style={{ fontSize: 11 }}>Uzoraka</dt>
              <dd style={{ fontSize: 11.5 }}>
                {(data.n_train + data.n_test).toLocaleString("hr-HR")}
              </dd>
            </dl>
            <div
              className="dim mono"
              style={{
                fontSize: 10,
                marginTop: 7,
                paddingTop: 7,
                borderTop: "1px solid var(--line-soft)",
              }}
            >
              {formatTimestamp(data.generated_at)}
            </div>
          </>
        ) : (
          <div
            className="dim"
            style={{ fontSize: 11.5, lineHeight: 1.5, padding: "4px 0" }}
          >
            {metrics.isLoading
              ? "Učitavanje..."
              : "Nema treniranog modela. Pokrenite trening na stranici Podaci."}
          </div>
        )}
      </div>
    </div>
  );
}

export function Sidebar() {
  const router = useRouterState();
  const pathname = router.location.pathname;

  return (
    <aside className="sidebar">
      <div className="sb-brand">
        <div className="sb-logo">FPV</div>
        <div className="sb-brand-text">
          <b>FPV</b>
          <span>Procjena pogodnosti</span>
        </div>
      </div>
      <nav className="sb-nav">
        <div className="sb-section">Navigacija</div>
        {NAV.map((n) => {
          const active = pathname === n.to;
          return (
            <Link
              key={n.to}
              to={n.to}
              className={`sb-link ${active ? "active" : ""}`}
            >
              {n.icon}
              <span>{n.label}</span>
            </Link>
          );
        })}
      </nav>
      <LastTrainingCard />
    </aside>
  );
}
