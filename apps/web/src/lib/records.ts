import { Effect, Schema } from "effect";
import { InputError } from "./errors";
import { type JsonValue, JsonValueSchema, limits } from "./experiment";

export type DataRecord = { id: string | number; [key: string]: JsonValue };

export function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function withinDepth(value: JsonValue, depth = 0): boolean {
  if (depth > 12) return false;
  if (value === null || typeof value !== "object") return true;
  return Object.values(value).every((item) => withinDepth(item, depth + 1));
}

const RecordSchema = Schema.Record({
  key: Schema.String,
  value: JsonValueSchema,
}).pipe(
  Schema.extend(
    Schema.Struct({
      id: Schema.Union(
        Schema.String.pipe(Schema.filter((value) => value.trim().length > 0)),
        Schema.Number.pipe(Schema.finite()),
      ),
    }),
  ),
  Schema.filter((value) => withinDepth(value)),
);
const decodeRecord = Schema.decodeUnknownEither(RecordSchema);

function validateRecords(value: unknown): DataRecord[] {
  if (
    !Array.isArray(value) ||
    value.length === 0 ||
    value.length > limits.records
  ) {
    throw new Error(`Paste an array of 1–${limits.records} objects.`);
  }
  const ids = new Set<string | number>();
  const records = value.map((item, index) => {
    const decoded = decodeRecord(item);
    if (decoded._tag === "Left") {
      throw new Error(
        `Object ${index + 1} needs a nonempty string or numeric id and valid JSON properties, at most 12 levels deep.`,
      );
    }
    const record = decoded.right;
    if (ids.has(record.id))
      throw new Error(
        `Duplicate id: ${record.id}. Give each object a unique id.`,
      );
    ids.add(record.id);
    return record;
  });
  if (fieldsOf(records).length > 40)
    throw new Error(
      "Use at most 40 distinct property names for this experiment.",
    );
  return records;
}

function validateInput(text: string): DataRecord[] {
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
  return validateRecords(value);
}

export function fieldsOf(records: DataRecord[]): string[] {
  return [...new Set(records.flatMap((record) => Object.keys(record)))].filter(
    (key) => key !== "id",
  );
}

export function displayValue(value: JsonValue | undefined): string {
  if (value === undefined) return "—";
  if (typeof value === "string") return value;
  return JSON.stringify(value);
}

export function fieldValue(
  record: DataRecord,
  field: string,
): JsonValue | undefined {
  return Object.hasOwn(record, field) ? record[field] : undefined;
}

export const parseRecords = (
  value: unknown,
): Effect.Effect<DataRecord[], InputError> =>
  Effect.try({
    try: () => validateRecords(value),
    catch: (cause) =>
      new InputError({
        message: cause instanceof Error ? cause.message : "Invalid records.",
      }),
  });

export const parseInput = (
  text: string,
): Effect.Effect<DataRecord[], InputError> =>
  Effect.try({
    try: () => validateInput(text),
    catch: (cause) =>
      new InputError({
        message: cause instanceof Error ? cause.message : "Invalid JSON.",
      }),
  });
