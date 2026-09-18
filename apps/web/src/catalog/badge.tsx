import { Badge } from "../components/ui";
import { displayValue } from "../lib/json";
import type { AtomicDefinition } from "./definition";

export const badge: AtomicDefinition = {
  name: "badge",
  kind: "atomic",
  describe:
    "A small shadcn Badge. Good for statuses, categories, booleans, and short identifiers.",
  eligible: ({ value }) =>
    typeof value === "boolean" ||
    typeof value === "number" ||
    (typeof value === "string" &&
      value.length > 0 &&
      value.length <= 48 &&
      !value.includes("\n")),
  render: ({ value }) => <Badge>{displayValue(value)}</Badge>,
};
