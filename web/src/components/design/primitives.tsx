import * as React from "react";
import {
  Check,
  X as XIcon,
  ChevronDown,
  Clock,
  Equal,
  AlertCircle,
} from "lucide-react";

export type BadgeKind = "pos" | "neg" | "warn" | "neu" | "acc" | "run";

export function Badge({
  kind = "neu",
  children,
  dot = true,
  icon,
}: {
  kind?: BadgeKind;
  children: React.ReactNode;
  dot?: boolean;
  icon?: React.ReactNode;
}) {
  return (
    <span className={`badge badge-${kind}`}>
      {icon ? icon : dot && <span className="dot" />}
      {children}
    </span>
  );
}

export function ViabilityBadge({
  value,
  posLabel = "Pogodno",
  negLabel = "Nepogodno",
}: {
  value: boolean | "DA" | "pos" | "NE" | "neg" | string;
  posLabel?: string;
  negLabel?: string;
}) {
  const positive = value === true || value === "DA" || value === "pos";
  return (
    <Badge
      kind={positive ? "pos" : "neg"}
      icon={
        positive ? (
          <Check size={12} strokeWidth={2.4} />
        ) : (
          <XIcon size={12} strokeWidth={2.4} />
        )
      }
    >
      {positive ? posLabel : negLabel}
    </Badge>
  );
}

export function DABadge({ value }: { value: boolean }) {
  return (
    <Badge
      kind={value ? "pos" : "neg"}
      icon={
        value ? (
          <Check size={12} strokeWidth={2.4} />
        ) : (
          <XIcon size={12} strokeWidth={2.4} />
        )
      }
    >
      {value ? "DA" : "NE"}
    </Badge>
  );
}

export function Card({
  title,
  hint,
  action,
  children,
  className = "",
  padded = true,
  style,
}: {
  title?: React.ReactNode;
  hint?: React.ReactNode;
  action?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
  padded?: boolean;
  style?: React.CSSProperties;
}) {
  return (
    <section className={`card ${className}`} style={style}>
      {(title || hint || action) && (
        <header className="card-hd">
          {title && <h3>{title}</h3>}
          <div className="row" style={{ gap: 10 }}>
            {hint && <span className="hint">{hint}</span>}
            {action}
          </div>
        </header>
      )}
      <div className={padded ? "card-body" : ""}>{children}</div>
    </section>
  );
}

export function Timing({ label, ms }: { label: string; ms: number }) {
  return (
    <span className="timing">
      <Clock size={11} strokeWidth={1.8} />
      <span>{label}:</span>
      <strong style={{ fontWeight: 600, color: "var(--ink)" }}>
        {Number(ms).toFixed(1)}
      </strong>
      <span>ms</span>
    </span>
  );
}

export function Segmented<T extends string>({
  value,
  onChange,
  options,
}: {
  value: T;
  onChange: (v: T) => void;
  options: { value: T; label: string }[];
}) {
  return (
    <div className="seg">
      {options.map((o) => (
        <button
          key={o.value}
          className={value === o.value ? "active" : ""}
          onClick={() => onChange(o.value)}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function Tip({
  children,
  tip,
}: {
  children: React.ReactNode;
  tip: string;
}) {
  return (
    <span className="tip" data-tip={tip}>
      {children}
    </span>
  );
}

export type FieldStatus = "warn" | "danger" | null | undefined;

export function Field({
  label,
  unit,
  value,
  onChange,
  min,
  max,
  step,
  status,
  statusTip,
}: {
  label: string;
  unit?: string;
  value: number;
  onChange: (v: number) => void;
  min?: number;
  max?: number;
  step?: number;
  status?: FieldStatus;
  statusTip?: string;
}) {
  const stripeColor =
    status === "danger"
      ? "var(--neg)"
      : status === "warn"
        ? "var(--warn)"
        : undefined;
  const stripeBg =
    status === "danger"
      ? "var(--neg-bg)"
      : status === "warn"
        ? "var(--warn-bg)"
        : undefined;
  return (
    <div className="field">
      <label>
        <span>{label}</span>
        {unit && <span className="unit">{unit}</span>}
      </label>
      <div
        style={{ position: "relative" }}
        title={status && statusTip ? statusTip : undefined}
      >
        <input
          className="input"
          type="number"
          value={Number.isFinite(value) ? value : 0}
          min={min}
          max={max}
          step={step}
          onChange={(e) => {
            const parsed = parseFloat(e.target.value);
            onChange(Number.isFinite(parsed) ? parsed : 0);
          }}
          style={
            status
              ? {
                  borderColor: stripeColor,
                  background: stripeBg,
                  paddingRight: 24,
                }
              : undefined
          }
        />
        {status && (
          <span
            style={{
              position: "absolute",
              right: 8,
              top: "50%",
              transform: "translateY(-50%)",
              width: 6,
              height: 6,
              borderRadius: "50%",
              background: stripeColor,
              boxShadow: `0 0 0 3px ${
                status === "danger" ? "var(--neg-bg)" : "var(--warn-bg)"
              }`,
              pointerEvents: "none",
            }}
          />
        )}
      </div>
    </div>
  );
}

export function Skel({
  w = "100%",
  h = 12,
  style,
}: {
  w?: number | string;
  h?: number | string;
  style?: React.CSSProperties;
}) {
  return <div className="skel" style={{ width: w, height: h, ...style }} />;
}

export function ErrBlock({
  code,
  message,
}: {
  code?: string;
  message: React.ReactNode;
}) {
  return (
    <div className="err-block">
      <AlertCircle size={16} strokeWidth={2} />
      <div>
        {code && <span className="code">{code}</span>}
        {message}
      </div>
    </div>
  );
}

export function SectionHd({
  title,
  hint,
  action,
  num,
}: {
  title: React.ReactNode;
  hint?: React.ReactNode;
  action?: React.ReactNode;
  num?: number;
}) {
  return (
    <div
      className="row"
      style={{
        justifyContent: "space-between",
        alignItems: "flex-end",
        marginBottom: 14,
        gap: 12,
      }}
    >
      <div className="row" style={{ gap: 10, alignItems: "baseline" }}>
        {num != null && (
          <span
            style={{
              width: 22,
              height: 22,
              borderRadius: 6,
              background: "var(--a-50)",
              color: "var(--a-700)",
              display: "grid",
              placeItems: "center",
              fontFamily: "var(--font-mono)",
              fontSize: 11.5,
              fontWeight: 700,
              alignSelf: "center",
            }}
          >
            {num}
          </span>
        )}
        <h2 className="h2" style={{ fontSize: 16 }}>
          {title}
        </h2>
        {hint && (
          <span className="dim" style={{ fontSize: 12 }}>
            {hint}
          </span>
        )}
      </div>
      {action}
    </div>
  );
}

export function StatusBadge({
  status,
}: {
  status: "idle" | "running" | "streaming" | "done" | "error";
}) {
  if (status === "running" || status === "streaming")
    return <Badge kind="run">U tijeku</Badge>;
  if (status === "done")
    return (
      <Badge kind="pos" icon={<Check size={12} strokeWidth={2.4} />}>
        Gotovo
      </Badge>
    );
  if (status === "error")
    return (
      <Badge kind="neg" icon={<XIcon size={12} strokeWidth={2.4} />}>
        Neuspješno
      </Badge>
    );
  return <Badge kind="neu">-</Badge>;
}

export type LogLine = {
  ts?: string;
  message: string;
  level?: "info" | "ok" | "warn" | "err";
};

export function LogScroller({ lines }: { lines: LogLine[] }) {
  const ref = React.useRef<HTMLDivElement>(null);
  React.useEffect(() => {
    if (ref.current) ref.current.scrollTop = ref.current.scrollHeight;
  }, [lines]);
  return (
    <div className="log" ref={ref}>
      {lines.length === 0 ? (
        <span className="dim">bez izlaza</span>
      ) : (
        lines.map((l, i) => (
          <div key={i}>
            {l.ts && <span className="l-ts">{l.ts}</span>}{" "}
            <span className={`l-${l.level || "info"}`}>{l.message}</span>
          </div>
        ))
      )}
    </div>
  );
}

export function Chevron({
  open,
  size = 14,
}: {
  open?: boolean;
  size?: number;
}) {
  return (
    <span
      style={{
        transform: open ? "rotate(180deg)" : "rotate(0deg)",
        transition: "transform 0.22s ease",
        color: "var(--ink-4)",
        display: "inline-flex",
      }}
    >
      <ChevronDown size={size} />
    </span>
  );
}

export { Equal as EqualsIcon };
