import { NodeHeading } from "../components/ui";
import { childScopes, isComposite } from "../lib/json";
import type { ContainerDefinition } from "./definition";
import { columns, density, elements, secondaries } from "./presets";

export const grid: ContainerDefinition = {
  name: "grid",
  kind: "container",
  describe:
    "A responsive multi-column container. Every immediate child becomes its own node, usually a card. Use for a handful of independent items of comparable importance that a reader browses rather than compares column by column.",
  eligible: (scope, context) => isComposite(scope.value) && context.canExpand,
  children: (scope) => childScopes(scope),
  presets: { columns, density, secondaries, elements },
  render: ({ heading, level, presets, children }) => (
    <>
      <NodeHeading heading={heading} level={level} />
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
