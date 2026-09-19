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

export function formatNumber(
  value: number,
  options?: Intl.NumberFormatOptions,
): string {
  return new Intl.NumberFormat(undefined, options).format(value);
}

export function formatDate(date: Date, withTime = true): string {
  return new Intl.DateTimeFormat(undefined, {
    dateStyle: "medium",
    ...(withTime ? { timeStyle: "short" } : {}),
    ...(withTime ? {} : { timeZone: "UTC" }),
  }).format(date);
}
