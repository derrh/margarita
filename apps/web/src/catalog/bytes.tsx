import type { AtomicDefinition } from "./definition";
import { formatNumber, isFiniteNumber, keyOf } from "./semantic";

const sizeKey = /(bytes|size|length$|_kb$|_mb$|filesize|memory|disk)/i;
const units = ["B", "KB", "MB", "GB", "TB"];

export function formatBytes(value: number): string {
  let amount = Math.abs(value);
  let index = 0;
  while (amount >= 1024 && index < units.length - 1) {
    amount /= 1024;
    index++;
  }
  const digits = index === 0 ? 0 : amount < 10 ? 1 : 0;
  return `${value < 0 ? "-" : ""}${formatNumber(amount, {
    maximumFractionDigits: digits,
  })} ${units[index]}`;
}

export const bytes: AtomicDefinition = {
  name: "bytes",
  kind: "atomic",
  describe:
    "A byte count shown in KB, MB, or GB, such as 4976000 shown as 4.7 MB.",
  eligible: (scope) =>
    isFiniteNumber(scope.value) &&
    Number.isInteger(scope.value) &&
    Math.abs(scope.value) >= 1024 &&
    sizeKey.test(keyOf(scope)),
  render: ({ value }) =>
    isFiniteNumber(value) ? (
      <data value={String(value)} title={String(value)}>
        {formatBytes(value)}
      </data>
    ) : (
      String(value)
    ),
};
