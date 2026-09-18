import { displayValue, isComposite } from "../lib/json";
import type { AtomicDefinition } from "./definition";

export const value: AtomicDefinition = {
  name: "value",
  kind: "atomic",
  describe: "Plain text showing the exact value.",
  eligible: (scope) => !isComposite(scope.value),
  render: ({ value }) => displayValue(value),
};
