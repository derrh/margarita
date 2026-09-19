import type { ReactNode } from "react";
import type { DecidedNode, JsonValue } from "../lib/experiment";
import { displayValue } from "../lib/json";
import { definitionOf, eligibleAtomics } from "./index";
import type { ComponentName } from "./names";

const plain = new Set<ComponentName>(["value", "badge"]);

export function cellFormat(
  value: JsonValue,
  key: string | number,
  parent: JsonValue,
): ComponentName | null {
  const candidates = eligibleAtomics(value, { key, parent }).filter(
    (name) => !plain.has(name),
  );
  const specific = candidates.filter((name) => name !== "number");
  if (specific.length === 1) return specific[0] ?? null;
  if (specific.length === 0 && candidates.includes("number")) return "number";
  return null;
}

export function renderCell(
  node: DecidedNode,
  value: JsonValue,
  key: string | number,
  parent: JsonValue,
): ReactNode {
  const format = cellFormat(value, key, parent);
  if (!format) return displayValue(value);
  return definitionOf(format).render({
    node,
    value,
    parent,
    heading: String(key),
    level: 6,
    presets: {},
    leading: null,
    children: null,
  });
}
