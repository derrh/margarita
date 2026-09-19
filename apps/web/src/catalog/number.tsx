import type { AtomicDefinition } from "./definition";
import { formatNumber, isFiniteNumber } from "./semantic";

export const number: AtomicDefinition = {
  name: "number",
  kind: "atomic",
  describe:
    "The number with thousands separators, such as 18,420. For counts and quantities large enough to be hard to read raw.",
  eligible: ({ value }) => isFiniteNumber(value) && Math.abs(value) >= 1000,
  render: ({ value }) =>
    isFiniteNumber(value) ? (
      <data value={String(value)} title={String(value)}>
        {formatNumber(value)}
      </data>
    ) : (
      String(value)
    ),
};
