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
