import type { ReactNode } from "react";
import type { DecidedNode, JsonValue } from "../lib/experiment";
import type { Scope } from "../lib/json";
import type { ComponentName } from "./names";
import type { PresetAxis } from "./presets";

export type PlanContext = { canExpand: boolean; parent?: JsonValue };
export type Presets = Record<string, string>;
export type PresetSource =
  | PresetAxis
  | ((scope: Scope) => PresetAxis | undefined);

export type HeadingLevel = 2 | 3 | 4 | 5 | 6;

export type RenderProps = {
  node: DecidedNode;
  value: JsonValue;
  parent: JsonValue | undefined;
  heading: string | null;
  level: HeadingLevel;
  presets: Record<string, string>;
  leading: ReactNode;
  children: ReactNode;
};

type Base<Kind extends string> = {
  name: ComponentName;
  kind: Kind;
  describe: string;
  eligible(scope: Scope, context: PlanContext): boolean;
  presets?:
    | Record<string, PresetSource>
    | ((scope: Scope) => Record<string, PresetAxis>);
  render(props: RenderProps): ReactNode;
};

export type ContainerDefinition = Base<"container"> & {
  children(scope: Scope, presets: Presets): Scope[];
  acceptsLeading?: boolean;
};
export type LeafDefinition = Base<"leaf">;
export type AtomicDefinition = Base<"atomic">;
export type Definition =
  | ContainerDefinition
  | LeafDefinition
  | AtomicDefinition;
