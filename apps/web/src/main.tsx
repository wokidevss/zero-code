import { StrictMode, lazy, Suspense } from "react";
import { createRoot } from "react-dom/client";
import "@fontsource-variable/inter";
import "@fontsource-variable/jetbrains-mono";
import { ErrorBoundary } from "./components/ErrorBoundary";
import "./styles.css";
import "./components.css";
import "./components2.css";
import "./components3.css";
import "./woki/woki-ui.css";
import "./woki/zero.css";

const RELEASES = "https://github.com/wokidevss/zero-code/releases/latest";

// Zero drives agents, files and terminals on your machine, so it only runs inside the desktop app.
// Loaded lazily so a plain browser never touches the desktop bridge.
const App = lazy(() => import("./App"));

function DesktopOnly() {
  return (
    <main className="desktop-only">
      <img src="./logo-light.png" alt="" width={56} height={56} />
      <h1>Zero Code is a desktop app</h1>
      <p>It runs the coding agents you already have (Claude Code, Codex, Gemini CLI, OpenCode, Ollama) on your own machine, so it needs to be installed.</p>
      <a className="btn ink" href={RELEASES}>Download for Windows</a>
      <a className="desktop-only-src" href="https://github.com/wokidevss/zero-code">View the source on GitHub</a>
    </main>
  );
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <ErrorBoundary label="Zero">
      {window.zero ? <Suspense fallback={null}><App /></Suspense> : <DesktopOnly />}
    </ErrorBoundary>
  </StrictMode>,
);
