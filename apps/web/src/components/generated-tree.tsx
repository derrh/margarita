import type { ReactNode } from "react";
import type {
  AtomicName,
  DecidedNode,
  JsonValue,
  TreeNode,
} from "../lib/experiment";
import {
  childScopes,
  columnsOf,
  displayValue,
  formatIsoDate,
  httpUrl,
  initialsOf,
  isIsoDate,
  isTabular,
  resolvePath,
} from "../lib/json";
import {
  Avatar,
  Badge,
  Card,
  CardContent,
  CardHeader,
  Skeleton,
  Table,
} from "./ui";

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
  const { component } = node.decision;
  if (value === undefined) {
    return (
      <p className="muted" data-node-id={node.id}>
        {node.label}: value not found in the input.
      </p>
    );
  }
  switch (component) {
    case "stack":
    case "grid":
      return (
        <section
          className="generated-node"
          data-testid="generated-node"
          data-node-id={node.id}
          aria-label={`${node.label}: ${component}`}
        >
          <div className="node-heading">
            <h3>{node.label}</h3>
            <span>{component}</span>
          </div>
          <Children nodeId={node.id} component={component} {...tree} />
        </section>
      );
    case "card":
      return (
        <section
          className="generated-node"
          data-testid="generated-node"
          data-node-id={node.id}
          aria-label={`${node.label}: card`}
        >
          <Card>
            <CardHeader>
              <h3>{node.label}</h3>
              <Badge>card</Badge>
            </CardHeader>
            <CardContent>
              <Children nodeId={node.id} component="stack" {...tree} />
            </CardContent>
          </Card>
        </section>
      );
    case "table":
    case "details":
      return (
        <section
          className="generated-node"
          data-testid="generated-node"
          data-node-id={node.id}
          aria-label={`${node.label}: ${component}`}
        >
          <div className="node-heading">
            <h3>{node.label}</h3>
            <span>{component}</span>
          </div>
          {component === "table" && isTabular(value) ? (
            <ValueTable rows={value} label={node.label} />
          ) : (
            <ValueDetails node={node} value={value} />
          )}
        </section>
      );
    case "value":
    case "badge":
    case "datetime":
    case "link":
    case "avatar":
      return (
        <div
          className="leaf-field"
          data-testid="leaf-field"
          data-node-id={node.id}
          data-component={component}
        >
          <span className="leaf-label">{node.label}</span>
          <span className="leaf-value">
            <Leaf component={component} value={value} label={node.label} />
          </span>
        </div>
      );
    default: {
      const exhaustive: never = component;
      return exhaustive;
    }
  }
}

function Children({
  nodeId,
  component,
  ...tree
}: TreeProps & { nodeId: string; component: "stack" | "grid" }) {
  const children = tree.nodes.filter((child) => child.parentId === nodeId);
  return (
    <div className={`generated-${component}`}>
      {children.map((child) => (
        <GeneratedNode key={child.id} node={child} {...tree} />
      ))}
      {children.length === 0 && (
        <p className="muted">
          {tree.stopped
            ? "Children not generated."
            : "Waiting for the first child…"}
        </p>
      )}
    </div>
  );
}

function Leaf({
  component,
  value,
  label,
}: {
  component: AtomicName;
  value: JsonValue;
  label: string;
}): ReactNode {
  switch (component) {
    case "badge":
      return <Badge>{displayValue(value)}</Badge>;
    case "datetime":
      return isIsoDate(value) ? (
        <time dateTime={value} title={value}>
          {formatIsoDate(value)}
        </time>
      ) : (
        displayValue(value)
      );
    case "link": {
      const url = httpUrl(value);
      return url ? (
        <a href={url.href} target="_blank" rel="noreferrer noopener">
          {displayValue(value)}
        </a>
      ) : (
        displayValue(value)
      );
    }
    case "avatar": {
      const url = httpUrl(value);
      return url ? (
        <Avatar src={url.href} alt={label} fallback={initialsOf(label)} />
      ) : (
        displayValue(value)
      );
    }
    case "value":
      return displayValue(value);
    default: {
      const exhaustive: never = component;
      return exhaustive;
    }
  }
}

function ValueTable({
  rows,
  label,
}: {
  rows: { [key: string]: JsonValue }[];
  label: string;
}) {
  const columns = columnsOf(rows);
  return (
    <Table>
      <caption>{label}</caption>
      <thead>
        <tr>
          {columns.map((column) => (
            <th key={column} scope="col">
              {column}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map((row, index) => (
          // biome-ignore lint/suspicious/noArrayIndexKey: rows are immutable input and the index is the row's path segment
          <tr key={index}>
            {columns.map((column) => (
              <td key={column}>
                {displayValue(
                  Object.hasOwn(row, column) ? row[column] : undefined,
                )}
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </Table>
  );
}

function ValueDetails({
  node,
  value,
}: {
  node: DecidedNode;
  value: JsonValue;
}) {
  const scopes = childScopes({ path: node.path, label: node.label, value });
  if (scopes.length === 0) {
    return <p className="leaf-value">{displayValue(value)}</p>;
  }
  return (
    <dl className="details-list">
      {scopes.map((scope) => (
        <div className="details-row" key={JSON.stringify(scope.path)}>
          <dt>{scope.label}</dt>
          <dd>{displayValue(scope.value)}</dd>
        </div>
      ))}
    </dl>
  );
}
