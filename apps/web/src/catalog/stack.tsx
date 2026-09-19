import { NodeHeading } from "../components/ui";
import { childScopes, isComposite } from "../lib/json";
import type { ContainerDefinition } from "./definition";
import { density, elements, list, secondaries } from "./presets";

export const stack: ContainerDefinition = {
  name: "stack",
  kind: "container",
  describe:
    "A vertical container. Every immediate child becomes its own node beneath this one. Use for a sequence of distinct sections.",
  eligible: (scope, context) => isComposite(scope.value) && context.canExpand,
  children: (scope) => childScopes(scope),
  presets: { density, secondaries, list, elements },
  render: ({ heading, level, presets, children }) => (
    <>
      <NodeHeading heading={heading} level={level} />
      <div className="generated-stack" data-density={presets.density}>
        {children}
      </div>
    </>
  ),
};
