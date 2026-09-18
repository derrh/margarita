import { NodeHeading } from "../components/ui";
import { childScopes, isComposite } from "../lib/json";
import type { ContainerDefinition } from "./definition";
import { columns, density } from "./presets";

export const grid: ContainerDefinition = {
  name: "grid",
  kind: "container",
  describe:
    "A responsive multi-column container. Every immediate child becomes its own node. Use for independent items of comparable importance.",
  eligible: (scope, context) => isComposite(scope.value) && context.canExpand,
  children: (scope) => childScopes(scope),
  presets: { columns, density },
  render: ({ heading, presets, children }) => (
    <>
      <NodeHeading label={heading} component="grid" />
      <div
        className="generated-grid"
        data-columns={presets.columns}
        data-density={presets.density}
      >
        {children}
      </div>
    </>
  ),
};
