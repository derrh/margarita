import { NodeHeading } from "../components/ui";
import { childScopes, displayValue, isComposite } from "../lib/json";
import { renderCell } from "./cell";
import type { LeafDefinition } from "./definition";

export const details: LeafDefinition = {
  name: "details",
  kind: "leaf",
  describe:
    "A plain list of every immediate property with its exact value. A leaf: nested values appear as JSON.",
  eligible: (scope) => isComposite(scope.value),
  render: ({ node, value, heading, level }) => {
    const scopes = childScopes({
      path: node.path,
      label: node.label,
      value,
      members: node.members,
    });
    return (
      <>
        <NodeHeading heading={heading} level={level} />
        {scopes.length === 0 ? (
          <p className="leaf-value">{displayValue(value)}</p>
        ) : (
          <dl className="details-list">
            {scopes.map((scope) => (
              <div className="details-row" key={JSON.stringify(scope.path)}>
                <dt>{scope.label}</dt>
                <dd>
                  {renderCell(
                    node,
                    scope.value,
                    scope.path.at(-1) ?? "",
                    value,
                  )}
                </dd>
              </div>
            ))}
          </dl>
        )}
      </>
    );
  },
};
