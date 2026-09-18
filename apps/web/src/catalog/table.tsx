import { NodeHeading, Table } from "../components/ui";
import type { JsonValue } from "../lib/experiment";
import { displayValue, isObject, type JsonObject } from "../lib/json";
import type { LeafDefinition } from "./definition";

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
    "A shadcn Table with one row per element and one column per property. A leaf: nested values appear as JSON.",
  eligible: (scope) => isTabular(scope.value),
  render: ({ node, value }) => (
    <>
      <NodeHeading label={node.label} component="table" />
      {isTabular(value) ? (
        <ValueTable rows={value} label={node.label} />
      ) : (
        <p className="leaf-value">{displayValue(value)}</p>
      )}
    </>
  ),
};

function ValueTable({ rows, label }: { rows: JsonObject[]; label: string }) {
  const columns = columnsOf(rows);
  return (
    <Table>
      <caption>{label}</caption>
      <thead>
        <tr>
          {columns.map((column) => (
            <th key={column} scope="col">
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
              <td key={column}>
                {displayValue(
                  Object.hasOwn(row, column) ? row[column] : undefined,
                )}
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </Table>
  );
}
