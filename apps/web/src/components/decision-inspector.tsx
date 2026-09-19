import { useState } from "react";
import type { TreeNode } from "../lib/experiment";

function describePath(node: TreeNode): string {
  const base = `$${node.path
    .map((segment) =>
      typeof segment === "number" ? `[${segment}]` : `.${segment}`,
    )
    .join("")}`;
  return node.members ? `${base}[${node.members.join(",")}]` : base;
}

export function DecisionInspector({ nodes }: { nodes: readonly TreeNode[] }) {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const selected = nodes.find((node) => node.id === selectedId) ?? nodes.at(-1);
  const ready = nodes.filter((node) => node.status === "ready");
  return (
    <details className="inspector">
      <summary>
        Decision inspector <span>{ready.length} Jev decisions</span>
      </summary>
      <div className="inspector-body">
        <nav aria-label="Generated nodes">
          {nodes.length === 0 ? (
            <p className="muted">Decisions appear here as the tree grows.</p>
          ) : (
            nodes.map((node) => (
              <button
                type="button"
                className={`${selected?.id === node.id ? "selected" : ""} ${node.status === "derived" ? "derived" : ""}`}
                style={{ paddingLeft: `${12 + node.depth * 14}px` }}
                key={node.id}
                onClick={() => setSelectedId(node.id)}
                aria-pressed={selected?.id === node.id}
              >
                <span>{node.id}</span>
                <strong>
                  {node.status === "pending"
                    ? "pending"
                    : node.decision.component}
                </strong>
                {node.status === "derived" &&
                  node.decision.role !== "primary" && (
                    <em>{node.decision.role}</em>
                  )}
                {node.status === "ready" && node.reusedFrom && <em>reused</em>}
              </button>
            ))
          )}
        </nav>
        <div className="decision-detail">
          {selected && (
            <>
              <h3>{selected.label}</h3>
              <p className="muted">
                <code>{describePath(selected)}</code> · depth {selected.depth}
                {selected.status === "ready"
                  ? ` · ${selected.durationMs}ms`
                  : ""}
              </p>
              {selected.status === "derived" && (
                <dl className="decision-summary">
                  <div>
                    <dt>Component</dt>
                    <dd>{selected.decision.component}</dd>
                  </div>
                  <div>
                    <dt>Role</dt>
                    <dd>{selected.decision.role}</dd>
                  </div>
                  <div>
                    <dt>Decided by</dt>
                    <dd>
                      <button
                        type="button"
                        className="link-button"
                        onClick={() => setSelectedId(selected.decidedBy)}
                      >
                        {selected.decidedBy}
                      </button>{" "}
                      in the same request as its siblings
                    </dd>
                  </div>
                </dl>
              )}
              {selected.status === "ready" && (
                <>
                  <dl className="decision-summary">
                    <div>
                      <dt>Component</dt>
                      <dd>{selected.decision.component}</dd>
                    </div>
                    {selected.reusedFrom && (
                      <div>
                        <dt>Answers</dt>
                        <dd>
                          Reused from{" "}
                          <button
                            type="button"
                            className="link-button"
                            onClick={() =>
                              setSelectedId(selected.reusedFrom ?? null)
                            }
                          >
                            {selected.reusedFrom}
                          </button>
                          ; no Jev call for this node
                        </dd>
                      </div>
                    )}
                    {Object.keys(selected.decision.presets).length > 0 && (
                      <div>
                        <dt>Presets</dt>
                        <dd>
                          {Object.entries(selected.decision.presets)
                            .map(([axis, choice]) => `${axis}: ${choice}`)
                            .join(", ")}
                        </dd>
                      </div>
                    )}
                    <div>
                      <dt>Children</dt>
                      <dd>
                        {selected.decision.expanded
                          ? `${nodes.filter((node) => node.parentId === selected.id).length} nodes, one per immediate child`
                          : "None, this is a leaf"}
                      </dd>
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
