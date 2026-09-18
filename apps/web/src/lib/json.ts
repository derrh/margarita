import { Effect, Schema } from "effect";
import { InputError } from "./errors";
import {
  type JsonPath,
  type JsonValue,
  JsonValueSchema,
  limits,
} from "./experiment";

export type JsonObject = { [key: string]: JsonValue };
export type Composite = JsonValue[] | JsonObject;
export type Scope = {
  path: JsonPath;
  label: string;
  value: JsonValue;
  members?: number[];
};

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
  const members = scope.members;
  const items: [string | number, JsonValue][] =
    members && Array.isArray(scope.value)
      ? scope.value.map((value, index) => [members[index] ?? index, value])
      : entries(scope.value);
  return items.map(([key, value]) => ({
    path: [...scope.path, key],
    label: labelFor(key, value),
    value,
  }));
}

export function resolveScope(
  input: JsonValue,
  path: JsonPath,
  members: number[] | undefined,
): JsonValue | undefined {
  const value = resolvePath(input, path);
  if (!members) return value;
  if (!Array.isArray(value)) return undefined;
  const selected = members.map((index) => value[index]);
  return selected.every((item) => item !== undefined)
    ? (selected as JsonValue[])
    : undefined;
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

export function displayValue(value: JsonValue | undefined): string {
  if (value === undefined) return "—";
  if (typeof value === "string") return value;
  return JSON.stringify(value);
}
