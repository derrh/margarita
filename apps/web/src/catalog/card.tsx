import { Card, CardContent, CardHeader, Heading } from "../components/ui";
import { childScopes, isComposite } from "../lib/json";
import type { ContainerDefinition } from "./definition";
import { density, secondaries } from "./presets";

export const card: ContainerDefinition = {
  name: "card",
  kind: "container",
  describe:
    "A shadcn Card titled with this node's label. Every immediate child becomes its own node inside the card. Use for one coherent entity.",
  eligible: (scope, context) => isComposite(scope.value) && context.canExpand,
  children: (scope) => childScopes(scope),
  acceptsLeading: true,
  presets: { density, secondaries },
  render: ({ node, heading, level, presets, leading, children }) => (
    <Card data-density={presets.density}>
      <CardHeader>
        {leading}
        <Heading level={level}>{heading ?? node.label}</Heading>
      </CardHeader>
      <CardContent>
        <div className="generated-stack">{children}</div>
      </CardContent>
    </Card>
  ),
};
