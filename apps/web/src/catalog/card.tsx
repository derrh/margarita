import { Badge, Card, CardContent, CardHeader } from "../components/ui";
import { childScopes, isComposite } from "../lib/json";
import type { ContainerDefinition } from "./definition";
import { density } from "./presets";

export const card: ContainerDefinition = {
  name: "card",
  kind: "container",
  describe:
    "A shadcn Card titled with this node's label. Every immediate child becomes its own node inside the card. Use for one coherent entity.",
  eligible: (scope, context) => isComposite(scope.value) && context.canExpand,
  children: (scope) => childScopes(scope),
  presets: { density },
  render: ({ heading, presets, children }) => (
    <Card data-density={presets.density}>
      <CardHeader>
        <h3>{heading}</h3>
        <Badge>card</Badge>
      </CardHeader>
      <CardContent>
        <div className="generated-stack">{children}</div>
      </CardContent>
    </Card>
  ),
};
