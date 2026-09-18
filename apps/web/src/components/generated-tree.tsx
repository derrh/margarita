import { definitionOf } from "../catalog";
import type { DecidedNode, JsonValue, TreeNode } from "../lib/experiment";
import { displayValue, resolvePath, resolveScope } from "../lib/json";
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
  const value = resolveScope(tree.input, node.path, node.members);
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
        data-role={node.decision.role}
      >
        <span className="leaf-label">{node.label}</span>
        <span className="leaf-value">
          {definition.render({
            node,
            value,
            heading: node.label,
            presets: node.decision.presets,
            children: null,
          })}
        </span>
      </div>
    );
  }
  const children = tree.nodes.filter((child) => child.parentId === node.id);
  const heading = headingOf(node, children, tree.input);
  return (
    <section
      className="generated-node"
      data-testid="generated-node"
      data-node-id={node.id}
      data-role={node.decision.role}
      aria-label={`${heading}: ${definition.name}`}
    >
      {definition.render({
        node,
        value,
        heading,
        presets: node.decision.presets,
        children:
          definition.kind === "container" ? (
            <Children siblings={children} {...tree} />
          ) : null,
      })}
    </section>
  );
}

function roleOf(node: TreeNode) {
  return node.status === "pending" ? "primary" : node.decision.role;
}

function headingOf(
  node: DecidedNode,
  children: readonly TreeNode[],
  input: JsonValue,
): string {
  const title = children.find((child) => roleOf(child) === "title");
  const value = title ? resolvePath(input, title.path) : undefined;
  return value === undefined ? node.label : displayValue(value);
}

function Children({
  siblings,
  ...tree
}: TreeProps & { siblings: readonly TreeNode[] }) {
  const visible = siblings.filter((child) =>
    ["primary", "secondary"].includes(roleOf(child)),
  );
  const hidden = siblings.filter((child) => roleOf(child) === "hidden").length;
  if (siblings.length === 0) {
    return (
      <p className="muted">
        {tree.stopped
          ? "Children not generated."
          : "Waiting for the first child…"}
      </p>
    );
  }
  return (
    <>
      {visible.map((child) => (
        <GeneratedNode key={child.id} node={child} {...tree} />
      ))}
      {hidden > 0 && (
        <p className="muted hidden-note">
          {hidden} {hidden === 1 ? "property" : "properties"} hidden
        </p>
      )}
    </>
  );
}
