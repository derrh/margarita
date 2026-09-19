import { displayValue, isComposite } from "../lib/json";
import type { AtomicDefinition } from "./definition";

export const value: AtomicDefinition = {
  name: "value",
  kind: "atomic",
  describe:
    "Plain, unformatted text. The fallback when no more specific presentation fits the value.",
  eligible: (scope) => !isComposite(scope.value),
  render: ({ value }) => displayValue(value),
};
