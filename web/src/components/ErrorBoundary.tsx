import { Component, type ErrorInfo, type ReactNode } from "react";
import { RotateCcw, X as XIcon } from "lucide-react";

type Props = { children: ReactNode };
type State = { error: Error | null };

export class ErrorBoundary extends Component<Props, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error("ErrorBoundary caught:", error, info);
  }

  reset = () => {
    this.setState({ error: null });
    if (typeof window !== "undefined") window.location.reload();
  };

  render() {
    if (this.state.error) {
      return (
        <div
          style={{
            minHeight: "100vh",
            display: "grid",
            placeItems: "center",
            padding: 24,
            background: "var(--bg)",
          }}
        >
          <div
            className="card"
            style={{ maxWidth: 480, padding: 24, textAlign: "center" }}
          >
            <div
              style={{
                width: 48,
                height: 48,
                borderRadius: 12,
                margin: "0 auto 14px",
                background: "var(--neg-bg)",
                color: "var(--neg)",
                display: "grid",
                placeItems: "center",
              }}
            >
              <XIcon size={22} />
            </div>
            <h2 style={{ margin: 0, fontSize: 18 }}>Došlo je do pogreške</h2>
            <p
              style={{
                color: "var(--ink-3)",
                fontSize: 13,
                marginTop: 8,
                marginBottom: 16,
              }}
            >
              {this.state.error.message || "Nepoznata pogreška."}
            </p>
            <button
              className="btn btn-primary"
              onClick={this.reset}
              style={{ margin: "0 auto" }}
            >
              <RotateCcw size={12} /> Pokušajte ponovo
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
