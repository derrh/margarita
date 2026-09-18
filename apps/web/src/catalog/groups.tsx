import { NodeHeading } from "../components/ui";
import type { JsonValue } from "../lib/experiment";
import {
  displayValue,
  isObject,
  type JsonObject,
  type Scope,
} from "../lib/json";
import type { ContainerDefinition } from "./definition";
import { density, type PresetAxis } from "./presets";

export type Partition = {
  key: string;
  numeric: boolean;
  description: string;
  groups: { label: string; members: number[] }[];
};

function isScalar(
  value: JsonValue | undefined,
): value is string | number | boolean | null {
  return value === null || (typeof value !== "object" && value !== undefined);
}

const measureKey =
  /(amount|price|total|cost|count|qty|quantity|size|bytes|length|width|height|sum|rate|percent|score|value|number|num|id)$/i;

function usefulNumericGrouping(key: string, distinct: number): boolean {
  return distinct <= 4 && !measureKey.test(key);
}

export function partitions(value: JsonValue): Partition[] {
  if (!Array.isArray(value) || value.length < 3) return [];
  const rows: JsonObject[] = [];
  for (const row of value) {
    if (!isObject(row)) return [];
    rows.push(row);
  }
  const keys = [...new Set(rows.flatMap((row) => Object.keys(row)))];
  const result: Partition[] = [];
  for (const key of keys) {
    const groups = new Map<
      string,
      { shown: string; string: boolean; numeric: boolean; members: number[] }
    >();
    let complete = true;
    for (const [index, row] of rows.entries()) {
      const cell = Object.hasOwn(row, key) ? row[key] : undefined;
      if (!isScalar(cell)) {
        complete = false;
        break;
      }
      const id = JSON.stringify([typeof cell, cell]);
      const group = groups.get(id) ?? {
        shown: displayValue(cell),
        string: typeof cell === "string",
        numeric: typeof cell === "number",
        members: [],
      };
      group.members.push(index);
      groups.set(id, group);
    }
    if (!complete || groups.size < 2 || groups.size >= rows.length) continue;
    const list = [...groups.values()];
    const numeric = list.every((group) => group.numeric);
    if (numeric && !usefulNumericGrouping(key, groups.size)) continue;
    result.push({
      key,
      numeric,
      description: `Group by ${JSON.stringify(key)}: ${list
        .map((group) => `${group.shown} (${group.members.length})`)
        .join(", ")}.`,
      groups: list.map((group) => ({
        label: group.string ? group.shown : `${key}: ${group.shown}`,
        members: group.members,
      })),
    });
  }
  return result.sort((a, b) => Number(a.numeric) - Number(b.numeric));
}

function groupBy(scope: Scope): PresetAxis | undefined {
  const options = partitions(scope.value);
  if (options.length === 0) return undefined;
  return {
    instructions:
      "Which property should the elements be grouped by? Prefer a category, status, or owner that a reader would scan for; avoid properties whose values are unique identifiers or free text.",
    options: Object.fromEntries(
      options.map((option, index) => [`by_${index}`, option.description]),
    ),
  };
}

export const groups: ContainerDefinition = {
  name: "groups",
  kind: "container",
  describe:
    "A vertical sequence of groups. Elements that share a value for one property are gathered under a heading naming that value, and each group becomes its own node that decides its own layout. Use when a list has a natural category, status, or owner that a reader would scan for; it reads better than a table when the groups matter more than the columns.",
  eligible: (scope, context) =>
    context.canExpand && partitions(scope.value).length > 0,
  presets: { density, groupBy },
  children: (scope, presets) => {
    const options = partitions(scope.value);
    const chosen =
      options[Number(presets.groupBy?.slice("by_".length))] ?? options[0];
    if (!chosen || !Array.isArray(scope.value)) return [];
    const rows = scope.value;
    return chosen.groups.map((group) => ({
      path: scope.path,
      label: group.label,
      members: group.members.map((index) => scope.members?.[index] ?? index),
      value: group.members.map((index) => rows[index] as JsonValue),
    }));
  },
  render: ({ heading, level, presets, children }) => (
    <>
      <NodeHeading heading={heading} level={level} />
      <div className="generated-stack" data-density={presets.density}>
        {children}
      </div>
    </>
  ),
};
