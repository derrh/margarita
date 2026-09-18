import type { JsonValue } from "../lib/experiment";
import { displayValue } from "../lib/json";
import type { AtomicDefinition } from "./definition";

const isoDate = /^\d{4}-\d{2}-\d{2}$/;
const isoDateTime =
  /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d{1,9})?)?(?:Z|[+-]\d{2}:\d{2})$/;

export function isIsoDate(value: JsonValue): value is string {
  if (typeof value !== "string") return false;
  if (!isoDate.test(value) && !isoDateTime.test(value)) return false;
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return false;
  const year = Number(value.slice(0, 4));
  const month = Number(value.slice(5, 7));
  const day = Number(value.slice(8, 10));
  const probe = new Date(Date.UTC(year, month - 1, day));
  return (
    probe.getUTCFullYear() === year &&
    probe.getUTCMonth() === month - 1 &&
    probe.getUTCDate() === day
  );
}

export function formatIsoDate(value: string): string {
  const date = new Date(value);
  const day = date.toISOString().slice(0, 10);
  if (isoDate.test(value)) return day;
  return `${day} ${date.toISOString().slice(11, 16)} UTC`;
}

export const datetime: AtomicDefinition = {
  name: "datetime",
  kind: "atomic",
  describe:
    "A formatted UTC date or time. The original ISO 8601 string is preserved in a tooltip.",
  eligible: ({ value }) => isIsoDate(value),
  render: ({ value }) =>
    isIsoDate(value) ? (
      <time dateTime={value} title={value}>
        {formatIsoDate(value)}
      </time>
    ) : (
      displayValue(value)
    ),
};
