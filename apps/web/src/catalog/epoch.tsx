import type { JsonValue } from "../lib/experiment";
import type { AtomicDefinition } from "./definition";
import { formatDate, isFiniteNumber, keyOf } from "./semantic";

const timeKey =
  /(_at$|At$|^dt$|time|date|timestamp|sunrise|sunset|expires|expiry|created|updated|modified|deleted|published|start|end|since|until)/i;

const secondsRange = { min: 946_684_800, max: 4_102_444_800 };
const millisRange = {
  min: secondsRange.min * 1000,
  max: secondsRange.max * 1000,
};

function inRange(value: JsonValue, range: { min: number; max: number }) {
  return (
    isFiniteNumber(value) &&
    Number.isInteger(value) &&
    value >= range.min &&
    value <= range.max
  );
}

function render(value: JsonValue, unit: number) {
  if (!isFiniteNumber(value)) return String(value);
  const date = new Date(value * unit);
  return (
    <time dateTime={date.toISOString()} title={String(value)}>
      {formatDate(date)}
    </time>
  );
}

export const epochDate: AtomicDefinition = {
  name: "epochDate",
  kind: "atomic",
  describe:
    "A Unix timestamp in seconds shown as a date and time in the reader's locale and time zone. The original integer stays in the tooltip.",
  eligible: (scope) =>
    inRange(scope.value, secondsRange) && timeKey.test(keyOf(scope)),
  render: ({ value }) => render(value, 1000),
};

export const epochMillis: AtomicDefinition = {
  name: "epochMillis",
  kind: "atomic",
  describe:
    "A Unix timestamp in milliseconds shown as a date and time in the reader's locale and time zone. The original integer stays in the tooltip.",
  eligible: (scope) =>
    inRange(scope.value, millisRange) && timeKey.test(keyOf(scope)),
  render: ({ value }) => render(value, 1),
};
