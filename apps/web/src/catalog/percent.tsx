import type { JsonValue } from "../lib/experiment";
import type { AtomicDefinition } from "./definition";
import { formatNumber, isFiniteNumber, keyOf } from "./semantic";

const percentKey =
  /(rate|ratio|pct|percent|share|probability|prob|pop|progress|confidence|coverage|utilization|fraction)/i;

function render(value: JsonValue, scale: number) {
  if (!isFiniteNumber(value)) return String(value);
  return (
    <data value={String(value)} title={String(value)}>
      {formatNumber(value * scale, { maximumFractionDigits: 1 })}%
    </data>
  );
}

export const percent: AtomicDefinition = {
  name: "percent",
  kind: "atomic",
  describe:
    "A fraction between 0 and 1 shown as a percentage, such as 0.35 shown as 35%.",
  eligible: (scope) =>
    isFiniteNumber(scope.value) &&
    scope.value >= 0 &&
    scope.value <= 1 &&
    percentKey.test(keyOf(scope)),
  render: ({ value }) => render(value, 100),
};

export const percent100: AtomicDefinition = {
  name: "percent100",
  kind: "atomic",
  describe:
    "A number already on a 0 to 100 scale shown with a percent sign, such as 35 shown as 35%.",
  eligible: (scope) =>
    isFiniteNumber(scope.value) &&
    scope.value >= 0 &&
    scope.value <= 100 &&
    percentKey.test(keyOf(scope)),
  render: ({ value }) => render(value, 1),
};
