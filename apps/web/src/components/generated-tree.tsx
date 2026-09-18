import { definitionOf } from "../catalog";
import type { DecidedNode, JsonValue, TreeNode } from "../lib/experiment";
import { resolvePath } from "../lib/json";
import { Skeleton } from "./ui";

type TreeProps = {
  nodes: readonly TreeNode[];
  input: JsonValue;
  stopped: boolean;
};

export function GeneratedTree(props: TreeProps) {
  return (
    <div className="generated-tree">
      {props.nodes
        .filter((node) => node.parentId === null)
        .map((node) => (
          <GeneratedNode key={node.id} node={node} {...props} />
        ))}
    </div>
  );
}

function GeneratedNode({ node, ...tree }: TreeProps & { node: TreeNode }) {
  switch (node.status) {
    case "pending":
      return <PendingNode label={node.label} stopped={tree.stopped} />;
    case "ready":
    case "derived":
      return <DecidedNodeView node={node} {...tree} />;
    default: {
      const exhaustive: never = node;
      return exhaustive;
    }
  }
}

function PendingNode({ label, stopped }: { label: string; stopped: boolean }) {
  return (
    <div className="pending-node" data-testid="pending-node">
      <p>
        {stopped ? "Not completed" : "Deciding…"} <span>{label}</span>
      </p>
      {!stopped && (
        <>
          <Skeleton className="skeleton-title" />
          <Skeleton />
          <Skeleton className="skeleton-short" />
        </>
      )}
    </div>
  );
}

function DecidedNodeView({ node, ...tree }: TreeProps & { node: DecidedNode }) {
  const value = resolvePath(tree.input, node.path);
  if (value === undefined) {
    return (
      <p className="muted" data-node-id={node.id}>
        {node.label}: value not found in the input.
      </p>
    );
  }
  const definition = definitionOf(node.decision.component);
  if (definition.kind === "atomic") {
    return (
      <div
        className="leaf-field"
        data-testid="leaf-field"
        data-node-id={node.id}
        data-component={definition.name}
      >
        <span className="leaf-label">{node.label}</span>
        <span className="leaf-value">
          {definition.render({ node, value, children: null })}
        </span>
      </div>
    );
  }
  const children =
    definition.kind === "container" ? (
      <Children nodeId={node.id} {...tree} />
    ) : null;
  return (
    <section
      className="generated-node"
      data-testid="generated-node"
      data-node-id={node.id}
      aria-label={`${node.label}: ${definition.name}`}
    >
      {definition.render({ node, value, children })}
    </section>
  );
}

function Children({ nodeId, ...tree }: TreeProps & { nodeId: string }) {
  const children = tree.nodes.filter((child) => child.parentId === nodeId);
  if (children.length === 0) {
    return (
      <p className="muted">
        {tree.stopped
          ? "Children not generated."
          : "Waiting for the first child…"}
      </p>
    );
  }
  return children.map((child) => (
    <GeneratedNode key={child.id} node={child} {...tree} />
  ));
}
