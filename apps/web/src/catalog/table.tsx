import { NodeHeading, Table } from "../components/ui";
import type { ComponentName, DecidedNode, JsonValue } from "../lib/experiment";
import {
  displayValue,
  isObject,
  type JsonObject,
  type Scope,
} from "../lib/json";
import { cellFormat } from "./cell";
import type { LeafDefinition } from "./definition";
import { definitionOf, eligibleAtomics } from "./index";
import { density, type PresetAxis } from "./presets";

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

const columnRoles = {
  primary: "Show at full weight. A reader compares or scans this column.",
  secondary:
    "Show muted. Supporting detail such as identifiers and timestamps that a reader rarely needs.",
  hidden:
    "Drop the column. Only for type discriminators, internal fields, or a column whose value is identical in every row. Hidden columns are listed in a note.",
};

function cellsOf(rows: JsonObject[], column: string): JsonValue[] {
  return rows.flatMap((row) =>
    Object.hasOwn(row, column) && row[column] !== undefined
      ? [row[column]]
      : [],
  );
}

function columnFormats(rows: JsonObject[], column: string): ComponentName[] {
  const cells = cellsOf(rows, column);
  if (cells.length === 0) return ["value"];
  const [first, ...rest] = cells.map((cell, index) =>
    eligibleAtomics(cell, { key: column, parent: rows[index] ?? {} }),
  );
  return (first ?? ["value"]).filter(
    (name) =>
      name !== "avatar" && rest.every((options) => options.includes(name)),
  );
}

function preview(cells: JsonValue[]): string {
  return cells
    .slice(0, 3)
    .map((cell) => {
      const text = displayValue(cell);
      return JSON.stringify(text.length > 32 ? `${text.slice(0, 29)}…` : text);
    })
    .join(", ");
}

function rowLabelCandidate(cells: JsonValue[]): boolean {
  return (
    cells.length > 0 &&
    cells.every(
      (cell) =>
        typeof cell === "string" &&
        cell.trim().length > 0 &&
        cell.length <= 60 &&
        !cell.includes("\n"),
    )
  );
}

function columnAxes(scope: Scope): Record<string, PresetAxis> {
  if (!isTabular(scope.value)) return {};
  const rows = scope.value;
  const axes: Record<string, PresetAxis> = {};
  const rowLabelOptions: Record<string, string> = {};
  for (const [index, column] of columnsOf(rows).entries()) {
    const cells = cellsOf(rows, column);
    const formats = columnFormats(rows, column);
    const sample = preview(cells);
    if (formats.length > 1)
      axes[`column_${index}_format`] = {
        instructions: `How should every cell in column ${JSON.stringify(column)} be shown? Sample values: ${sample}. Formatted presentations change only how a value reads; the original stays in a tooltip.`,
        options: Object.fromEntries(
          formats.map((name) => [name, definitionOf(name).describe]),
        ),
      };
    axes[`column_${index}_role`] = {
      instructions: `How important is column ${JSON.stringify(column)} (${sample}) to a reader of this table?`,
      options: columnRoles,
    };
    if (rowLabelCandidate(cells))
      rowLabelOptions[`column_${index}`] =
        `Use ${JSON.stringify(column)} (${sample}) as the row label.`;
  }
  if (Object.keys(rowLabelOptions).length > 0)
    axes.rowLabel = {
      instructions:
        "Which column names each row? It is shown first and emphasized as the row header. Choose none if no column identifies a row on its own.",
      options: { none: "No row label; keep source order.", ...rowLabelOptions },
    };
  return axes;
}

export const table: LeafDefinition = {
  name: "table",
  kind: "leaf",
  describe:
    "A shadcn Table with one row per element and one column per property. Best when a reader compares the same few properties across rows. Each column gets its own format and weight, and one column can name the rows. Columns get cramped past six properties, nested values appear as JSON, and rows cannot show an avatar. A leaf.",
  eligible: (scope) => isTabular(scope.value),
  presets: (scope) => ({ density, ...columnAxes(scope) }),
  render: ({ node, value, heading, level, presets }) => (
    <>
      <NodeHeading heading={heading} level={level} />
      {isTabular(value) ? (
        <ValueTable
          node={node}
          rows={value}
          label={heading ?? "Table"}
          presets={presets}
        />
      ) : (
        <p className="leaf-value">{displayValue(value)}</p>
      )}
    </>
  ),
};

type Column = {
  key: string;
  index: number;
  role: string;
  format: ComponentName | null;
  kind: "number" | "text";
};

function ValueTable({
  node,
  rows,
  label,
  presets,
}: {
  node: DecidedNode;
  rows: JsonObject[];
  label: string;
  presets: Record<string, string>;
}) {
  const all: Column[] = columnsOf(rows).map((key, index) => {
    const chosen = presets[`column_${index}_format`];
    return {
      key,
      index,
      role: presets[`column_${index}_role`] ?? "primary",
      format: chosen === undefined ? null : (chosen as ComponentName),
      kind: cellsOf(rows, key).every((cell) => typeof cell === "number")
        ? "number"
        : "text",
    };
  });
  const rowLabelIndex =
    presets.rowLabel && presets.rowLabel !== "none"
      ? Number(presets.rowLabel.slice("column_".length))
      : null;
  const visible = all.filter((column) => column.role !== "hidden");
  const hidden = all.filter((column) => column.role === "hidden");
  const columns = [
    ...visible.filter((column) => column.index === rowLabelIndex),
    ...visible.filter((column) => column.index !== rowLabelIndex),
  ];
  const renderValue = (column: Column, row: JsonObject) => {
    if (!Object.hasOwn(row, column.key) || row[column.key] === undefined)
      return displayValue(undefined);
    const cell = row[column.key] as JsonValue;
    const format = column.format ?? cellFormat(cell, column.key, row);
    if (!format || format === "value") return displayValue(cell);
    return definitionOf(format).render({
      node,
      value: cell,
      parent: row,
      heading: column.key,
      level: 6,
      presets: {},
      leading: null,
      children: null,
    });
  };
  return (
    <>
      <Table data-density={presets.density}>
        <caption>{label}</caption>
        <thead>
          <tr>
            {columns.map((column) => (
              <th
                key={column.key}
                scope="col"
                data-kind={column.kind}
                data-role={column.role}
              >
                {column.key}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, index) => (
            // biome-ignore lint/suspicious/noArrayIndexKey: rows are immutable input and the index is the row's path segment
            <tr key={index}>
              {columns.map((column) =>
                column.index === rowLabelIndex ? (
                  <th key={column.key} scope="row" data-kind={column.kind}>
                    {renderValue(column, row)}
                  </th>
                ) : (
                  <td
                    key={column.key}
                    data-kind={column.kind}
                    data-role={column.role}
                  >
                    {renderValue(column, row)}
                  </td>
                ),
              )}
            </tr>
          ))}
        </tbody>
      </Table>
      {hidden.length > 0 && (
        <p
          className="hidden-note"
          title={hidden.map((column) => column.key).join(", ")}
        >
          {hidden.length} {hidden.length === 1 ? "column" : "columns"} hidden
        </p>
      )}
    </>
  );
}
