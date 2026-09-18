import { NodeHeading } from "../components/ui";
import { childScopes, isComposite } from "../lib/json";
import type { ContainerDefinition } from "./definition";

export const stack: ContainerDefinition = {
  name: "stack",
  kind: "container",
  describe:
    "A vertical container. Every immediate child becomes its own node beneath this one. Use for a sequence of distinct sections.",
  eligible: (scope, context) => isComposite(scope.value) && context.canExpand,
  children: childScopes,
  render: ({ node, children }) => (
    <>
      <NodeHeading label={node.label} component="stack" />
      <div className="generated-stack">{children}</div>
    </>
  ),
};
