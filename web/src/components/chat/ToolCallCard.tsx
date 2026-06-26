import { useState } from "react";
import { Cpu, Gauge, Search, MapPin, ChevronDown } from "lucide-react";
import { Badge, ViabilityBadge } from "@/components/design/primitives";
import type { ChatEvent } from "@/lib/utils/chatReducer";

export type ToolCallCardProps = {
  call: Extract<ChatEvent, { kind: "tool_call" }>;
};

const TOOL_FRIENDLY_NAME: Record<string, string> = {
  run_simulation: "Fizikalna simulacija",
  check_viability: "ML provjera pogodnosti",
  web_search: "Web pretraga",
  geocode: "Geokodiranje",
};

const TOOL_STATUS_TEXT: Record<string, string> = {
  run_simulation: "Pozivam C motor s 31 parametrom...",
  check_viability: "Pozivam ML surogat...",
  web_search: "Pretražujem...",
  geocode: "Tražim lokaciju...",
};

const TOOL_ICON: Record<string, React.ReactNode> = {
  run_simulation: <Cpu size={14} />,
  check_viability: <Gauge size={14} />,
  web_search: <Search size={14} />,
  geocode: <MapPin size={14} />,
};

function isErrorResult(r: unknown): r is { error: string; message: string } {
  return (
    typeof r === "object" &&
    r !== null &&
    "error" in r &&
    typeof (r as Record<string, unknown>).error === "string"
  );
}

function isRunSimulationResult(r: unknown): r is {
  Pel_W: number;
  Tcell_C: number;
  residual_W: number;
  eta_ref_degraded: number;
  viable: boolean;
  ms: number;
} {
  if (typeof r !== "object" || r === null) return false;
  const o = r as Record<string, unknown>;
  return (
    typeof o.Pel_W === "number" &&
    typeof o.Tcell_C === "number" &&
    typeof o.residual_W === "number" &&
    typeof o.eta_ref_degraded === "number" &&
    typeof o.viable === "boolean" &&
    typeof o.ms === "number"
  );
}

function isCheckViabilityResult(r: unknown): r is {
  label: 0 | 1;
  probability: number;
  activeModel: string;
  ms: number;
} {
  if (typeof r !== "object" || r === null) return false;
  const o = r as Record<string, unknown>;
  return (
    (o.label === 0 || o.label === 1) &&
    typeof o.probability === "number" &&
    typeof o.activeModel === "string" &&
    typeof o.ms === "number"
  );
}

function isWebSearchResult(r: unknown): r is {
  results: Array<{ title: string; url: string; snippet: string }>;
} {
  if (typeof r !== "object" || r === null) return false;
  const o = r as Record<string, unknown>;
  return Array.isArray(o.results);
}

function isGeocodeResult(r: unknown): r is { lat: number; lon: number; displayName: string } {
  if (typeof r !== "object" || r === null) return false;
  const o = r as Record<string, unknown>;
  return (
    typeof o.lat === "number" &&
    typeof o.lon === "number" &&
    typeof o.displayName === "string"
  );
}

function isGeocodeNullResult(r: unknown): r is { result: null } {
  if (typeof r !== "object" || r === null) return false;
  return (r as Record<string, unknown>).result === null;
}

function RunSimulationBody({ result }: { result: unknown }) {
  if (!isRunSimulationResult(result)) {
    return <pre className="mono" style={{ fontSize: 11 }}>{JSON.stringify(result, null, 2)}</pre>;
  }
  const { Pel_W, Tcell_C, residual_W, eta_ref_degraded, viable, ms } = result;
  const metrics = [
    { label: "Električni izlaz", value: Pel_W.toFixed(2), unit: "W" },
    { label: "Temperatura ćelije", value: Tcell_C.toFixed(1), unit: "°C" },
    { label: "Energetska razlika", value: residual_W.toFixed(2), unit: "W" },
    { label: "Smanjena učinkovitost", value: (eta_ref_degraded * 100).toFixed(1), unit: "%" },
  ];
  return (
    <div>
      <div className="row" style={{ gap: 12, marginBottom: 12 }}>
        <ViabilityBadge value={viable} />
        <span style={{ fontSize: 12, color: "var(--ink-3)" }}>
          preko C fizikalnog motora · <span className="mono">{ms.toFixed(1)} ms</span>
        </span>
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(2, 1fr)", gap: 8 }}>
        {metrics.map((m) => (
          <div
            key={m.label}
            style={{
              padding: "10px 12px",
              background: "var(--bg-1)",
              borderRadius: 8,
              border: "1px solid var(--line-soft)",
            }}
          >
            <div className="eyebrow" style={{ marginBottom: 4, fontSize: 10 }}>
              {m.label}
            </div>
            <div className="mono" style={{ fontSize: 16, fontWeight: 600, color: "var(--ink)" }}>
              {m.value}{" "}
              <span style={{ fontSize: 11, color: "var(--ink-4)", fontWeight: 500 }}>{m.unit}</span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function CheckViabilityBody({ result }: { result: unknown }) {
  if (!isCheckViabilityResult(result)) {
    return <pre className="mono" style={{ fontSize: 11 }}>{JSON.stringify(result, null, 2)}</pre>;
  }
  const { label, probability, activeModel, ms } = result;
  const viable = label === 1;
  return (
    <div>
      <div className="row" style={{ gap: 12, marginBottom: 10 }}>
        <ViabilityBadge value={viable} />
        <span style={{ fontSize: 12, color: "var(--ink-3)" }}>
          preko modela{" "}
          <strong style={{ color: "var(--ink)" }}>{activeModel.toUpperCase()}</strong> ·{" "}
          <span className="mono">{ms.toFixed(1)} ms</span>
        </span>
      </div>
      <div
        style={{
          padding: "10px 12px",
          background: "var(--bg-1)",
          borderRadius: 8,
          border: "1px solid var(--line-soft)",
        }}
      >
        <div className="row" style={{ justifyContent: "space-between", marginBottom: 6 }}>
          <span style={{ fontSize: 12, color: "var(--ink-3)" }}>Pouzdanost</span>
          <span className="mono" style={{ fontSize: 13, fontWeight: 600 }}>
            {(probability * 100).toFixed(1)}%
          </span>
        </div>
        <div className="bar">
          <div
            style={{
              width: `${probability * 100}%`,
              background: viable ? "var(--pos)" : "var(--neg)",
            }}
          />
        </div>
      </div>
    </div>
  );
}

function WebSearchBody({ result, args }: { result: unknown; args: unknown }) {
  if (!isWebSearchResult(result)) {
    return <pre className="mono" style={{ fontSize: 11 }}>{JSON.stringify(result, null, 2)}</pre>;
  }
  const { results } = result;
  const query =
    args &&
    typeof args === "object" &&
    "query" in (args as Record<string, unknown>) &&
    typeof (args as Record<string, unknown>).query === "string"
      ? ((args as Record<string, unknown>).query as string)
      : undefined;

  return (
    <div>
      <div className="row" style={{ justifyContent: "space-between", marginBottom: 8 }}>
        <span style={{ fontSize: 12, color: "var(--ink-3)" }}>{results.length} rezultata</span>
        {query && (
          <span style={{ fontSize: 11, color: "var(--ink-4)", fontFamily: "var(--font-mono)" }}>
            {query}
          </span>
        )}
      </div>
      {results.length === 0 ? (
        <div className="dim" style={{ fontSize: 12.5 }}>
          Nema rezultata.
        </div>
      ) : (
        <div className="col" style={{ gap: 8 }}>
          {results.map((r, i) => (
            <div
              key={i}
              style={{
                padding: "8px 10px",
                borderRadius: 7,
                background: "var(--bg-1)",
                border: "1px solid var(--line-soft)",
              }}
            >
              <a
                href={r.url}
                target="_blank"
                rel="noreferrer"
                style={{
                  fontSize: 12.5,
                  color: "var(--a-700)",
                  fontWeight: 500,
                  textDecoration: "none",
                }}
              >
                {r.title || r.url}
              </a>
              <div
                style={{
                  fontSize: 11.5,
                  color: "var(--ink-3)",
                  marginTop: 2,
                  overflow: "hidden",
                  textOverflow: "ellipsis",
                  whiteSpace: "nowrap",
                }}
              >
                {r.snippet}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function GeocodeBody({ result }: { result: unknown }) {
  if (isGeocodeNullResult(result) || result === null) {
    return (
      <div className="dim" style={{ fontSize: 12.5 }}>
        Nije pronađena odgovarajuća lokacija.
      </div>
    );
  }
  if (isGeocodeResult(result)) {
    const { lat, lon, displayName } = result;
    return (
      <div className="row" style={{ gap: 12 }}>
        <span
          style={{
            width: 36,
            height: 36,
            borderRadius: 8,
            background: "var(--a-50)",
            color: "var(--a-600)",
            display: "grid",
            placeItems: "center",
            flexShrink: 0,
          }}
        >
          <MapPin size={18} />
        </span>
        <div>
          <div style={{ fontWeight: 600, fontSize: 13, color: "var(--ink)" }}>{displayName}</div>
          <div className="mono" style={{ fontSize: 11.5, color: "var(--ink-3)", marginTop: 2 }}>
            ({lat.toFixed(4)}, {lon.toFixed(4)})
          </div>
        </div>
      </div>
    );
  }
  return <pre className="mono" style={{ fontSize: 11 }}>{JSON.stringify(result, null, 2)}</pre>;
}

export function ToolCallCard({ call }: ToolCallCardProps) {
  const [open, setOpen] = useState(false);

  const done = call.result !== undefined;
  const isRunning = !done;
  const isError = done && isErrorResult(call.result);

  const friendlyName = TOOL_FRIENDLY_NAME[call.name] ?? call.name;
  const statusText = TOOL_STATUS_TEXT[call.name] ?? "Radim...";
  const icon = TOOL_ICON[call.name] ?? <Cpu size={14} />;

  const showBody = isRunning || open;
  const rawJson = JSON.stringify({ arguments: call.arguments, result: call.result }, null, 2);

  return (
    <div
      style={{
        border: "1px solid var(--line)",
        borderRadius: 12,
        background: "var(--bg)",
        marginBottom: 10,
        boxShadow: "var(--shadow-1)",
        maxWidth: "85%",
      }}
    >
      <header
        style={{
          display: "flex",
          alignItems: "center",
          gap: 10,
          padding: "10px 14px",
          borderBottom: showBody ? "1px solid var(--line-soft)" : undefined,
        }}
      >
        <span
          style={{
            width: 26,
            height: 26,
            borderRadius: 6,
            background: isError ? "var(--neg-bg)" : "var(--a-50)",
            color: isError ? "var(--neg)" : "var(--a-700)",
            display: "grid",
            placeItems: "center",
          }}
        >
          {icon}
        </span>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div className="row" style={{ gap: 8 }}>
            <span style={{ fontSize: 12.5, fontWeight: 600, color: "var(--ink)" }}>
              {friendlyName}
            </span>
            {isRunning && <Badge kind="run">U tijeku</Badge>}
            {done && !isError && <Badge kind="pos">Gotovo</Badge>}
            {isError && <Badge kind="neg">Neuspješno</Badge>}
          </div>
          {isRunning && (
            <div
              style={{
                fontSize: 12,
                color: "var(--ink-3)",
                fontStyle: "italic",
                marginTop: 2,
              }}
            >
              {statusText}
            </div>
          )}
        </div>
        {!isRunning && (
          <button
            className="btn btn-sm btn-ghost"
            onClick={() => setOpen((o) => !o)}
          >
            {open ? "Sakrij detalje" : "Prikaži detalje"}
            <span
              style={{
                transform: open ? "rotate(180deg)" : "rotate(0deg)",
                transition: "transform 0.15s",
                display: "inline-flex",
              }}
            >
              <ChevronDown size={11} />
            </span>
          </button>
        )}
      </header>

      {showBody && (
        <div style={{ padding: "12px 14px" }}>
          {isRunning && null}
          {done && !isError && (
            <>
              {call.name === "run_simulation" && (
                <RunSimulationBody result={call.result} />
              )}
              {call.name === "check_viability" && (
                <CheckViabilityBody result={call.result} />
              )}
              {call.name === "web_search" && (
                <WebSearchBody result={call.result} args={call.arguments} />
              )}
              {call.name === "geocode" && <GeocodeBody result={call.result} />}
              {!["run_simulation", "check_viability", "web_search", "geocode"].includes(
                call.name,
              ) && (
                <pre className="mono" style={{ fontSize: 11 }}>
                  {JSON.stringify(call.result, null, 2)}
                </pre>
              )}
            </>
          )}
          {isError && (
            <p style={{ fontSize: 13, color: "var(--neg)" }}>
              {(call.result as { message: string }).message}
            </p>
          )}
          <details
            style={{
              marginTop: 12,
              borderTop: "1px dashed var(--line-soft)",
              paddingTop: 10,
            }}
          >
            <summary
              style={{
                cursor: "default",
                fontSize: 11.5,
                color: "var(--ink-4)",
                fontWeight: 500,
                listStyle: "none",
                userSelect: "none",
              }}
            >
              Prikaži sirove argumente + rezultat
            </summary>
            <pre
              className="mono"
              style={{
                fontSize: 11,
                lineHeight: 1.55,
                color: "var(--ink-3)",
                background: "var(--bg-1)",
                padding: 10,
                borderRadius: 6,
                marginTop: 8,
                overflowX: "auto",
                border: "1px solid var(--line-soft)",
              }}
            >
              {rawJson}
            </pre>
          </details>
        </div>
      )}
    </div>
  );
}
