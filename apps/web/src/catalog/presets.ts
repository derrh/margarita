import type { JsonValue } from "../lib/experiment";
import { isComposite, isObject, type Scope } from "../lib/json";

export type PresetAxis = {
  instructions: string;
  options: Record<string, string>;
};

export const density: PresetAxis = {
  instructions:
    "How much room should this node take? Prefer compact when it sits inside a grid or another card, holds many short values, or is deep in the tree.",
  options: {
    comfortable:
      "Standard spacing. Good for top-level sections and a few values.",
    compact:
      "Tighter spacing and smaller type. Good for nested items, dense data, and grid cells.",
  },
};

export const columns: PresetAxis = {
  instructions:
    "How many columns should the grid use? Match the number and weight of the children: one column for a few large or text-heavy children, three for many small comparable ones.",
  options: {
    "1": "One column. Children stack vertically at full width.",
    "2": "Two columns. Balanced for two to four children of similar size.",
    "3": "Three columns. For five or more small, comparable children.",
  },
};

function atomicChildren(scope: Scope): JsonValue[] {
  const value = scope.value;
  if (value === null || typeof value !== "object") return [];
  return Object.values(value).filter((child) => !isComposite(child));
}

export function secondaries(scope: Scope): PresetAxis | undefined {
  if (atomicChildren(scope).length < 2) return undefined;
  return {
    instructions:
      "How should the children marked secondary be arranged? They are supporting detail such as identifiers and timestamps.",
    options: {
      footer:
        "One muted line under the primary values, separated by spacing. Good for a few short identifiers and dates.",
      rows: "Ordinary rows after the primary values, in muted type. Good when secondary values are long or there are many.",
      collapsed:
        "Folded behind a small “N more” toggle. Good when a reader rarely needs them.",
    },
  };
}

export function list(scope: Scope): PresetAxis | undefined {
  const value = scope.value;
  if (!Array.isArray(value) || value.length === 0) return undefined;
  if (!value.every((item) => !isComposite(item))) return undefined;
  const options: Record<string, string> = {
    bullets: "A bulleted list, one value per line.",
    plain: "One value per line without bullets.",
    numbered: "A numbered list. Use when order carries meaning.",
  };
  if (
    value.every(
      (item) =>
        typeof item !== "string" || (item.length <= 24 && !item.includes("\n")),
    )
  )
    options.chips =
      "Short values side by side as small badges. Good for tags and categories.";
  return {
    instructions:
      "This node is a list of plain values. How should they be shown? Array positions are not labels.",
    options,
  };
}

export function elements(scope: Scope): PresetAxis | undefined {
  const value = scope.value;
  if (!Array.isArray(value) || value.length < 2) return undefined;
  const shapes = new Set<string>();
  for (const item of value) {
    if (!isObject(item)) return undefined;
    shapes.add(Object.keys(item).sort().join("\u0000"));
  }
  if (shapes.size !== 1) return undefined;
  return {
    instructions:
      "Every element of this array has the same properties. Should they share one presentation, or should each element decide for itself?",
    options: {
      uniform:
        "Decide once for the first element and apply the same component, roles, and presentation to every element. Consistent and faster.",
      independent:
        "Ask about each element separately. Use when elements differ in importance or kind despite sharing properties.",
    },
  };
}
