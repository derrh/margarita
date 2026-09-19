import type { JsonValue } from "../lib/experiment";
import type { Scope } from "../lib/json";
import type { AtomicDefinition } from "./definition";
import { formatNumber, isFiniteNumber, keyOf, sibling } from "./semantic";

const moneyKey =
  /(amount|price|total|subtotal|cost|fee|balance|tax|revenue|paid|due|refund|discount|unit_amount|_minor)/i;

export function currencyOf(parent: JsonValue | undefined): string | undefined {
  const value = sibling(parent, /^currency(_code)?$/i);
  return typeof value === "string" && /^[A-Za-z]{3}$/.test(value)
    ? value.toUpperCase()
    : undefined;
}

function eligibleMoney(scope: Scope): boolean {
  return isFiniteNumber(scope.value) && moneyKey.test(keyOf(scope));
}

export function formatMoney(
  amount: number,
  currency: string | undefined,
): string {
  if (!currency)
    return formatNumber(amount, {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });
  try {
    return formatNumber(amount, { style: "currency", currency });
  } catch {
    return `${formatNumber(amount, {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })} ${currency}`;
  }
}

function render(value: JsonValue, divisor: number, currency?: string) {
  if (!isFiniteNumber(value)) return String(value);
  return (
    <data value={String(value)} title={String(value)}>
      {formatMoney(value / divisor, currency)}
    </data>
  );
}

export const money: AtomicDefinition = {
  name: "money",
  kind: "atomic",
  describe:
    "A currency amount in major units, such as 1280 shown as $1,280.00. Uses a sibling currency property when there is one.",
  eligible: eligibleMoney,
  render: ({ value, parent }) => render(value, 1, currencyOf(parent)),
};

export const moneyMinor: AtomicDefinition = {
  name: "moneyMinor",
  kind: "atomic",
  describe:
    "A currency amount in minor units (cents), such as 128000 shown as $1,280.00. Payment APIs such as Stripe use minor units.",
  eligible: (scope) => eligibleMoney(scope) && Number.isInteger(scope.value),
  render: ({ value, parent }) => render(value, 100, currencyOf(parent)),
};
