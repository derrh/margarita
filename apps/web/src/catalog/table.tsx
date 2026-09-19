import { NodeHeading, Table } from "../components/ui";
import type { DecidedNode, JsonValue } from "../lib/experiment";
import { displayValue, isObject, type JsonObject } from "../lib/json";
import { renderCell } from "./cell";
import type { LeafDefinition } from "./definition";
import { density } from "./presets";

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

export const table: LeafDefinition = {
  name: "table",
  kind: "leaf",
  describe:
    "A shadcn Table with one row per element and one column per property. Best when a reader compares the same few properties across rows. Unambiguous dates, sizes, and percentages are formatted in place; columns get cramped past six properties, nested values appear as JSON, and rows cannot show an avatar. A leaf.",
  eligible: (scope) => isTabular(scope.value),
  presets: { density },
  render: ({ node, value, heading, level, presets }) => (
    <>
      <NodeHeading heading={heading} level={level} />
      {isTabular(value) ? (
        <ValueTable
          node={node}
          rows={value}
          label={heading ?? "Table"}
          density={presets.density}
        />
      ) : (
        <p className="leaf-value">{displayValue(value)}</p>
      )}
    </>
  ),
};

function ValueTable({
  node,
  rows,
  label,
  density,
}: {
  node: DecidedNode;
  rows: JsonObject[];
  label: string;
  density: string | undefined;
}) {
  const columns = columnsOf(rows);
  const kinds = new Map(
    columns.map((column) => [
      column,
      rows.every(
        (row) => !Object.hasOwn(row, column) || typeof row[column] === "number",
      )
        ? "number"
        : "text",
    ]),
  );
  return (
    <Table data-density={density}>
      <caption>{label}</caption>
      <thead>
        <tr>
          {columns.map((column) => (
            <th key={column} scope="col" data-kind={kinds.get(column)}>
              {column}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map((row, index) => (
          // biome-ignore lint/suspicious/noArrayIndexKey: rows are immutable input and the index is the row's path segment
          <tr key={index}>
            {columns.map((column) => (
              <td key={column} data-kind={kinds.get(column)}>
                {Object.hasOwn(row, column) && row[column] !== undefined
                  ? renderCell(node, row[column], column, row)
                  : displayValue(undefined)}
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </Table>
  );
}
