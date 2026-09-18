import { useState } from "react";
import type { TreeNode } from "../lib/experiment";

export function DecisionInspector({ nodes }: { nodes: readonly TreeNode[] }) {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const selected = nodes.find((node) => node.id === selectedId) ?? nodes.at(-1);
  const ready = nodes.filter((node) => node.status === "ready");
  return (
    <details className="inspector">
      <summary>
        Decision inspector <span>{ready.length} decisions</span>
      </summary>
      <div className="inspector-body">
        <nav aria-label="Generated nodes">
          {nodes.length === 0 ? (
            <p className="muted">Decisions appear here as the tree grows.</p>
          ) : (
            nodes.map((node) => (
              <button
                type="button"
                className={selected?.id === node.id ? "selected" : ""}
                style={{ paddingLeft: `${12 + node.depth * 14}px` }}
                key={node.id}
                onClick={() => setSelectedId(node.id)}
                aria-pressed={selected?.id === node.id}
              >
                <span>{node.id}</span>
                <strong>
                  {node.status === "ready"
                    ? node.decision.component
                    : "pending"}
                </strong>
              </button>
            ))
          )}
        </nav>
        <div className="decision-detail">
          {selected && (
            <>
              <h3>{selected.label}</h3>
              <p className="muted">
                {selected.recordIds.length} records · depth {selected.depth}
                {selected.status === "ready"
                  ? ` · ${selected.durationMs}ms`
                  : ""}
              </p>
              {selected.status === "ready" && (
                <>
                  <dl className="decision-summary">
                    <div>
                      <dt>Bindings</dt>
                      <dd>{selected.recordIds.join(", ")}</dd>
                    </div>
                    <div>
                      <dt>Fields</dt>
                      <dd>
                        {selected.decision.fields.join(", ") ||
                          "Delegated to children"}
                      </dd>
                    </div>
                    <div>
                      <dt>Children</dt>
                      <dd>{selected.decision.children}</dd>
                    </div>
                  </dl>
                  <details>
                    <summary>Request state & questions</summary>
                    <pre>{JSON.stringify(selected.evaluation, null, 2)}</pre>
                  </details>

                  <details>
                    <summary>Answers & probabilities</summary>
                    <pre>{JSON.stringify(selected.result, null, 2)}</pre>
                  </details>
                </>
              )}
            </>
          )}
        </div>
      </div>
    </details>
  );
}
