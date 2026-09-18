import { createFileRoute } from "@tanstack/react-router";
import { InputPanel } from "../components/input-panel";
import { PreviewPanel } from "../components/preview-panel";
import { Badge } from "../components/ui";
import { useExperiment } from "../hooks/use-experiment";

export const Route = createFileRoute("/")({ component: Home });

function Home() {
  const { input, setInput, configured, state, generate, stop } =
    useExperiment();
  return (
    <main className="workspace">
      <header className="app-header">
        <div className="brand">
          <span className="brand-mark" aria-hidden="true">
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M5 18V6h7m0 0v5h7M12 6V3M19 11v7M5 12h7v6" />
              <circle cx="5" cy="20" r="2" />
              <circle cx="12" cy="20" r="2" />
              <circle cx="19" cy="20" r="2" />
            </svg>
          </span>
          <h1>Margherita</h1>
          <span className="header-divider" />
          <p>A study in real-time UI</p>
        </div>
        <Badge>Experiment 01</Badge>
      </header>
      <div className="page-intro">
        <div>
          <h2>Data in. Interface out.</h2>
          <p>
            Paste your records and watch Jev build an interface, one decision at
            a time.
          </p>
        </div>
        <div className="connection">
          <span className={`status-dot ${configured ? "connected" : ""}`} />
          {configured === null
            ? "Checking Jev connection"
            : configured
              ? "Jev key configured"
              : "Jev key not configured"}
        </div>
      </div>
      <div className="workbench">
        <InputPanel
          input={input}
          setInput={setInput}
          configured={configured}
          running={state.run.kind === "running"}
          generate={generate}
        />
        <PreviewPanel state={state} stop={stop} />
      </div>
      <footer className="app-footer">
        <span>Root → structure → bindings → children</span>
        <span>TanStack Start · React · Jev</span>
      </footer>
    </main>
  );
}
