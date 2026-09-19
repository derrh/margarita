import { definitionOf } from "../catalog";
import type { Definition } from "../catalog/definition";
import type { DecidedNode, JsonValue, Role, TreeNode } from "../lib/experiment";
import { displayValue, resolvePath, resolveScope } from "../lib/json";
import { Skeleton } from "./ui";

type TreeProps = {
  nodes: readonly TreeNode[];
  input: JsonValue;
  stopped: boolean;
};

export function GeneratedTree(props: TreeProps) {
  const roots = props.nodes.filter((node) => node.parentId === null);
  return (
    <div className="generated-tree">
      <Children siblings={roots} parent={null} {...props} />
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

function roleOf(node: TreeNode): Role {
  return node.status === "pending" ? "primary" : node.decision.role;
}

function componentOf(node: TreeNode) {
  return node.status === "pending" ? null : node.decision.component;
}

function headingOf(
  node: DecidedNode,
  children: readonly TreeNode[],
  input: JsonValue,
): string | null {
  const title = children.find((child) => roleOf(child) === "title");
  const value = title ? resolvePath(input, title.path) : undefined;
  if (value !== undefined) return displayValue(value);
  return node.parentId === null ? null : node.label;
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
      <dl className="leaf-list">
        <LeafField
          node={node}
          value={value}
          parent={resolvePath(tree.input, node.path.slice(0, -1))}
          definition={definition}
        />
      </dl>
    );
  }
  const children = tree.nodes.filter((child) => child.parentId === node.id);
  const heading = headingOf(node, children, tree.input);
  const leadingNode =
    definition.kind === "container" && definition.acceptsLeading
      ? children.find(
          (child) =>
            componentOf(child) === "avatar" && roleOf(child) !== "hidden",
        )
      : undefined;
  const leadingValue = leadingNode
    ? resolvePath(tree.input, leadingNode.path)
    : undefined;
  const leading =
    leadingNode?.status !== "pending" &&
    leadingNode &&
    leadingValue !== undefined
      ? definitionOf(leadingNode.decision.component).render({
          node: leadingNode,
          value: leadingValue,
          parent: value,
          heading: heading ?? node.label,
          level: 6,
          presets: {},
          leading: null,
          children: null,
        })
      : null;
  return (
    <section
      className="generated-node"
      data-testid="generated-node"
      data-node-id={node.id}
      data-component={definition.name}
      data-role={node.decision.role}
      data-depth={Math.min(node.depth, 3)}
      aria-label={heading ?? node.label}
    >
      {definition.render({
        node,
        value,
        parent: resolveScope(tree.input, node.path.slice(0, -1), undefined),
        heading,
        level: Math.min(2 + node.depth, 6) as 2 | 3 | 4 | 5 | 6,
        presets: node.decision.presets,
        leading,
        children:
          definition.kind === "container" ? (
            <Children
              parent={node}
              siblings={children.filter((child) => child !== leadingNode)}
              {...tree}
            />
          ) : null,
      })}
    </section>
  );
}

function LeafField({
  node,
  value,
  parent,
  definition,
}: {
  node: DecidedNode;
  value: JsonValue;
  parent: JsonValue | undefined;
  definition: Definition;
}) {
  return (
    <div
      className="leaf-field"
      data-testid="leaf-field"
      data-node-id={node.id}
      data-component={definition.name}
      data-role={node.decision.role}
    >
      <dt className="leaf-label" title={String(node.path.at(-1) ?? "")}>
        {node.label}
      </dt>
      <dd className="leaf-value">
        {definition.render({
          node,
          value,
          parent,
          heading: node.label,
          level: 6,
          presets: node.decision.presets,
          leading: null,
          children: null,
        })}
      </dd>
    </div>
  );
}

function Leaves({
  nodes,
  className,
  input,
}: {
  nodes: DecidedNode[];
  className: string;
  input: JsonValue;
}) {
  return (
    <dl className={className}>
      {nodes.map((node) => {
        const value = resolveScope(input, node.path, node.members);
        if (value === undefined) return null;
        return (
          <LeafField
            key={node.id}
            node={node}
            value={value}
            parent={resolvePath(input, node.path.slice(0, -1))}
            definition={definitionOf(node.decision.component)}
          />
        );
      })}
    </dl>
  );
}

function ValueList({
  nodes,
  style,
  input,
}: {
  nodes: DecidedNode[];
  style: string;
  input: JsonValue;
}) {
  const Tag = style === "numbered" ? "ol" : "ul";
  return (
    <Tag className="value-list" data-list={style}>
      {nodes.map((node) => {
        const value = resolveScope(input, node.path, node.members);
        if (value === undefined) return null;
        return (
          <li
            key={node.id}
            data-testid="leaf-field"
            data-node-id={node.id}
            data-component={node.decision.component}
            data-role={node.decision.role}
          >
            {definitionOf(node.decision.component).render({
              node,
              value,
              parent: resolvePath(input, node.path.slice(0, -1)),
              heading: node.label,
              level: 6,
              presets: node.decision.presets,
              leading: null,
              children: null,
            })}
          </li>
        );
      })}
    </Tag>
  );
}

function secondaryLayout(
  chosen: string | undefined,
  above: number,
  count: number,
): string {
  const layout = chosen ?? "footer";
  if (layout === "footer" && (above === 0 || count > 4)) return "rows";
  return layout;
}

function Secondaries({
  nodes,
  layout,
  input,
}: {
  nodes: DecidedNode[];
  layout: string;
  input: JsonValue;
}) {
  if (layout === "collapsed") {
    return (
      <details className="leaf-more">
        <summary>
          {nodes.length} more {nodes.length === 1 ? "property" : "properties"}
        </summary>
        <Leaves nodes={nodes} className="leaf-list leaf-rows" input={input} />
      </details>
    );
  }
  return (
    <Leaves
      nodes={nodes}
      className={
        layout === "rows" ? "leaf-list leaf-rows" : "leaf-list leaf-meta"
      }
      input={input}
    />
  );
}

function Children({
  parent,
  siblings,
  ...tree
}: TreeProps & { parent: TreeNode | null; siblings: readonly TreeNode[] }) {
  if (siblings.length === 0) {
    if (parent === null) return null;
    return (
      <p className="muted">
        {tree.stopped
          ? "Children not generated."
          : "Waiting for the first child…"}
      </p>
    );
  }
  const presets =
    parent && parent.status !== "pending" ? parent.decision.presets : {};
  const isAtomic = (child: TreeNode): child is DecidedNode =>
    child.status !== "pending" &&
    definitionOf(child.decision.component).kind === "atomic";
  const heroes = siblings.filter(
    (child): child is DecidedNode =>
      isAtomic(child) && roleOf(child) === "hero",
  );
  const primaries = siblings.filter((child) => roleOf(child) === "primary");
  const leaves = primaries.filter(isAtomic);
  const composites = primaries.filter((child) => !isAtomic(child));
  const secondaries = siblings.filter(
    (child): child is DecidedNode =>
      isAtomic(child) && roleOf(child) === "secondary",
  );
  const hidden = siblings.filter((child) => roleOf(child) === "hidden").length;
  const listStyle = presets.list;
  return (
    <>
      {heroes.length > 0 && (
        <Leaves
          nodes={heroes}
          className="leaf-list leaf-hero"
          input={tree.input}
        />
      )}
      {leaves.length > 0 &&
        (listStyle ? (
          <ValueList nodes={leaves} style={listStyle} input={tree.input} />
        ) : (
          <Leaves nodes={leaves} className="leaf-list" input={tree.input} />
        ))}
      {secondaries.length > 0 && (
        <Secondaries
          nodes={secondaries}
          layout={secondaryLayout(
            presets.secondaries,
            heroes.length + leaves.length,
            secondaries.length,
          )}
          input={tree.input}
        />
      )}
      {composites.map((child) => (
        <GeneratedNode key={child.id} node={child} {...tree} />
      ))}
      {hidden > 0 && (
        <p className="hidden-note">
          {hidden} {hidden === 1 ? "property" : "properties"} hidden
        </p>
      )}
    </>
  );
}
