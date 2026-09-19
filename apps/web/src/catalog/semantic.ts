import type { JsonValue } from "../lib/experiment";
import { isObject, type Scope } from "../lib/json";

export function keyOf(scope: Scope): string {
  const key = scope.path.at(-1);
  return typeof key === "string" ? key : "";
}

export function sibling(
  parent: JsonValue | undefined,
  pattern: RegExp,
): JsonValue | undefined {
  if (!isObject(parent)) return undefined;
  const match = Object.keys(parent).find((key) => pattern.test(key));
  return match === undefined ? undefined : parent[match];
}

export function isFiniteNumber(value: JsonValue): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

export const locale = "en-US";

export function formatNumber(
  value: number,
  options?: Intl.NumberFormatOptions,
): string {
  return new Intl.NumberFormat(locale, options).format(value);
}

export function formatUtc(date: Date, withTime = true): string {
  const day = date.toISOString().slice(0, 10);
  return withTime ? `${day} ${date.toISOString().slice(11, 16)} UTC` : day;
}
