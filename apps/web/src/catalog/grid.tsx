import { NodeHeading } from "../components/ui";
import { childScopes, isComposite } from "../lib/json";
import type { ContainerDefinition } from "./definition";

export const grid: ContainerDefinition = {
  name: "grid",
  kind: "container",
  describe:
    "A responsive two-column container. Every immediate child becomes its own node. Use for independent items of comparable importance.",
  eligible: (scope, context) => isComposite(scope.value) && context.canExpand,
  children: childScopes,
  render: ({ node, children }) => (
    <>
      <NodeHeading label={node.label} component="grid" />
      <div className="generated-grid">{children}</div>
    </>
  ),
};
