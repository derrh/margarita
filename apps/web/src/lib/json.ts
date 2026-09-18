import { Effect, Schema } from "effect";
import { InputError } from "./errors";
import {
  type AtomicName,
  type JsonPath,
  type JsonValue,
  JsonValueSchema,
  limits,
} from "./experiment";

export type JsonObject = { [key: string]: JsonValue };
export type Composite = JsonValue[] | JsonObject;
export type Scope = { path: JsonPath; label: string; value: JsonValue };

export function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function isComposite(value: JsonValue): value is Composite {
  return (
    typeof value === "object" && value !== null && entries(value).length > 0
  );
}

function entries(value: Composite): [string | number, JsonValue][] {
  return Array.isArray(value)
    ? value.map((item, index) => [index, item])
    : Object.entries(value);
}

function depthOf(value: JsonValue, depth = 0): number {
  if (value === null || typeof value !== "object") return depth;
  return Math.max(
    depth,
    ...Object.values(value).map((item) => depthOf(item, depth + 1)),
  );
}

const decodeJson = Schema.decodeUnknownEither(JsonValueSchema);

function validateValue(value: unknown): JsonValue {
  const decoded = decodeJson(value);
  if (decoded._tag === "Left")
    throw new Error("Use plain JSON values: no undefined, NaN, or Infinity.");
  if (depthOf(decoded.right) > limits.inputDepth)
    throw new Error(`Keep nesting within ${limits.inputDepth} levels.`);
  return decoded.right;
}

function validateInput(text: string): JsonValue {
  if (new TextEncoder().encode(text).length > limits.bytes) {
    throw new Error(
      `Keep the JSON under ${limits.bytes / 1000} KB for this experiment.`,
    );
  }
  let value: unknown;
  try {
    value = JSON.parse(text);
  } catch {
    throw new Error(
      "This isn't valid JSON yet. Check quotes, commas, and brackets.",
    );
  }
  return validateValue(value);
}

export const parseValue = (
  value: unknown,
): Effect.Effect<JsonValue, InputError> =>
  Effect.try({
    try: () => validateValue(value),
    catch: (cause) =>
      new InputError({
        message: cause instanceof Error ? cause.message : "Invalid JSON.",
      }),
  });

export const parseInput = (
  text: string,
): Effect.Effect<JsonValue, InputError> =>
  Effect.try({
    try: () => validateInput(text),
    catch: (cause) =>
      new InputError({
        message: cause instanceof Error ? cause.message : "Invalid JSON.",
      }),
  });

export function resolvePath(
  input: JsonValue,
  path: JsonPath,
): JsonValue | undefined {
  let current: JsonValue | undefined = input;
  for (const segment of path) {
    if (current === null || typeof current !== "object") return undefined;
    if (Array.isArray(current)) {
      if (typeof segment !== "number") return undefined;
      current = current[segment];
    } else {
      if (typeof segment !== "string" || !Object.hasOwn(current, segment))
        return undefined;
      current = current[segment];
    }
  }
  return current;
}

const labelKeys = ["title", "name", "label", "id"];

export function labelFor(key: string | number, value: JsonValue): string {
  if (typeof key === "string") return key;
  if (isObject(value)) {
    for (const candidate of labelKeys) {
      const hint = value[candidate];
      if (typeof hint === "string" && hint.trim()) return hint;
      if (typeof hint === "number") return `${candidate} ${hint}`;
    }
  }
  return `Item ${key + 1}`;
}

export function childScopes(scope: Scope): Scope[] {
  if (!isComposite(scope.value)) return [];
  return entries(scope.value).map(([key, value]) => ({
    path: [...scope.path, key],
    label: labelFor(key, value),
    value,
  }));
}

export function isTabular(value: JsonValue): value is JsonObject[] {
  return (
    Array.isArray(value) &&
    value.length > 1 &&
    value.every((item) => isObject(item) && Object.keys(item).length > 0)
  );
}

export function columnsOf(rows: JsonObject[]): string[] {
  return [...new Set(rows.flatMap((row) => Object.keys(row)))];
}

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

export function httpUrl(value: JsonValue): URL | undefined {
  if (typeof value !== "string" || value.length > 2048) return undefined;
  try {
    const url = new URL(value);
    return url.protocol === "https:" || url.protocol === "http:"
      ? url
      : undefined;
  } catch {
    return undefined;
  }
}

const imageExtension = /\.(png|jpe?g|gif|webp|svg|avif)$/i;
const avatarHosts = new Set([
  "avatars.githubusercontent.com",
  "www.gravatar.com",
  "gravatar.com",
  "secure.gravatar.com",
]);

export function isImageUrl(value: JsonValue): value is string {
  const url = httpUrl(value);
  return (
    url !== undefined &&
    (imageExtension.test(url.pathname) || avatarHosts.has(url.hostname))
  );
}

export function atomicComponents(value: JsonValue): AtomicName[] {
  const options: AtomicName[] = ["value"];
  if (
    typeof value === "boolean" ||
    typeof value === "number" ||
    (typeof value === "string" &&
      value.length > 0 &&
      value.length <= 48 &&
      !value.includes("\n"))
  )
    options.push("badge");
  if (isIsoDate(value)) options.push("datetime");
  if (httpUrl(value)) options.push("link");
  if (isImageUrl(value)) options.push("avatar");
  return options;
}

export function displayValue(value: JsonValue | undefined): string {
  if (value === undefined) return "—";
  if (typeof value === "string") return value;
  return JSON.stringify(value);
}

export function formatIsoDate(value: string): string {
  const date = new Date(value);
  const day = date.toISOString().slice(0, 10);
  if (isoDate.test(value)) return day;
  return `${day} ${date.toISOString().slice(11, 16)} UTC`;
}

export function initialsOf(label: string): string {
  const words = label.split(/[\s_\-./]+/).filter(Boolean);
  return words
    .slice(0, 2)
    .map((word) => word[0]?.toUpperCase() ?? "")
    .join("");
}
