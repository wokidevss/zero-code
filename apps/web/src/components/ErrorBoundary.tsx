import { Component, type ReactNode } from "react";

type Props = { children: ReactNode; label?: string; resetKey?: string };
type State = { error: Error | null };

/** Contains a crash to one panel and offers recovery instead of a blank window. */
export class ErrorBoundary extends Component<Props, State> {
  state: State = { error: null };
  static getDerivedStateFromError(error: Error): State { return { error }; }
  componentDidCatch(error: Error, info: { componentStack?: string | null }) {
    console.error(`[Zero] ${this.props.label ?? "panel"} crashed:`, error, info.componentStack);
  }
  componentDidUpdate(prev: Props) {
    if (prev.resetKey !== this.props.resetKey && this.state.error) this.setState({ error: null });
  }
  render() {
    const { error } = this.state;
    if (!error) return this.props.children;
    return (
      <div className="crash">
        <div className="crash-card">
          <div className="crash-t">Something went wrong in {this.props.label ?? "this panel"}</div>
          <div className="crash-m">{error.message}</div>
          <div className="crash-a">
            <button className="btn" onClick={() => this.setState({ error: null })}>Try again</button>
            <button className="btn ghost" onClick={() => location.reload()}>Reload Zero</button>
            <button className="btn ghost" onClick={() => navigator.clipboard?.writeText(`${error.name}: ${error.message}\n${error.stack ?? ""}`)}>Copy details</button>
          </div>
        </div>
      </div>
    );
  }
}
