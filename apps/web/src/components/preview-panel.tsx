import type { ExperimentState, RunState } from "../hooks/use-experiment";
import { DecisionInspector } from "./decision-inspector";
import { GeneratedTree } from "./generated-tree";
import { Badge } from "./ui";

const statusLabels = {
  running: "Growing the tree…",
  done: "Tree complete",
  stopped: "Generation stopped",
  error: "Needs attention",
  idle: "Ready when you are",
} satisfies Record<RunState["kind"], string>;

export function PreviewPanel({
  state,
  stop,
}: {
  state: ExperimentState;
  stop: () => void;
}) {
  const { nodes, input, run, mode, runId } = state;
  const running = run.kind === "running";
  const ready = nodes.filter((node) => node.status === "ready");
  const decided = nodes.filter((node) => node.status !== "pending");
  const tokens = ready.reduce(
    (sum, node) =>
      sum + node.result.usage.input_tokens + node.result.usage.output_tokens,
    0,
  );
  const status = statusLabels[run.kind];
  return (
    <section className="output-panel" aria-labelledby="preview-heading">
      <div className="panel-heading">
        <div className="preview-title">
          <h2 id="preview-heading">Live preview</h2>
          {nodes.length > 0 && (
            <Badge className={mode === "demo" ? "demo-badge" : ""}>
              {mode === "demo" ? "Demo · no AI" : "Jev"}
            </Badge>
          )}
        </div>
        {running && (
          <button type="button" className="button button-stop" onClick={stop}>
            Stop generation
          </button>
        )}
      </div>
      <div className="run-status" role="status">
        <span
          className={`status-dot ${running ? "growing" : run.kind === "done" ? "connected" : ""}`}
        />
        <span>{status}</span>
        <span className="run-stats">
          {decided.length} nodes · {ready.length} calls
          {run.kind === "done"
            ? ` · ${(run.durationMs / 1000).toFixed(1)}s`
            : ""}
          {tokens > 0 ? ` · ${tokens.toLocaleString()} tokens` : ""}
        </span>
      </div>
      {run.kind === "error" && (
        <div className="error-message" role="alert">
          {run.message}
        </div>
      )}
      <div className="preview-canvas" aria-busy={running}>
        {nodes.length === 0 ? (
          <div className="empty-state">
            <svg viewBox="0 0 160 110" aria-hidden="true">
              <rect x="60" y="8" width="40" height="24" rx="5" />
              <path d="M80 32v22M30 72V54h100v18M80 54v18" />
              <rect x="10" y="72" width="40" height="24" rx="5" />
              <rect x="60" y="72" width="40" height="24" rx="5" />
              <rect x="110" y="72" width="40" height="24" rx="5" />
            </svg>
            <h3>It starts with a root.</h3>
            <p>
              Each node chooses what to show
              <br />
              and what grows beneath it.
            </p>
            <span>Use the sample or paste your own JSON.</span>
          </div>
        ) : (
          <GeneratedTree nodes={nodes} input={input} stopped={!running} />
        )}
      </div>
      {run.kind === "done" && run.limited && (
        <p className="limit-note">
          A depth, call, or child-count limit stopped further branching.
          Remaining values are displayed in leaf components.
        </p>
      )}
      <DecisionInspector key={runId} nodes={nodes} />
    </section>
  );
}
