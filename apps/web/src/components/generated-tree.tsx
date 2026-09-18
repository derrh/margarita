import type { ReactNode } from "react";
import type { ReadyNode, TreeNode } from "../lib/experiment";
import { type DataRecord, displayValue, fieldValue } from "../lib/records";
import { Badge, Card, CardContent, CardHeader, Skeleton, Table } from "./ui";

type TreeProps = {
  nodes: readonly TreeNode[];
  records: readonly DataRecord[];
  stopped: boolean;
};

type BoundRecords = {
  records: readonly DataRecord[];
  fields: readonly string[];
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
      return <ReadyNodeView node={node} {...tree} />;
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

function ReadyNodeView({ node, ...tree }: TreeProps & { node: ReadyNode }) {
  const bound = tree.records.filter((record) =>
    node.recordIds.includes(record.id),
  );
  const component = node.decision.component;
  const content = renderContent({ node, bound, tree });
  return (
    <section
      className="generated-node"
      data-testid="generated-node"
      data-node-id={node.id}
      aria-label={`${node.label}: ${component}`}
    >
      {component === "card" ? (
        <Card>
          <CardHeader>
            <h3>{node.label}</h3>
            <Badge>
              {bound.length} {bound.length === 1 ? "record" : "records"}
            </Badge>
          </CardHeader>
          <CardContent>{content}</CardContent>
        </Card>
      ) : (
        <>
          <div className="node-heading">
            <h3>{node.label}</h3>
            <span>{component}</span>
          </div>
          {content}
        </>
      )}
    </section>
  );
}

function renderContent({
  node,
  bound,
  tree,
}: {
  node: ReadyNode;
  bound: readonly DataRecord[];
  tree: TreeProps;
}): ReactNode {
  const { component, fields } = node.decision;
  switch (component) {
    case "stack":
    case "grid":
      return <ContainerNode nodeId={node.id} component={component} {...tree} />;
    case "table":
      return <RecordTable records={bound} fields={fields} label={node.label} />;
    case "card":
    case "details":
      return <RecordList records={bound} fields={fields} />;
    default: {
      const exhaustive: never = component;
      return exhaustive;
    }
  }
}

function ContainerNode({
  nodeId,
  component,
  ...tree
}: TreeProps & {
  nodeId: string;
  component: "stack" | "grid";
}) {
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

function RecordTable({
  records,
  fields,
  label,
}: BoundRecords & { label: string }) {
  return (
    <Table>
      <caption>{label}</caption>
      <thead>
        <tr>
          <th scope="col">ID</th>
          {fields.map((field) => (
            <th key={field} scope="col">
              {field}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {records.map((record) => (
          <tr key={`${typeof record.id}:${record.id}`}>
            <th scope="row">{record.id}</th>
            {fields.map((field) => (
              <td key={field}>{displayValue(fieldValue(record, field))}</td>
            ))}
          </tr>
        ))}
      </tbody>
    </Table>
  );
}

function RecordList({ records, fields }: BoundRecords) {
  return (
    <div className="record-list">
      {records.map((record) => (
        <div className="record" key={`${typeof record.id}:${record.id}`}>
          <Badge>{record.id}</Badge>
          <dl>
            {fields.map((field) => (
              <div className="record-field" key={field}>
                <dt>{field}</dt>
                <dd>{displayValue(fieldValue(record, field))}</dd>
              </div>
            ))}
          </dl>
        </div>
      ))}
    </div>
  );
}
