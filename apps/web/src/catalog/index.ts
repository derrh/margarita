import type { JsonValue } from "../lib/experiment";
import type { Scope } from "../lib/json";
import { avatar } from "./avatar";
import { badge } from "./badge";
import { bytes } from "./bytes";
import { card } from "./card";
import { datetime } from "./datetime";
import type { Definition, PlanContext } from "./definition";
import { details } from "./details";
import { epochDate, epochMillis } from "./epoch";
import { grid } from "./grid";
import { groups } from "./groups";
import { link } from "./link";
import { money, moneyMinor } from "./money";
import { type ComponentName, componentNames } from "./names";
import { number } from "./number";
import { percent, percent100 } from "./percent";
import { stack } from "./stack";
import { table } from "./table";
import { value } from "./value";

export const catalog = {
  stack,
  grid,
  card,
  groups,
  table,
  details,
  value,
  badge,
  datetime,
  link,
  avatar,
  number,
  money,
  moneyMinor,
  percent,
  percent100,
  epochDate,
  epochMillis,
  bytes,
} satisfies Record<ComponentName, Definition>;

export const definitions: readonly Definition[] = componentNames.map(
  (name) => catalog[name],
);

export function definitionOf(name: ComponentName): Definition {
  return catalog[name];
}

export function eligibleComponents(
  scope: Scope,
  context: PlanContext,
): Definition[] {
  return definitions.filter((definition) =>
    definition.eligible(scope, context),
  );
}

export function eligibleAtomics(
  value: JsonValue,
  context: { key?: string | number; parent?: JsonValue } = {},
): ComponentName[] {
  const scope: Scope = {
    path: context.key === undefined ? [] : [context.key],
    label: "",
    value,
  };
  const parent = context.parent;
  return definitions
    .filter(
      (definition) =>
        definition.kind === "atomic" &&
        definition.eligible(scope, { canExpand: false, parent }),
    )
    .map((definition) => definition.name);
}
